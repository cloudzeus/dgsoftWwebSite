/** Server side of the documents: signed links, who is asking, and the emails. */
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { declarationText, type GovFields } from "@/lib/ai-skills-declarations";
import { DOC_KEYS, isGov, progress, type By, type DocKey } from "@/lib/ai-skills-documents";
import { documentsEmail, teamDocumentsEmail, type DocumentsMail } from "@/lib/ai-skills-document-emails";
import { sendMailgun } from "@/lib/mailgun";
import { getSiteUrl } from "@/lib/site-url";

export const DOSSIER_COOKIE = "ais_docs";
export const ADMIN_PATH = "/admin/eu-programs/ai-skills";
/** Enough for every document several times over. */
export const MAX_UPLOADS = 200;
export type Who = "customer" | "accountant";
export type DocEntry = { key: DocKey; by: By; /** Our answers for a gov.gr text. */ fields?: GovFields };

const sign = (value: string) => {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`ai-skills-documents\n${value}`).digest("base64url");
};
export function documentsToken(d: { id: string; accountantVersion: number }, who: Who) {
  const value = `${d.id}.${who === "customer" ? "c" : `a${d.accountantVersion}`}`;
  return `${value}.${sign(value)}`;
}
export const documentsUrl = (d: { id: string; accountantVersion: number }, who: Who) => `${getSiteUrl()}/dikaiologitika/${documentsToken(d, who)}`;

export function readToken(token: string): { id: string; who: Who; version: number } | null {
  const [id, role, signature] = token.split(".");
  if (!id || !signature || !/^(c|a\d+)$/.test(role ?? "")) return null;
  const a = Buffer.from(signature), b = Buffer.from(sign(`${id}.${role}`));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { id, who: role === "c" ? "customer" : "accountant", version: Number(role.slice(1)) || 0 };
}

export const DOSSIER = {
  files: { orderBy: { createdAt: "asc" } },
  request: { select: { id: true, name: true, email: true, company: true, afm: true, status: true } },
} as const;

/** Reads a dossier. A check that never finished, for example after a restart, goes to a person. */
export async function loadDossier(where: { id: string } | { requestId: string }) {
  const d = await prisma.aiSkillsDossier.findUnique({ where, include: DOSSIER });
  return d && { ...d, docs: readDocs(d.docs), files: settle(d.files) };
}
export type Dossier = NonNullable<Awaited<ReturnType<typeof loadDossier>>>;

export const settle = <T extends { state: string; createdAt: Date }>(files: T[]) =>
  files.map((f) => (f.state === "checking" && Date.now() - f.createdAt.getTime() > 180_000 ? { ...f, state: "review" } : f));
export const readDocs = (json: unknown): DocEntry[] => (Array.isArray(json) ? json : []).filter((x) => DOC_KEYS.includes(x?.key))
  // Without a text the customer has nothing to issue.
  .map((x) => (isGov(x.key) && !x.fields ? { ...x, by: "dgsoft" } : x));
export const govText = (d: Dossier, key: DocKey) => {
  const fields = d.docs.find((x) => x.key === key)?.fields;
  const made = isGov(key) && fields ? declarationText(key, fields, companyOf(d), d.request.afm ?? "") : null;
  return made && "text" in made ? made.text : null;
};
/** What the customer has to bring, alone or through the accountant. */
export const requested = (docs: DocEntry[]) => docs.filter((x) => x.by !== "dgsoft");
export const companyOf = (d: { request: { company: string | null; name: string } }) => d.request.company ?? d.request.name;

/** The visitor behind the cookie, and the documents they may touch. */
export async function currentVisitor() {
  const token = readToken((await cookies()).get(DOSSIER_COOKIE)?.value ?? "");
  const dossier = token && (await loadDossier({ id: token.id }));
  if (!dossier || (token.who === "accountant" && token.version !== dossier.accountantVersion)) return null;
  return {
    who: token.who, dossier,
    closed: dossier.request.status === "closed" || dossier.request.status === "submitted",
    mine: requested(dossier.docs).filter((x) => token.who === "customer" || x.by === "accountant").map((x) => x.key),
  };
}

const from = () => ({ from: `noreply@${process.env.MAILGUN_DOMAIN}`, fromName: "DGSOFT" });
const inbox = () => process.env.CONTACT_EMAIL ?? "info@dgsoft.gr";

export function standing(d: Dossier, keys = requested(d.docs).map((x) => x.key)) {
  const now = progress({ ...d, sentAt: d.sentAt ?? d.createdAt, docs: keys })!;
  const review = keys.filter((k) => !now.missing.includes(k) && d.files.some((f) => f.docKey === k && f.state === "review"));
  return { ...now, reviewKeys: review, receivedKeys: keys.filter((k) => !now.missing.includes(k)) };
}

export async function mailDocuments(d: Dossier, kind: DocumentsMail["kind"], to: Who) {
  const keys = requested(d.docs).filter((x) => to === "customer" || x.by === "accountant").map((x) => x.key);
  const { missing, receivedKeys } = standing(d, keys);
  const email = to === "customer" ? d.request.email : d.accountantEmail;
  if (!email) return { success: false as const, error: "Δεν υπάρχει email" };
  const note = (key: DocKey) => d.files.findLast((f) => f.docKey === key && (f.state === "wrong" || f.state === "rejected"))?.note;
  return sendMailgun({
    ...from(), to: email, replyTo: inbox(), tags: ["ai-skills-documents"],
    ...documentsEmail({ kind, to, name: (to === "customer" ? d.request.name : d.accountantName) ?? "", company: companyOf(d), url: documentsUrl(d, to), missing: missing.map((key) => ({ key, note: note(key) })), received: receivedKeys }),
  });
}

/** Tells the customer and us what arrived, once per batch of uploads. */
export async function sendReceipt(id: string, by: Who): Promise<boolean> {
  const d = await loadDossier({ id });
  if (!d?.lastUploadAt || !d.files.length) return false;
  const claimed = await prisma.aiSkillsDossier.updateMany({ where: { id, OR: [{ noticeAt: null }, { noticeAt: { lt: d.lastUploadAt } }] }, data: { noticeAt: new Date() } });
  if (!claimed.count) return true;
  const { missing, reviewKeys, receivedKeys } = standing(d);
  const [customer, team] = await Promise.all([
    mailDocuments(d, "received", "customer"),
    sendMailgun({ ...from(), to: inbox(), replyTo: d.request.email, ...teamDocumentsEmail({ company: companyOf(d), by, received: receivedKeys, review: reviewKeys, missing, adminUrl: `${getSiteUrl()}${ADMIN_PATH}/${d.requestId}` }) }),
  ]);
  if (customer.success && team.success) return true;
  console.error("[ai-skills] receipt not accepted:", !customer.success && customer.error, !team.success && team.error);
  await prisma.aiSkillsDossier.update({ where: { id }, data: { noticeAt: d.noticeAt } });
  return false;
}

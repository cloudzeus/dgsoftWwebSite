"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { normalizeAfm, validAfm } from "@/lib/afm/core";
import { declarationText, type GovFields } from "@/lib/ai-skills-declarations";
import { DOC_KEYS, isGov, isOurs, type DocKey } from "@/lib/ai-skills-documents";
import { ADMIN_PATH, companyOf, currentVisitor, documentsUrl, loadDossier, mailDocuments, readDocs, requested, sendReceipt, standing, type DocEntry, type Dossier } from "@/lib/ai-skills-dossier";
import { removePrivate } from "@/lib/private-files";
import { isSuperAdmin } from "@/lib/super-admin";

type Result = { error?: string };
export type AccountantInput = { name: string; email: string; phone: string };

const MAIL_FAILED = "Το email δεν στάλθηκε. Δοκιμάστε ξανά σε λίγο.";
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const asJson = (docs: DocEntry[]) => docs.map(({ key, by, fields }) => ({ key, by, ...(fields && { fields }) }));

/** Stores the accountant and mails them their own link. A different address gets a new link and the old one stops working. */
async function mailAccountant(d: Dossier, input: AccountantInput, docs: DocEntry[]): Promise<Result> {
  const name = clean(input?.name, 120), email = clean(input?.email, 255).toLowerCase(), phone = clean(input?.phone, 40);
  if (!name) return { error: "Γράψτε το όνομα του λογιστή." };
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(email)) return { error: "Ελέγξτε το email του λογιστή." };
  const other = d.accountantEmail !== null && d.accountantEmail !== email;
  await prisma.aiSkillsDossier.update({ where: { id: d.id }, data: { docs: asJson(docs), accountantName: name, accountantEmail: email, accountantPhone: phone || null, ...(other && { accountantVersion: { increment: 1 }, accountantSentAt: null }) } });
  const sent = await mailDocuments((await loadDossier({ id: d.id }))!, "request", "accountant");
  if (!sent.success) { console.error("[ai-skills] accountant mail:", sent.error); return { error: MAIL_FAILED }; }
  await prisma.aiSkillsDossier.update({ where: { id: d.id }, data: { accountantSentAt: new Date(), accountantMails: { increment: 1 }, sentAt: d.sentAt ?? new Date() } });
  revalidatePath(ADMIN_PATH, "layout");
  return {};
}

async function deleteFile(file: { id: string; path: string }) {
  await removePrivate(file.path);
  await prisma.aiSkillsFile.delete({ where: { id: file.id } });
}

// ── Admin ──

async function requireSuper() {
  if (!isSuperAdmin((await auth())?.user)) throw new Error("Unauthorized");
}

/** Saves which documents are needed. With `send`, the customer gets the link by email. */
export async function saveDocuments(requestId: string, keys: string[], afm: string, send: boolean): Promise<Result> {
  await requireSuper();
  const request = await prisma.aiSkillsRequest.findUniqueOrThrow({ where: { id: requestId }, select: { afm: true, dossier: { include: { files: true } } } });
  if (!request.afm) {
    const value = normalizeAfm(clean(afm, 20));
    if (!validAfm(value)) return { error: "Γράψτε το ΑΦΜ της επιχείρησης. Με αυτό ονομάζεται ο φάκελός της." };
    await prisma.aiSkillsRequest.update({ where: { id: requestId }, data: { afm: value } });
  }
  const before = readDocs(request.dossier?.docs);
  const docs: DocEntry[] = DOC_KEYS.filter((key) => keys.includes(key) || request.dossier?.files.some((f) => f.docKey === key)).map((key) => before.find((x) => x.key === key) ?? { key, by: isOurs(key) ? "dgsoft" : "customer" });
  if (!requested(docs).length) return { error: "Διαλέξτε τουλάχιστον ένα έγγραφο από τον πελάτη." };
  const saved = await prisma.aiSkillsDossier.upsert({ where: { requestId }, create: { requestId, docs: asJson(docs) }, update: { docs: asJson(docs) } });
  if (send) {
    const mail = await mailDocuments((await loadDossier({ id: saved.id }))!, "request", "customer");
    if (!mail.success) { console.error("[ai-skills] documents mail:", mail.error); return { error: MAIL_FAILED }; }
    await prisma.aiSkillsDossier.update({ where: { id: saved.id }, data: { sentAt: new Date() } });
  }
  revalidatePath(ADMIN_PATH, "layout");
  return {};
}

/** For sending the link another way. The seven days count from here too. */
export async function copyDocumentsLink(requestId: string, who: "customer" | "accountant"): Promise<string> {
  await requireSuper();
  const d = await prisma.aiSkillsDossier.findUniqueOrThrow({ where: { requestId } });
  if (!d.sentAt) await prisma.aiSkillsDossier.update({ where: { id: d.id }, data: { sentAt: new Date() } });
  revalidatePath(ADMIN_PATH, "layout");
  return documentsUrl(d, who === "accountant" ? "accountant" : "customer");
}

export async function remindDocuments(requestId: string): Promise<Result> {
  await requireSuper();
  const d = await loadDossier({ requestId });
  if (!d || !standing(d).missing.length) return { error: "Δεν λείπει κανένα έγγραφο." };
  const sent = await mailDocuments(d, "reminder", "customer");
  const theirs = d.accountantSentAt ? d.docs.filter((x) => x.by === "accountant").map((x) => x.key) : [];
  const second = theirs.length && standing(d, theirs).missing.length ? await mailDocuments(d, "reminder", "accountant") : sent;
  if (sent.success || second.success) await prisma.aiSkillsDossier.update({ where: { id: d.id }, data: { remindedAt: new Date() } });
  revalidatePath(ADMIN_PATH, "layout");
  if (sent.success && second.success) return {};
  return { error: sent.success ? "Στάλθηκε στον πελάτη, όχι όμως στον λογιστή." : MAIL_FAILED };
}

export async function sendAccountant(requestId: string, input: AccountantInput, keys: string[]): Promise<Result> {
  await requireSuper();
  const d = await loadDossier({ requestId });
  if (!d) return { error: "Αποθηκεύστε πρώτα ποια έγγραφα χρειάζονται." };
  const docs = d.docs.map((x): DocEntry => (x.by === "dgsoft" || isGov(x.key) ? x : { ...x, by: keys.includes(x.key) ? "accountant" : "customer" }));
  if (!docs.some((x) => x.by === "accountant")) return { error: "Διαλέξτε τι θα ζητήσετε από τον λογιστή." };
  return mailAccountant(d, input, docs);
}

/** A form of ours goes to the customer for signature, or comes back to us. No email leaves from here. */
export async function setForSignature(requestId: string, key: DocKey, toCustomer: boolean): Promise<Result> {
  await requireSuper();
  const d = await loadDossier({ requestId });
  if (!d || !isOurs(key)) return { error: "Το έγγραφο δεν βρέθηκε." };
  await prisma.aiSkillsDossier.update({ where: { id: d.id }, data: { docs: asJson(d.docs.map((x) => (x.key === key ? { ...x, by: toCustomer ? "customer" : "dgsoft" } : x))) } });
  revalidatePath(ADMIN_PATH, "layout");
  return {};
}

/** Puts the text of a gov.gr declaration on the customer's page. No email leaves from here. */
export async function saveGovText(requestId: string, key: DocKey, input: GovFields): Promise<Result> {
  await requireSuper();
  const d = await loadDossier({ requestId });
  if (!d || !isGov(key) || !d.docs.some((x) => x.key === key)) return { error: "Το έγγραφο δεν βρέθηκε." };
  const fields: GovFields = { registered: clean(input?.registered, 10), exempt: clean(input?.exempt, 300).replace(/\.$/, ""), fte: clean(input?.fte, 4), job: clean(input?.job, 80), extra: (Array.isArray(input?.extra) ? input.extra : []).slice(0, 5).map((x) => clean(x, 120)) };
  const made = declarationText(key, fields, companyOf(d), d.request.afm ?? "");
  if ("error" in made) return made;
  await prisma.aiSkillsDossier.update({ where: { id: d.id }, data: { docs: asJson(d.docs.map((x) => (x.key === key ? { key, by: "customer", fields } : x))) } });
  revalidatePath(ADMIN_PATH, "layout");
  return {};
}

/** The person overrules the AI, either way. */
export async function decideDocument(fileId: string, accept: boolean, reason: string): Promise<Result> {
  await requireSuper();
  const note = clean(reason, 300);
  if (!accept && !note) return { error: "Γράψτε τι πρέπει να αλλάξει. Θα το δει ο πελάτης." };
  await prisma.aiSkillsFile.update({ where: { id: fileId }, data: { state: accept ? "accepted" : "rejected", note: accept ? null : note } });
  revalidatePath(ADMIN_PATH, "layout");
  return {};
}

// ── Customer or accountant, through the signed link ──

const EXPIRED = "Ο σύνδεσμος δεν ισχύει πια. Ανοίξτε τον ξανά από το email σας.";
async function visitor() {
  const v = await currentVisitor();
  return v && !v.closed ? v : null;
}

export async function assignDocument(key: DocKey, toAccountant: boolean): Promise<Result> {
  const v = await visitor();
  if (v?.who !== "customer" || !v.mine.includes(key) || isGov(key)) return { error: EXPIRED };
  await prisma.aiSkillsDossier.update({ where: { id: v.dossier.id }, data: { docs: asJson(v.dossier.docs.map((x) => (x.key === key ? { ...x, by: toAccountant ? "accountant" : "customer" } : x))) } });
  revalidatePath("/dikaiologitika");
  return {};
}

export async function sendMyAccountant(input: AccountantInput): Promise<Result> {
  const v = await visitor();
  if (v?.who !== "customer") return { error: EXPIRED };
  if (!v.dossier.docs.some((x) => x.by === "accountant")) return { error: "Διαλέξτε πρώτα ποια έγγραφα έχει ο λογιστής." };
  if (v.dossier.accountantMails >= 10) return { error: "Στείλαμε ήδη πολλά email στον λογιστή. Καλέστε μας στο 210 5711581." };
  const result = await mailAccountant(v.dossier, input, v.dossier.docs);
  revalidatePath("/dikaiologitika");
  return result;
}

async function myFile(id: string) {
  const v = await visitor();
  const file = v?.dossier.files.find((f) => f.id === id && v.mine.includes(f.docKey as DocKey) && f.by !== "dgsoft" && (v.who === "customer" || f.by === "accountant"));
  return file ?? null;
}

export async function removeMyFile(id: string): Promise<Result> {
  const file = await myFile(id);
  if (!file) return { error: EXPIRED };
  if (file.state === "accepted") return { error: "Το έγγραφο έχει ήδη γίνει δεκτό." };
  try { await deleteFile(file); } catch (e) { console.error("[ai-skills] file not removed:", e); return { error: "Δεν αφαιρέθηκε. Δοκιμάστε ξανά." }; }
  revalidatePath("/dikaiologitika");
  return {};
}

/** The AI said no, the customer insists: a person will look. */
export async function keepMyFile(id: string): Promise<Result> {
  const file = await myFile(id);
  if (!file) return { error: EXPIRED };
  if (file.state === "wrong") await prisma.aiSkillsFile.update({ where: { id }, data: { state: "review", note: `Ο πελάτης λέει ότι είναι το σωστό. ${file.note ?? ""}`.trim().slice(0, 300) } });
  revalidatePath("/dikaiologitika");
  return {};
}

export async function finishDocuments(): Promise<Result> {
  const v = await visitor();
  if (!v) return { error: EXPIRED };
  if (!v.dossier.files.length) return { error: "Δεν έχετε ανεβάσει ακόμη έγγραφο." };
  return (await sendReceipt(v.dossier.id, v.who)) ? {} : { error: "Τα έγγραφα αποθηκεύτηκαν, το email όμως δεν στάλθηκε. Δοκιμάστε ξανά σε λίγο." };
}

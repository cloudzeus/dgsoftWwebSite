import { randomBytes } from "node:crypto";
import { after, NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/openrouter";
import prisma from "@/lib/prisma";
import { checkDocument } from "@/lib/ai-skills-document-check";
import { docOf, fileType, MAX_FILE, MAX_FILES, type DocKey } from "@/lib/ai-skills-documents";
import { currentVisitor, loadDossier, MAX_UPLOADS, sendReceipt, standing } from "@/lib/ai-skills-dossier";
import { removePrivate, storePrivate } from "@/lib/private-files";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** One file from the customer or the accountant: stored encrypted, then read by the AI. */
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length")) > MAX_FILE + 100_000) return fail("Το αρχείο είναι πάνω από 10 MB. Ανεβάστε μικρότερο.", 413);
  const v = await currentVisitor();
  if (!v || v.closed) return fail("Ο σύνδεσμος δεν ισχύει πια. Ανοίξτε τον ξανά από το email σας.", 401);
  const form = await req.formData().catch(() => null);
  const key = form?.get("key") as DocKey;
  const file = form?.get("file");
  if (!v.mine.includes(key) || !(file instanceof File)) return fail("Διαλέξτε ένα αρχείο.");
  if (file.size > MAX_FILE) return fail("Το αρχείο είναι πάνω από 10 MB. Ανεβάστε μικρότερο.", 413);
  const data = Buffer.from(await file.arrayBuffer());
  const mime = fileType(data);
  if (!mime) return fail("Δεχόμαστε μόνο PDF, JPG ή PNG.");

  const { dossier, who } = v;
  const afm = dossier.request.afm;
  if (!afm) return fail("Λείπει το ΑΦΜ της επιχείρησης. Καλέστε μας στο 210 5711581.");
  const old = dossier.files.filter((f) => f.docKey === key);
  // A new file takes the place of the ones that were wrong, also when the accountant corrects the customer's.
  const replaced = old.filter((f) => f.state === "wrong" || f.state === "rejected");
  if (old.length - replaced.length >= MAX_FILES) return fail("Έως 5 αρχεία σε κάθε έγγραφο.");
  const counted = await prisma.aiSkillsDossier.updateMany({ where: { id: dossier.id, uploads: { lt: MAX_UPLOADS } }, data: { uploads: { increment: 1 } } });
  if (!counted.count) return fail("Ανεβάσατε πολλά αρχεία. Καλέστε μας στο 210 5711581.", 429);

  const path = `ai-skills/${afm}/${key}-${randomBytes(12).toString("hex")}.enc`;
  let id: string;
  try {
    const secret = await storePrivate(path, data);
    const name = file.name.replace(/[\u0000-\u001f\\/"]/g, " ").trim().slice(0, 200) || docOf(key).title;
    const saved = await prisma.aiSkillsFile.create({ data: { dossierId: dossier.id, docKey: key, name, mime, size: data.length, path, secret, by: who, state: "checking" }, select: { id: true } }).catch(async (e) => { await removePrivate(path).catch(() => {}); throw e; });
    id = saved.id;
    await prisma.aiSkillsDossier.update({ where: { id: dossier.id }, data: { lastUploadAt: new Date() } });
  } catch (e) {
    console.error("[ai-skills] document not stored:", e instanceof Error ? e.message : e);
    return fail("Το αρχείο δεν αποθηκεύτηκε. Δοκιμάστε ξανά.", 502);
  }
  for (const f of replaced) {
    await removePrivate(f.path).then(() => prisma.aiSkillsFile.delete({ where: { id: f.id } })).catch((e) => console.error("[ai-skills] old file not removed:", e instanceof Error ? e.message : e));
  }

  const result = isAiConfigured()
    ? await checkDocument(key, data, mime, afm).catch((e) => { console.error("[ai-skills] document check:", e instanceof Error ? e.message.slice(0, 200) : e); return null; })
    : null;
  const { state, note } = result ?? { state: "review", note: "Το λάβαμε. Θα το δούμε εμείς." };
  await prisma.aiSkillsFile.updateMany({ where: { id, state: "checking" }, data: { state, note: note.slice(0, 300) } });

  after(async () => {
    const now = await loadDossier({ id: dossier.id });
    if (now && !standing(now).missing.length && !now.files.some((f) => f.state === "checking")) await sendReceipt(now.id, who);
  });
  return NextResponse.json({ state, note });
}

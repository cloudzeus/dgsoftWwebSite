import { after, NextResponse } from "next/server";
import type { DocKey } from "@/lib/ai-skills-documents";
import { currentVisitor, loadDossier, sendReceipt, standing } from "@/lib/ai-skills-dossier";
import { receiveFile, TOO_BIG, tooBig } from "@/lib/ai-skills-upload";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** One file from the customer or the accountant, through the signed link. */
export async function POST(req: Request) {
  if (tooBig(req)) return fail(TOO_BIG, 413);
  const v = await currentVisitor();
  if (!v || v.closed) return fail("Ο σύνδεσμος δεν ισχύει πια. Ανοίξτε τον ξανά από το email σας.", 401);
  const form = await req.formData().catch(() => null);
  const key = form?.get("key") as DocKey;
  if (!v.mine.includes(key)) return fail("Διαλέξτε ένα αρχείο.");
  const result = await receiveFile(v.dossier, v.who, key, form?.get("file"));
  if ("error" in result) return fail(result.error, result.status);
  after(async () => {
    const now = await loadDossier({ id: v.dossier.id });
    if (now && !standing(now).missing.length && !now.files.some((f) => f.state === "checking")) await sendReceipt(now.id, v.who);
  });
  return NextResponse.json(result);
}

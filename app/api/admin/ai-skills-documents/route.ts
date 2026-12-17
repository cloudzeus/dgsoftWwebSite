import JSZip from "jszip";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { docOf, type DocKey } from "@/lib/ai-skills-documents";
import { ADMIN_PATH, companyOf, loadDossier } from "@/lib/ai-skills-dossier";
import { receiveFile, TOO_BIG, tooBig } from "@/lib/ai-skills-upload";
import { readPrivate } from "@/lib/private-files";
import { isSuperAdmin } from "@/lib/super-admin";

const isSuper = async () => isSuperAdmin((await auth())?.user);

/** One file from us: the forms we fill in, or something the customer sent another way. */
export async function POST(req: Request) {
  if (!(await isSuper())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (tooBig(req)) return NextResponse.json({ error: TOO_BIG }, { status: 413 });
  const form = await req.formData().catch(() => null);
  const dossier = await loadDossier({ requestId: String(form?.get("request") ?? "") });
  if (!dossier) return NextResponse.json({ error: "Αποθηκεύστε πρώτα τη λίστα των εγγράφων." }, { status: 404 });
  const result = await receiveFile(dossier, "dgsoft", form?.get("key") as DocKey, form?.get("file"));
  revalidatePath(ADMIN_PATH, "layout");
  return NextResponse.json(result, { status: "error" in result ? result.status : 200 });
}

/** Everything that is not wrong, in one zip for the consultant who submits to ΟΠΣΚΕ. */
export async function GET(req: Request) {
  if (!(await isSuper())) return new Response("Unauthorized", { status: 401 });
  const dossier = await loadDossier({ requestId: new URL(req.url).searchParams.get("request") ?? "" });
  if (!dossier) return new Response("Not found", { status: 404 });
  const zip = new JSZip();
  try {
    // shortcut: the zip is built in memory, stream it if dossiers grow past about 100 MB
    for (const [i, { key }] of dossier.docs.entries()) {
      const files = dossier.files.filter((f) => f.docKey === key && f.state !== "wrong" && f.state !== "rejected");
      for (const [n, f] of files.entries()) {
        const ext = f.mime === "application/pdf" ? "pdf" : f.mime === "image/png" ? "png" : "jpg";
        zip.file(`${String(i + 1).padStart(2, "0")} ${docOf(key).title}${files.length > 1 ? ` ${n + 1}` : ""}.${ext}`, await readPrivate(f.path, f.secret));
      }
    }
  } catch (e) {
    console.error("[ai-skills] dossier zip:", e instanceof Error ? e.message : e);
    return new Response("Ένα αρχείο δεν άνοιξε. Δοκιμάστε ξανά.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const name = `AI SKILLS ${dossier.request.afm ?? ""} ${companyOf(dossier)}.zip`;
  return new Response(await zip.generateAsync({ type: "arraybuffer" }), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(name)}`, "Cache-Control": "private, no-store" } });
}

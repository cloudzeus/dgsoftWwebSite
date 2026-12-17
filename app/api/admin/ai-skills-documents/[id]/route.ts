import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { readPrivate } from "@/lib/private-files";
import { isSuperAdmin } from "@/lib/super-admin";

/** Opens one customer document. Super admin only. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSuperAdmin((await auth())?.user)) return new Response("Unauthorized", { status: 401 });
  const file = await prisma.aiSkillsFile.findUnique({ where: { id: (await params).id } });
  if (!file) return new Response("Not found", { status: 404 });
  try {
    const data = await readPrivate(file.path, file.secret);
    return new Response(new Uint8Array(data), { headers: { "Content-Type": file.mime, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`, "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("[ai-skills] document not read:", e instanceof Error ? e.message : e);
    return new Response("Το αρχείο δεν άνοιξε. Δοκιμάστε ξανά.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

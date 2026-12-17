import { cookies } from "next/headers";
import { DOSSIER_COOKIE, readToken } from "@/lib/ai-skills-dossier";

/** The link in the email. The token moves to a cookie, so analytics on the page never see it. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const jar = await cookies();
  if (readToken(token)) jar.set(DOSSIER_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 90 * 86_400 });
  else jar.delete(DOSSIER_COOKIE);
  return new Response(null, { status: 303, headers: { Location: "/dikaiologitika", "Referrer-Policy": "no-referrer", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

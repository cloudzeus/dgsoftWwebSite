import { NextResponse, type NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { validClick } from "@/lib/newsletter-links";

/** Counts the first click of a newsletter recipient and sends them to the page. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const id = q.get("r") ?? "", url = q.get("u") ?? "";
  if (!validClick(id, url, q.get("s") ?? "")) return NextResponse.redirect("https://dgsoft.gr/", 302);
  // A click proves the open and the delivery. The reader reaches the page even if the count fails.
  const now = new Date();
  await Promise.all((["clickedAt", "openedAt", "deliveredAt"] as const).map((key) =>
    prisma.newsletterCampaignRecipient.updateMany({ where: { id, [key]: null }, data: { [key]: now } })))
    .catch((e) => console.error("[newsletter] click not stored:", e instanceof Error ? e.name : e));
  return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

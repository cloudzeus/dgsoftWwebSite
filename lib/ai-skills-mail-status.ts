import prisma from "@/lib/prisma";
import { fetchCampaignDeliveryEvents, mailProgress } from "@/lib/mailgun-reporting";

export const AI_SKILLS_MAIL_TAG = "ai-skills-customer";

/** Stores whether recent confirmations arrived and were opened. Mailgun keeps its log only for a few days. */
export async function syncAiSkillsMail(): Promise<void> {
  const waiting = await prisma.aiSkillsRequest.findMany({
    where: { mailId: { not: null }, mailOpenedAt: null, createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
    select: { id: true, email: true, mailId: true, mailDeliveredAt: true, mailError: true, createdAt: true },
  });
  if (!waiting.length) return;
  const events = await fetchCampaignDeliveryEvents({
    beginEpoch: Math.min(...waiting.map((r) => r.createdAt.getTime())) / 1000 - 60,
    recipients: new Set(waiting.map((r) => r.email.toLowerCase())),
    tag: AI_SKILLS_MAIL_TAG,
  });
  if (!events.ok) { console.error("[ai-skills] mail status:", events.error); return; }
  const progress = mailProgress(events.items, (it) => it.message?.headers?.["message-id"]);
  for (const r of waiting) {
    const fresh = progress.get(r.mailId!);
    if (!fresh || (!fresh.openedAt && !fresh.bounce && r.mailDeliveredAt)) continue;
    await prisma.aiSkillsRequest.update({
      where: { id: r.id },
      data: { mailDeliveredAt: r.mailDeliveredAt ?? fresh.deliveredAt, mailOpenedAt: fresh.openedAt, mailError: fresh.bounce ? `Προς πελάτη: ${fresh.bounce}` : r.mailError },
    });
  }
}

"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { guardSubmission } from "@/lib/form-guard";
import { sendMailgun } from "@/lib/mailgun";
import { removePrivate } from "@/lib/private-files";
import { isSuperAdmin } from "@/lib/super-admin";
import { fetchGemiRecord } from "@/lib/afm/gemi";
import { registryFacts } from "@/lib/ai-skills-registry";
import { AI_SKILLS_MAIL_TAG } from "@/lib/ai-skills-mail-status";
import { AI_SKILLS } from "@/lib/ai-skills-content";
import { customerEmail, teamEmail } from "@/lib/ai-skills-emails";
import { AI_SKILLS_STATUSES, readRequest, type AiSkillsInput } from "@/lib/ai-skills-request";

const ADMIN_PATH = "/admin/eu-programs/ai-skills";

/** Public: stores the lead, then mails the team and the customer. One of the two records is enough for success. */
export async function submitAiSkillsRequest(input: AiSkillsInput): Promise<{ success: boolean; error?: string }> {
  const locale = input?.locale === "en" ? "en" : "el";
  const copy = AI_SKILLS[locale].check.lead;
  const request = readRequest(input);
  if (!request) return { success: false, error: copy.invalid };
  const { record, reasons } = request;

  const h = await headers();
  const guard = guardSubmission({
    req: new Request("https://dgsoft.gr/eu-programs/ai-skills", {
      headers: { "x-forwarded-for": h.get("x-forwarded-for") ?? "", "x-real-ip": h.get("x-real-ip") ?? "" },
    }),
    honeypot: input.website,
    elapsedMs: input.elapsedMs,
    email: record.email,
    text: [record.name],
  });
  if (!guard.ok) {
    if (!guard.silent) return { success: false, error: guard.reason };
    console.warn(`[ai-skills] blocked: ${guard.reason}`);
    return { success: true };
  }

  const saved = await prisma.aiSkillsRequest.create({ data: record, select: { id: true } }).catch((e) => {
    console.error("[ai-skills] request not stored:", e instanceof Prisma.PrismaClientKnownRequestError ? e.code : "database error");
    return null;
  });

  const from = { from: `noreply@${process.env.MAILGUN_DOMAIN}`, fromName: "DGSOFT" };
  const inbox = process.env.CONTACT_EMAIL ?? "info@dgsoft.gr";
  const [team, customer] = await Promise.all([
    sendMailgun({ ...from, to: inbox, replyTo: record.email, ...teamEmail(record, Boolean(saved)) }),
    sendMailgun({ ...from, to: record.email, replyTo: inbox, ...customerEmail(record, reasons, locale), tags: [AI_SKILLS_MAIL_TAG], trackOpens: true }),
  ]);
  const failed = [!team.success && `Προς εμάς: ${team.error}`, !customer.success && `Προς πελάτη: ${customer.error}`].filter(Boolean).join("\n");
  if (failed) console.error("[ai-skills] mail not accepted:", failed);
  if (saved) {
    const mailId = customer.success ? customer.id?.replace(/[<>]/g, "") : undefined;
    await prisma.aiSkillsRequest.update({ where: { id: saved.id }, data: { mailId, mailError: failed || null } }).catch(() => {});
  }
  // The visitor does not wait for this. If GEMI does not answer, the admin page offers to ask again.
  if (saved && record.afm) after(() => storeRegistry(saved.id, record.afm!).catch((e) => console.warn("[ai-skills] GEMI:", e instanceof Error ? e.message : e)));
  revalidatePath(ADMIN_PATH);
  return saved || team.success ? { success: true } : { success: false, error: copy.failed };
}

async function storeRegistry(id: string, afm: string) {
  const record = await fetchGemiRecord(afm);
  await prisma.aiSkillsRequest.update({ where: { id }, data: { registry: registryFacts(record?.company ?? null, record?.documents ?? null, new Date().toISOString()) } });
}

async function requireAdmin() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") throw new Error("Unauthorized");
}

export async function updateAiSkillsRequest(id: string, data: { status?: string; notes?: string }) {
  await requireAdmin();
  if (data.status !== undefined && !Object.hasOwn(AI_SKILLS_STATUSES, data.status)) throw new Error("Unknown status");
  await prisma.aiSkillsRequest.update({ where: { id }, data: { status: data.status, notes: data.notes?.trim().slice(0, 5000) } });
  revalidatePath(ADMIN_PATH);
}

export async function refreshAiSkillsRegistry(id: string) {
  await requireAdmin();
  const request = await prisma.aiSkillsRequest.findUnique({ where: { id }, select: { afm: true } });
  if (!request?.afm) throw new Error("No ΑΦΜ");
  await storeRegistry(id, request.afm);
  revalidatePath(ADMIN_PATH);
}

export async function deleteAiSkillsRequest(id: string) {
  await requireAdmin();
  const files = await prisma.aiSkillsFile.findMany({ where: { dossier: { requestId: id } }, select: { path: true } });
  if (files.length && !isSuperAdmin((await auth())?.user)) throw new Error("Unauthorized");
  for (const file of files) await removePrivate(file.path);
  await prisma.aiSkillsRequest.delete({ where: { id } });
  revalidatePath(ADMIN_PATH);
}

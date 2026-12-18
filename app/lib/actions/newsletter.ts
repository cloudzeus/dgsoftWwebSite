"use server";

import { getSiteUrl } from "@/lib/site-url";
import { countClicks } from "@/lib/newsletter-links";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { sendMailgun } from "@/lib/mailgun";
import { fetchCampaignDeliveryEvents, mailProgress, type MailProgress } from "@/lib/mailgun-reporting";
import { normalizeAddressKey } from "@/lib/address-region-utils";
import { renderBlocksToHtml, type EmailBlock, type NewsletterContent } from "@/lib/newsletter-blocks";
import { getEmailsForCustomer, parseEmailList, type EmailFieldKey } from "@/lib/customer-emails";
import { applyBaseTemplateFields, mergeBaseTemplateWithDynamicContent } from "@/lib/newsletter-dynamic-placeholder";

export type { EmailFieldKey } from "@/lib/customer-emails";

const NEWSLETTER_PATH = "/admin/newsletter";

/**
 * The primary source the user picked in the wizard's Audience step.
 * Metadata only — actual recipient resolution combines all populated fields.
 */
export type AudienceSource =
  | "eu"            // EU programme beneficiaries (segmentation narrowed by programme KAD)
  | "segmentation"  // Customer DB segmentation (geo/KAD/legal/business)
  | "subscribers"   // Newsletter list (site signups)
  | "excel"         // Uploaded email list
  | "manual"        // Hand-picked customers
  | "mixed";        // Combination of multiple sources

export type NewsletterFilters = {
  regionIds?: string[];
  nomosIds?: string[];
  dimosIds?: string[];
  cities?: string[];
  legalStatuses?: string[];
  kadCodes?: string[];
  trdpGroupIds?: string[];
  trdBusinessIds?: string[];
  /** Manually selected customer (TRDR) IDs to include as recipients. */
  manualTrdrIds?: string[];
  /** Which customer email fields to use for sending (default: all three). */
  emailFields?: EmailFieldKey[];
  /** Plain email addresses uploaded directly (e.g. from Excel). */
  directEmails?: string[];
  /** Newsletter subscriber IDs (site signups) to include. */
  subscriberIds?: string[];
  /** If true, include ALL newsletter subscribers (subject to unsubscribe list). */
  allSubscribers?: boolean;
  /** EU programme id selected in wizard — narrows KAD list and tags audience. */
  euProgramId?: string | null;
  /** UI metadata: which source card the user picked first. Does not affect resolution. */
  audienceSource?: AudienceSource;
};

/** Resolve region/nomos/dimos selection to set of level-5 (dimos) periferia IDs. */
async function getDimosIdsFromFilters(filters: NewsletterFilters): Promise<Set<string> | null> {
  const { regionIds, nomosIds, dimosIds } = filters;
  if (!regionIds?.length && !nomosIds?.length && !dimosIds?.length) return null;

  const all = await prisma.periferia.findMany({
    select: { id: true, code: true, level: true, parentCode: true },
  });
  const byId = new Map(all.map((p) => [p.id, p]));
  const byCode = new Map(all.map((p) => [p.code, p]));

  const result = new Set<string>();

  if (dimosIds?.length) {
    for (const id of dimosIds) {
      const p = byId.get(id);
      if (p?.level === 5) result.add(id);
    }
  }

  if (nomosIds?.length) {
    for (const id of nomosIds) {
      const p = byId.get(id);
      if (p?.level !== 4) continue;
      const children = all.filter((c) => c.parentCode === p.code);
      for (const c of children) {
        if (c.level === 5) result.add(c.id);
        else if (c.level === 4) {
          const grand = all.filter((x) => x.parentCode === c.code);
          for (const g of grand) if (g.level === 5) result.add(g.id);
        }
      }
    }
  }

  if (regionIds?.length) {
    for (const id of regionIds) {
      const p = byId.get(id);
      if (p?.level !== 3) continue;
      function addDescendantDimos(code: string) {
        const children = all.filter((c) => c.parentCode === code);
        for (const c of children) {
          if (c.level === 5) result.add(c.id);
          else addDescendantDimos(c.code);
        }
      }
      addDescendantDimos(p.code);
    }
  }

  return result.size ? result : null;
}

/** Build list of unique recipients (email + trdrId) from filters. */
export async function buildRecipientList(filters: NewsletterFilters): Promise<{ email: string; trdrId: string }[]> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return [];

  const dimosSet = await getDimosIdsFromFilters(filters);
  let addressKeys: Set<string> | null = null;
  if (dimosSet && dimosSet.size > 0) {
    const mappings = await prisma.customerAddressRegion.findMany({
      where: { periferiaId: { in: Array.from(dimosSet) } },
      select: { addressKey: true },
    });
    addressKeys = new Set(mappings.map((m) => m.addressKey));
  }

  const trdpGroups = filters.trdpGroupIds?.length
    ? filters.trdpGroupIds.map((s) => parseInt(s, 10)).filter((n) => !Number.isNaN(n))
    : null;
  const trdBusinesses = filters.trdBusinessIds?.length
    ? filters.trdBusinessIds.map((s) => parseInt(s, 10)).filter((n) => !Number.isNaN(n))
    : null;

  const where: Prisma.TRDRWhereInput = {
    OR: [
      { EMAIL: { not: null, notIn: [""] } },
      { EMAILACC: { not: null, notIn: [""] } },
      { CCCEMAILMAR: { not: null, notIn: [""] } },
    ],
  };

  if (filters.cities?.length) {
    where.CITY = { in: filters.cities };
  }
  if (filters.legalStatuses?.length) {
    where.legalStatus = { in: filters.legalStatuses };
  }
  if (trdpGroups?.length) {
    where.TRDPGROUP = { in: trdpGroups };
  }
  if (trdBusinesses?.length) {
    where.TRDBUSINESS = { in: trdBusinesses };
  }

  if (filters.kadCodes?.length) {
    where.kads = {
      some: { firm_act_code: { in: filters.kadCodes } },
    };
  }

  const customers = await prisma.tRDR.findMany({
    where,
    select: { id: true, EMAIL: true, EMAILACC: true, CCCEMAILMAR: true, ADDRESS: true, CITY: true, ZIP: true },
  });

  let filtered = customers;
  if (addressKeys && addressKeys.size > 0) {
    filtered = customers.filter((c) => addressKeys!.has(normalizeAddressKey(c.ADDRESS, c.CITY, c.ZIP)));
  }

  const seen = new Set<string>();
  const list: { email: string; trdrId: string }[] = [];

  const hasFilter =
    (filters.regionIds?.length ?? 0) > 0 ||
    (filters.nomosIds?.length ?? 0) > 0 ||
    (filters.dimosIds?.length ?? 0) > 0 ||
    (filters.cities?.length ?? 0) > 0 ||
    (filters.legalStatuses?.length ?? 0) > 0 ||
    (filters.kadCodes?.length ?? 0) > 0 ||
    (filters.trdpGroupIds?.length ?? 0) > 0 ||
    (filters.trdBusinessIds?.length ?? 0) > 0;

  const emailFields = filters.emailFields?.length ? filters.emailFields : undefined;

  if (hasFilter) {
    for (const c of filtered) {
      const emails = getEmailsForCustomer(c, emailFields);
      for (const email of emails) {
        if (seen.has(email.toLowerCase())) continue;
        seen.add(email.toLowerCase());
        list.push({ email, trdrId: c.id });
      }
    }
  }

  if (filters.manualTrdrIds?.length) {
    const manual = await prisma.tRDR.findMany({
      where: { id: { in: filters.manualTrdrIds } },
      select: { id: true, EMAIL: true, EMAILACC: true, CCCEMAILMAR: true },
    });
    for (const c of manual) {
      const emails = getEmailsForCustomer(c, emailFields);
      for (const email of emails) {
        if (seen.has(email.toLowerCase())) continue;
        seen.add(email.toLowerCase());
        list.push({ email, trdrId: c.id });
      }
    }
  }

  // Newsletter subscribers (site signups). Tagged with trdrId = "subscriber:<id>"
  // so downstream code can distinguish them from TRDR-sourced recipients.
  if (filters.allSubscribers || filters.subscriberIds?.length) {
    const subs = await prisma.newsletterSubscriber.findMany({
      where: filters.allSubscribers
        ? {}
        : { id: { in: filters.subscriberIds! } },
      select: { id: true, email: true },
    });
    // Honour the global unsubscribe list.
    const unsubs = await prisma.newsletterUnsubscribe.findMany({ select: { email: true } });
    const unsubSet = new Set(unsubs.map((u) => u.email.toLowerCase()));
    for (const s of subs) {
      const e = s.email.trim();
      if (!e) continue;
      const key = e.toLowerCase();
      if (seen.has(key) || unsubSet.has(key)) continue;
      seen.add(key);
      list.push({ email: e, trdrId: `subscriber:${s.id}` });
    }
  }

  return list;
}

/** Subscriber picker option for the wizard's Audience step. */
export type NewsletterSubscriberOption = {
  id: string;
  email: string;
  name: string | null;
  source: string | null;
  createdAt: string;
};

/** Lightweight count for the source-picker card. */
export async function getNewsletterSubscriberSummary(): Promise<{ total: number }> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return { total: 0 };
  const total = await prisma.newsletterSubscriber.count();
  return { total };
}

export async function searchNewsletterSubscribers(
  query: string,
  limit = 50
): Promise<NewsletterSubscriberOption[]> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return [];
  const q = query.trim();
  const subs = await prisma.newsletterSubscriber.findMany({
    where: q
      ? {
          OR: [
            { email: { contains: q } },
            { name: { contains: q } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 200),
    select: { id: true, email: true, name: true, source: true, createdAt: true },
  });
  return subs.map((s) => ({
    id: s.id,
    email: s.email,
    name: s.name,
    source: s.source,
    createdAt: s.createdAt.toISOString(),
  }));
}

export async function getNewsletterSubscribersByIds(
  ids: string[]
): Promise<NewsletterSubscriberOption[]> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN" || ids.length === 0) return [];
  const subs = await prisma.newsletterSubscriber.findMany({
    where: { id: { in: ids } },
    select: { id: true, email: true, name: true, source: true, createdAt: true },
  });
  return subs.map((s) => ({
    id: s.id,
    email: s.email,
    name: s.name,
    source: s.source,
    createdAt: s.createdAt.toISOString(),
  }));
}

/** Search customers (TRDR) by name, code, or email for newsletter recipient picker. */
export async function searchNewsletterCustomers(
  query: string,
  limit = 20
): Promise<{ id: string; name: string; code: string; email: string }[]> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return [];

  const q = (query ?? "").trim();
  if (!q) return [];

  const customers = await prisma.tRDR.findMany({
    where: {
      AND: [
        {
          OR: [
            { EMAIL: { not: null, notIn: [""] } },
            { EMAILACC: { not: null, notIn: [""] } },
            { CCCEMAILMAR: { not: null, notIn: [""] } },
          ],
        },
        {
          OR: [
            { NAME: { contains: q } },
            { CODE: { contains: q } },
            { EMAIL: { contains: q } },
            { EMAILACC: { contains: q } },
            { CCCEMAILMAR: { contains: q } },
          ],
        },
      ],
    },
    select: { id: true, NAME: true, CODE: true, EMAIL: true, EMAILACC: true, CCCEMAILMAR: true },
    take: limit,
  });

  return customers.map((c) => ({
    id: c.id,
    name: c.NAME ?? "",
    code: c.CODE ?? "",
    email: getEmailsForCustomer(c).join("; ") || "",
  }));
}

/** Fetch customers by IDs for display (e.g. badges when editing campaign). */
export async function getNewsletterCustomersByIds(
  ids: string[]
): Promise<{ id: string; name: string; code: string; email: string }[]> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN" || !ids.length) return [];

  const list = await prisma.tRDR.findMany({
    where: { id: { in: ids } },
    select: { id: true, NAME: true, CODE: true, EMAIL: true, EMAILACC: true, CCCEMAILMAR: true },
  });
  return list.map((c) => ({
    id: c.id,
    name: c.NAME ?? "",
    code: c.CODE ?? "",
    email: getEmailsForCustomer(c).join("; ") || "",
  }));
}

// ——— Filter options for UI ———

export type RegionOption = { id: string; nameEL: string; level: number; path: string; code: string; parentCode: string | null };
export type CityOption = { value: string };
export type LegalOption = { value: string };
export type KadOption = { value: string; label: string; description: string };
export type TrdpOption = { id: string; code: number; name: string | null };
export type TrdBusinessOption = { id: string; code: number; name: string | null };

export async function getNewsletterFilterOptions(): Promise<{
  regions: RegionOption[];
  nomoi: RegionOption[];
  dimoi: RegionOption[];
  cities: CityOption[];
  legalStatuses: LegalOption[];
  kadCodes: KadOption[];
  trdpGroups: TrdpOption[];
  trdBusinesses: TrdBusinessOption[];
}> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") {
    return {
      regions: [], nomoi: [], dimoi: [], cities: [], legalStatuses: [], kadCodes: [], trdpGroups: [], trdBusinesses: [],
    };
  }

  const [periferies, citiesRaw, legalRaw, kadsRaw, trdp, trdb] = await Promise.all([
    prisma.periferia.findMany({ orderBy: [{ level: "asc" }, { nameEL: "asc" }], select: { id: true, code: true, nameEL: true, level: true, parentCode: true } }),
    prisma.tRDR.findMany({ where: { CITY: { not: null, notIn: [""] } }, select: { CITY: true }, distinct: ["CITY"] }),
    prisma.tRDR.findMany({ where: { legalStatus: { not: null, notIn: [""] } }, select: { legalStatus: true }, distinct: ["legalStatus"] }),
    prisma.trdrKad.findMany({ select: { firm_act_code: true, firm_act_descr: true }, distinct: ["firm_act_code"] }),
    prisma.softOneTrdpGroup.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
    prisma.softOneTrdBusiness.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, name: true } }),
  ]);

  const byCode = new Map(periferies.map((p) => [p.code, p]));
  function pathFor(p: { nameEL: string; parentCode: string | null }): string {
    const parts: string[] = [p.nameEL];
    let current = p.parentCode ? byCode.get(p.parentCode) : null;
    while (current) {
      parts.unshift(current.nameEL);
      current = current.parentCode ? byCode.get(current.parentCode) ?? null : null;
    }
    return parts.join(" → ");
  }

  const toOpt = (p: typeof periferies[number]) => ({
    id: p.id, nameEL: p.nameEL, level: p.level, path: pathFor(p), code: p.code, parentCode: p.parentCode,
  });
  const regions = periferies.filter((p) => p.level === 3).map(toOpt);
  const nomoi = periferies.filter((p) => p.level === 4).map(toOpt);
  const dimoi = periferies.filter((p) => p.level === 5).map(toOpt);

  const cities = citiesRaw.map((c) => ({ value: c.CITY! })).filter((c) => c.value.trim());
  const legalStatuses = legalRaw.map((l) => ({ value: l.legalStatus! })).filter((l) => l.value.trim());
  // Enrich KAD codes with descriptions from the master Kad table (preferred),
  // falling back to the per-customer firm_act_descr.
  const allCodes = Array.from(new Set(kadsRaw.map((k) => k.firm_act_code)));
  const masterKads = await prisma.kad.findMany({
    where: { code: { in: allCodes } },
    select: { code: true, nameEL: true },
  });
  const descByCode = new Map<string, string>();
  for (const m of masterKads) if (m.nameEL) descByCode.set(m.code, m.nameEL);
  for (const k of kadsRaw) {
    if (!descByCode.has(k.firm_act_code) && k.firm_act_descr) {
      descByCode.set(k.firm_act_code, k.firm_act_descr);
    }
  }
  const kadCodes = kadsRaw
    .map((k) => {
      const description = descByCode.get(k.firm_act_code) ?? "";
      return {
        value: k.firm_act_code,
        description,
        label: description ? `${k.firm_act_code} — ${description}` : k.firm_act_code,
      };
    })
    .sort((a, b) => a.value.localeCompare(b.value));

  return {
    regions,
    nomoi,
    dimoi,
    cities,
    legalStatuses,
    kadCodes,
    trdpGroups: trdp.map((t) => ({ id: t.id, code: t.code, name: t.name })),
    trdBusinesses: trdb.map((t) => ({ id: t.id, code: t.code, name: t.name })),
  };
}

// ——— Templates ———

export async function getNewsletterTemplates() {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return [];
  return prisma.newsletterTemplate.findMany({ orderBy: { updatedAt: "desc" } });
}

export async function getNewsletterTemplate(id: string) {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return null;
  return prisma.newsletterTemplate.findUnique({ where: { id } });
}

export async function createNewsletterTemplate(data: { name: string; description?: string | null; content: NewsletterContent }) {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") throw new Error("Unauthorized");
  const content = data.content as object;
  const htmlCache = renderBlocksToHtml(data.content);
  const t = await prisma.newsletterTemplate.create({
    data: {
      name: data.name,
      description: data.description ?? null,
      content,
      htmlCache,
    },
  });
  revalidatePath(`${NEWSLETTER_PATH}/templates`);
  return t;
}

export async function updateNewsletterTemplate(id: string, data: { name?: string; description?: string | null; content?: NewsletterContent }) {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") throw new Error("Unauthorized");
  const update: { name?: string; description?: string | null; content?: object; htmlCache?: string } = {};
  if (data.name != null) update.name = data.name;
  if (data.description != null) update.description = data.description;
  if (data.content != null) {
    update.content = data.content as object;
    update.htmlCache = renderBlocksToHtml(data.content);
  }
  const t = await prisma.newsletterTemplate.update({ where: { id }, data: update });
  revalidatePath(`${NEWSLETTER_PATH}/templates`);
  return t;
}

export async function deleteNewsletterTemplate(id: string) {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") throw new Error("Unauthorized");
  await prisma.newsletterTemplate.delete({ where: { id } });
  revalidatePath(`${NEWSLETTER_PATH}/templates`);
}

/** List media library items (logos, images) for newsletter templates. Pass folderId to filter by folder, null for "Uncategorized", undefined for all. */
export async function getNewsletterMedia(folderId?: string | null) {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return [];
  try {
    const where: { folderId?: string | null } = {};
    if (folderId !== undefined) where.folderId = folderId;
    return await prisma.newsletterMedia.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 500,
    });
  } catch (err) {
    console.error("getNewsletterMedia:", err);
    return [];
  }
}

export type NewsletterMediaFolderItem = { id: string; name: string; createdAt: Date; _count: { media: number } };

/** List all media folders with media count. */
export async function getNewsletterMediaFolders(): Promise<NewsletterMediaFolderItem[]> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return [];
  const delegate = (prisma as unknown as { newsletterMediaFolder?: { findMany: (args: object) => Promise<unknown> } })
    .newsletterMediaFolder;
  if (!delegate) {
    console.warn("Prisma client missing newsletterMediaFolder – run: npx prisma generate");
    return [];
  }
  try {
    const rows = await delegate.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { media: true } } },
    });
    return rows as NewsletterMediaFolderItem[];
  } catch (err) {
    console.error("getNewsletterMediaFolders:", err);
    return [];
  }
}

/** Create a new media folder. */
export async function createNewsletterMediaFolder(name: string): Promise<{ id: string } | { error: string }> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return { error: "Unauthorized" };
  const trimmed = name.trim();
  if (!trimmed) return { error: "Folder name is required" };
  const delegate = (prisma as { newsletterMediaFolder?: { create: (args: object) => Promise<{ id: string }> } })
    .newsletterMediaFolder;
  if (!delegate) return { error: "Database not ready. Run: npx prisma generate, then restart the server." };
  try {
    const folder = await delegate.create({ data: { name: trimmed } });
    revalidatePath("/admin/newsletter/media");
    return { id: folder.id };
  } catch (err) {
    console.error("createNewsletterMediaFolder:", err);
    return { error: err instanceof Error ? err.message : "Failed to create folder" };
  }
}

/** Rename a media folder. */
export async function updateNewsletterMediaFolder(id: string, name: string): Promise<{ error?: string }> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return { error: "Unauthorized" };
  const trimmed = name.trim();
  if (!trimmed) return { error: "Folder name is required" };
  const delegate = (prisma as { newsletterMediaFolder?: { update: (args: object) => Promise<unknown> } })
    .newsletterMediaFolder;
  if (!delegate) return { error: "Database not ready. Run: npx prisma generate, then restart the server." };
  try {
    await delegate.update({ where: { id }, data: { name: trimmed } });
    revalidatePath("/admin/newsletter/media");
    return {};
  } catch (err) {
    console.error("updateNewsletterMediaFolder:", err);
    return { error: err instanceof Error ? err.message : "Failed to update folder" };
  }
}

/** Delete a media folder (media inside become uncategorized). */
export async function deleteNewsletterMediaFolder(id: string): Promise<{ error?: string }> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return { error: "Unauthorized" };
  const delegate = (prisma as { newsletterMediaFolder?: { delete: (args: object) => Promise<unknown> } })
    .newsletterMediaFolder;
  if (!delegate) return { error: "Database not ready. Run: npx prisma generate, then restart the server." };
  try {
    await delegate.delete({ where: { id } });
    revalidatePath("/admin/newsletter/media");
    return {};
  } catch (err) {
    console.error("deleteNewsletterMediaFolder:", err);
    return { error: err instanceof Error ? err.message : "Failed to delete folder" };
  }
}

/** Move media item to a folder (folderId null = uncategorized). */
export async function setNewsletterMediaFolder(mediaId: string, folderId: string | null): Promise<{ error?: string }> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return { error: "Unauthorized" };
  try {
    await prisma.newsletterMedia.update({
      where: { id: mediaId },
      data: { folderId },
    });
    revalidatePath("/admin/newsletter/media");
    return {};
  } catch (err) {
    console.error("setNewsletterMediaFolder:", err);
    return { error: err instanceof Error ? err.message : "Failed to move media" };
  }
}

// ——— Campaigns ———

/** Prisma error for "column does not exist" — happens when the DB hasn't been migrated yet. */
function isMissingColumnError(e: unknown): boolean {
  return !!e && typeof e === "object" && (e as { code?: string }).code === "P2022";
}

/** A campaign stuck on "sending" longer than this is treated as a dead run (recoverable / clearable). */
const STALE_SENDING_MS = 5 * 60 * 1000;

/** Stable campaign columns that exist on every deployed schema (excludes lastError/sentCount/failedCount). */
const CAMPAIGN_STABLE_SELECT = {
  id: true,
  name: true,
  subject: true,
  status: true,
  sentAt: true,
  filters: true,
  templateId: true,
  baseTemplateId: true,
  baseTemplatePatches: true,
  senderProfileId: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function getNewsletterCampaigns() {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return [];
  // Self-heal campaigns stuck on "sending" from a crashed/timed-out run, so the UI loader clears.
  await prisma.newsletterCampaign
    .updateMany({
      where: { status: "sending", updatedAt: { lt: new Date(Date.now() - STALE_SENDING_MS) } },
      data: { status: "failed" },
    })
    .catch(() => {});
  let campaigns;
  try {
    campaigns = await prisma.newsletterCampaign.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        _count: { select: { recipients: true } },
        template: { select: { name: true } },
      },
    });
  } catch (e) {
    if (!isMissingColumnError(e)) throw e;
    // DB not yet migrated (missing lastError/sentCount/failedCount) — degrade gracefully.
    campaigns = await prisma.newsletterCampaign.findMany({
      orderBy: { updatedAt: "desc" },
      select: {
        ...CAMPAIGN_STABLE_SELECT,
        _count: { select: { recipients: true } },
        template: { select: { name: true } },
      },
    });
  }
  if (campaigns.length === 0) return [];
  const rows = await prisma.$queryRaw<{ campaignId: string; companyCount: bigint }[]>`
    SELECT campaignId, COUNT(DISTINCT trdrId) as companyCount
    FROM NewsletterCampaignRecipient
    WHERE trdrId IS NOT NULL AND trdrId != ''
    GROUP BY campaignId
  `;
  const companyByCampaign = new Map(rows.map((r) => [r.campaignId, Number(r.companyCount)]));
  return campaigns.map((c) => ({
    ...c,
    companyCount: companyByCampaign.get(c.id) ?? 0,
  }));
}

export async function getNewsletterCampaign(id: string) {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return null;
  try {
    return await prisma.newsletterCampaign.findUnique({
      where: { id },
      include: {
        template: true,
        recipients: true,
      },
    });
  } catch (e) {
    if (!isMissingColumnError(e)) throw e;
    // DB not yet migrated — return without the new columns so the stats view still works.
    return prisma.newsletterCampaign.findUnique({
      where: { id },
      select: {
        ...CAMPAIGN_STABLE_SELECT,
        template: true,
        recipients: true,
      },
    });
  }
}

export type CampaignPerson = {
  id: string;
  email: string;
  name: string | null;
  state: "clicked" | "opened" | "delivered" | "failed" | "sent" | "pending" | "unsubscribed";
  deliveredAt: Date | null;
  openedAt: Date | null;
  clickedAt: Date | null;
  error: string | null;
};

export type CampaignStats = {
  totals: {
    recipients: number;
    sent: number; // accepted by Mailgun
    failed: number;
    pending: number;
    unsubscribed: number;
    delivered: number;
    opened: number; // unique recipients who opened
    clicked: number; // unique recipients who clicked
    complained: number;
  };
  deliveryRate: number; // delivered / sent
  openRate: number; // opened / delivered
  clickRate: number; // clicked / delivered
  timeline: { t: string; opened: number; clicked: number }[]; // first open and first click of each recipient
  people: CampaignPerson[];
  mailgunError?: string;
};

/**
 * Who received, opened and clicked. New events are pulled from Mailgun and stored on the recipients,
 * because Mailgun keeps its log only for a few days.
 * shortcut: events reach us only when someone opens the stats, add a Mailgun webhook if campaigns go unwatched for days.
 */
export async function getCampaignMailgunStats(campaignId: string): Promise<CampaignStats | null> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return null;

  const campaign = await prisma.newsletterCampaign.findUnique({
    where: { id: campaignId },
    select: {
      id: true, sentAt: true, createdAt: true,
      recipients: { select: { id: true, email: true, trdrId: true, status: true, error: true, mailgunId: true, deliveredAt: true, openedAt: true, clickedAt: true } },
    },
  });
  if (!campaign) return null;

  const recs = campaign.recipients;
  // Incremental: events come ascending, so start after the newest stored one. A big campaign's
  // backlog is picked up ~20 pages per view instead of blocking (and 504ing) on all 60 at once.
  const lastSeen = Math.max(0, ...recs.flatMap((r) => [r.deliveredAt, r.openedAt, r.clickedAt].filter((d): d is Date => Boolean(d)).map((d) => d.getTime())));
  const ev = await fetchCampaignDeliveryEvents({
    beginEpoch: lastSeen ? Math.floor(lastSeen / 1000) - 1800 : Math.floor(campaign.createdAt.getTime() / 1000) - 3600,
    recipients: new Set(recs.map((r) => r.email.toLowerCase())),
    tag: `campaign-${campaignId}`,
    maxPages: 20,
    deadlineMs: Date.now() + 15_000,
  });
  const progress = ev.ok ? mailProgress(ev.items, (it) => it.recipient?.toLowerCase()) : new Map<string, MailProgress>();

  const changes = [];
  for (const r of recs) {
    const fresh = progress.get(r.email.toLowerCase());
    if (!fresh) continue;
    const data: Prisma.NewsletterCampaignRecipientUpdateInput = {};
    for (const key of ["deliveredAt", "openedAt", "clickedAt"] as const) if (!r[key] && fresh[key]) data[key] = r[key] = fresh[key];
    // "pending" means re-queued for retry: an old bounce event must not knock it out of the queue.
    if (fresh.bounce && !r.deliveredAt && r.status !== "failed" && r.status !== "pending") { data.status = r.status = "failed"; data.error = r.error = fresh.bounce; }
    if (Object.keys(data).length) changes.push(prisma.newsletterCampaignRecipient.update({ where: { id: r.id }, data }));
  }
  for (let i = 0; i < changes.length; i += 100) await prisma.$transaction(changes.slice(i, i + 100));

  const trdrIds = [...new Set(recs.map((r) => r.trdrId).filter((id): id is string => Boolean(id)))];
  const companies = trdrIds.length ? await prisma.tRDR.findMany({ where: { id: { in: trdrIds } }, select: { id: true, NAME: true } }) : [];
  // Site signups are stored as "subscriber:<id>".
  const subscriberIds = trdrIds.filter((id) => id.startsWith("subscriber:")).map((id) => id.slice(11));
  const subscribers = subscriberIds.length ? await prisma.newsletterSubscriber.findMany({ where: { id: { in: subscriberIds } }, select: { id: true, name: true } }) : [];
  const names = new Map<string, string | null>([...companies.map((c) => [c.id, c.NAME] as const), ...subscribers.map((x) => [`subscriber:${x.id}`, x.name] as const)]);

  const people = recs.map((r): CampaignPerson => ({
    id: r.id, email: r.email, name: (r.trdrId && names.get(r.trdrId)) || null,
    state: r.status === "pending" || r.status === "unsubscribed" ? r.status
      : r.clickedAt ? "clicked" : r.openedAt ? "opened" : r.deliveredAt ? "delivered" : r.status === "failed" ? "failed" : "sent",
    deliveredAt: r.deliveredAt, openedAt: r.openedAt, clickedAt: r.clickedAt, error: r.error,
  }));
  const count = (test: (r: (typeof recs)[number]) => unknown) => recs.filter(test).length;
  const totals = {
    recipients: recs.length,
    sent: count((r) => r.mailgunId || ["sent", "opened", "clicked"].includes(r.status)),
    failed: people.filter((r) => r.state === "failed").length,
    pending: count((r) => r.status === "pending"),
    unsubscribed: count((r) => r.status === "unsubscribed"),
    delivered: count((r) => r.deliveredAt),
    opened: count((r) => r.openedAt),
    clicked: count((r) => r.clickedAt),
    complained: [...progress.values()].filter((r) => r.complained).length,
  };

  const hours = new Map<string, { opened: number; clicked: number }>();
  for (const r of recs) for (const [key, at] of [["opened", r.openedAt], ["clicked", r.clickedAt]] as const) {
    if (!at) continue;
    const t = `${at.toISOString().slice(0, 13)}:00`;
    const bucket = hours.get(t) ?? { opened: 0, clicked: 0 };
    bucket[key]++;
    hours.set(t, bucket);
  }

  const percent = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
  return {
    totals,
    deliveryRate: percent(totals.delivered, totals.sent),
    openRate: percent(totals.opened, totals.delivered),
    clickRate: percent(totals.clicked, totals.delivered),
    timeline: [...hours.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([t, v]) => ({ t, ...v })),
    people,
    ...(ev.ok ? {} : { mailgunError: ev.error }),
  };
}

export async function createNewsletterCampaign(data: {
  name: string;
  subject: string;
  templateId?: string | null;
  baseTemplateId?: string | null;
  baseTemplatePatches?: Record<string, string> | null;
  senderProfileId?: string | null;
  filters?: NewsletterFilters | null;
}) {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") throw new Error("Unauthorized");
  const c = await prisma.newsletterCampaign.create({
    data: {
      name: data.name,
      subject: data.subject,
      templateId: data.templateId ?? null,
      baseTemplateId: data.baseTemplateId ?? null,
      baseTemplatePatches: (data.baseTemplatePatches && Object.keys(data.baseTemplatePatches).length > 0)
        ? data.baseTemplatePatches as object
        : undefined,
      senderProfileId: data.senderProfileId ?? null,
      filters: (data.filters ?? {}) as object,
    },
  });
  revalidatePath(`${NEWSLETTER_PATH}/campaigns`);
  return c;
}

export async function updateNewsletterCampaign(
  id: string,
  data: { name?: string; subject?: string; templateId?: string | null; baseTemplateId?: string | null; filters?: NewsletterFilters | null }
) {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") throw new Error("Unauthorized");
  const update: { name?: string; subject?: string; templateId?: string | null; baseTemplateId?: string | null; filters?: object } = {};
  if (data.name != null) update.name = data.name;
  if (data.subject != null) update.subject = data.subject;
  if (data.templateId !== undefined) update.templateId = data.templateId;
  if (data.baseTemplateId !== undefined) update.baseTemplateId = data.baseTemplateId;
  if (data.filters != null) update.filters = data.filters as object;
  const c = await prisma.newsletterCampaign.update({ where: { id }, data: update });
  revalidatePath(`${NEWSLETTER_PATH}/campaigns`);
  return c;
}

/** Build recipients from campaign filters and save to NewsletterCampaignRecipient (pending). */
export async function buildCampaignRecipients(campaignId: string): Promise<{ count: number; error?: string }> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return { count: 0, error: "Unauthorized" };

  const campaign = await prisma.newsletterCampaign.findUnique({ where: { id: campaignId } });
  if (!campaign) return { count: 0, error: "Campaign not found" };

  const filters = (campaign.filters ?? {}) as NewsletterFilters;
  const list = await buildRecipientList(filters);

  // Track seen emails from regular recipients
  const seen = new Set(list.map((r) => r.email.toLowerCase()));

  // Add directEmails (e.g. from Excel upload) that aren't already in the list
  const directRows: { campaignId: string; email: string; trdrId: null; status: string }[] = [];
  if (filters.directEmails?.length) {
    for (const raw of filters.directEmails) {
      for (const parsed of parseEmailList(raw)) {
        const email = parsed.toLowerCase();
        if (seen.has(email)) continue;
        seen.add(email);
        directRows.push({ campaignId, email, trdrId: null, status: "pending" });
      }
    }
  }

  await prisma.newsletterCampaignRecipient.deleteMany({ where: { campaignId } });
  if (list.length > 0) {
    await prisma.newsletterCampaignRecipient.createMany({
      data: list.map((r) => ({
        campaignId,
        email: r.email,
        trdrId: r.trdrId,
        status: "pending",
      })),
    });
  }
  if (directRows.length > 0) {
    await prisma.newsletterCampaignRecipient.createMany({ data: directRows });
  }

  const total = list.length + directRows.length;
  revalidatePath(`${NEWSLETTER_PATH}/campaigns`);
  return { count: total };
}

/** Send a test/preview email for a campaign to a single address. Uses template HTML + subject from params. */
export async function sendNewsletterTestEmail(params: {
  templateId?: string | null;
  /** Pre-rendered HTML from inline (wizard-designed) content — bypasses template lookup. */
  inlineHtml?: string | null;
  baseTemplateId?: string | null;
  baseTemplatePatches?: Record<string, string> | null;
  senderProfileId?: string | null;
  subject: string;
  to: string;
}): Promise<{ success: boolean; error?: string }> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") {
    return { success: false, error: "Unauthorized" };
  }
  const to = params.to?.trim();
  if (!to) return { success: false, error: "Email address is required" };
  const subject = params.subject?.trim() || "Newsletter preview";

  let dynamicHtml = params.inlineHtml ?? "<p>No template selected.</p>";
  if (!params.inlineHtml && params.templateId) {
    const template = await prisma.newsletterTemplate.findUnique({
      where: { id: params.templateId },
    });
    if (template?.htmlCache) dynamicHtml = template.htmlCache;
    else if (template?.content) {
      const content = template.content as NewsletterContent;
      dynamicHtml = renderBlocksToHtml(content);
    }
  }

  let html = dynamicHtml;

  // Load sender profile if provided
  const senderProfile = params.senderProfileId
    ? await prisma.newsletterSenderProfile.findUnique({ where: { id: params.senderProfileId } })
    : null;

  const spFields: Record<string, string> = {};
  if (senderProfile) {
    if (senderProfile.logoUrl)          spFields.logoUrl          = senderProfile.logoUrl;
    if (senderProfile.tagline)          spFields.tagline          = senderProfile.tagline;
    if (senderProfile.facebookUrl)      spFields.facebookUrl      = senderProfile.facebookUrl;
    if (senderProfile.instagramUrl)     spFields.instagramUrl     = senderProfile.instagramUrl;
    if (senderProfile.linkedinUrl)      spFields.linkedinUrl      = senderProfile.linkedinUrl;
    if (senderProfile.xUrl)             spFields.xUrl             = senderProfile.xUrl;
    if (senderProfile.addressLine)      spFields.addressLine      = senderProfile.addressLine;
    if (senderProfile.phone)            spFields.phone            = senderProfile.phone;
    if (senderProfile.contactEmail)     spFields.contactEmail     = senderProfile.contactEmail;
    if (senderProfile.privacyPolicyUrl) spFields.privacyPolicyUrl = senderProfile.privacyPolicyUrl;
    if (senderProfile.termsUrl)         spFields.termsUrl         = senderProfile.termsUrl;
    // unsubscribeUrl is NOT set here — filled per-recipient below
    if (senderProfile.senderName)       spFields.companyName      = senderProfile.senderName;
  }

  // Merge into base template if provided
  if (params.baseTemplateId) {
    const [baseTemplate, baseSettings] = await Promise.all([
      prisma.newsletterBaseTemplate.findUnique({ where: { id: params.baseTemplateId } }),
      prisma.newsletterBaseSettings.findUnique({ where: { id: "default" } }),
    ]);
    if (baseTemplate?.htmlDocument) {
      const globalFields = (baseSettings?.fields as Record<string, string> | null) ?? {};
      const templateOverrides = (baseTemplate.fieldOverrides as Record<string, string> | null) ?? {};
      const campaignPatches = params.baseTemplatePatches ?? {};
      const mergedFields = { ...globalFields, ...templateOverrides, ...spFields, ...campaignPatches };
      const withFields = applyBaseTemplateFields(baseTemplate.htmlDocument, mergedFields);
      html = mergeBaseTemplateWithDynamicContent(withFields, dynamicHtml);
    }
  }

  // Apply per-recipient unsubscribe URL for the test recipient
  const siteUrl = getSiteUrl();
  const token = Buffer.from(to).toString("base64url");
  const recipientHtml = html.replace(
    /\{\{unsubscribe_url\}\}/g,
    `${siteUrl}/newsletter/unsubscribe?t=${token}`
  );

  const result = await sendMailgun({
    to, subject, html: recipientHtml,
    ...(senderProfile?.senderEmail ? { from: senderProfile.senderEmail } : {}),
    ...(senderProfile?.senderName  ? { fromName: senderProfile.senderName } : {}),
  });
  if (result.success) return { success: true };
  return { success: false, error: (result as { error: string }).error };
}

export type SendCampaignResult = { success: boolean; sent: number; failed: number; errors: string[] };

export type NewsletterWizardTemplate = {
  id: string
  name: string
  description: string | null
  content: any
  updatedAt: string
}

export type NewsletterWizardBaseTemplate = {
  id: string
  name: string
  description: string | null
  htmlDocument: string | null
  fieldOverrides: any
  updatedAt: string
}

export type NewsletterWizardBaseSettings = Record<string, string>

export type NewsletterWizardEuProgram = {
  id: string
  nameEL: string
  kadCodes: string[]
}

export type NewsletterWizardSenderProfile = {
  id: string
  presenceId: string
  presenceName: string
  presenceLogo: string | null
  senderName: string
  senderEmail: string
  logoUrl: string
  tagline: string
  facebookUrl: string
  instagramUrl: string
  linkedinUrl: string
  xUrl: string
  addressLine: string
  phone: string
  contactEmail: string
  privacyPolicyUrl: string
  termsUrl: string
  unsubscribeUrl: string
}

/** Stop/reset a campaign that is stuck on "sending" so it can be retried. Sent recipients stay "sent". */
export async function resetNewsletterCampaign(campaignId: string): Promise<{ success: boolean; error?: string }> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") return { success: false, error: "Unauthorized" };
  try {
    await prisma.newsletterCampaign.update({
      where: { id: campaignId },
      data: { status: "draft" },
    });
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "Reset failed" };
  }
  revalidatePath(`${NEWSLETTER_PATH}/campaigns`);
  return { success: true };
}

/** Send campaign emails via Mailgun. Uses template HTML or fallback text. */
export async function sendNewsletterCampaign(campaignId: string): Promise<SendCampaignResult> {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") {
    return { success: false, sent: 0, failed: 0, errors: ["Unauthorized"] };
  }

  const campaign = await prisma.newsletterCampaign.findUnique({
    where: { id: campaignId },
    include: { template: true, baseTemplate: true, senderProfile: true, recipients: true },
  });
  if (!campaign) return { success: false, sent: 0, failed: 0, errors: ["Campaign not found"] };

  // Guard against a second send starting while one is in progress (double-click / page refresh).
  // updatedAt is set when status flips to "sending"; if it's recent, a run is still active.
  if (campaign.status === "sending") {
    const ageMs = Date.now() - new Date(campaign.updatedAt).getTime();
    if (ageMs < STALE_SENDING_MS) {
      return {
        success: false,
        sent: 0,
        failed: 0,
        errors: ["Η αποστολή βρίσκεται ήδη σε εξέλιξη — περιμένετε να ολοκληρωθεί."],
      };
    }
    // Older than the stale window → the previous run likely died; allow a retry (only "pending" recipients are sent).
  }

  const pending = campaign.recipients.filter((r) => r.status === "pending");
  if (pending.length === 0) {
    return { success: true, sent: 0, failed: 0, errors: [] };
  }

  // Build dynamic (content) HTML from the content template
  let dynamicHtml = campaign.template?.htmlCache ?? "";
  if (!dynamicHtml && campaign.template?.content) {
    dynamicHtml = renderBlocksToHtml(campaign.template.content as NewsletterContent);
  }
  if (!dynamicHtml) dynamicHtml = "<p>No content.</p>";

  // Build sender profile fields (overrides global defaults + template patches)
  // Note: unsubscribeUrl is intentionally excluded here — it is filled per-recipient in the send loop.
  const sp = campaign.senderProfile;
  const senderFields: Record<string, string> = {};
  if (sp) {
    if (sp.logoUrl)         senderFields.logoUrl         = sp.logoUrl;
    if (sp.tagline)         senderFields.tagline         = sp.tagline;
    if (sp.facebookUrl)     senderFields.facebookUrl     = sp.facebookUrl;
    if (sp.instagramUrl)    senderFields.instagramUrl    = sp.instagramUrl;
    if (sp.linkedinUrl)     senderFields.linkedinUrl     = sp.linkedinUrl;
    if (sp.xUrl)            senderFields.xUrl            = sp.xUrl;
    if (sp.addressLine)     senderFields.addressLine     = sp.addressLine;
    if (sp.phone)           senderFields.phone           = sp.phone;
    if (sp.contactEmail)    senderFields.contactEmail    = sp.contactEmail;
    if (sp.privacyPolicyUrl) senderFields.privacyPolicyUrl = sp.privacyPolicyUrl;
    if (sp.termsUrl)        senderFields.termsUrl        = sp.termsUrl;
    // unsubscribeUrl is NOT set here — filled per-recipient below
    if (sp.senderName)      senderFields.companyName     = sp.senderName;
  }

  // Merge into base template if one is assigned
  let html = dynamicHtml;
  if (campaign.baseTemplate?.htmlDocument) {
    const baseSettings = await prisma.newsletterBaseSettings.findUnique({ where: { id: "default" } });
    const globalFields = (baseSettings?.fields as Record<string, string> | null) ?? {};
    const templateOverrides = (campaign.baseTemplate.fieldOverrides as Record<string, string> | null) ?? {};
    const campaignPatches = (campaign.baseTemplatePatches as Record<string, string> | null) ?? {};
    // Priority: global < template overrides < sender profile < campaign patches
    const mergedFields = { ...globalFields, ...templateOverrides, ...senderFields, ...campaignPatches };
    const withFields = applyBaseTemplateFields(campaign.baseTemplate.htmlDocument, mergedFields);
    html = mergeBaseTemplateWithDynamicContent(withFields, dynamicHtml);
  }

  // Load unsubscribed emails to skip
  const unsubscribed = await prisma.newsletterUnsubscribe.findMany({ select: { email: true } });
  const unsubSet = new Set(unsubscribed.map((u) => u.email.toLowerCase()));

  const siteUrl = getSiteUrl();

  await prisma.newsletterCampaign.update({
    where: { id: campaignId },
    data: { status: "sending" },
  });

  let sent = 0;
  let failed = 0;
  const errors: string[] = [];
  const errorCounts = new Map<string, number>(); // distinct error message -> count

  // Send a single recipient and persist its outcome.
  const sendOne = async (rec: (typeof pending)[number]) => {
    // Skip unsubscribed recipients
    if (unsubSet.has(rec.email.toLowerCase())) {
      await prisma.newsletterCampaignRecipient.update({
        where: { id: rec.id },
        data: { status: "unsubscribed" },
      });
      return;
    }

    // Build per-recipient unsubscribe URL
    const token = Buffer.from(rec.email).toString("base64url");
    const recipientHtml = countClicks(html, siteUrl, rec.id).replace(
      /\{\{unsubscribe_url\}\}/g,
      `${siteUrl}/newsletter/unsubscribe?t=${token}`
    );

    const result = await sendMailgun({
      to: rec.email,
      subject: campaign.subject,
      html: recipientHtml,
      tags: [`campaign-${campaignId}`],
      trackOpens: true,
      ...(sp?.senderEmail ? { from: sp.senderEmail } : {}),
      ...(sp?.senderName  ? { fromName: sp.senderName } : {}),
    });
    if (result.success) {
      sent++;
      await prisma.newsletterCampaignRecipient.update({
        where: { id: rec.id },
        data: { status: "sent", mailgunId: (result as { id?: string }).id ?? null },
      });
    } else {
      failed++;
      const msg = (result as { error: string }).error;
      errors.push(`${rec.email}: ${msg}`);
      errorCounts.set(msg, (errorCounts.get(msg) ?? 0) + 1);
      await prisma.newsletterCampaignRecipient.update({
        where: { id: rec.id },
        data: { status: "failed", error: msg },
      });
    }
  };

  // Finalize the campaign status — runs even if the loop throws, so it never stays stuck on "sending".
  const finalize = async () => {
    const terminalStatus = sent === 0 && failed > 0 ? "failed" : "sent";
    const lastError =
      errorCounts.size > 0
        ? [...errorCounts.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([msg, n]) => `${msg} (×${n})`)
            .join("; ")
            .slice(0, 2000)
        : null;
    try {
      await prisma.newsletterCampaign.update({
        where: { id: campaignId },
        data: { status: terminalStatus, sentAt: new Date(), lastError, sentCount: sent, failedCount: failed },
      });
    } catch (e) {
      if (!isMissingColumnError(e)) throw e;
      // DB not yet migrated — still record status/sentAt (per-recipient errors are already saved).
      await prisma.newsletterCampaign.update({
        where: { id: campaignId },
        data: { status: terminalStatus, sentAt: new Date() },
      });
    }
  };

  // Send in concurrency-limited batches (much faster than one-at-a-time, no artificial delay).
  const CONCURRENCY = 10;
  try {
    for (let i = 0; i < pending.length; i += CONCURRENCY) {
      await Promise.all(pending.slice(i, i + CONCURRENCY).map(sendOne));
    }
  } finally {
    await finalize();
  }

  revalidatePath(`${NEWSLETTER_PATH}/campaigns`);
  return { success: failed === 0, sent, failed, errors: errors.slice(0, 20) };
}

export async function getNewsletterWizardData() {
  const session = await auth()
  if (!session || session.user?.role !== "ADMIN") throw new Error("Unauthorized")

  const [templates, baseTemplates, baseSettings, euPrograms, senderProfiles, subscriberCount] = await Promise.all([
    prisma.newsletterTemplate.findMany({
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, description: true, content: true, updatedAt: true },
    }),
    prisma.newsletterBaseTemplate.findMany({
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, description: true, htmlDocument: true, fieldOverrides: true, updatedAt: true },
    }),
    prisma.newsletterBaseSettings.findUnique({ where: { id: "default" } }),
    prisma.euProgram.findMany({
      orderBy: { nameEL: "asc" },
      select: {
        id: true,
        nameEL: true,
        kads: { select: { kad: { select: { code: true } } } },
      },
    }),
    prisma.newsletterSenderProfile.findMany({
      orderBy: { presence: { nameEL: "asc" } },
      include: { presence: { select: { nameEL: true, logo: true } } },
    }),
    prisma.newsletterSubscriber.count(),
  ])

  return JSON.parse(JSON.stringify({
    templates,
    baseTemplates,
    baseSettings: (baseSettings?.fields as Record<string, string>) ?? {},
    euPrograms: euPrograms.map((p) => ({
      id: p.id,
      nameEL: p.nameEL,
      kadCodes: p.kads.map((k) => k.kad.code),
    })),
    senderProfiles: senderProfiles.map((p) => ({
      id: p.id,
      presenceId: p.presenceId,
      presenceName: p.presence.nameEL,
      presenceLogo: p.presence.logo,
      senderName: p.senderName ?? "",
      senderEmail: p.senderEmail ?? "",
      logoUrl: p.logoUrl ?? "",
      tagline: p.tagline ?? "",
      facebookUrl: p.facebookUrl ?? "",
      instagramUrl: p.instagramUrl ?? "",
      linkedinUrl: p.linkedinUrl ?? "",
      xUrl: p.xUrl ?? "",
      addressLine: p.addressLine ?? "",
      phone: p.phone ?? "",
      contactEmail: p.contactEmail ?? "",
      privacyPolicyUrl: p.privacyPolicyUrl ?? "",
      termsUrl: p.termsUrl ?? "",
      unsubscribeUrl: p.unsubscribeUrl ?? "",
    })),
    subscriberCount,
  }))
}

export async function estimateNewsletterRecipients(
  filters: NewsletterFilters
): Promise<{ count: number }> {
  const session = await auth()
  if (!session || session.user?.role !== "ADMIN") return { count: 0 }

  const list = await buildRecipientList(filters)
  const directEmails = filters.directEmails ?? []
  const directSet = new Set(directEmails.map((e) => e.toLowerCase()))
  for (const r of list) directSet.add(r.email.toLowerCase())

  return { count: directSet.size }
}

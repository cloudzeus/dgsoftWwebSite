/**
 * Mailgun Analytics / Reporting (REST v3).
 * Uses MAILGUN_API_KEY, MAILGUN_DOMAIN, MAILGUN_ENDPOINT (default EU).
 *
 * Docs: Stats — GET /v3/{domain}/stats/total
 *       Events — GET /v3/{domain}/events
 */

function getConfig() {
  const apiKey = process.env.MAILGUN_API_KEY?.trim();
  const domain = process.env.MAILGUN_DOMAIN?.trim();
  const endpoint = (process.env.MAILGUN_ENDPOINT ?? "https://api.eu.mailgun.net").replace(/\/$/, "");
  return { apiKey, domain, endpoint };
}

function basicAuthHeader(apiKey: string): string {
  return `Basic ${Buffer.from(`api:${apiKey}`).toString("base64")}`;
}

async function mailgunGet<T>(path: string, searchParams: URLSearchParams): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const { apiKey, domain, endpoint } = getConfig();
  if (!apiKey) return { ok: false, status: 500, error: "MAILGUN_API_KEY is not set" };
  if (!domain) return { ok: false, status: 500, error: "MAILGUN_DOMAIN is not set" };

  const url = `${endpoint}${path.startsWith("/") ? path : `/${path}`}?${searchParams.toString()}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: basicAuthHeader(apiKey),
      Accept: "application/json",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res) return { ok: false, status: 504, error: "Το Mailgun δεν απάντησε" };

  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    return { ok: false, status: res.status, error: text.slice(0, 400) || res.statusText };
  }

  if (!res.ok) {
    const msg =
      typeof (data as { message?: string })?.message === "string"
        ? (data as { message: string }).message
        : typeof (data as { error?: string })?.error === "string"
          ? (data as { error: string }).error
          : text.slice(0, 300) || res.statusText;
    return { ok: false, status: res.status, error: msg };
  }

  return { ok: true, data: data as T };
}

/** Mailgun stats/total bucket (structure varies slightly by event). */
export type MailgunStatsBucket = {
  time: string;
  accepted?: { incoming?: number; outgoing?: number };
  delivered?: { smtp?: number; http?: number; total?: number };
  failed?: Record<string, unknown>;
  opened?: { total?: number } | number;
  clicked?: { total?: number } | number;
  unsubscribed?: { total?: number } | number;
  complained?: { total?: number } | number;
  stored?: { total?: number } | number;
};

export type MailgunStatsTotalResponse = {
  stats?: MailgunStatsBucket[];
  end?: string;
  resolution?: string;
  start?: string;
};

const STAT_EVENTS = ["accepted", "delivered", "failed", "opened", "clicked", "unsubscribed", "complained"] as const;

export type MailgunStatsTotalParams = {
  /** e.g. 24h, 48h, 7d, 1m, 3m — Mailgun duration string */
  duration: string;
  /** hour | day | month */
  resolution?: "hour" | "day" | "month";
};

export async function fetchMailgunStatsTotal(params: MailgunStatsTotalParams): Promise<
  { ok: true; body: MailgunStatsTotalResponse } | { ok: false; error: string }
> {
  const { domain } = getConfig();
  if (!domain) return { ok: false, error: "MAILGUN_DOMAIN is not set" };

  const search = new URLSearchParams();
  search.set("duration", params.duration);
  if (params.resolution) search.set("resolution", params.resolution);
  for (const e of STAT_EVENTS) {
    search.append("event", e);
  }

  const path = `/v3/${encodeURIComponent(domain)}/stats/total`;
  const res = await mailgunGet<MailgunStatsTotalResponse>(path, search);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, body: res.data };
}

export type MailgunEventItem = {
  event?: string;
  id?: string;
  timestamp?: number;
  message?: {
    headers?: { subject?: string; to?: string; from?: string; "message-id"?: string };
  };
  recipient?: string;
  severity?: string;
  reason?: string;
  "delivery-status"?: { message?: string; description?: string };
};

export type MailgunEventsResponse = {
  items?: MailgunEventItem[];
  paging?: { next?: string; previous?: string };
};

export async function fetchMailgunEvents(options: {
  limit?: number;
  /** Unix epoch seconds */
  begin?: number;
  ascending?: "yes" | "no";
}): Promise<{ ok: true; body: MailgunEventsResponse } | { ok: false; error: string }> {
  const { domain } = getConfig();
  if (!domain) return { ok: false, error: "MAILGUN_DOMAIN is not set" };

  const search = new URLSearchParams();
  search.set("limit", String(Math.min(options.limit ?? 50, 300)));
  if (options.begin != null) search.set("begin", String(options.begin));
  search.set("ascending", options.ascending ?? "no");

  const path = `/v3/${encodeURIComponent(domain)}/events`;
  const res = await mailgunGet<MailgunEventsResponse>(path, search);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, body: res.data };
}

/** Follow an events paging.next URL; refuses URLs outside the configured Mailgun endpoint. */
export async function fetchMailgunEventsPage(nextUrl: string): Promise<{ ok: true; body: MailgunEventsResponse } | { ok: false; error: string }> {
  const { endpoint } = getConfig();
  if (!nextUrl.startsWith(`${endpoint}/`)) return { ok: false, error: "Μη έγκυρος σύνδεσμος σελίδας" };
  const res = await mailgunGetAbsolute<MailgunEventsResponse>(nextUrl);
  return res.ok ? { ok: true, body: res.data } : res;
}

/** Follow a Mailgun paging.next URL (already absolute) with auth. */
async function mailgunGetAbsolute<T>(fullUrl: string): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const { apiKey } = getConfig();
  if (!apiKey) return { ok: false, error: "MAILGUN_API_KEY is not set" };
  const res = await fetch(fullUrl, {
    method: "GET",
    headers: { Authorization: basicAuthHeader(apiKey), Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res) return { ok: false, error: "Το Mailgun δεν απάντησε" };
  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    return { ok: false, error: text.slice(0, 300) || res.statusText };
  }
  if (!res.ok) return { ok: false, error: text.slice(0, 300) || res.statusText };
  return { ok: true, data: data as T };
}

/**
 * Collect delivery events for a campaign by paging the Events API since `beginEpoch`.
 * Filters server-side by `tag` when given, and client-side by the recipient set.
 */
export async function fetchCampaignDeliveryEvents(opts: {
  beginEpoch: number;
  recipients: Set<string>; // lowercased emails; empty = keep all
  tag?: string;
  maxPages?: number;
  /** Stop paging past this Date.now() and return what was collected (ascending order makes a cut resumable). */
  deadlineMs?: number;
}): Promise<{ ok: true; items: MailgunEventItem[] } | { ok: false; error: string }> {
  const { domain } = getConfig();
  if (!domain) return { ok: false, error: "MAILGUN_DOMAIN is not set" };
  const maxPages = opts.maxPages ?? 8;

  const search = new URLSearchParams({ event: "delivered OR opened OR clicked OR complained OR failed" });
  search.set("limit", "300");
  search.set("begin", String(Math.floor(opts.beginEpoch)));
  search.set("ascending", "yes");
  if (opts.tag) search.set("tags", opts.tag);

  const collected: MailgunEventItem[] = [];
  let page = await mailgunGet<MailgunEventsResponse>(`/v3/${encodeURIComponent(domain)}/events`, search);
  let pages = 0;
  while (page.ok) {
    const items = page.data.items ?? [];
    for (const it of items) {
      const r = it.recipient?.toLowerCase();
      if (opts.recipients.size === 0 || (r && opts.recipients.has(r))) collected.push(it);
    }
    pages++;
    const next = page.data.paging?.next;
    if (!next || items.length === 0 || pages >= maxPages) break;
    if (opts.deadlineMs && Date.now() > opts.deadlineMs) break;
    const np = await mailgunGetAbsolute<MailgunEventsResponse>(next);
    if (!np.ok) return { ok: false, error: np.error };
    page = { ok: true, data: np.data };
  }
  if (!page.ok) return { ok: false, error: page.error };
  return { ok: true, items: collected };
}

export type MailProgress = { deliveredAt?: Date; openedAt?: Date; clickedAt?: Date; complained?: boolean; bounce?: string };

/** First delivery, open and click, and the reason of a permanent failure, per key (recipient or message id). */
export function mailProgress(items: MailgunEventItem[], key: (item: MailgunEventItem) => string | undefined): Map<string, MailProgress> {
  const out = new Map<string, MailProgress>();
  for (const it of items) {
    const k = key(it);
    if (!k || !it.timestamp) continue;
    const at = new Date(it.timestamp * 1000);
    const row = out.get(k) ?? {};
    const first = (prev?: Date) => (prev && prev <= at ? prev : at);
    if (it.event === "delivered") row.deliveredAt = first(row.deliveredAt);
    else if (it.event === "opened") row.openedAt = first(row.openedAt);
    else if (it.event === "clicked") row.clickedAt = first(row.clickedAt);
    else if (it.event === "complained") row.complained = true;
    else if (it.event === "failed" && it.severity !== "temporary") row.bounce = it["delivery-status"]?.description || it["delivery-status"]?.message || it.reason || "Επιστράφηκε";
    out.set(k, row);
  }
  for (const row of out.values()) {
    // A click proves an open and an open proves delivery, even when that event is missing.
    row.openedAt ??= row.clickedAt;
    row.deliveredAt ??= row.openedAt;
    if (row.deliveredAt) delete row.bounce;
  }
  return out;
}

export type MailgunDomainInfo = {
  domain?: {
    name?: string;
    state?: string;
    smtp_login?: string;
    created_at?: string;
    spam_action?: string;
    wildcard?: boolean;
  };
};

export async function fetchMailgunDomain(): Promise<
  { ok: true; body: MailgunDomainInfo } | { ok: false; error: string }
> {
  const { domain } = getConfig();
  if (!domain) return { ok: false, error: "MAILGUN_DOMAIN is not set" };

  const path = `/v3/domains/${encodeURIComponent(domain)}`;
  const res = await mailgunGet<MailgunDomainInfo>(path, new URLSearchParams());
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, body: res.data };
}

/** Aggregate numeric totals across time buckets for dashboard cards. */
export function aggregateStatsTotals(stats: MailgunStatsBucket[] | undefined): {
  accepted: number;
  delivered: number;
  failed: number;
  opened: number;
  clicked: number;
  unsubscribed: number;
  complained: number;
} {
  const out = {
    accepted: 0,
    delivered: 0,
    failed: 0,
    opened: 0,
    clicked: 0,
    unsubscribed: 0,
    complained: 0,
  };
  if (!stats?.length) return out;

  for (const row of stats) {
    const a = row.accepted;
    if (a) out.accepted += (a.outgoing ?? 0) + (a.incoming ?? 0);

    const d = row.delivered;
    if (d) {
      if (typeof d.total === "number") out.delivered += d.total;
      else out.delivered += (d.smtp ?? 0) + (d.http ?? 0);
    }

    const f = row.failed;
    if (f && typeof f === "object") {
      const fs = f as { permanent?: { total?: number }; temporary?: { total?: number }; total?: number };
      if (typeof fs.total === "number") out.failed += fs.total;
      else out.failed += (fs.permanent?.total ?? 0) + (fs.temporary?.total ?? 0);
    }

    const o = row.opened;
    if (typeof o === "number") out.opened += o;
    else if (o && typeof o === "object" && typeof o.total === "number") out.opened += o.total;

    const c = row.clicked;
    if (typeof c === "number") out.clicked += c;
    else if (c && typeof c === "object" && typeof c.total === "number") out.clicked += c.total;

    const u = row.unsubscribed;
    if (typeof u === "number") out.unsubscribed += u;
    else if (u && typeof u === "object" && typeof u.total === "number") out.unsubscribed += u.total;

    const comp = row.complained;
    if (typeof comp === "number") out.complained += comp;
    else if (comp && typeof comp === "object" && typeof comp.total === "number") out.complained += comp.total;
  }

  return out;
}

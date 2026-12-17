import { NextResponse } from "next/server";
import { clientIp, rateLimited } from "@/lib/form-guard";
import { gemiAsCompany, normalizeAfm, validAfm, type GemiLookup, type Lookup } from "@/lib/afm/core";
import { lookupAfm } from "@/lib/afm/lookup";
import { lookupGemi } from "@/lib/afm/gemi";
import type { CompanyFacts } from "@/lib/ai-skills-check";

/**
 * Company lookup for the AI SKILLS check: AADE first, then GEMI. Streams one
 * JSON line after each, so the visitor sees them arrive. Anyone can call it, so it
 * returns only what the check needs: no street address, tax office or email.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const afm = normalizeAfm(body?.afm);
  if (!validAfm(afm)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (rateLimited(`lookup:${clientIp(req)}`, 15)) return NextResponse.json({ error: "limit" }, { status: 429 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (facts: CompanyFacts) => controller.enqueue(encoder.encode(`${JSON.stringify(facts)}\n`));
      const aade = await lookupAfm(afm);
      send(toFacts(afm, aade, null));
      const gemi = await lookupGemi(afm);
      if (gemi.state === "off") console.warn("[ai-skills] GEMI_API_KEY is not set");
      if (gemi.state === "error") console.warn("[ai-skills] GEMI:", gemi.message);
      send(toFacts(afm, aade, gemi));
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}

function toFacts(afm: string, aade: Lookup, gemi: GemiLookup | null): CompanyFacts {
  const a = aade.ok ? aade.company : null;
  const g = gemi?.state === "ok" ? gemi.company : null;
  const company = a ?? (g && gemiAsCompany(afm, g));
  return {
    aade: a ? "ok" : !aade.ok && aade.kind === "empty" ? "none" : "down",
    gemi: g ? "ok" : gemi?.state === "none" ? "none" : "down",
    name: company?.name ?? null,
    legalForm: company?.legalForm ?? g?.legalForm ?? null,
    city: company?.city ?? g?.city ?? null,
    since: company?.since ?? g?.founded ?? null,
    aadeActive: a ? a.active : null,
    stopped: a?.stopped ?? null,
    gemiNumber: g?.number ?? null,
    gemiActive: g?.active ?? null,
    gemiStatus: g?.status ?? null,
    gemiSince: g?.founded ?? null,
    activities: company?.activities.length ? company.activities : (g?.activities ?? []),
  };
}

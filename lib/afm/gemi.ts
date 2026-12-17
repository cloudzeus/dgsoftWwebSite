import 'server-only';
import { parseGemi, type GemiLookup } from './core';

export type { GemiLookup };

// ΓΕΜΗ Open Data (δωρεάν, θέλει κλειδί από opendata.businessportal.gr).
// Το κλειδί έρχεται από GEMI_API_KEY. Αν η εφαρμογή κρατά τις ρυθμίσεις σε βάση (οθόνη «Συνδέσεις»),
// άλλαξε το process.env με το στιγμιότυπο των ρυθμίσεών της — ΠΟΤΕ δεν γράφεται σε κώδικα ή στο chat.
const REAL = 'https://opendata-api.businessportal.gr/api/opendata/v1';
/** Το GEMI_API_URL γίνεται δεκτό μόνο για τοπικό ψεύτικο server. */
function base() {
  const o = process.env.GEMI_API_URL?.trim();
  try { if (o && ['localhost', '127.0.0.1'].includes(new URL(o).hostname)) return o.replace(/\/$/, ''); } catch { /* άκυρο URL: αγνοείται */ }
  return REAL;
}

// shortcut: καμία επανάληψη στο 429 (η σελίδα θα περίμενε έως 14″)· ο χρήστης ξαναπατά. Βάλε επαναλήψεις μόνο αν γίνει δουλειά παρασκηνίου.
async function get(path: string) {
  const res = await fetch(`${base()}${path}`, { headers: { api_key: process.env.GEMI_API_KEY?.trim() ?? '', accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(12_000) });
  if (res.status === 429) throw new Error('Το ΓΕΜΗ έχει όριο κλήσεων και το φτάσαμε. Δοκίμασε ξανά σε λίγα λεπτά.');
  if (res.status === 401 || res.status === 403) throw new Error('Το ΓΕΜΗ δεν δέχτηκε το κλειδί. Έλεγξε το GEMI_API_KEY.');
  if (!res.ok) throw new Error('Το ΓΕΜΗ δεν απάντησε σωστά. Δοκίμασε ξανά σε λίγο.');
  return res.json() as Promise<Record<string, unknown>>;
}

/** Branches share the company's ΑΦΜ; the head office is the record we want. */
async function search(afm: string) {
  const found = await get(`/companies?afm=${afm}&resultsSize=10`);
  const list = (found.searchResults ?? found.results ?? []) as { arGemi?: unknown; isBranch?: unknown }[];
  const head = Array.isArray(list) ? (list.find((c) => c.isBranch === false) ?? list[0]) : undefined;
  return head?.arGemi ? { path: `/companies/${encodeURIComponent(String(head.arGemi))}`, more: list.length - 1 } : null;
}

/** Raw record and filings, for the programme file. Throws when GEMI does not answer; null when it has no record. */
export async function fetchGemiRecord(afm: string) {
  const head = await search(afm);
  if (!head) return null;
  const [company, documents] = await Promise.all([get(head.path), get(`${head.path}/documents`)]);
  return { company, documents };
}

export async function lookupGemi(afm: string): Promise<GemiLookup> {
  if (!process.env.GEMI_API_KEY?.trim()) return { state: 'off' };
  try {
    const head = await search(afm);
    if (!head) return { state: 'none' };
    const company = parseGemi(await get(head.path));
    return company ? { state: 'ok', company, more: head.more } : { state: 'none' };
  } catch (e) {
    return { state: 'error', message: e instanceof Error && /ΓΕΜΗ/.test(e.message) ? e.message : 'Το ΓΕΜΗ δεν απάντησε. Δοκίμασε ξανά σε λίγο.' };
  }
}

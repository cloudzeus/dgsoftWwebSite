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

export async function lookupGemi(afm: string): Promise<GemiLookup> {
  const key = process.env.GEMI_API_KEY?.trim();
  if (!key) return { state: 'off' };
  // shortcut: καμία επανάληψη στο 429 (η σελίδα θα περίμενε έως 14″)· ο χρήστης ξαναπατά. Βάλε επαναλήψεις μόνο αν γίνει δουλειά παρασκηνίου.
  const get = async (path: string) => {
    const res = await fetch(`${base()}${path}`, { headers: { api_key: key, accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(12_000) });
    if (res.status === 429) throw new Error('Το ΓΕΜΗ έχει όριο κλήσεων και το φτάσαμε. Δοκίμασε ξανά σε λίγα λεπτά.');
    if (res.status === 401 || res.status === 403) throw new Error('Το ΓΕΜΗ δεν δέχτηκε το κλειδί. Έλεγξε το GEMI_API_KEY.');
    if (!res.ok) throw new Error('Το ΓΕΜΗ δεν απάντησε σωστά. Δοκίμασε ξανά σε λίγο.');
    return res.json() as Promise<Record<string, unknown>>;
  };
  try {
    const found = await get(`/companies?afm=${afm}&resultsSize=10`);
    const list = (found.searchResults ?? found.results ?? []) as { arGemi?: unknown; isBranch?: unknown }[];
    // Branches share the company's ΑΦΜ; the head office is the record we want.
    const head = Array.isArray(list) ? (list.find((c) => c.isBranch === false) ?? list[0]) : undefined;
    if (!head?.arGemi) return { state: 'none' };
    const company = parseGemi(await get(`/companies/${encodeURIComponent(String(head.arGemi))}`));
    return company ? { state: 'ok', company, more: list.length - 1 } : { state: 'none' };
  } catch (e) {
    return { state: 'error', message: e instanceof Error && /ΓΕΜΗ/.test(e.message) ? e.message : 'Το ΓΕΜΗ δεν απάντησε. Δοκίμασε ξανά σε λίγο.' };
  }
}

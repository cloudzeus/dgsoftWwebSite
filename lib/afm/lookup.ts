import 'server-only';
import { MESSAGE, normalizeAfm, parseCompany, upstreamError, validAfm, type Lookup } from './core';

// Η μία συνάρτηση που ρωτά για ΑΦΜ. Δεν θέλει κλειδί. Μόνο όταν το ζητήσει χρήστης, ποτέ μαζικά χωρίς παύση.
const REAL = 'https://vat.wwa.gr/afm2info';
/** Το AFM_API_URL γίνεται δεκτό μόνο για τοπικό ψεύτικο server. */
function endpoint() {
  const o = process.env.AFM_API_URL?.trim();
  try { if (o && ['localhost', '127.0.0.1'].includes(new URL(o).hostname)) return o; } catch { /* άκυρο URL: αγνοείται */ }
  return REAL;
}

export async function lookupAfm(input: unknown): Promise<Lookup> {
  const afm = normalizeAfm(input);
  if (!validAfm(afm)) return { ok: false, kind: 'invalid', message: MESSAGE.invalid };
  try {
    const res = await fetch(endpoint(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ afm }), cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return { ok: false, kind: 'down', message: MESSAGE.down };
    const raw = await res.json(), company = parseCompany(raw), why = upstreamError(raw);
    return company ? { ok: true, company } : { ok: false, kind: 'empty', message: why ? `Η ΑΑΔΕ δεν έδωσε στοιχεία και απάντησε: «${why}»` : MESSAGE.empty };
  } catch { return { ok: false, kind: 'down', message: MESSAGE.down }; }
}

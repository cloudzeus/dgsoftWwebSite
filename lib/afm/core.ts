// Ελληνικό ΑΦΜ: ΑΑΔΕ (VAT2INFO / afm2info) και ΓΕΜΗ. Καθαρή λογική, χωρίς δίκτυο. Από το skill dg-afm.
// Σχήμα απάντησης από damask@72b6fee src/lib/aade.ts και softboilerplate@e62c69a lib/aeede.ts (υπηρεσία vat.wwa.gr/afm2info).

/** Κρατά μόνο ψηφία: δέχεται «EL 094 019 245». */
export const normalizeAfm = (input: unknown) => String(input ?? '').replace(/\D+/g, '');

/** Ελληνικό ΑΦΜ: 9 ψηφία, το τελευταίο είναι ψηφίο ελέγχου (mod 11). Πιάνει τα λάθη πληκτρολόγησης πριν ρωτήσουμε κανέναν. */
export function validAfm(afm: string): boolean {
  if (!/^\d{9}$/.test(afm) || afm === '000000000') return false;
  let sum = 0;
  for (let i = 0; i < 8; i++) sum += Number(afm[i]) * 2 ** (8 - i);
  return (sum % 11) % 10 === Number(afm[8]);
}

export interface Activity { code: string; text: string; main: boolean }
export interface Company {
  afm: string; name: string; title: string | null; legalForm: string | null;
  doyCode: string | null; doy: string | null;
  street: string | null; zip: string | null; city: string | null;
  /** Ενεργή = η ΑΑΔΕ τη δείχνει ενεργή ΚΑΙ δεν έχει ημερομηνία διακοπής. */
  active: boolean; status: string | null; kind: string | null;
  since: string | null; stopped: string | null; normalVat: boolean | null;
  activities: Activity[];
}

/** Η υπηρεσία βγαίνει από XML: το «κενό» έρχεται ως { $: { 'xsi:nil': 'true' } }. Κάθε αντικείμενο = κενό. */
export function text(v: unknown): string | null {
  if (typeof v === 'string') return v.trim() || null;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v && typeof v === 'object' && typeof (v as { _?: unknown })._ === 'string') return (v as { _: string })._.trim() || null;
  return null;
}
const day = (v: unknown) => { const s = text(v), m = s?.match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** `null` = η υπηρεσία απάντησε χωρίς στοιχεία. ΔΕΝ σημαίνει σίγουρα «δεν υπάρχει»: το ίδιο απαντά όταν η ΑΑΔΕ δεν δίνει στοιχεία εκείνη την ώρα. */
export function parseCompany(raw: unknown): Company | null {
  const b = obj(obj(raw).basic_rec), afm = text(b.afm), name = text(b.onomasia);
  if (!afm || !name) return null;
  const item = obj(obj(raw).firm_act_tab).item, items = item == null ? [] : Array.isArray(item) ? item : [item];
  const activities = items.map((a) => ({ code: text(obj(a).firm_act_code) ?? '', text: text(obj(a).firm_act_descr) ?? '', main: text(obj(a).firm_act_kind) === '1' })).filter((a) => a.code || a.text)
    .sort((a, b) => Number(b.main) - Number(a.main));
  const stopped = day(b.stop_date), vat = text(b.normal_vat_system_flag);
  return {
    afm, name, title: text(b.commer_title), legalForm: text(b.legal_status_descr), doyCode: text(b.doy), doy: text(b.doy_descr),
    street: [text(b.postal_address), text(b.postal_address_no)].filter((x) => x && x !== '0').join(' ') || null, zip: text(b.postal_zip_code), city: text(b.postal_area_description),
    active: text(b.deactivation_flag) === '1' && !stopped, status: text(b.deactivation_flag_descr), kind: text(b.firm_flag_descr),
    since: day(b.regist_date), stopped, normalVat: vat == null ? null : vat === 'Y', activities,
  };
}

/** Ο λόγος που η ΑΑΔΕ δεν έδωσε στοιχεία (λάθος κωδικοί της υπηρεσίας, όριο κλήσεων, ανύπαρκτο ΑΦΜ), όταν το afm2info τον προωθεί ως `error_rec`. */
export const upstreamError = (raw: unknown) => { const e = obj(obj(raw).error_rec); return text(e.error_descr) ?? text(e.error_code); };

export type Lookup = { ok: true; company: Company } | { ok: false; kind: 'invalid' | 'empty' | 'down'; message: string };
export const MESSAGE = {
  invalid: 'Αυτό δεν είναι έγκυρο ΑΦΜ. Θέλει 9 ψηφία· έλεγξε μήπως γράφτηκε λάθος κάποιο.',
  empty: 'Δεν ήρθαν στοιχεία για αυτό το ΑΦΜ. Ή δεν υπάρχει στο μητρώο, ή η ΑΑΔΕ δεν δίνει στοιχεία αυτή την ώρα. Δοκίμασε ξανά αργότερα πριν το θεωρήσεις ανύπαρκτο.',
  down: 'Η υπηρεσία αναζήτησης δεν απάντησε. Δοκίμασε ξανά σε λίγο ή γράψε τα στοιχεία με το χέρι.',
} as const;

// ── ΓΕΜΗ (opendata-api.businessportal.gr). Σχήμα από damask@72b6fee src/lib/trdr/gemi-map.ts ──
export interface GemiCompany {
  number: string; name: string; titles: string[]; active: boolean | null; status: string | null;
  legalForm: string | null; office: string | null; founded: string | null; statusChanged: string | null;
  street: string | null; zip: string | null; city: string | null; email: string | null;
  purpose: string | null; branch: boolean; activities: Activity[];
}
/** Τι απάντησε το ΓΕΜΗ. Ο τύπος ζει εδώ γιατί τον χρειάζεται και το merge()· το gemi.ts είναι server-only. */
export type GemiLookup =
  | { state: 'off' }                                    // δεν έχει μπει κλειδί
  | { state: 'none' }                                   // το ΓΕΜΗ δεν έχει εγγραφή με αυτό το ΑΦΜ (π.χ. ελεύθερος επαγγελματίας)
  | { state: 'ok'; company: GemiCompany; more: number }  // more: πόσες ακόμη εγγραφές έχει το ίδιο ΑΦΜ (υποκαταστήματα)
  | { state: 'error'; message: string };

export function parseGemi(raw: unknown): GemiCompany | null {
  const c = obj(raw), number = text(c.arGemi), name = text(c.coNameEl);
  if (!number || !name) return null;
  const today = new Date().toISOString().slice(0, 10);
  const st = obj(c.status), acts = Array.isArray(c.activities) ? c.activities : [];
  return {
    number, name, titles: (Array.isArray(c.coTitlesEl) ? c.coTitlesEl : []).map(text).filter((t): t is string => !!t),
    active: typeof st.isActive === 'boolean' ? st.isActive : text(st.descr) ? /^ενεργ/i.test(text(st.descr)!) : null, status: text(st.descr), legalForm: text(obj(c.legalType).descr), office: text(obj(c.gemiOffice).descr),
    founded: day(c.incorporationDate), statusChanged: day(c.lastStatusChange),
    street: [text(c.street), text(c.streetNumber)].filter(Boolean).join(' ') || null, zip: text(c.zipCode), city: text(c.city), email: text(c.email),
    purpose: text(c.objective), branch: c.isBranch === true,
    // dtTo is set on codes that have ended, for example the 2008 codes replaced in 2026.
    activities: acts.filter((a) => (day(obj(a).dtTo) ?? '9') >= today).map((a) => ({ code: text(obj(obj(a).activity).id) ?? '', text: text(obj(obj(a).activity).descr) ?? '', main: ['1', 'Κύρια'].includes(text(obj(a).type) ?? '') })).filter((a) => a.code).sort((a, b) => Number(b.main) - Number(a.main)),
  };
}
/** Όταν η ΑΑΔΕ δεν δίνει στοιχεία, μια φόρμα γεμίζει από το ΓΕΜΗ. Η ΔΟΥ δεν υπάρχει στο ΓΕΜΗ. */
export const gemiAsCompany = (afm: string, g: GemiCompany): Company => ({
  afm, name: g.name, title: g.titles[0] ?? null, legalForm: g.legalForm, doyCode: null, doy: null, street: g.street, zip: g.zip, city: g.city,
  active: g.active === true, status: g.status, kind: null, since: g.founded, stopped: null, normalVat: null, activities: g.activities,
});

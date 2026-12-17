/** What GEMI knows about the business and the AI SKILLS file will need. Kept with the request, never shown to the visitor. Pure logic. */
import { closedYears } from "./ai-skills-check";

export type RegistryFacts = {
  /** When GEMI was asked. */
  at: string;
  found: boolean;
  number?: string;
  status?: string | null;
  founded?: string | null;
  prefecture?: string | null;
  /** The call splits its budget in two groups of regions (section 2.2). */
  region?: "transition" | "less" | null;
  branches?: number;
  capital?: number | null;
  /** Current partners with a share. Only companies are named. */
  partners?: { company: string | null; percent: number }[];
  /** Latest registration of annual accounts. */
  accounts?: string | null;
};

type Raw = Record<string, unknown>;
const list = (v: unknown) => (Array.isArray(v) ? (v as Raw[]) : []);
const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() || null : null);
const day = (v: unknown) => str(v)?.match(/^\d{4}-\d\d-\d\d/)?.[0] ?? null;

// GEMI prefecture ids: Attica (5, 52-55), Dodecanese, Cyclades.
const TRANSITION = [5, 52, 53, 54, 55, 10, 29];

export function registryFacts(company: Raw | null, documents: Raw | null, at: string): RegistryFacts {
  if (!company) return { at, found: false };
  const prefecture = (company.prefecture ?? {}) as Raw;
  const id = Number(prefecture.id);
  const capital = list(company.capital).reduce((sum, c) => sum + (Number(c.capitalStock) || 0), 0);
  return {
    at, found: true,
    number: str(company.arGemi) ?? "",
    status: str((company.status as Raw | null)?.descr),
    founded: day(company.incorporationDate),
    prefecture: id ? str(prefecture.descr) : null,
    region: id ? (TRANSITION.includes(id) ? "transition" : "less") : null,
    branches: list(company.branch).length,
    capital: capital || null,
    partners: list(company.persons)
      .filter((p) => (day(p.dtTo) ?? "9") >= at.slice(0, 10))
      .map((p) => ({ company: str(p.businessName), percent: parseFloat(String(p.percentage ?? "").replace(",", ".")) || 0 }))
      .filter((p) => p.percent > 0),
    accounts: list(documents?.decision).filter((d) => /οικονομικών καταστάσεων|ισολογισμού/i.test(str(d.decisionSubject) ?? "")).map((d) => day(d.dateRegistrated) ?? "").sort().at(-1) || null,
  };
}

/** Rows for the admin page: label, value, and why it matters for the file or the score (Annex III). */
export function registryRows(f: RegistryFacts, money: (n: number) => string, date: (iso: string) => string): [string, string, string][] {
  const rows: [string, string | null | undefined, string][] = [
    ["Κατάσταση", f.status, ""],
    ["Πλήρεις χρήσεις έως το 2025", f.founded ? String(closedYears(f.founded)) : null, "Με μία μόνο χρήση, η εξέλιξη απασχόλησης (Β.1) παίρνει 60 βαθμούς."],
    ["Νομός έδρας", f.prefecture, f.region === "transition" ? "Ανήκει στο κονδύλι Αττικής και Νοτίου Αιγαίου, 8,57 εκατ. €." : "Ανήκει στο κονδύλι των υπόλοιπων περιφερειών, 31,43 εκατ. €."],
    ["Υποκαταστήματα", f.branches === undefined ? null : String(f.branches), f.branches ? "Το έργο δηλώνεται σε μία μόνο εγκατάσταση." : ""],
    ["Εταίροι με 25% και πάνω", partnersText(f), "Όσες εταιρείες συνδέονται μετράνε μαζί στο μέγεθος και στο De Minimis."],
    ["Κεφάλαιο", f.capital ? money(f.capital) : null, ""],
    ["Τελευταίες οικονομικές καταστάσεις", f.accounts ? `Καταχώριση ${date(f.accounts)}` : "Δεν βρέθηκαν", "Χρειάζονται κέρδη και τόκοι από το Ε3 για τον δείκτη Β.4."],
  ];
  return rows.filter((r): r is [string, string, string] => Boolean(r[1]));
}

function partnersText({ partners = [] }: RegistryFacts) {
  const big = partners.filter((p) => p.percent >= 25);
  const people = big.filter((p) => !p.company).length;
  return [...big.filter((p) => p.company).map((p) => `${p.company} (${p.percent}%)`), ...(people ? [people === 1 ? "1 φυσικό πρόσωπο" : `${people} φυσικά πρόσωπα`] : [])].join(", ") || "Δεν φαίνονται στο ΓΕΜΗ";
}

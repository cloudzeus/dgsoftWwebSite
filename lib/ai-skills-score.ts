/** Score of an AI SKILLS proposal, as the committee computes it (call Ψ1ΥΝΗ-321, Annex III, table II). Pure logic. */
import { AI_SKILLS } from "./ai-skills-content";
import { closedYears } from "./ai-skills-check";
import { QUALIFICATIONS, type GovFields } from "./ai-skills-declarations";

export const PASS = 70;
export const PASS_GOAL = 50;
export const GRADES = [100, 70, 35, 0];

export const GROUPS = {
  S: { title: "Στόχος AI, η μελέτη μας", weight: 15 },
  A: { title: "Ένταση της εκπαίδευσης", weight: 50 },
  B: { title: "Απασχόληση και βιωσιμότητα", weight: 20 },
  G: { title: "Κοινωνικά κριτήρια", weight: 15 },
} as const;
export type Group = keyof typeof GROUPS;
export const CRITERIA = {
  s1: { group: "S", code: "Σ.1", title: "Σαφήνεια και μετρήσιμοι δείκτες", weight: 25, range: [0, 100] },
  s2: { group: "S", code: "Σ.2", title: "Σχέση με τη δραστηριότητα, τεκμηρίωση", weight: 30, range: [0, 100] },
  s3: { group: "S", code: "Σ.3", title: "Συνοχή στόχου, κατάρτισης και δαπανών", weight: 30, range: [0, 100] },
  s4: { group: "S", code: "Σ.4", title: "Εφικτό μέσα σε 18 μήνες", weight: 15, range: [0, 100] },
  a1: { group: "A", code: "Α.1", title: "Πόσοι εργαζόμενοι εκπαιδεύονται", weight: 50, range: [60, 100] },
  a2: { group: "A", code: "Α.2", title: "Ώρες ανά άτομο", weight: 50, range: [60, 100] },
  b1: { group: "B", code: "Β.1", title: "Εξέλιξη απασχόλησης", weight: 40, range: [40, 100] },
  b2: { group: "B", code: "Β.2", title: "Νέα θέση AI", weight: 20, range: [60, 100] },
  b3: { group: "B", code: "Β.3", title: "Προσόντα νέας θέσης", weight: 20, range: [40, 100] },
  b4: { group: "B", code: "Β.4", title: "Κάλυψη τόκων από τα κέρδη", weight: 20, range: [0, 100] },
  g1: { group: "G", code: "Γ.1", title: "Γυναίκες στην εκπαίδευση", weight: 50, range: [50, 100] },
  g2: { group: "G", code: "Γ.2", title: "Άτομα 50+ ή με αναπηρία", weight: 50, range: [50, 100] },
} as const satisfies Record<string, { group: Group; code: string; title: string; weight: number; range: readonly [number, number] }>;
export type Criterion = keyof typeof CRITERIA;
export const CRITERIA_KEYS = Object.keys(CRITERIA) as Criterion[];
export const GOAL_KEYS = ["s1", "s2", "s3", "s4"] as const;

/** Everything typed stays text, as in the form. Empty: we do not know it yet. */
export const SCORE_FIELDS = ["staff", "people", "hours", "eme2024", "eme2025", "eme2026", "fte", "edu", "exp", "ebit", "interest", "women", "womenIn", "senior"] as const;
export type ScoreField = (typeof SCORE_FIELDS)[number];
export type ScoreInputs = Partial<Record<ScoreField, string>>;
export type GoalGrades = Partial<Record<(typeof GOAL_KEYS)[number], { grade: number; why: string; by: "ai" | "person" }>>;
export type SavedScore = { inputs: ScoreInputs; goal: GoalGrades; accountsNote?: string; readAt?: string };
export type ScoreContext = { smallest: boolean; oneYear: boolean };

/** Greek typing: 1.234,5 and 1234,5 and 0.5 all work. */
export function num(v?: string): number | null {
  let s = (v ?? "").replace(/[\s€%]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}
/** ΟΠΣΚΕ cuts after two decimals, it does not round. */
const cut = (n: number) => Math.trunc(Number((n * 100).toFixed(6))) / 100;
const el = (n: number) => n.toLocaleString("el-GR", { maximumFractionDigits: 2 });
const band = (n: number, steps: [number, number][], rest: number) => steps.find(([from]) => n >= from)?.[1] ?? rest;

const A1: [number, number][] = [[80, 100], [65, 90], [50, 80], [35, 70]];
const A2: [number, number][] = [[90, 100], [75, 90], [60, 80], [45, 70]];

/** What the questionnaire and the position declaration already say. */
export function scoreStart(r: { people: number | null; hours: number | null; answers: [string, string][]; founded?: string | null; position?: GovFields }): { inputs: ScoreInputs; context: ScoreContext } {
  const t = AI_SKILLS.el.check;
  const answer = (q: keyof typeof t.q) => r.answers.find(([k]) => k === t.q[q].q)?.[1];
  const extra = r.position?.extra ?? [];
  const job = answer("job") === t.no ? { fte: "0" } : r.position?.fte ? {
    fte: r.position.fte,
    edu: extra.includes(QUALIFICATIONS[2]) ? "phd" : extra.includes(QUALIFICATIONS[1]) ? "master" : extra.includes(QUALIFICATIONS[0]) ? "cert" : "degree",
    exp: extra.includes(QUALIFICATIONS[4]) ? "24" : extra.includes(QUALIFICATIONS[3]) ? "12" : "0",
  } : {};
  return {
    inputs: { staff: answer("staff") ?? "", people: String(r.people ?? answer("train") ?? ""), hours: String(r.hours ?? ""), ...job },
    context: { smallest: answer("eme") === t.eme.find(([k]) => k === "1-3")?.[1], oneYear: Boolean(r.founded) && closedYears(r.founded!) === 1 },
  };
}

export type Row = { points: number | null; why: string; tip?: string };
export type Score = { rows: Record<Criterion, Row>; groups: Record<Group, [number, number]>; total: [number, number]; missing: Criterion[]; state: "pass" | "fail" | "open" };

export function scoreProposal(i: ScoreInputs, goal: GoalGrades, c: ScoreContext): Score {
  const n = Object.fromEntries(SCORE_FIELDS.map((k) => [k, num(i[k])])) as Record<ScoreField, number | null>;
  const positive = (v: number | null) => (v !== null && v > 0 ? v : null);
  const staff = positive(n.staff), people = positive(n.people);
  const none = (why: string): Row => ({ points: null, why });

  const a1 = (): Row => {
    if (!staff || !people) return none("Γράψτε πόσους μισθωτούς είχε κατά μέσο όρο το 2026 και πόσοι θα εκπαιδευτούν.");
    const share = (people / cut(staff)) * 100, points = band(share, A1, 60);
    const next = A1.findLast(([, p]) => p > points);
    const need = next && Math.ceil((next[0] / 100) * cut(staff) - 1e-9);
    return { points, why: `${el(people)} από ${el(staff)} εργαζόμενους, δηλαδή ${el(cut(share))}%.`, tip: next && need ? `Με ${need} άτομα παίρνει ${next[1]}.` : undefined };
  };
  const a2 = (): Row => {
    if (!positive(n.hours)) return none("Γράψτε τις ώρες σύγχρονης κατάρτισης ανά άτομο.");
    const points = band(n.hours!, A2, 60), next = A2.findLast(([, p]) => p > points);
    return { points, why: `${el(n.hours!)} ώρες ανά άτομο. Η ασύγχρονη κατάρτιση δεν μετράει.`, tip: next && `Με ${next[0]} ώρες παίρνει ${next[1]}.` };
  };
  const b1 = (): Row => {
    if (c.oneYear) return { points: 60, why: "Έχει μία μόνο κλεισμένη χρήση, ο βαθμός είναι σταθερός." };
    const change = ([[n.eme2024, n.eme2025, "2024 σε 2025"], [n.eme2025, n.eme2026, "2025 σε 2026"]] as const)
      .flatMap(([from, to, label]) => (from === null || to === null || from < 0 || to < 0 ? [] : [{ label, by: from ? cut(((to - from) / from) * 100) : to ? 100 : 0 }]))
      .sort((x, y) => y.by - x.by)[0];
    if (!change) return none("Γράψτε τις ΕΜΕ ανά έτος, από το ΕΡΓΑΝΗ. Μετράει η καλύτερη μεταβολή.");
    return { points: change.by < 0 ? 40 : change.by === 0 ? 60 : band(change.by, [[20, 100], [10, 90], [5, 80]], 70), why: `${change.by > 0 ? "Αύξηση" : change.by < 0 ? "Μείωση" : "Μεταβολή"} ${el(Math.abs(change.by))}% από ${change.label}.` };
  };
  const b2 = (): Row => {
    if (n.fte === null || n.fte < 0) return none("Δεν έχει αποφασιστεί αν θα γίνει πρόσληψη. Χωρίς νέα θέση γράψτε 0.");
    if (!n.fte) return { points: 60, why: "Δεν προβλέπεται νέα θέση." };
    const [full, half] = c.smallest ? [0.5, 0.25] : [1, 0.5];
    const points = n.fte >= full ? 100 : n.fte > half ? 85 : 70;
    return { points, why: `Νέα θέση ${el(n.fte)} ΕΜΕ. Η επιχείρηση δεσμεύεται για τρία χρόνια μετά.`, tip: points < 100 ? `Με ${el(full)} ΕΜΕ παίρνει 100.` : undefined };
  };
  const b3 = (): Row => {
    if (n.fte === 0) return { points: 40, why: "Δεν προβλέπεται νέα θέση." };
    const base = ({ degree: 50, cert: 60, master: 70, phd: 80 } as Record<string, number>)[i.edu ?? ""];
    if (!base || !["0", "12", "24"].includes(i.exp ?? "")) return none("Διαλέξτε σπουδές και εμπειρία του ατόμου που θα προσληφθεί.");
    const points = base + (i.exp === "24" ? 20 : i.exp === "12" ? 10 : 0);
    return { points, why: `${{ degree: "Πτυχίο", cert: "Πτυχίο και πιστοποίηση", master: "Πτυχίο και μεταπτυχιακό", phd: "Πτυχίο και διδακτορικό" }[i.edu!]}, ${i.exp === "0" ? "χωρίς εμπειρία 12 μηνών" : `εμπειρία ${i.exp} μηνών`}.`, tip: i.exp !== "24" ? "Με εμπειρία 24 μηνών παίρνει περισσότερα." : undefined };
  };
  const b4 = (): Row => {
    if (n.ebit === null || n.interest === null || n.interest < 0) return none("Από το Ε3 της τελευταίας χρήσης, κωδικοί 526 και 528.");
    if (!n.interest) return { points: n.ebit > 0 ? 100 : 0, why: n.ebit > 0 ? "Έχει κέρδη και καθόλου τόκους." : "Δεν έχει κέρδη προ φόρων και τόκων." };
    const ratio = cut(n.ebit / n.interest);
    return { points: band(ratio, [[5, 100], [3, 70], [1, 50]], 0), why: `Τα κέρδη καλύπτουν τους τόκους ${el(ratio)} φορές.` };
  };
  const g1 = (): Row => {
    if (n.women === 0) return { points: 50, why: "Δεν είχε εργαζόμενες γυναίκες, ο βαθμός είναι σταθερός." };
    if (!staff || !people || n.women === null || n.womenIn === null || n.women < 0 || n.womenIn < 0) return none("Γράψτε πόσες γυναίκες εργάζονται και πόσες θα εκπαιδευτούν.");
    if (n.women > staff || n.womenIn > people) return none("Οι γυναίκες είναι περισσότερες από το σύνολο. Ελέγξτε τους αριθμούς.");
    const index = cut((n.womenIn / people) / (n.women / staff)), points = band(index, [[1, 100], [0.8, 90], [0.5, 75]], 50);
    const need = Math.ceil((n.women / staff) * people - 1e-9);
    return { points, why: `Δείκτης ${el(index)}: ${el(n.womenIn)} στις ${el(people)} θέσεις εκπαίδευσης, ${el(n.women)} στους ${el(staff)} εργαζόμενους.`, tip: points < 100 ? `Με ${need} γυναίκες στην εκπαίδευση παίρνει 100.` : undefined };
  };
  const g2 = (): Row => {
    if (!people || n.senior === null || n.senior < 0) return none("Γράψτε πόσοι από όσους εκπαιδεύονται είναι 50 ετών και άνω ή έχουν πιστοποίηση ΚΕ.Π.Α.");
    if (n.senior > people) return none("Είναι περισσότεροι από όσους εκπαιδεύονται. Ελέγξτε τον αριθμό.");
    const share = (n.senior / people) * 100, points = n.senior === 0 ? 50 : band(share, [[30, 100], [20, 90], [10, 80]], 70);
    return { points, why: `${el(n.senior)} από ${el(people)}, δηλαδή ${el(cut(share))}%.`, tip: points < 100 ? `Με ${Math.ceil(people * 0.3 - 1e-9)} άτομα παίρνει 100.` : undefined };
  };

  const study = Object.fromEntries(GOAL_KEYS.map((k) => [k, goal[k] ? { points: goal[k].grade, why: goal[k].why } : none("Βαθμολογείται όταν ανέβει το έντυπο στόχου.")])) as Record<(typeof GOAL_KEYS)[number], Row>;
  const rows: Record<Criterion, Row> = { ...study, a1: a1(), a2: a2(), b1: b1(), b2: b2(), b3: b3(), b4: b4(), g1: g1(), g2: g2() };

  // What is missing counts once as the worst grade it can get and once as the best.
  const groups = Object.fromEntries((Object.keys(GROUPS) as Group[]).map((g) => [g, [0, 1].map((end) => cut(CRITERIA_KEYS.filter((k) => CRITERIA[k].group === g).reduce((sum, k) => sum + ((rows[k].points ?? CRITERIA[k].range[end]) * CRITERIA[k].weight) / 100, 0)))])) as Record<Group, [number, number]>;
  const total = [0, 1].map((end) => cut((Object.keys(GROUPS) as Group[]).reduce((sum, g) => sum + (groups[g][end] * GROUPS[g].weight) / 100, 0))) as [number, number];
  const passes = (end: 0 | 1) => total[end] >= PASS && groups.S[end] >= PASS_GOAL;
  return { rows, groups, total, missing: CRITERIA_KEYS.filter((k) => rows[k].points === null), state: passes(0) ? "pass" : passes(1) ? "open" : "fail" };
}

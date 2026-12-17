/** Turns what the AI SKILLS wizard sends into a checked record. The browser is not trusted: only known answers pass. */
import { normalizeAfm, validAfm } from "@/lib/afm/core";
import { categoryIndex, evaluate, minTrainees, type Answers, type CompanyFacts, type Reason, type Verdict } from "@/lib/ai-skills-check";
import { AI_SKILLS, AI_SKILLS_CATEGORIES, AI_SKILLS_HOURS, AI_SKILLS_MIN_BUDGET } from "@/lib/ai-skills-content";

export const AI_SKILLS_STATUSES = {
  new: "Νέο",
  contact: "Σε επικοινωνία",
  file: "Ετοιμάζουμε φάκελο",
  submitted: "Υποβλήθηκε",
  closed: "Δεν προχωρά",
} as const;
export type AiSkillsStatus = keyof typeof AI_SKILLS_STATUSES;

export type AiSkillsInput = {
  name: string; email: string; phone: string; website: string; afm: string; company: CompanyFacts | null;
  answers: Answers; systems: string[]; problems: string[]; budget: number; people: number; hours: number; locale: string; elapsedMs: number;
};

export type AiSkillsDetails = { answers: [string, string][]; points: string[]; facts: [string, string][] };

export type AiSkillsRecord = {
  name: string; email: string; phone: string | null; company: string | null; afm: string | null; verdict: Verdict["state"];
  budget: number | null; people: number | null; hours: number | null; details: AiSkillsDetails;
};

const t = AI_SKILLS.el.check;
const yesNo = [["yes", t.yes], ["no", t.no]];
const OPTIONS: Record<string, string[][]> = {
  year: yesNo, activity: yesNo, eme: t.eme, paid: t.paid, size: yesNo, minimis: t.minimis,
  applied: yesNo, linked: yesNo, funded: yesNo, bankrupt: yesNo, own: t.own, job: yesNo,
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const whole = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v)) || min));
const picks = (v: unknown, names: string[]) => (Array.isArray(v) ? [...new Set(v)].map((i) => names[Number(i)]).filter(Boolean).join(", ") : "");

/** Null when the name or the email is missing or wrong. */
export function readRequest(input: AiSkillsInput): { record: AiSkillsRecord; reasons: Reason[] } | null {
  const name = text(input?.name, 120);
  const email = text(input?.email, 255);
  if (!name || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(email)) return null;

  const raw = input.answers ?? {};
  const a: Answers = {};
  const answers: [string, string][] = [];
  for (const [key, options] of Object.entries(OPTIONS)) {
    const label = raw[key] === "unknown" ? t.unknown : options.find(([v]) => v === raw[key])?.[1];
    if (!label) continue;
    a[key] = raw[key];
    answers.push([t.q[key as keyof typeof t.q].q, label]);
  }
  for (const key of ["staff", "train"] as const) {
    if (!/^\d{1,5}$/.test(raw[key] ?? "")) continue;
    a[key] = raw[key];
    answers.push([t.q[key].q, raw[key]!]);
  }
  const problems = picks(input.problems, t.problems);
  const systems = picks(input.systems, t.systems);
  if (problems) answers.push([t.q.problems.q, problems]);
  if (systems) answers.push([t.q.systems.q, systems]);

  const c = input.company;
  const found = c && (c.aade === "ok" || c.gemi === "ok") ? c : null;
  const activities = Array.isArray(found?.activities) ? found.activities : [];
  const kad = activities.find((x) => x?.code === raw.kad);
  if (kad) { a.kad = text(kad.code, 12); answers.unshift([t.kad.q, `${a.kad} ${text(kad.text, 200)}`]); }

  const f = t.afm.fields;
  const facts = found ? ([
    [f.status, found.aade !== "ok" ? "" : found.aadeActive ? t.afm.active : t.afm.inactive],
    [f.form, text(found.legalForm, 120)],
    [f.city, text(found.city, 120)],
    [f.stopped, /^\d{4}-\d\d-\d\d$/.test(found.stopped ?? "") ? t.date(found.stopped!) : ""],
    [f.since, /^\d{4}-\d\d-\d\d$/.test(found.since ?? "") ? t.date(found.since!) : ""],
    [f.number, text(found.gemiNumber, 30)],
    [`${t.afm.gemi}, ${f.status.toLowerCase()}`, text(found.gemiStatus, 60)],
  ] as [string, string][]).filter(([, v]) => v) : [];

  const index = categoryIndex(a.eme);
  const category = AI_SKILLS_CATEGORIES[index ?? 2];
  const required = index !== null && Number(a.staff) > 0 ? minTrainees(Number(a.staff), category.coverage) : null;
  const verdict = evaluate(a, found && { ...found, activities, since: text(found.since, 10) || null, legalForm: text(found.legalForm, 120) }, required);
  const reasons = verdict.state === "bad" ? verdict.blocks : verdict.checks;
  const plan = verdict.state !== "bad";
  const afm = normalizeAfm(text(input.afm, 20));

  return {
    reasons,
    record: {
      name, email, phone: text(input.phone, 40) || null, company: text(found?.name, 255) || null, afm: validAfm(afm) ? afm : null,
      verdict: verdict.state,
      budget: plan ? whole(input.budget, AI_SKILLS_MIN_BUDGET, category.budget) : null,
      people: plan ? whole(input.people, 1, 99_999) : null,
      hours: plan ? whole(input.hours, AI_SKILLS_HOURS.min, AI_SKILLS_HOURS.max) : null,
      details: { answers, points: reasons.map((x) => t.reasons[x]), facts },
    },
  };
}

/** Rules of the AI SKILLS pre-check (call ΑΔΑ Ψ1ΥΝΗ-321, sections 4 and Annexes II-III). Pure logic. */

export type CompanyFacts = {
  /** What each register answered: data, no record, or no reply. */
  aade: "ok" | "none" | "down";
  gemi: "ok" | "none" | "down";
  name: string | null;
  legalForm: string | null;
  city: string | null;
  since: string | null;
  aadeActive: boolean | null;
  gemiNumber: string | null;
  gemiActive: boolean | null;
  gemiStatus: string | null;
  gemiSince: string | null;
  activities: { code: string; text: string; main: boolean }[];
};

export type Answers = Record<string, string | undefined>;

/** Reasons the business cannot apply, and points someone has to verify. Keys of `check.reasons` in the copy. */
export type Reason =
  | "inactive" | "noYear" | "activity" | "noStaff" | "large" | "minimisFull" | "applied" | "bankrupt"
  | "registers" | "yearUnknown" | "activityCheck" | "legalForm" | "staffUnknown" | "sizeUnknown" | "minimisCheck"
  | "appliedUnknown" | "linked" | "funded" | "bankruptUnknown" | "workTime" | "trainees";

export type Verdict = {
  state: "good" | "maybe" | "bad";
  blocks: Reason[];
  checks: Reason[];
};

/** ΚΑΔ arrive as 8 digits; a leading zero can be lost on the way. */
export function activityRule(code: string): "ok" | "excluded" | "check" {
  const digits = code.replace(/\D/g, "");
  if (!digits) return "check";
  const group = digits.padStart(8, "0").slice(0, 2);
  if (["01", "02", "03", "64"].includes(group)) return "excluded";
  // Food processing, insurance and finance support, training providers, sports clubs: conditions apply.
  if (["10", "11", "65", "66", "85", "93"].includes(group)) return "check";
  return "ok";
}

/** One full closed 12-month year before the applications open: in business by 1/1/2026. */
export const hasClosedYear = (since: string) => since <= "2026-01-01";

/** Index in AI_SKILLS_CATEGORIES, or null while the size is unknown or not eligible. */
export const categoryIndex = (eme?: string) => {
  const i = ["1-3", "3-10", "10-250"].indexOf(eme ?? "");
  return i < 0 ? null : i;
};

const OWN_FUNDS: Record<string, number> = { "5": 5_000, "10": 10_000, "20": 20_000 };

/** Budget the result opens with: what their own money covers at 30%, never above `start`. */
export const startBudget = (own: string | undefined, start: number, min: number) =>
  Math.max(min, OWN_FUNDS[own ?? ""] ? Math.min(start, Math.floor(OWN_FUNDS[own!] / 300) * 1000) : start);

export const minTrainees = (staff: number, coverage: number) => Math.max(1, Math.ceil((staff * coverage) / 100));

export function evaluate(a: Answers, company: CompanyFacts | null, requiredTrainees: number | null): Verdict {
  const blocks: Reason[] = [];
  const checks: Reason[] = [];
  const ask = (value: string | undefined, block: Reason, unknown: Reason) => {
    if (value === "yes") blocks.push(block);
    else if (value !== "no") checks.push(unknown);
  };

  if (company?.aadeActive === false) blocks.push("inactive");
  else if (company?.gemiActive === false) checks.push("registers");

  const year = company?.since ? (hasClosedYear(company.since) ? "yes" : "no") : a.year;
  if (year === "no") blocks.push("noYear");
  else if (year !== "yes") checks.push("yearUnknown");

  if (company?.activities.length) {
    const rule = activityRule(a.kad ?? "");
    if (rule === "excluded") blocks.push("activity");
    else if (rule === "check") checks.push("activityCheck");
  } else ask(a.activity, "activity", "activityCheck");

  if (/ΣΩΜΑΤΕΙ|ΣΥΛΛΟΓ|ΙΔΡΥΜ|ΔΗΜΟΣ|ΔΗΜΟΣΙ|ΜΗ ΚΕΡΔ/.test((company?.legalForm ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase())) checks.push("legalForm");

  if (a.eme === "<1") blocks.push("noStaff");
  else if (a.eme === "250+") blocks.push("large");
  else if (categoryIndex(a.eme) === null) checks.push("staffUnknown");
  if (a.paid && a.paid !== "yes") checks.push("workTime");
  if (requiredTrainees !== null && a.train && Number(a.train) < requiredTrainees) checks.push("trainees");

  ask(a.size, "large", "sizeUnknown");
  if (a.minimis === "300+") blocks.push("minimisFull");
  else if (a.minimis !== "none") checks.push("minimisCheck");
  ask(a.applied, "applied", "appliedUnknown");
  if (a.linked !== "no") checks.push("linked");
  if (a.funded !== "no") checks.push("funded");
  ask(a.bankrupt, "bankrupt", "bankruptUnknown");

  return { state: blocks.length ? "bad" : checks.length ? "maybe" : "good", blocks: [...new Set(blocks)], checks };
}

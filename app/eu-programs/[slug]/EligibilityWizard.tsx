"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, HelpCircle, Loader2, Minus, X } from "lucide-react";
import { AiSkillsFootage } from "@/app/components/AiSkillsBanner";
import { submitAiSkillsRequest } from "@/app/lib/actions/ai-skills";
import { trackConversion } from "@/lib/conversions";
import { GrantCalculator, HoursChart, LimitsChart, PeopleChart } from "./AiSkillsCharts";
import { normalizeAfm, validAfm } from "@/lib/afm/core";
import { categoryIndex, evaluate, registerCheck, startBudget, minTrainees, type Answers, type CompanyFacts } from "@/lib/ai-skills-check";
import { AI_SKILLS, AI_SKILLS_CATEGORIES, AI_SKILLS_HOURS, AI_SKILLS_MIN_BUDGET, AI_SKILLS_START_SHARE } from "@/lib/ai-skills-content";

type Copy = (typeof AI_SKILLS)["el"];
type CheckCopy = Copy["check"];
type Question = keyof CheckCopy["q"];

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-monks-black";
const pill = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 font-semibold transition-colors ${focus}`;
const primary = `${pill} bg-monks-accent text-white hover:bg-white hover:text-monks-black disabled:opacity-60`;
const secondary = `${pill} border border-white/40 hover:border-white`;
const field = `min-h-12 w-full rounded-lg border border-white/40 bg-monks-dark px-4 text-white ${focus}`;

/** One question with pill answers. `multi` keeps a list, up to `max`. */
function Choices({ id, label, hint, options, value, error, max = 1, onChange }: {
  id: string; label: string; hint?: string; options: string[][]; value: string[]; error?: string; max?: number; onChange: (value: string[]) => void;
}) {
  const pick = (v: string) => {
    if (max === 1) return onChange([v]);
    if (value.includes(v)) return onChange(value.filter((x) => x !== v));
    if (value.length < max) onChange([...value, v]);
  };
  return (
    <fieldset id={`q-${id}`} tabIndex={-1} aria-describedby={error ? `e-${id}` : undefined} className="min-w-0 border-t border-white/15 pb-6 pt-5 focus:outline-none">
      <legend className="float-left w-full font-semibold">{label}</legend>
      {hint && <p className="clear-both pt-1 text-[length:var(--fs-14)] text-neutral-400">{hint}</p>}
      <div className="clear-both flex flex-wrap gap-2 pt-3">
        {options.map(([v, text]) => {
          const on = value.includes(v);
          return (
            <button key={v} type="button" aria-pressed={on} disabled={!on && max > 1 && value.length >= max} onClick={() => pick(v)}
              className={`min-h-11 rounded-full border px-4 transition-colors disabled:opacity-40 ${focus} ${on ? "border-monks-accent bg-monks-accent text-white" : "border-white/40 hover:border-white"}`}>
              {text}
            </button>
          );
        })}
      </div>
      {error && <p id={`e-${id}`} className="pt-2 text-[length:var(--fs-14)] font-semibold text-monks-red-light">{error}</p>}
    </fieldset>
  );
}

/** What one register answered. */
function Register({ name, note, state, label, rows, extra }: {
  name: string; note: string; state: "waiting" | "loading" | "ok" | "none" | "down"; label: string; rows: [string, string | null][]; extra?: string;
}) {
  const Icon = state === "ok" ? Check : state === "none" ? Minus : X;
  return (
    <div className={`relative min-w-0 overflow-hidden rounded-xl border bg-monks-dark p-5 transition duration-500 ${state === "loading" ? "border-monks-accent" : "border-white/15"} ${state === "waiting" ? "opacity-50" : ""}`}>
      {state === "loading" && <span className="ais-scan absolute inset-x-0 top-0 h-16 border-b-2 border-monks-accent bg-gradient-to-b from-transparent to-monks-accent/25" aria-hidden="true" />}
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-[length:var(--fs-22)] font-bold leading-tight">{name}</p><p className="text-[length:var(--fs-14)] text-neutral-400">{note}</p></div>
        {state === "loading"
          ? <Loader2 className="h-8 w-8 shrink-0 animate-spin text-monks-red-light motion-reduce:animate-none" aria-hidden="true" />
          : state !== "waiting" && <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${state === "ok" ? "bg-monks-accent" : "bg-white/15"}`}><Icon className="h-5 w-5" aria-hidden="true" /></span>}
      </div>
      <p className="mt-3 font-semibold">{label}</p>
      {extra && <p className="text-[length:var(--fs-14)] text-neutral-400">{extra}</p>}
      {state === "ok" && (
        <dl className="mt-3 space-y-2 border-t border-white/15 pt-3">
          {rows.filter(([, v]) => v).map(([k, v], i) => (
            <motion.div key={k} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.09, duration: 0.3 }}><dt className="text-[length:var(--fs-14)] text-neutral-400">{k}</dt><dd className="break-words leading-snug">{v}</dd></motion.div>
          ))}
        </dl>
      )}
    </div>
  );
}

/** Can the business take part, from the registers alone: shown before any question. */
function RegisterVerdict({ t, company }: { t: CheckCopy; company: CompanyFacts }) {
  const { closed, bankrupt, year } = registerCheck(company);
  const copy = t.afm.verdict;
  const lines: ["ok" | "pending" | "bad", string][] = [];
  if (closed !== null) lines.push(closed ? ["bad", copy.closed(company.stopped && t.date(company.stopped))] : ["ok", copy.open]);
  if (bankrupt) lines.push(["bad", copy.bankrupt(company.gemiStatus!)]);
  if (year && !closed) lines.push([year === "yes" ? "ok" : year === "no" ? "bad" : "pending", copy.year[year]]);
  if (!lines.length) return null;
  const state = (["bad", "pending", "ok"] as const).find((s) => lines.some(([x]) => x === s))!;
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className={`mt-4 rounded-xl border p-5 ${state === "bad" ? "border-white bg-white text-monks-black" : "border-white/15 bg-monks-dark"}`}>
      <p className="text-[length:var(--fs-22)] font-bold leading-tight">{copy[state]}</p>
      <ul className="mt-3 space-y-2">
        {lines.map(([s, text]) => {
          const Icon = s === "ok" ? Check : s === "bad" ? X : HelpCircle;
          return <li key={text} className="flex items-start gap-3"><span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${s === "pending" ? "bg-white/20" : s === "bad" ? "bg-monks-black" : "bg-monks-accent"}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>{text}</li>;
        })}
      </ul>
    </motion.div>
  );
}

type Props = { open: boolean; onClose: () => void; t: CheckCopy; apps: Copy["apps"]["items"]; /** Example card the visitor came from: preselected as a problem. */ problem: number | null };

/** Stays mounted while closed, so the answers are still there when it opens again. */
export default function EligibilityWizard({ open, onClose, t, apps, problem }: Props) {
  const [step, setStep] = useState(0);
  const [afm, setAfm] = useState("");
  const [company, setCompany] = useState<CompanyFacts | null>(null);
  const [loading, setLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [a, setA] = useState<Answers>({});
  const [systems, setSystems] = useState<string[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [budget, setBudget] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(0);
  const [people, setPeople] = useState<number | null>(null);
  const [hours, setHours] = useState(AI_SKILLS_HOURS.start);
  const [lead, setLead] = useState({ name: "", email: "", phone: "", website: "" });
  const [leadState, setLeadState] = useState<"idle" | "sending" | "done">("idle");
  const [leadError, setLeadError] = useState("");
  const mountedAt = useRef(0);

  /** Runs when the new step is on screen; the first one keeps the dialog's own focus. */
  const arrived = () => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    body.current?.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open) return;
    mountedAt.current ||= Date.now();
    if (problem !== null) setProblems((prev) => (prev.includes(String(problem)) ? prev : [...prev, String(problem)].slice(-3)));
    dialog.current?.showModal();
    document.body.style.overflow = "hidden";
    const element = dialog.current;
    return () => { document.body.style.overflow = ""; element?.close(); };
  }, [open, problem]);

  const found = company && (company.aade === "ok" || company.gemi === "ok") ? company : null;
  const activities = found?.activities ?? [];
  const registers = found && registerCheck(found);
  /** The registers already rule it out: no point in asking the rest. */
  const ruledOut = Boolean(registers && (registers.closed || registers.bankrupt || registers.year === "no"));
  const yesNo = [["yes", t.yes], ["no", t.no], ["unknown", t.unknown]];
  const withUnknown = (options: string[][]) => [...options, ["unknown", t.unknown]];

  // Questions the registers already answered are not asked again.
  const questions: Question[][] = [
    [],
    [...(found?.since ? [] : ["year" as const]), ...(activities.length ? [] : ["activity" as const]), "eme", "paid"],
    ["size", "minimis", "applied", "linked", "funded", "bankrupt"],
    ["own", "job"],
  ];
  const options: Partial<Record<Question, string[][]>> = {
    eme: withUnknown(t.eme), paid: t.paid, minimis: withUnknown(t.minimis), own: withUnknown(t.own),
  };

  async function lookup(event?: FormEvent) {
    event?.preventDefault();
    const number = normalizeAfm(afm);
    if (!validAfm(number)) { setLookupError(t.afm.invalid); return; }
    setLookupError("");
    setCompany(null);
    setLoading(true);
    try {
      const res = await fetch("/api/ai-skills/company-lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ afm: number }) });
      if (!res.ok) { setLookupError(res.status === 400 ? t.afm.invalid : res.status === 429 ? t.afm.limit : t.afm.failed); return; }
      // One JSON line per register: AADE, then GEMI.
      const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
      let facts: CompanyFacts | null = null;
      for (let text = ""; ;) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (text + value).split("\n");
        text = lines.pop() ?? "";
        for (const line of lines) { facts = JSON.parse(line); setCompany(facts); }
      }
      if (!facts) { setLookupError(t.afm.failed); return; }
      const { activities } = facts;
      setA((prev) => ({ ...prev, kad: activities.find((x) => x.main)?.code ?? activities[0]?.code }));
    } catch {
      setCompany(null);
      setLookupError(t.afm.failed);
    } finally {
      setLoading(false);
    }
  }

  function next() {
    const open: string[] = questions[step].filter((q) => !a[q]);
    setMissing(open);
    if (open.length) { document.getElementById(`q-${open[0]}`)?.focus(); return; }
    setStep(step + 1);
  }

  function skipLookup() {
    setCompany(null);
    setA((prev) => ({ ...prev, kad: undefined }));
    setStep(1);
  }

  const ask = (q: Question) => {
    const copy: { q: string; hint?: string } = t.q[q];
    return (
      <Choices key={q} id={q} label={copy.q} hint={copy.hint} options={options[q] ?? yesNo} value={a[q] ? [a[q]!] : []}
        error={missing.includes(q) && !a[q] ? t.missing : undefined}
        onChange={([v]) => { setA({ ...a, [q]: v }); if (q === "own" || q === "eme") setBudget(null); }} />
    );
  };
  const numberField = (q: "staff" | "train") => (
    <div className="border-t border-white/15 pb-6 pt-5">
      <label htmlFor={`n-${q}`} className="font-semibold">{t.q[q].q}</label>
      <p id={`h-${q}`} className="pt-1 text-[length:var(--fs-14)] text-neutral-400">{t.optional}</p>
      <input id={`n-${q}`} aria-describedby={`h-${q}`} inputMode="numeric" maxLength={5} value={a[q] ?? ""}
        onChange={(e) => setA({ ...a, [q]: e.target.value.replace(/\D/g, "") })} className={`${field} mt-3 max-w-32`} />
    </div>
  );

  // ── Result ──
  const index = categoryIndex(a.eme);
  const category = AI_SKILLS_CATEGORIES[index ?? 2];
  const trainees = index !== null && Number(a.staff) > 0 ? minTrainees(Number(a.staff), category.coverage) : null;
  const verdict = evaluate(a, found, trainees);
  const reasons = verdict.state === "bad" ? verdict.blocks : verdict.checks;
  const amount = budget ?? startBudget(a.own, category.budget * AI_SKILLS_START_SHARE, AI_SKILLS_MIN_BUDGET);
  const VerdictIcon = verdict.state === "good" ? Check : verdict.state === "bad" ? X : HelpCircle;
  const verdictText = { good: t.goodText, maybe: t.maybeText, bad: t.badText }[verdict.state];

  const staffCount = Number(a.staff) || 0;
  const trained = people ?? Math.max(1, trainees ?? 1, Number(a.train) || 0);

  async function sendLead(event: FormEvent) {
    event.preventDefault();
    if (leadState !== "idle") return;
    if (!lead.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lead.email.trim())) { setLeadError(t.lead.invalid); return; }
    setLeadError("");
    setLeadState("sending");
    try {
      const res = await submitAiSkillsRequest({
        ...lead, afm: company ? afm : "", company: found, answers: a, systems, problems, budget: amount, people: trained, hours,
        locale: t === AI_SKILLS.en.check ? "en" : "el", elapsedMs: Date.now() - mountedAt.current,
      });
      if (res.success) { setLeadState("done"); trackConversion("euProgramRequest"); return; }
      setLeadError(res.error ?? t.lead.failed);
    } catch {
      setLeadError(t.lead.failed);
    }
    setLeadState("idle");
  }

  const mainActivity = activities.find((x) => x.main) ?? activities[0];
  const titles = [t.afm.title, t.staffTitle, t.termsTitle, t.needsTitle, t[verdict.state]];
  const reset = () => { setA({}); setSystems([]); setProblems([]); setBudget(null); setCompany(null); setAfm(""); setMissing([]); setPeople(null); setHours(AI_SKILLS_HOURS.start); setLeadState("idle"); setStep(0); };

  return (
    <dialog ref={dialog} aria-labelledby="wizard-title" data-lenis-prevent onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) onClose(); }}
      className="m-auto h-dvh max-h-none w-full max-w-none flex-col overflow-hidden border-white/20 bg-monks-black text-base text-white backdrop:bg-monks-black/85 open:flex sm:h-[min(52rem,92dvh)] sm:w-[calc(100%-3rem)] sm:max-w-6xl sm:rounded-2xl sm:border">
      <div className="flex min-h-0 flex-1">
      {step < 4 && (
        <div className="relative hidden w-80 shrink-0 overflow-hidden border-r border-white/15 lg:block" aria-hidden="true">
          {open && <AiSkillsFootage name="brain" />}
          <div className="relative flex h-full flex-col justify-end p-7">
            <p className="break-words text-[length:var(--fs-22)] font-bold leading-tight">{found?.name ?? "AI SKILLS"}</p>
            <p className="mt-2 text-neutral-300">{t.stepOf(step + 1, t.steps.length)}</p>
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-white/15 px-5 pb-4 pt-4 sm:px-8 sm:pt-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id="wizard-title" className="text-lg font-semibold">{t.modalTitle}</h2>
          <button type="button" onClick={onClose} aria-label={t.close} className={`-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/15 ${focus}`}><X className="h-5 w-5" aria-hidden="true" /></button>
        </div>
        <p className="mt-1 text-[length:var(--fs-14)] text-neutral-400 sm:hidden">{t.stepOf(step + 1, t.steps.length)}: {t.steps[step]}</p>
        <ol className="mt-3 flex gap-2">
          {t.steps.map((name, i) => (
            <li key={name} aria-current={i === step ? "step" : undefined} className="flex-1">
              <span className="block h-1 overflow-hidden rounded-full bg-white/20"><motion.span className="block h-full origin-left bg-monks-accent" initial={false} animate={{ scaleX: i <= step ? 1 : 0 }} transition={{ duration: 0.5 }} /></span>
              <span className={`sr-only text-[length:var(--fs-14)] sm:not-sr-only sm:mt-2 sm:block ${i === step ? "font-semibold" : "text-neutral-400"}`}>{name}</span>
            </li>
          ))}
        </ol>
      </div>

      <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 sm:px-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={step} initial={{ opacity: 0, x: 32 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -32 }} transition={{ duration: 0.22 }} onAnimationStart={arrived}>
            {step === 4 && found?.name && <p className="mb-2 text-[length:var(--fs-14)] text-neutral-400">{found.name}</p>}
            <h3 ref={heading} tabIndex={-1} className="mb-5 flex items-center gap-3 text-[length:var(--fs-28)] font-bold leading-tight focus:outline-none">
              {step === 4 && <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white ${verdict.state === "bad" ? "bg-white/20" : "bg-monks-accent"}`}><VerdictIcon className="h-6 w-6" aria-hidden="true" /></span>}
              {titles[step]}
            </h3>

            {step === 0 && (
              <>
                <form onSubmit={lookup} noValidate>
                  <label htmlFor="wizard-afm" className="block font-semibold">{t.afm.label}</label>
                  <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                    <input id="wizard-afm" inputMode="numeric" autoComplete="off" maxLength={14} value={afm} readOnly={loading}
                      aria-invalid={Boolean(lookupError)} aria-describedby="afm-note"
                      onChange={(e) => { setAfm(e.target.value); setCompany(null); setLookupError(""); }}
                      className={`${field} text-[length:var(--fs-22)] font-semibold tabular-nums sm:max-w-60`} />
                    {(loading || !found || found.aade === "down" || found.gemi === "down") && <button type="submit" disabled={loading} className={found ? secondary : primary}>{loading ? t.afm.finding : company ? t.afm.retry : t.afm.find}</button>}
                  </div>
                  {lookupError && <p role="alert" className="mt-2 font-semibold text-monks-red-light">{lookupError}</p>}
                  <p id="afm-note" className="mt-3 max-w-xl text-[length:var(--fs-14)] text-neutral-400">{t.afm.privacy}</p>
                </form>

                <div aria-live="polite">{found && !loading && <RegisterVerdict t={t} company={found} />}</div>
                {(loading || company) && (
                  <div aria-live="polite" className="mt-6 grid items-start gap-4 sm:grid-cols-2">
                    <Register name={t.afm.aade} note={t.afm.aadeNote} state={company?.aade ?? "loading"} label={company ? t.afm.state[company.aade] : t.afm.finding}
                      rows={[[t.afm.fields.name, company?.name ?? null], [t.afm.fields.status, company?.aadeActive ? t.afm.active : t.afm.inactive], [t.afm.fields.form, company?.legalForm ?? null], [t.afm.fields.city, company?.city ?? null], [t.afm.fields.since, company?.since ? t.date(company.since) : null], [t.afm.fields.stopped, company?.stopped ? t.date(company.stopped) : null], [t.afm.fields.kad, mainActivity ? `${mainActivity.code} ${mainActivity.text}` : null]]} />
                    <Register name={t.afm.gemi} note={t.afm.gemiNote} state={!company ? "waiting" : loading ? "loading" : company.gemi} label={!company ? t.afm.waiting : loading ? t.afm.finding : t.afm.state[company.gemi]}
                      extra={!loading && company?.gemi === "none" ? t.afm.gemiNone : undefined}
                      rows={[[t.afm.fields.name, company?.aade !== "ok" ? company?.name ?? null : null], [t.afm.fields.number, company?.gemiNumber ?? null], [t.afm.fields.status, company?.gemiStatus ?? null], [t.afm.fields.founded, company?.gemiSince ? t.date(company.gemiSince) : null]]} />
                  </div>
                )}
                {company && !loading && !found && <p className="mt-4 font-semibold">{t.afm.notFound}</p>}
              </>
            )}

            {step === 1 && (
              <>
                {activities.length > 0 && (
                  <div className="border-t border-white/15 pb-6 pt-5">
                    <label htmlFor="wizard-kad" className="font-semibold">{t.kad.q}</label>
                    <select id="wizard-kad" value={a.kad ?? ""} onChange={(e) => setA({ ...a, kad: e.target.value })} className={`${field} mt-3 text-ellipsis`}>
                      {activities.map((x) => <option key={x.code} value={x.code}>{x.code} {x.text.slice(0, 110)}{x.main ? ` (${t.kad.main})` : ""}</option>)}
                      <option value="unknown">{t.unknown}</option>
                    </select>
                  </div>
                )}
                <div className="grid sm:grid-cols-2 sm:gap-x-10">{questions[1].filter((q) => q !== "paid").map(ask)}{numberField("staff")}{numberField("train")}{ask("paid")}</div>
              </>
            )}

            {step === 2 && <><div className="grid sm:grid-cols-2 sm:gap-x-10">{questions[2].map(ask)}</div></>}

            {step === 3 && (
              <>
                <Choices id="problems" label={t.q.problems.q} hint={t.q.problems.hint} max={3} options={t.problems.map((x, i) => [String(i), x])} value={problems} onChange={setProblems} />
                <Choices id="systems" label={t.q.systems.q} hint={t.q.systems.hint} max={t.systems.length} options={t.systems.map((x, i) => [String(i), x])} value={systems}
                  onChange={(v) => { const none = String(t.systems.length - 1); setSystems(v.at(-1) === none ? [none] : v.filter((x) => x !== none)); }} />
                <div className="grid sm:grid-cols-2 sm:gap-x-10">{questions[3].map(ask)}</div>
              </>
            )}

            {step === 4 && (
              <>
                <div className="grid items-start gap-6 lg:grid-cols-[1fr_21rem]">
                  <div className="min-w-0">
                    <p className="text-lg">{verdictText}</p>
                    {reasons.length > 0 && <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">{reasons.map((x) => <li key={x} className="border-t border-white/15 py-2.5">{t.reasons[x]}</li>)}</ul>}
                    {verdict.state !== "bad" && (
                      <>
                        <h4 className="mb-4 mt-6 text-[length:var(--fs-22)] font-bold">{t.planTitle}</h4>
                        <div className="grid items-start gap-4 sm:grid-cols-2">
                          <GrantCalculator id="wizard-budget" t={t} amount={amount} max={category.budget} onChange={setBudget} />
                          <LimitsChart t={t} budget={amount} job={a.job !== "no"} />
                          <PeopleChart t={t} people={trained} staff={staffCount} minimum={trainees} onChange={setPeople} />
                          <HoursChart t={t} people={trained} hours={hours} onChange={setHours} />
                        </div>
                        {problems.some((i) => apps[Number(i)]) && (
                          <>
                            <h4 className="mt-7 text-[length:var(--fs-22)] font-bold">{t.first}</h4>
                            <ul className="mt-3 space-y-3">{problems.map((i) => apps[Number(i)]).filter(Boolean).map((x) => <li key={x.title}><p className="font-semibold">{x.title}</p><p className="text-neutral-300">{x.text}</p></li>)}</ul>
                          </>
                        )}
                      </>
                    )}
                  </div>

                  <form id="wizard-lead" onSubmit={sendLead} noValidate className="rounded-2xl border border-monks-accent bg-monks-dark p-5 sm:p-6 lg:sticky lg:top-0">
                    {leadState === "done" ? (
                      <div role="status">
                        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex h-14 w-14 items-center justify-center rounded-full bg-monks-accent"><Check className="h-8 w-8" aria-hidden="true" /></motion.span>
                        <p className="mt-4 text-[length:var(--fs-28)] font-bold">{t.lead.done}</p>
                        <p className="mt-1 text-neutral-300">{t.lead.doneText}</p>
                      </div>
                    ) : (
                      <>
                        <h4 className="text-[length:var(--fs-22)] font-bold leading-tight">{t.lead.title}</h4>
                        <p className="mt-2 text-neutral-300">{t.lead.text}</p>
                        <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden"><input type="text" name="website" aria-label="Website" tabIndex={-1} autoComplete="off" value={lead.website} onChange={(e) => setLead({ ...lead, website: e.target.value })} /></div>
                        {([["name", "text", "name"], ["email", "email", "email"], ["phone", "tel", "tel"]] as const).map(([key, type, autoComplete]) => (
                          <div key={key} className="mt-4">
                            <label htmlFor={`lead-${key}`} className="flex justify-between font-semibold">{t.lead[key]}{key === "phone" && <span className="text-[length:var(--fs-14)] font-normal text-neutral-400">{t.lead.phoneHint}</span>}</label>
                            <input id={`lead-${key}`} type={type} autoComplete={autoComplete} maxLength={120} required={key !== "phone"} value={lead[key]} onChange={(e) => setLead({ ...lead, [key]: e.target.value })} className={`${field} mt-1.5`} />
                          </div>
                        ))}
                        {leadError && <p role="alert" className="mt-3 font-semibold text-monks-red-light">{leadError}</p>}
                        <button type="submit" disabled={leadState === "sending"} className={`${primary} mt-5 w-full`}>{leadState === "sending" ? t.lead.sending : t.lead.send}</button>
                        <p className="mt-3 text-[length:var(--fs-14)] text-neutral-400">{t.lead.privacy}</p>
                      </>
                    )}
                  </form>
                </div>
                <p className="mt-6 text-[length:var(--fs-14)] text-neutral-400">{t.disclaimer}</p>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex shrink-0 flex-wrap gap-3 border-t border-white/15 px-5 py-4 sm:px-8">
        {step === 0 && found && <button type="button" disabled={loading} onClick={() => setStep(ruledOut ? 4 : 1)} className={primary}>{!loading && ruledOut ? t.afm.seeResult : t.afm.confirm}</button>}
        {step === 0 && found && !loading && <button type="button" onClick={() => { setCompany(null); setAfm(""); document.getElementById("wizard-afm")?.focus(); }} className={secondary}>{t.afm.change}</button>}
        {step === 0 && !found && <button type="button" disabled={loading} onClick={skipLookup} className={secondary}>{t.afm.skip}</button>}
        {step > 0 && step < 4 && <button type="button" onClick={next} className={primary}>{step === 3 ? t.finish : t.next}</button>}
        {step === 4 && leadState !== "done" && <button type="button" onClick={() => { document.getElementById("wizard-lead")?.scrollIntoView({ behavior: "smooth", block: "start" }); document.getElementById("lead-name")?.focus({ preventScroll: true }); }} className={`${primary} lg:hidden`}>{t.lead.send}</button>}
        {step > 0 && <button type="button" onClick={() => setStep(ruledOut ? 0 : step - 1)} className={secondary}>{t.back}</button>}
        {step === 4 && <button type="button" onClick={reset} className={`${secondary} max-sm:hidden`}>{t.restart}</button>}
      </div>
      </div>
      </div>
    </dialog>
  );
}

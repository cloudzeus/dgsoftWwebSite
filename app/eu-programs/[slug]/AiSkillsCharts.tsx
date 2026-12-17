"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animate, motion, useReducedMotion } from "framer-motion";
import { AI_SKILLS, AI_SKILLS_HOURS, AI_SKILLS_MIN_BUDGET, AI_SKILLS_TRAINING_RATE } from "@/lib/ai-skills-content";

type CheckCopy = (typeof AI_SKILLS)["el"]["check"];

const ease = [0.16, 1, 0.3, 1] as const;
const slider = "h-11 w-full cursor-pointer accent-monks-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";
const card = "min-w-0 rounded-2xl border border-white/15 bg-monks-dark p-5 text-white sm:p-6";
const small = "text-[length:var(--fs-14)] leading-relaxed text-neutral-400";

/** Counts from the previous value to the new one. */
export function Count({ value, format = String }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const still = useReducedMotion();
  useEffect(() => {
    const controls = animate(shown.current, value, {
      duration: still ? 0 : 0.8, ease,
      onUpdate: (n) => { shown.current = n; if (ref.current) ref.current.textContent = format(Math.round(n)); },
    });
    return () => controls.stop();
  }, [value, format, still]);
  return <><span ref={ref} aria-hidden="true" className="tabular-nums">{format(0)}</span><span className="sr-only">{format(value)}</span></>;
}

/** Grant ring with a budget slider: 70% red, own share white. */
export function GrantCalculator({ id, t, amount, max, onChange, children }: { id: string; t: CheckCopy; amount: number; max: number; onChange: (amount: number) => void; children?: ReactNode }) {
  const still = useReducedMotion();
  const grant = Math.round(amount * 0.7);
  const sweep = { duration: still ? 0 : 1.4, ease };
  return (
    <div className={card}>
      <div className="relative mx-auto max-w-72">
        <svg viewBox="0 0 200 200" className="w-full -rotate-90" aria-hidden="true">
          <circle cx="100" cy="100" r="86" fill="none" stroke="#262626" strokeWidth="16" />
          <motion.circle cx="100" cy="100" r="86" fill="none" stroke="#e60000" strokeWidth="16" initial={{ pathLength: 0 }} whileInView={{ pathLength: 0.695 }} viewport={{ once: true }} transition={sweep} />
          <motion.circle cx="100" cy="100" r="86" fill="none" stroke="#fff" strokeWidth="16" style={{ rotate: 252, transformOrigin: "100px 100px" }} initial={{ pathLength: 0 }} whileInView={{ pathLength: 0.295 }} viewport={{ once: true }} transition={{ ...sweep, delay: still ? 0 : 0.5 }} />
        </svg>
        <p className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[length:var(--fs-14)] text-neutral-300">{t.grant} {t.upTo}</span>
          <span className="text-[length:var(--fs-28)] font-bold leading-tight"><Count value={grant} format={t.money} /></span>
        </p>
      </div>
      <p className="mt-4 flex items-baseline justify-between gap-3"><span className="flex items-center gap-2"><span className="h-3 w-3 bg-white" aria-hidden="true" />{t.own70} {t.from}</span><strong className="whitespace-nowrap text-[length:var(--fs-22)]"><Count value={amount - grant} format={t.money} /></strong></p>
      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 border-t border-white/15 pt-4">
        <label htmlFor={id}>{t.budget}</label>
        <output htmlFor={id} className="text-[length:var(--fs-22)] font-bold tabular-nums">{t.money(amount)}</output>
      </div>
      <input id={id} type="range" min={AI_SKILLS_MIN_BUDGET} max={max} step={1000} value={amount} aria-valuetext={t.money(amount)} onChange={(e) => onChange(Number(e.target.value))} className={slider} />
      {children}
      <p className={`mt-2 ${small}`}>{t.note}</p>
    </div>
  );
}

/** People to train, out of the staff. Above 60 employees each figure stands for a share of them. */
export function PeopleChart({ t, people, staff, minimum, onChange }: { t: CheckCopy; people: number; staff: number; minimum: number | null; onChange: (n: number) => void }) {
  const total = Math.max(staff, people);
  const cells = Math.min(total, 60);
  const filled = Math.max(1, Math.round((people / total) * cells));
  return (
    <div className={card}>
      <p className="font-semibold">{t.charts.people}</p>
      <p className="mt-1"><strong className="text-[length:var(--fs-40)] leading-none"><Count value={people} /></strong>{staff > 0 && <span className="ml-2 text-neutral-300">{t.charts.outOf(staff)}</span>}</p>
      <div className="mt-4 flex min-h-16 flex-wrap content-start gap-1.5" aria-hidden="true">
        {Array.from({ length: cells }, (_, i) => (
          <motion.svg key={i} viewBox="0 0 12 22" className={`h-7 w-4 transition-colors duration-300 ${i < filled ? "text-monks-accent" : "text-neutral-700"}`} fill="currentColor"
            initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.02, duration: 0.3 }}>
            <circle cx="6" cy="4" r="4" /><path d="M0 22v-7a6 6 0 0 1 12 0v7z" />
          </motion.svg>
        ))}
      </div>
      <input type="range" aria-label={t.charts.people} min={1} max={Math.max(staff || 50, people)} value={people} onChange={(e) => onChange(Number(e.target.value))} className={`mt-2 ${slider}`} />
      {minimum && <p className={people < minimum ? "font-semibold text-monks-red-light" : small}>{t.traineesMin(minimum)}</p>}
    </div>
  );
}

/** Live training hours and their estimated total cost. */
export function HoursChart({ t, people, hours, onChange }: { t: CheckCopy; people: number; hours: number; onChange: (n: number) => void }) {
  const total = people * hours;
  return (
    <div className={card}>
      <p className="font-semibold">{t.charts.hours}</p>
      <p className="mt-1"><strong className="text-[length:var(--fs-40)] leading-none"><Count value={total} format={t.charts.number} /></strong><span className="ml-2 text-neutral-300">{t.charts.hoursSplit(people, hours)}</span></p>
      <div className="mt-4 flex h-16 items-end gap-1" aria-hidden="true">
        {Array.from({ length: 17 }, (_, i) => AI_SKILLS_HOURS.min + i * 5).map((h, i) => (
          <motion.span key={h} className={`flex-1 origin-bottom rounded-t-sm transition-colors duration-300 ${h <= hours ? "bg-monks-accent" : "bg-neutral-700"}`} style={{ height: `${25 + (i / 16) * 75}%` }}
            initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.02, duration: 0.5, ease }} />
        ))}
      </div>
      <input type="range" aria-label={t.charts.perPerson} aria-valuetext={t.charts.hoursSplit(people, hours)} min={AI_SKILLS_HOURS.min} max={AI_SKILLS_HOURS.max} step={5} value={hours} onChange={(e) => onChange(Number(e.target.value))} className={`mt-2 ${slider}`} />
      <p className="font-semibold">{t.charts.cost(t.money(total * AI_SKILLS_TRAINING_RATE))}</p>
    </div>
  );
}

/** The ceiling of each expense at this budget (section 6.1). */
export function LimitsChart({ t, budget, job }: { t: CheckCopy; budget: number; job: boolean }) {
  const limits = [8_000, 15_000, 15_000, budget * 0.3, Math.min(12_000, budget * 0.15), Math.min(45_000, budget * 0.5)].map((n) => Math.round(Math.min(n, budget)));
  const rows = t.charts.limits.map((name, i) => ({ name, value: limits[i] })).filter((_, i) => job || i !== 5);
  const top = Math.max(...rows.map((r) => r.value));
  return (
    <div className={card}>
      <p className="font-semibold">{t.charts.limitsTitle}</p>
      <dl className="mt-4 space-y-3">
        {rows.map((r, i) => (
          <div key={r.name}>
            <div className="flex justify-between gap-3"><dt>{r.name}</dt><dd className="shrink-0 font-semibold"><Count value={r.value} format={t.money} /></dd></div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-neutral-800" aria-hidden="true">
              <motion.div className="h-full origin-left rounded-full bg-monks-accent" initial={{ scaleX: 0 }} animate={{ scaleX: r.value / top }} transition={{ delay: i * 0.08, duration: 0.8, ease }} />
            </div>
          </div>
        ))}
      </dl>
      <p className={`mt-4 ${small}`}>{t.charts.limitsNote}</p>
    </div>
  );
}

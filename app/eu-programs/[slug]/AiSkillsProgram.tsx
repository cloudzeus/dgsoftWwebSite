"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, MotionConfig } from "framer-motion";
import Image from "next/image";
import { Award, Check, Cloud, Cpu, ExternalLink, GraduationCap, MessagesSquare, Phone, UserPlus, X } from "lucide-react";
import Navigation from "@/app/components/Navigation";
import Footer from "@/app/components/Footer";
import { Video } from "@/app/components/Video";
import { AiSkillsCountdown, AiSkillsFootage } from "@/app/components/AiSkillsBanner";
import { useLocale } from "@/app/context/LocaleContext";
import { AI_SKILLS, AI_SKILLS_CATEGORIES, AI_SKILLS_CHECK_HASH } from "@/lib/ai-skills-content";
import { GrantCalculator } from "./AiSkillsCharts";
import EligibilityWizard from "./EligibilityWizard";

type Copy = (typeof AI_SKILLS)["el"];

const wrap = "mx-auto max-w-[1400px] px-6 md:px-12";
const section = "py-16 md:py-24";
const h2 = "text-balance text-[length:var(--fs-40)] font-bold leading-tight";
const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-monks-accent focus-visible:ring-offset-2";
const pill = `inline-flex min-h-14 items-center justify-center rounded-full px-8 font-semibold transition-colors ${focus}`;
const ABOUT_ICONS = [GraduationCap, Award, MessagesSquare, Cpu, Cloud, UserPlus];

/** Small pictures for the six examples, all decorative: the card text says the same. */
function AppPicture({ index, t, locale }: { index: number; t: Copy; locale: string }) {
  if (index === 0) return <Image src={`/ai-skills/tablet-${locale}.webp`} alt="" fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover object-[50%_88%]" />;
  if (index === 1) return (
    <svg viewBox="0 0 400 225" className="h-full w-full bg-white" fontSize="15" fontWeight="600">
      <path d="M28 40 90 56 150 84 210 106 210 190 28 190Z" fill="#e5e5e5" />
      <motion.path initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} transition={{ duration: 1.2 }} viewport={{ once: true }} d="M28 40 90 56 150 84 210 106" fill="none" stroke="#0a0a0a" strokeWidth="4" strokeLinejoin="round" />
      <motion.path initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} transition={{ delay: 1, duration: 0.6 }} viewport={{ once: true }} d="M210 106 280 136 372 188" fill="none" stroke="#e60000" strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" />
      <path d="M28 190H372" stroke="#737373" />
      <circle cx="210" cy="106" r="6" fill="#0a0a0a" /><text x="210" y="92" textAnchor="middle" fill="#0a0a0a">{t.stock.today}</text>
      <circle cx="280" cy="136" r="8" fill="#e60000" />
      <rect x="180" y="26" width="196" height="34" rx="17" fill="#e60000" /><text x="278" y="48" textAnchor="middle" fill="#fff">{t.stock.order}</text>
      <path d="M280 60V126" stroke="#e60000" strokeWidth="2" />
    </svg>
  );
  if (index === 2) return (
    <div className="flex h-full items-center gap-5 bg-white p-5 text-monks-black">
      <svg viewBox="0 0 120 100" className="w-2/5 shrink-0"><rect width="120" height="100" rx="8" fill="#e5e5e5" /><path d="M18 42h84v9H18zM28 51h7v32h-7zM85 51h7v32h-7z" fill="#8a0000" /></svg>
      <div className="min-w-0">
        <p className="flex flex-wrap gap-1 text-[length:var(--fs-13)]">{t.shop.tags.map((x) => <span key={x} className="rounded border border-neutral-400 px-1.5">{x}</span>)}</p>
        <p className="mt-2 text-lg font-bold">{t.shop.name}</p>
        <p className="text-[length:var(--fs-14)] leading-snug">{t.shop.text}</p>
      </div>
    </div>
  );
  if (index === 3) return (
    <div className="flex h-full flex-col justify-center gap-4 bg-monks-accent p-6 text-white">
      <div className="flex items-center gap-3"><Phone className="h-7 w-7 shrink-0" />
        <svg viewBox="0 0 220 40" className="h-10 flex-1" preserveAspectRatio="none">{[8, 18, 30, 14, 36, 22, 10, 28, 38, 20, 12, 32, 24, 8, 26, 34, 16, 10, 22, 12].map((h, i) => <rect key={i} x={i * 11} y={20 - h / 2} width="5" height={h} rx="2.5" fill="#fff" className="ais-wave" style={{ animationDelay: `${i * -0.13}s` }} />)}</svg>
      </div>
      <div className="rounded-lg bg-white p-4 text-monks-black">
        {t.phone.lines.map(([name, qty]) => <p key={name} className="flex justify-between"><span>{name}</span><strong>{qty}</strong></p>)}
        <p className="mt-2 flex items-center gap-2 border-t border-neutral-300 pt-2 font-semibold text-monks-accent"><Check className="h-4 w-4" />{t.phone.confirm}</p>
      </div>
    </div>
  );
  if (index === 4) return (
    <svg viewBox="0 0 400 225" className="h-full w-full bg-neutral-900" fontSize="15" fontWeight="600">
      <path d="M0 60H400M0 130H400M0 195H400M70 0V225M165 0V225M260 0V225M345 0V225" stroke="#404040" strokeWidth="7" />
      <path d="M70 195V130H165V60H260V130H345" fill="none" stroke="#e60000" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="70" cy="195" r="9" fill="#fff" /><circle r="8" fill="#fff" className="ais-route" /><circle cx="165" cy="60" r="7" fill="#fff" /><circle cx="345" cy="130" r="13" fill="#e60000" stroke="#fff" strokeWidth="4" />
      <rect x="262" y="76" width="124" height="32" rx="16" fill="#fff" /><text x="324" y="97" textAnchor="middle" fill="#0a0a0a">{t.route.eta}</text>
    </svg>
  );
  return (
    <>
      <Video src="/ai-skills/factory.mp4" poster="/ai-skills/factory.webp" priority="card" />
      <span className="ais-scan absolute inset-x-0 top-0 h-12 border-b border-white/80 bg-gradient-to-b from-transparent to-white/15" />
      <span className="absolute left-[44%] top-[55%] h-[24%] w-[20%] border-2 border-white"><span className="absolute -top-7 left-[-2px] whitespace-nowrap bg-white px-2 text-[length:var(--fs-13)] font-semibold leading-6 text-monks-black">{t.defect}</span></span>
    </>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-b border-white/20">
      <summary className={`flex min-h-20 cursor-pointer list-none items-center justify-between gap-6 text-[length:var(--fs-22)] font-semibold text-white ${focus}`}>
        {title}<span className="text-4xl font-normal text-monks-red-light group-open:rotate-45" aria-hidden="true">+</span>
      </summary>
      <div className="pb-12 pt-2">{children}</div>
    </details>
  );
}

export default function AiSkillsProgram({ officialUrl }: { officialUrl: string }) {
  const locale = useLocale();
  const t = AI_SKILLS[locale];
  const [wizardOpen, setWizardOpen] = useState(false);
  const [problem, setProblem] = useState<number | null>(null);
  const [budget, setBudget] = useState<number>(AI_SKILLS_CATEGORIES[2].budget);
  const [barVisible, setBarVisible] = useState(false);
  const hero = useRef<HTMLElement>(null);
  const end = useRef<HTMLDivElement>(null);

  const openWizard = (fromCard: number | null = null) => { setProblem(fromCard); setWizardOpen(true); };

  // Links from the banners land here with the hash and open the check straight away.
  useEffect(() => {
    const fromHash = () => {
      if (window.location.hash !== AI_SKILLS_CHECK_HASH) return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      setWizardOpen(true);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  // The bottom bar shows between the hero and the footer, where no other button competes with it.
  useEffect(() => {
    const visible = new Map<Element, boolean>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((e) => visible.set(e.target, e.isIntersecting));
      setBarVisible(![...visible.values()].some(Boolean));
    });
    [hero.current, end.current].forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <MotionConfig reducedMotion="user">
    <main className="min-h-screen bg-monks-black text-base text-neutral-300">
      <Navigation />

      <section ref={hero} className="relative overflow-hidden">
        <AiSkillsFootage name="skyline" />
        <div className={`${wrap} relative pb-16 pt-32 md:pb-20 md:pt-44`}>
          <p className="mb-5 text-[length:var(--fs-22)] font-bold text-white">AI SKILLS</p>
          <h1 className="text-balance text-display-md font-bold text-white">
            {t.title} <span className="text-monks-red-light">{t.titleHighlight}</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white">{t.intro}</p>
          <div className="mt-9 flex flex-wrap items-center gap-x-12 gap-y-7">
            <button type="button" onClick={() => openWizard()} className={`${pill} bg-monks-accent text-white hover:bg-white hover:text-monks-black`}>{t.cta}</button>
            <AiSkillsCountdown />
          </div>
        </div>
      </section>

      <section className="bg-monks-dark">
        <div className={`${wrap} ${section} grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16`}>
          <div>
            <h2 className={`${h2} text-white`}>{t.about.title}</h2>
            <p className="mt-4 text-lg leading-relaxed">{t.about.text}</p>
            <div className="mt-7 aspect-video overflow-hidden rounded-2xl" aria-hidden="true"><Video src="/ai-skills/office.mp4" poster="/ai-skills/office.webp" priority="card" /></div>
          </div>
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {t.about.items.map((item, i) => {
              const Icon = ABOUT_ICONS[i];
              return (
                <li key={item.name} className="flex flex-col border-t border-white/20 py-6">
                  <div className="flex items-center justify-between">
                    <Icon className="h-8 w-8 text-monks-red-light" strokeWidth={1.5} aria-hidden="true" />
                    <strong className="text-[length:var(--fs-28)] leading-none text-white tabular-nums">{item.rate}%</strong>
                  </div>
                  <h3 className="mt-4 text-[length:var(--fs-22)] font-semibold text-white">{item.name}</h3>
                  <p className="mt-1 leading-relaxed">{item.text}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section id="check" className="relative scroll-mt-20 overflow-hidden text-white">
        <AiSkillsFootage name="brain" />
        <div className={`${wrap} ${section} relative grid items-center gap-10 lg:grid-cols-[7fr_5fr] lg:gap-16`}>
          <div>
            <h2 className={h2}>{t.check.title}</h2>
            <p className="mt-3 text-lg">{t.check.text}</p>
            <ol className="mt-7">
              {t.check.intro.map(([name, text], i) => (
                <motion.li key={name} initial={{ opacity: 0, x: -32 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.15, duration: 0.5 }} className="border-t border-white/25 py-4"><h3 className="text-[length:var(--fs-22)] font-bold">{name}</h3><p className="mt-1 text-neutral-200">{text}</p></motion.li>
              ))}
            </ol>
            <button type="button" onClick={() => openWizard()} className={`${pill} mt-3 bg-monks-accent text-white hover:bg-white hover:text-monks-black`}>{t.check.open}</button>
          </div>
          <GrantCalculator id="page-budget" t={t.check} amount={budget} max={AI_SKILLS_CATEGORIES[2].budget} onChange={setBudget} />
        </div>
      </section>

      <section className={`${wrap} ${section}`}>
        <h2 className={`${h2} text-white`}>{t.apps.title}</h2>
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {t.apps.items.map((app, i) => (
            <motion.li key={app.title} initial={{ opacity: 0, y: 32 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ delay: (i % 3) * 0.1, duration: 0.5 }} className="flex flex-col overflow-hidden rounded-2xl bg-monks-gray">
              <div className="relative aspect-video overflow-hidden" aria-hidden="true"><AppPicture index={i} t={t} locale={locale} /></div>
              <div className="flex flex-1 flex-col p-6">
                <h3 className="text-[length:var(--fs-22)] font-semibold leading-snug text-white">{app.title}</h3>
                <p className="mb-5 mt-2 leading-relaxed">{app.text}</p>
                <p className="mt-auto border-t border-white/15 pt-4 text-[length:var(--fs-14)]"><span className="text-neutral-400">{t.apps.needs}:</span> <span className="text-white">{app.needs}</span></p>
                <button type="button" onClick={() => openWizard(i)} className={`mt-4 inline-flex min-h-12 items-center justify-center rounded-full border border-white/40 px-5 font-semibold text-white transition-colors hover:border-monks-accent hover:bg-monks-accent ${focus}`}>{t.check.pick}</button>
              </div>
            </motion.li>
          ))}
        </ul>
        <p className="mt-5 text-[length:var(--fs-14)] text-neutral-400">{t.apps.note}</p>
      </section>

      <section className="bg-monks-dark">
        <div className={`${wrap} ${section} grid items-center gap-10 lg:grid-cols-2 lg:gap-16`}>
          <Image src="/ai-skills/team.webp" alt="" width={1400} height={933} sizes="(min-width: 1024px) 50vw, 100vw" className="rounded-2xl" />
          <div>
            <h2 className={`${h2} text-white`}>{t.steps.title}</h2>
            <ol className="mt-7">
              {t.steps.items.map(([name, text]) => (
                <li key={name} className="border-t border-white/20 py-4"><h3 className="text-[length:var(--fs-22)] font-bold text-monks-red-light">{name}</h3><p className="text-lg text-white">{text}</p></li>
              ))}
            </ol>
            <button type="button" onClick={() => openWizard()} className={`${pill} mt-4 bg-monks-accent text-white hover:bg-white hover:text-monks-black`}>{t.check.open}</button>
          </div>
        </div>
      </section>

      <section id="terms" className={`${wrap} ${section}`}>
        <h2 className={`${h2} mb-6 text-white`}>{t.details}</h2>
        <Fold title={t.who.title}>
          <ul className="max-w-3xl space-y-4">
            {t.who.items.map((x) => <li key={x} className="flex gap-4"><Check className="mt-0.5 h-5 w-5 shrink-0 text-monks-red-light" aria-hidden="true" />{x}</li>)}
          </ul>
          <h3 className="mb-4 mt-10 font-semibold text-white">{t.who.excludedTitle}</h3>
          <ul className="max-w-3xl space-y-4">
            {t.who.excluded.map((x) => <li key={x} className="flex gap-4"><X className="mt-0.5 h-5 w-5 shrink-0 text-neutral-500" aria-hidden="true" />{x}</li>)}
          </ul>
        </Fold>
        <Fold title={t.expenses.title}>
          <p className="mb-6">{t.expenses.text}</p>
          <table className="w-full text-left tabular-nums">
            <thead>
              <tr className="border-b border-white/30 text-neutral-400">
                <th className="py-3 pr-4 font-medium">{t.expenses.cols[0]}</th>
                <th className="hidden py-3 pr-4 font-medium md:table-cell">{t.expenses.cols[1]}</th>
                <th className="py-3 text-right font-medium">{t.expenses.cols[2]}</th>
              </tr>
            </thead>
            <tbody>
              {t.expenses.rows.map((r) => (
                <tr key={r.name} className="border-b border-white/15">
                  <td className="py-4 pr-4 text-white">
                    {r.name}{r.required && <span className="text-monks-red-light"> · {t.expenses.required}</span>}
                    <span className="mt-1 block text-neutral-400 md:hidden">{r.limit}</span>
                  </td>
                  <td className="hidden py-4 pr-4 md:table-cell">{r.limit}</td>
                  <td className="py-4 text-right font-semibold text-white">{r.rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3 className="mb-2 mt-10 font-semibold text-white">{t.expenses.notTitle}</h3>
          <p className="max-w-3xl leading-relaxed">{t.expenses.not}</p>
        </Fold>
        <Fold title={t.faq.title}>
          <dl className="max-w-3xl space-y-8">
            {t.faq.items.map(([q, a]) => <div key={q}><dt className="font-semibold text-white">{q}</dt><dd className="mt-2 leading-relaxed">{a}</dd></div>)}
          </dl>
        </Fold>
        <p className="mt-12 max-w-3xl text-[length:var(--fs-14)] leading-relaxed text-neutral-400">{t.disclaimer}</p>
        <a href={officialUrl} target="_blank" rel="noopener noreferrer" className={`mt-2 inline-flex min-h-11 items-center gap-2 text-white underline underline-offset-4 ${focus}`}>
          {t.official}<ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </section>

      <div ref={end}><Footer /></div>
      <div inert={!barVisible || wizardOpen} className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/20 bg-monks-black/95 transition-transform duration-300 ${barVisible && !wizardOpen ? "" : "translate-y-full"}`}>
        <div className={`${wrap} flex items-center justify-between gap-4 py-3`}>
          <p className="hidden text-lg font-semibold text-white sm:block">{t.check.ready}</p>
          <button type="button" onClick={() => openWizard()} className={`${pill} w-full bg-monks-accent text-white hover:bg-white hover:text-monks-black sm:w-auto`}>{t.check.open}</button>
        </div>
      </div>
      <EligibilityWizard key={locale} open={wizardOpen} onClose={() => setWizardOpen(false)} t={t.check} apps={t.apps.items} problem={problem} />
    </main>
    </MotionConfig>
  );
}

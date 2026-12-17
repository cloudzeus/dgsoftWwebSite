"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Video } from "./Video";
import { useLocale } from "@/app/context/LocaleContext";
import { AI_SKILLS, AI_SKILLS_CHECK_HASH, AI_SKILLS_DEADLINE, AI_SKILLS_OPENS, AI_SKILLS_PATH } from "@/lib/ai-skills-content";

/** Days to the next programme date. Filled in on the client, so a cached page never shows an old number. */
export function AiSkillsCountdown() {
  const t = AI_SKILLS[useLocale()].countdown;
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
  const opened = now !== null && now >= AI_SKILLS_OPENS.getTime();
  const days = now === null ? 0 : Math.ceil(((opened ? AI_SKILLS_DEADLINE : AI_SKILLS_OPENS).getTime() - now) / 86_400_000);
  return (
    <p className={`flex min-h-16 items-center gap-4 text-white ${days > 0 ? "" : "invisible"}`}>
      <span className="text-6xl font-bold leading-none tabular-nums">{days}</span>
      <span className="max-w-[11rem] text-lg leading-snug">{(opened ? t.open : t.before)(days)}</span>
    </p>
  );
}

/** Decorative footage behind a section, darkened on the side where the text sits. */
export function AiSkillsFootage({ name }: { name: "brain" | "skyline" }) {
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <Video src={`/ai-skills/${name}.mp4`} poster={`/ai-skills/${name}.webp`} priority="card" />
      <div className="absolute inset-0 bg-monks-black/65 md:bg-transparent md:bg-gradient-to-r md:from-monks-black md:via-monks-black/75 md:to-monks-black/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-monks-black via-transparent to-monks-black/60" />
    </div>
  );
}

/** Hero banner for the AI SKILLS programme. `underNav` clears the fixed navigation. */
export default function AiSkillsBanner({ underNav = false }: { underNav?: boolean }) {
  const t = AI_SKILLS[useLocale()].banner;
  return (
    <section aria-labelledby="ai-skills-banner" className="relative overflow-hidden bg-monks-black text-white">
      <AiSkillsFootage name="brain" />
      <div className={`relative mx-auto flex min-h-[44rem] max-w-[1800px] flex-col justify-center px-6 md:px-12 ${underNav ? "pb-20 pt-36" : "py-24"}`}>
        <p className="mb-6 text-[length:var(--fs-22)] font-bold">AI SKILLS</p>
        <h2 id="ai-skills-banner" className="max-w-4xl text-balance text-display-md font-bold">
          {t.title} <span className="text-monks-red-light">{t.highlight}</span>
        </h2>
        <dl className="mt-10 flex flex-wrap gap-x-14 gap-y-6">
          {t.figures.map(([value, label]) => (
            <div key={value} className="flex flex-col-reverse">
              <dt className="text-lg text-neutral-200">{label}</dt>
              <dd className="text-[length:var(--fs-40)] font-bold leading-tight tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-5">
          <Link href={AI_SKILLS_PATH + AI_SKILLS_CHECK_HASH} className="inline-flex min-h-14 items-center gap-3 rounded-full bg-monks-accent px-8 font-semibold transition-colors hover:bg-white hover:text-monks-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-monks-black">
            {t.cta}<ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
          <p>{t.dates}</p>
        </div>
      </div>
    </section>
  );
}

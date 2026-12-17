"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, CircleHelp, FolderOpen, Gauge, Lightbulb, MoreHorizontal, ScanText, X } from "lucide-react";
import { toast } from "sonner";
import { readAiSkillsScore, saveAiSkillsScore } from "@/app/lib/actions/ai-skills";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { CRITERIA, CRITERIA_KEYS, GOAL_KEYS, GRADES, GROUPS, PASS, PASS_GOAL, scoreProposal, type Criterion, type GoalGrades, type Group, type ScoreContext, type ScoreField, type ScoreInputs } from "@/lib/ai-skills-score";

type Props = { id: string; company: string; inputs: ScoreInputs; goal: GoalGrades; context: ScoreContext; excluded: string[]; missingDocs: number | null; readable: boolean };

export function RequestMenu({ dossierHref, ...score }: Props & { dossierHref: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button type="button" variant="outline" className="h-11 w-11 shrink-0 p-0 md:h-9 md:w-9" aria-label={`Ενέργειες για: ${score.company}`}><MoreHorizontal aria-hidden="true" /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="min-h-11 gap-2 md:min-h-9" onSelect={() => setOpen(true)}><Gauge className="h-4 w-4" aria-hidden="true" />Αξιολόγηση και βαθμολογία</DropdownMenuItem>
          <DropdownMenuItem asChild className="min-h-11 gap-2 md:min-h-9"><Link href={dossierHref}><FolderOpen className="h-4 w-4" aria-hidden="true" />Φάκελος δικαιολογητικών</Link></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>{open && <ScoreWindow {...score} />}</Dialog>
    </>
  );
}

const STATES = {
  pass: { label: "Περνά τη βάση", icon: Check, color: "border-emerald-300 bg-emerald-50 text-emerald-800" },
  open: { label: "Δεν κρίνεται ακόμη", icon: CircleHelp, color: "border-amber-300 bg-amber-50 text-amber-900" },
  fail: { label: "Δεν περνά τη βάση", icon: X, color: "border-red-300 bg-red-50 text-red-800" },
} as const;
const el = (n: number) => n.toLocaleString("el-GR", { maximumFractionDigits: 2 });
const range = ([a, b]: readonly [number, number]) => (a === b ? el(a) : `${el(a)} έως ${el(b)}`);

const FIELDS: Partial<Record<Criterion, [ScoreField, string][]>> = {
  a1: [["staff", "Μισθωτοί, μέσος όρος 2026"], ["people", "Θα εκπαιδευτούν"]],
  a2: [["hours", "Ώρες ανά άτομο"]],
  b1: [["eme2024", "ΕΜΕ 2024"], ["eme2025", "ΕΜΕ 2025"], ["eme2026", "ΕΜΕ 2026"]],
  b2: [["fte", "ΕΜΕ νέας θέσης, 0 αν δεν γίνει"]],
  b4: [["ebit", "Κέρδη προ φόρων και τόκων, €"], ["interest", "Χρεωστικοί τόκοι, €"]],
  g1: [["women", "Γυναίκες στους μισθωτούς"], ["womenIn", "Γυναίκες στην εκπαίδευση"]],
  g2: [["senior", "Άτομα 50+ ή με αναπηρία"]],
};
const CHOICES = { edu: [["", "Σπουδές"], ["degree", "Πτυχίο"], ["cert", "Πτυχίο και πιστοποίηση"], ["master", "Πτυχίο και μεταπτυχιακό"], ["phd", "Πτυχίο και διδακτορικό"]], exp: [["", "Εμπειρία"], ["0", "Κάτω από 12 μήνες"], ["12", "12 έως 23 μήνες"], ["24", "24 μήνες και πάνω"]] } as const;
const box = "h-11 border-neutral-400 bg-card font-normal max-md:text-base md:h-9";
const select = `${box} rounded-md border px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`;

/** Dark: sure. Light: depends on what we do not know yet. The line is the pass mark. */
function Bar({ value, pass, label }: { value: readonly [number, number]; pass?: number; label: string }) {
  return (
    <div role="img" aria-label={label} className="relative h-3 w-full">
      <div className="absolute inset-0 overflow-hidden rounded bg-muted"><div className="absolute inset-y-0 left-0 rounded-r bg-primary/30" style={{ width: `${value[1]}%` }} /><div className="absolute inset-y-0 left-0 rounded-r bg-primary" style={{ width: `${value[0]}%` }} /></div>
      {pass && <div className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: `${pass}%` }} />}
    </div>
  );
}

function ScoreWindow({ id, company, inputs, goal: savedGoal, context, excluded, missingDocs, readable }: Props) {
  const [i, setI] = useState(inputs);
  const [goal, setGoal] = useState(savedGoal);
  const [reading, startRead] = useTransition();
  const [saving, startSave] = useTransition();
  const s = scoreProposal(i, goal, context);
  const state = STATES[s.state];
  const set = (key: ScoreField, value: string) => setI((x) => ({ ...x, [key]: value }));
  const read = () => startRead(async () => {
    try {
      const r = await readAiSkillsScore(id);
      if (r.error) return void toast.error(r.error);
      if (r.goal) setGoal((g) => ({ ...g, ...r.goal }));
      setI((x) => ({ ...x, ...(r.ebit !== undefined && { ebit: r.ebit }), ...(r.interest !== undefined && { interest: r.interest }) }));
      const amounts = r.ebit !== undefined && r.interest !== undefined;
      toast.success(`Τα έγγραφα διαβάστηκαν. Ελέγξτε τους βαθμούς και αποθηκεύστε.${amounts ? "" : " Τα κέρδη ή οι τόκοι δεν βρέθηκαν, γράψτε τα από το Ε3."}`);
    } catch { toast.error("Τα έγγραφα δεν διαβάστηκαν. Δοκιμάστε ξανά."); }
  });
  const save = () => startSave(async () => { try { await saveAiSkillsScore(id, i, goal); toast.success("Η βαθμολογία αποθηκεύτηκε"); } catch { toast.error("Δεν αποθηκεύτηκε. Δοκιμάστε ξανά."); } });

  return (
    <DialogContent className="admin-theme max-h-[92dvh] max-w-4xl gap-0 overflow-y-auto p-0 max-sm:max-w-[calc(100vw-1rem)]">
      <div className="p-5 sm:p-6">
        <DialogHeader className="pr-10 text-left">
          <DialogTitle className="break-words text-xl">Βαθμολογία: {company}</DialogTitle>
          <DialogDescription>Με τους κανόνες της Πρόσκλησης, Παράρτημα ΙΙΙ. Είναι δική μας εκτίμηση, τον τελικό βαθμό τον δίνει η Επιτροπή.</DialogDescription>
        </DialogHeader>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <p className="text-3xl font-bold tabular-nums">{range(s.total)} <span className="text-base font-normal text-neutral-600">από 100</span></p>
          <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-sm font-semibold ${state.color}`}><state.icon className="h-4 w-4" aria-hidden="true" />{state.label}</span>
        </div>
        <div className="mt-3"><Bar value={s.total} pass={PASS} label={`Σύνολο ${range(s.total)}, βάση ${PASS}`} /></div>
        <p className="relative mt-2 h-5 text-sm text-neutral-600"><span className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${PASS}%` }}>Βάση {PASS}</span></p>
        <ul className="mt-3 space-y-1.5 text-sm">
          {excluded.map((x) => <li key={x} className="flex gap-2 font-semibold text-red-800"><X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{x} Ο βαθμός δεν το διορθώνει.</li>)}
          {s.groups.S[1] < PASS_GOAL && <li className="flex gap-2 font-semibold text-red-800"><X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Η μελέτη είναι κάτω από {PASS_GOAL}. Η αίτηση απορρίπτεται όποιο κι αν είναι το σύνολο.</li>}
          {s.missing.length > 0 && <li className="flex gap-2"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{s.missing.length === 1 ? "Λείπει ένα στοιχείο" : `Λείπουν στοιχεία για ${s.missing.length} κριτήρια`}. Το ανοιχτό χρώμα δείχνει πόσο μπορεί να ανέβει.</li>}
          {missingDocs !== 0 && <li className="flex gap-2"><CircleHelp className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{missingDocs === null ? "Δεν έχουν ζητηθεί ακόμη δικαιολογητικά." : missingDocs === 1 ? "Λείπει ένα δικαιολογητικό." : `Λείπουν ${missingDocs} δικαιολογητικά.`} Ο ελλιπής φάκελος απορρίπτεται.</li>}
          {s.state === "pass" && <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Η βάση δεν φτάνει μόνη της. Οι αιτήσεις μπαίνουν σε σειρά βαθμολογίας μέχρι να τελειώσει το κονδύλι.</li>}
        </ul>
      </div>

      {(Object.keys(GROUPS) as Group[]).map((g) => (
        <section key={g} className="border-t">
          <div className="grid items-center gap-x-4 gap-y-2 bg-muted/50 px-5 py-3 sm:grid-cols-[1fr_12rem_7rem] sm:px-6">
            <h3 className="text-base font-semibold">{GROUPS[g].title} <span className="text-sm font-normal text-neutral-600">μετράει {GROUPS[g].weight}%</span></h3>
            <Bar value={s.groups[g]} pass={g === "S" ? PASS_GOAL : undefined} label={`${GROUPS[g].title}: ${range(s.groups[g])} από 100`} />
            <p className="font-semibold tabular-nums sm:text-right">{range(s.groups[g])}</p>
          </div>
          {g === "S" && <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 sm:px-6"><p className="text-sm text-neutral-600">{readable ? "Το AI διαβάζει το έντυπο στόχου και τα οικονομικά και προτείνει βαθμούς. Μπορείτε να τους αλλάξετε." : "Ανεβάστε στον φάκελο το έντυπο στόχου, για να το βαθμολογήσει το AI."}</p><Button type="button" variant="outline" className="h-11 md:h-9" disabled={!readable || reading} onClick={read}><ScanText aria-hidden="true" />{reading ? "Διαβάζουμε, έως ένα λεπτό" : "Διαβάστε τα έγγραφα"}</Button></div>}
          <ul className="px-5 sm:px-6">
            {CRITERIA_KEYS.filter((k) => CRITERIA[k].group === g).map((k) => {
              const row = s.rows[k], isGoal = (GOAL_KEYS as readonly string[]).includes(k), gk = k as (typeof GOAL_KEYS)[number];
              return (
                <li key={k} className="border-b py-4 last:border-b-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0"><p className="font-semibold"><span className="mr-2 text-neutral-600">{CRITERIA[k].code}</span>{CRITERIA[k].title}</p>
                      <p className="mt-0.5 break-words text-sm text-neutral-700">{row.why}{isGoal && goal[gk]?.by === "ai" && <span className="text-neutral-600"> (πρόταση του AI)</span>}</p>
                      {row.tip && <p className="mt-1 flex gap-1.5 text-sm font-medium text-primary"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{row.tip}</p>}
                    </div>
                    {isGoal
                      ? <select aria-label={`Βαθμός ${CRITERIA[k].code}`} value={goal[gk]?.grade ?? ""} onChange={(e) => setGoal(({ [gk]: _, ...rest }) => (e.target.value ? { ...rest, [gk]: { grade: Number(e.target.value), why: "Τον βαθμό τον έδωσε ο διαχειριστής.", by: "person" } } : rest))} className={`${select} w-24 shrink-0`}><option value="">Βαθμός</option>{GRADES.map((x) => <option key={x} value={x}>{x}</option>)}</select>
                      : <p className={`shrink-0 text-lg font-bold tabular-nums ${row.points === null ? "text-sm font-semibold text-amber-800" : ""}`}>{row.points ?? "Λείπει"}</p>}
                  </div>
                  {FIELDS[k] && !(k === "b1" && context.oneYear) && <div className="mt-3 flex flex-wrap gap-3">{FIELDS[k].map(([field, label]) => <label key={field} className="text-sm text-neutral-700">{label}<Input inputMode="decimal" maxLength={20} value={i[field] ?? ""} onChange={(e) => set(field, e.target.value)} className={`${box} mt-1 w-40`} /></label>)}</div>}
                  {k === "b3" && row.why !== "Δεν προβλέπεται νέα θέση." && <div className="mt-3 flex flex-wrap gap-3">{(["edu", "exp"] as const).map((field) => <select key={field} aria-label={CHOICES[field][0][1]} value={i[field] ?? ""} onChange={(e) => set(field, e.target.value)} className={select}>{CHOICES[field].map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>)}</div>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t bg-card px-5 py-3 sm:px-6"><p className="text-sm font-semibold tabular-nums">Σύνολο {range(s.total)}</p><Button type="button" className="h-11 md:h-9" disabled={saving || reading} onClick={save}>{saving ? "Αποθηκεύουμε" : "Αποθήκευση"}</Button></div>
    </DialogContent>
  );
}

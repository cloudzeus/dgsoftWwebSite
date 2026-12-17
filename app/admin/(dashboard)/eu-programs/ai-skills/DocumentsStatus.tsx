import { Check, Clock, FolderOpen, MailCheck, PenLine, TriangleAlert } from "lucide-react";
import { docState, progress, type DocKey } from "@/lib/ai-skills-documents";
import { readDocs, requested, settle } from "@/lib/ai-skills-dossier";

export type DossierSummary = { docs: unknown; sentAt: Date | null; remindedAt: Date | null; lastUploadAt: Date | null; files: { docKey: string; state: string; createdAt: Date }[] };

const days = (n: number) => (n === 0 ? "σήμερα" : n === 1 ? "χθες" : `πριν ${n} ημέρες`);
export function summary(d: DossierSummary | null) {
  const all = readDocs(d?.docs);
  const docs = all.map((x) => x.key), theirs = requested(all).map((x) => x.key);
  const files = settle(d?.files ?? []);
  const state = (key: DocKey) => docState(files.filter((f) => f.docKey === key));
  const oursLeft = docs.filter((k) => !theirs.includes(k) && ["missing", "wrong"].includes(state(k))).length;
  return { docs, state, oursLeft, ours: docs.length - theirs.length, review: docs.filter((k) => state(k) === "review").length, ready: docs.filter((k) => state(k) === "ok").length, now: d && progress({ ...d, docs: theirs, files }) };
}

/** Badge and one bar piece per document, the customer's first and then ours. */
export function DocumentsStatus({ dossier }: { dossier: DossierSummary | null }) {
  const { docs, state, now, ours, oursLeft, review, ready } = summary(dossier);
  if (!now) return <span className="inline-flex items-center rounded-md border border-neutral-300 bg-neutral-100 px-2 py-1 text-sm font-semibold text-neutral-700">Δεν ζητήθηκαν</span>;
  const amber = "border-amber-300 bg-amber-50 text-amber-900", green = "border-emerald-300 bg-emerald-50 text-emerald-800", blue = "border-sky-300 bg-sky-50 text-sky-900";
  const [label, Icon, color] = now.overdue
    ? [now.remindedDays !== null ? `${now.remindedDays} ημέρες από την υπενθύμιση` : `${now.idle} ημέρες χωρίς ανέβασμα`, Clock, amber] as const
    : review ? [review === 1 ? "Ένα έγγραφο θέλει τη ματιά σας" : `${review} έγγραφα θέλουν τη ματιά σας`, TriangleAlert, amber] as const
    : !now.missing.length && oursLeft ? [oursLeft === 1 ? "Σειρά μας, λείπει ένα δικό μας" : `Σειρά μας, λείπουν ${oursLeft} δικά μας`, PenLine, amber] as const
    : !now.missing.length ? [ours ? "Έτοιμος για τον σύμβουλο" : "Ήρθαν όσα ζητήσαμε", Check, green] as const
    : now.remindedDays !== null ? [`Υπενθύμιση ${days(now.remindedDays)}`, MailCheck, blue] as const
    : now.received ? [`${now.received} από ${now.total}, ${days(now.idle)}`, FolderOpen, blue] as const
    : [`Στάλθηκε ${days(now.idle)}`, MailCheck, blue] as const;
  const bar = { ok: "bg-emerald-600", review: "bg-amber-600", checking: "bg-amber-600", wrong: "bg-red-600", missing: "bg-neutral-300" };
  return (
    <div>
      <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-sm font-semibold ${color}`}><Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{label}</span>
      <div role="img" aria-label={`${ready} από ${docs.length} έγγραφα έτοιμα`} title={`${ready} από ${docs.length} έγγραφα έτοιμα`} className="mt-2 flex max-w-48 gap-0.5">
        {docs.map((key: DocKey) => <span key={key} className={`h-1.5 flex-1 rounded-sm ${bar[state(key)]}`} />)}
      </div>
    </div>
  );
}

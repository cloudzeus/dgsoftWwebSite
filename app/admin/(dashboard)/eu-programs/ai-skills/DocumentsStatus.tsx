import { Check, Clock, FolderOpen, MailCheck, TriangleAlert } from "lucide-react";
import { docState, progress, type DocKey } from "@/lib/ai-skills-documents";
import { readDocs, settle } from "@/lib/ai-skills-dossier";

export type DossierSummary = { docs: unknown; sentAt: Date | null; remindedAt: Date | null; lastUploadAt: Date | null; files: { docKey: string; state: string; createdAt: Date }[] };

const days = (n: number) => (n === 0 ? "σήμερα" : n === 1 ? "χθες" : `πριν ${n} ημέρες`);
export function summary(d: DossierSummary | null) {
  const docs = readDocs(d?.docs).map((x) => x.key);
  const files = settle(d?.files ?? []);
  return { docs, files, now: d && progress({ ...d, docs, files }) };
}

/** Badge and one bar piece per document. */
export function DocumentsStatus({ dossier }: { dossier: DossierSummary | null }) {
  const { docs, files, now } = summary(dossier);
  if (!now) return <span className="inline-flex items-center rounded-md border border-neutral-300 bg-neutral-100 px-2 py-1 text-sm font-semibold text-neutral-700">Δεν ζητήθηκαν</span>;
  const amber = "border-amber-300 bg-amber-50 text-amber-900", green = "border-emerald-300 bg-emerald-50 text-emerald-800", blue = "border-sky-300 bg-sky-50 text-sky-900";
  const [label, Icon, color] = now.overdue
    ? [now.remindedDays !== null ? `${now.remindedDays} ημέρες από την υπενθύμιση` : `${now.idle} ημέρες χωρίς ανέβασμα`, Clock, amber] as const
    : now.review ? [now.review === 1 ? "Ένα έγγραφο θέλει τη ματιά σας" : `${now.review} έγγραφα θέλουν τη ματιά σας`, TriangleAlert, amber] as const
    : !now.missing.length ? ["Ήρθαν όλα", Check, green] as const
    : now.remindedDays !== null ? [`Υπενθύμιση ${days(now.remindedDays)}`, MailCheck, blue] as const
    : now.received ? [`${now.received} από ${now.total}, ${days(now.idle)}`, FolderOpen, blue] as const
    : [`Στάλθηκε ${days(now.idle)}`, MailCheck, blue] as const;
  const bar = { ok: "bg-emerald-600", review: "bg-amber-600", checking: "bg-amber-600", wrong: "bg-red-600", missing: "bg-neutral-300" };
  return (
    <div>
      <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-sm font-semibold ${color}`}><Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{label}</span>
      <div role="img" aria-label={`${now.received} από ${now.total} έγγραφα`} title={`${now.received} από ${now.total} έγγραφα`} className="mt-2 flex max-w-48 gap-0.5">
        {docs.map((key: DocKey) => <span key={key} className={`h-1.5 flex-1 rounded-sm ${bar[docState(files.filter((f) => f.docKey === key))]}`} />)}
      </div>
    </div>
  );
}

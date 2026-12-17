import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Download, Mail, Phone } from "lucide-react";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { DOC_KEYS, docOf, docState, isGov, isOurs, MAX_FILES, suggestDocs } from "@/lib/ai-skills-documents";
import { ADMIN_PATH, loadDossier } from "@/lib/ai-skills-dossier";
import type { RegistryFacts } from "@/lib/ai-skills-registry";
import type { AiSkillsDetails } from "@/lib/ai-skills-request";
import { isSuperAdmin } from "@/lib/super-admin";
import { DocumentsStatus, summary } from "../DocumentsStatus";
import { Accountant, AdminUpload, ChooseDocuments, GovText, Remind, ReviewFile, Signature } from "./DossierControls";

export const metadata: Metadata = { title: "Δικαιολογητικά AI SKILLS | Admin" };
export const dynamic = "force-dynamic";

const when = (d: Date) => d.toLocaleString("el-GR", { timeZone: "Europe/Athens", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
const STATES = { missing: ["Λείπει", "text-neutral-600"], checking: ["Το διαβάζει το AI", "text-neutral-600"], wrong: ["Χρειάζεται αλλαγή", "text-red-700"], review: ["Θέλει τη ματιά σας", "text-amber-800"], ok: ["Εντάξει", "text-emerald-800"] } as const;

export default async function DossierPage({ params }: { params: Promise<{ id: string }> }) {
  if (!isSuperAdmin((await auth())?.user)) redirect(ADMIN_PATH);
  const { id } = await params;
  const [r, d] = await Promise.all([prisma.aiSkillsRequest.findUnique({ where: { id } }), loadDossier({ requestId: id })]);
  if (!r) notFound();
  const details = r.details as unknown as AiSkillsDetails;
  const suggested = suggestDocs({ ...details, founded: (r.registry as RegistryFacts | null)?.founded });
  const all = summary(d), now = all.now;
  const company = r.company ?? r.name;

  return (
    <div className="space-y-6">
      <div>
        <Link href={ADMIN_PATH} className="inline-flex min-h-11 md:min-h-9 items-center gap-2 text-sm font-semibold text-primary underline underline-offset-4"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Όλα τα αιτήματα</Link>
        <div className="mt-1 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-bold tracking-tight">{company}</h1>
            <p className="mt-1 text-sm text-neutral-600">{r.company ? `${r.name}. ` : ""}{r.afm ? `ΑΦΜ ${r.afm}` : "Δεν έχει δώσει ΑΦΜ"}{d?.sentAt ? `. Ζητήθηκαν ${when(d.sentAt)}` : ""}</p>
            <div className="mt-3"><DocumentsStatus dossier={d} /></div>
          </div>
          <div className="flex flex-wrap gap-2">
            {r.phone && <Button asChild variant="outline" className="h-11 md:h-9"><a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}><Phone aria-hidden="true" />{r.phone}</a></Button>}
            <Button asChild variant="outline" className="h-11 md:h-9"><a href={`mailto:${r.email}?subject=AI%20SKILLS`}><Mail aria-hidden="true" />Email</a></Button>
            {now && now.missing.length > 0 && <Remind id={r.id} strong={now.overdue} />}
          </div>
        </div>
      </div>

      {d && (
        <section className="rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div>
              <h2 className="text-lg font-semibold">Ο φάκελος για τον σύμβουλο</h2>
              <p className="mt-1 text-sm text-neutral-600">{all.ready === d.docs.length ? "Είναι πλήρης. Κατεβάστε τον και στείλτε τον στον σύμβουλο για το ΟΠΣΚΕ." : `${all.ready} από ${d.docs.length} έγγραφα έτοιμα. Ο ελλιπής φάκελος απορρίπτεται.`}</p>
            </div>
            {d.files.length > 0 && <Button asChild variant={all.ready === d.docs.length ? "default" : "outline"} className="h-11 md:h-9"><a href={`/api/admin/ai-skills-documents?request=${r.id}`} download><Download aria-hidden="true" />{all.ready === d.docs.length ? "Κατεβάστε τον φάκελο" : "Κατεβάστε όσα υπάρχουν"}</a></Button>}
          </div>
          {([["Από τον πελάτη και τον λογιστή του", false], ["Τα ετοιμάζει η DGSOFT, τα υπογράφει ο νόμιμος εκπρόσωπος", true]] as const).map(([title, ours]) => (
            <div key={title}>
              <h3 className="border-t bg-muted/50 px-5 py-3 text-base font-semibold">{title}</h3>
              <ul>
                {d.docs.filter(({ key }) => isOurs(key) === ours).map(({ key, by, fields }) => {
                  const files = d.files.filter((f) => f.docKey === key);
                  const state = docState(files);
                  const [label, color] = STATES[state];
                  return (
                    <li key={key} className="border-t px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                        <div className="min-w-0 flex-1 basis-64">
                          <p className="font-semibold">{docOf(key).title}{by === "accountant" && <span className="ml-2 text-sm font-normal text-neutral-600">από τον λογιστή</span>}</p>
                          {ours && <p className="text-sm text-neutral-600">{docOf(key).about}</p>}
                          <p className={`text-sm font-semibold ${color}`}>{ours && by !== "dgsoft" && state === "missing" ? (isGov(key) ? "Περιμένουμε να την εκδώσει στο gov.gr" : "Περιμένουμε την υπογραφή του πελάτη") : label}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {ours && docOf(key).form && <Button asChild variant="ghost" className="h-11 md:h-9"><a href={`/ai-skills/entypa/${docOf(key).form}.pdf`} target="_blank" rel="noopener">Κενό έντυπο</a></Button>}
                          {ours && !isGov(key) && state !== "ok" && <Signature id={r.id} docKey={key} asked={by !== "dgsoft"} />}
                          {files.length < MAX_FILES && <AdminUpload id={r.id} docKey={key} title={docOf(key).title} />}
                        </div>
                      </div>
                      {isGov(key) && state !== "ok" && <GovText id={r.id} docKey={key} value={fields ?? {}} asked={by !== "dgsoft"} company={company} afm={r.afm ?? ""} />}
                      {files.map((f) => <ReviewFile key={f.id} file={{ id: f.id, name: f.name, state: f.state, note: f.note }} when={`${{ accountant: "Λογιστής", dgsoft: "DGSOFT" }[f.by] ?? "Πελάτης"}, ${when(f.createdAt)}, ${f.size < 1_048_576 ? `${Math.max(1, Math.round(f.size / 1024))} KB` : `${(f.size / 1_048_576).toFixed(1).replace(".", ",")} MB`}`} />)}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[1.1fr_1fr]">
        <ChooseDocuments id={r.id} afm={r.afm} sent={Boolean(d?.sentAt)} company={company}
          docs={suggested.map(({ key, on, why }) => ({ key, title: docOf(key).title, why, ours: isOurs(key), on: d ? d.docs.some((x) => x.key === key) : on, locked: Boolean(d?.files.some((f) => f.docKey === key)) }))} />
        {d ? (
          <Accountant id={r.id} sentAt={d.accountantSentAt && when(d.accountantSentAt)} value={{ name: d.accountantName ?? "", email: d.accountantEmail ?? "", phone: d.accountantPhone ?? "" }}
            docs={DOC_KEYS.filter((key) => d.docs.some((x) => x.key === key && x.by !== "dgsoft" && !isGov(key))).map((key) => ({ key, title: docOf(key).title, on: d.docs.some((x) => x.key === key && x.by === "accountant") || (!d.accountantEmail && Boolean(docOf(key).accountant) && Boolean(now?.missing.includes(key))) }))} />
        ) : (
          <div className="rounded-lg border bg-card p-5"><h2 className="text-lg font-semibold">Λογιστής</h2><p className="mt-1 text-sm text-neutral-600">Στείλτε πρώτα τον σύνδεσμο στον πελάτη. Μετά δηλώνετε εδώ τον λογιστή, ή τον δηλώνει ο ίδιος ο πελάτης.</p></div>
        )}
      </div>
    </div>
  );
}

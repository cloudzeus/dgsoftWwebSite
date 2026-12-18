import type { Metadata } from "next";
import { after } from "next/server";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { Check, ChevronDown, CircleHelp, Mail, MailCheck, MailOpen, Phone, Search, TriangleAlert, X } from "lucide-react";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AI_SKILLS, AI_SKILLS_TRAINING_RATE } from "@/lib/ai-skills-content";
import { syncAiSkillsMail } from "@/lib/ai-skills-mail-status";
import { AI_SKILLS_STATUSES, type AiSkillsDetails, type AiSkillsStatus } from "@/lib/ai-skills-request";
import { registryRows, type RegistryFacts } from "@/lib/ai-skills-registry";
import { isSuperAdmin } from "@/lib/super-admin";
import { Remind } from "./[id]/DossierControls";
import { DocumentsStatus, summary, type DossierSummary } from "./DocumentsStatus";
import { readDocs } from "@/lib/ai-skills-dossier";
import { scoreStart, type SavedScore } from "@/lib/ai-skills-score";
import { RequestMenu } from "./RequestMenu";
import { DeleteRequest, RefreshRegistry, RequestNotes, RequestStatus } from "./RequestControls";

export const metadata: Metadata = { title: "Αιτήματα AI SKILLS | Admin" };
export const dynamic = "force-dynamic";

const PAGE = 25;
const PATH = "/admin/eu-programs/ai-skills";
const { money, date } = AI_SKILLS.el.check;
const statuses = Object.entries(AI_SKILLS_STATUSES) as [AiSkillsStatus, string][];
const VERDICTS = {
  good: { label: "Μπορεί", icon: Check, color: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  maybe: { label: "Θέλει έλεγχο", icon: CircleHelp, color: "bg-amber-50 text-amber-900 border-amber-300" },
  bad: { label: "Μάλλον όχι", icon: X, color: "bg-neutral-100 text-neutral-700 border-neutral-300" },
} as const;
const when = (d: Date) => d.toLocaleString("el-GR", { timeZone: "Europe/Athens", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });

type Params = { status?: string; q?: string; page?: string };

export default async function AiSkillsRequestsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/admin/login");

  const superAdmin = isSuperAdmin(session.user);
  const params = await searchParams;
  const status = statuses.find(([key]) => key === params.status)?.[0];
  const q = (params.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  const search: Prisma.AiSkillsRequestWhereInput = q ? { OR: (["name", "company", "email", "phone", "afm"] as const).map((field) => ({ [field]: { contains: q } })) } : {};

  // Mailgun can take up to ~80s (8 pages x 10s): run after the response so the page never 504s.
  after(() => syncAiSkillsMail().catch((e) => console.error("[ai-skills] mail sync:", e)));
  const [groups, open, rows, total] = await Promise.all([
    prisma.aiSkillsRequest.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.aiSkillsRequest.aggregate({ where: { status: { not: "closed" } }, _sum: { budget: true } }),
    prisma.aiSkillsRequest.findMany({ where: { ...search, status }, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE, include: { dossier: { select: { docs: true, sentAt: true, remindedAt: true, lastUploadAt: true, files: { select: { docKey: true, state: true, createdAt: true } } } } } }),
    prisma.aiSkillsRequest.count({ where: { ...search, status } }),
  ]);
  const count = (key: string) => groups.find((g) => g.status === key)?._count._all ?? 0;
  const all = groups.reduce((sum, g) => sum + g._count._all, 0);
  const most = Math.max(1, ...statuses.map(([key]) => count(key)));
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (next: Params) => `${PATH}?${new URLSearchParams(Object.entries({ status, q, ...next }).filter((e): e is [string, string] => Boolean(e[1])))}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Αιτήματα AI SKILLS</h1>
        <p className="mt-1 text-sm text-neutral-600">Επιχειρήσεις που έκαναν τον έλεγχο και ζήτησαν να συμμετάσχουν</p>
      </div>

      <section aria-label="Σύνοψη" className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
          <div className="rounded-lg border bg-card p-5">
            <p className="text-sm text-neutral-600">Περιμένουν απάντηση</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{count("new")}</p>
            <p className="mt-1 text-sm text-neutral-600">{count("new") ? "Καλέστε πρώτα τα παλαιότερα" : "Έχετε απαντήσει σε όλους"}</p>
          </div>
          <div className="rounded-lg border bg-card p-5">
            <p className="text-sm text-neutral-600">Πιθανή επιχορήγηση</p>
            <p className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">{money(Math.round((open._sum.budget ?? 0) * 0.7))}</p>
            <p className="mt-1 text-sm text-neutral-600">Έως 70% στα ανοιχτά αιτήματα</p>
          </div>
        </div>
        <nav aria-label="Αιτήματα ανά στάδιο" className="rounded-lg border bg-card p-5">
          <p className="font-semibold">Σε ποιο στάδιο είναι</p>
          <ul className="mt-2">
            {statuses.map(([key, label]) => (
              <li key={key}>
                <Link href={href({ status: status === key ? "" : key, page: "" })} aria-current={status === key ? "true" : undefined}
                  className={`grid min-h-11 grid-cols-[9.5rem_1fr_2rem] items-center gap-3 rounded-md px-2 text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${status === key ? "bg-muted font-semibold" : ""}`}>
                  <span>{label}</span>
                  <span className="h-3" aria-hidden="true"><span className="block h-full rounded-r bg-primary" style={{ width: `${(count(key) / most) * 100}%` }} /></span>
                  <span className="text-right font-semibold tabular-nums">{count(key)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>

      <form action={PATH} className="flex flex-wrap items-center gap-3">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" aria-hidden="true" />
          <Input name="q" type="search" defaultValue={q} aria-label="Αναζήτηση με όνομα, επιχείρηση, ΑΦΜ, email ή τηλέφωνο" placeholder="Όνομα, επιχείρηση, ΑΦΜ" className="h-11 md:h-9 bg-card pl-9" />
        </div>
        <Button type="submit" variant="outline" className="h-11 md:h-9">Αναζήτηση</Button>
        {(q || status) && <Link href={PATH} className="inline-flex min-h-11 md:min-h-9 items-center text-sm font-semibold text-primary underline underline-offset-4">Δείτε όλα τα αιτήματα</Link>}
      </form>

      {rows.length === 0 ? (
        <div className="rounded-lg border bg-card p-8 text-center">
          <p className="font-semibold">{all ? "Κανένα αίτημα δεν ταιριάζει" : "Δεν έχει έρθει αίτημα ακόμη"}</p>
          <p className="mt-1 text-sm text-neutral-600">{all ? "Αλλάξτε την αναζήτηση ή το στάδιο." : "Μόλις κάποιος στείλει τη φόρμα του προγράμματος, θα εμφανιστεί εδώ."}</p>
        </div>
      ) : (
        <div className="rounded-lg border bg-card">
          <table className="w-full text-left text-sm max-lg:block">
            <thead className="border-b text-neutral-600 max-lg:hidden">
              <tr>{["Επιχείρηση", "Συμμετοχή", "Στάδιο", ...(superAdmin ? ["Δικαιολογητικά", "Τι κάνετε τώρα"] : ["Επικοινωνία"])].map((x) => <th key={x} scope="col" className="px-4 py-3 font-semibold first:pl-5 last:pr-5">{x}</th>)}</tr>
            </thead>
            {rows.map((r) => {
              const verdict = VERDICTS[r.verdict as keyof typeof VERDICTS] ?? VERDICTS.maybe;
              const details = r.details as unknown as AiSkillsDetails;
              const cell = "px-4 py-4 align-middle max-lg:block max-lg:px-4 max-lg:py-1.5 lg:first:pl-5 lg:last:pr-5";
              const contact = (
                <div className="flex flex-wrap gap-2">
                  {r.phone && <Button asChild variant="outline" className="h-11 md:h-9"><a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}><Phone aria-hidden="true" />{r.phone}</a></Button>}
                  <Button asChild variant="outline" className="h-11 md:h-9"><a href={`mailto:${r.email}?subject=AI%20SKILLS`}><Mail aria-hidden="true" />Email</a></Button>
                </div>
              );
              return (
                <tbody key={r.id} className="border-b last:border-b-0 max-lg:block max-lg:pt-3">
                  <tr className="max-lg:block">
                    <td className={`${cell} lg:max-w-80`}>
                      <p className="break-words text-base font-semibold leading-snug">{r.company ?? r.name}</p>
                      <p className="mt-0.5 text-neutral-600">{r.company ? `${r.name}, ` : ""}{when(r.createdAt)}</p>
                      {r.mailDeliveredAt && (
                        <p className="mt-1 flex items-start gap-1.5 text-neutral-600">
                          {r.mailOpenedAt ? <MailOpen className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" /> : <MailCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
                          {r.mailOpenedAt ? `Άνοιξε το email μας ${when(r.mailOpenedAt)}` : `Το email μας έφτασε ${when(r.mailDeliveredAt)}, δεν το άνοιξε ακόμη`}
                        </p>
                      )}
                    </td>
                    <td className={cell}>
                      <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 font-semibold ${verdict.color}`}><verdict.icon className="h-4 w-4" aria-hidden="true" />{verdict.label}</span>
                      {r.budget && <p className="mt-1.5">έως <strong className="whitespace-nowrap">{money(Math.round(r.budget * 0.7))}</strong></p>}
                    </td>
                    <td className={cell}><RequestStatus id={r.id} status={r.status} /></td>
                    {superAdmin ? (
                      <>
                        <td className={cell}><DocumentsStatus dossier={r.dossier} /></td>
                        <td className={cell}><div className="flex items-center gap-2 lg:justify-between"><NextStep id={r.id} dossier={r.dossier} /><ScoreMenu r={r} /></div></td>
                      </>
                    ) : <td className={cell}>{contact}</td>}
                  </tr>
                  <tr className="max-lg:block"><td colSpan={superAdmin ? 5 : 4} className="p-0 max-lg:block">
                {r.mailError && <p className="mx-4 mb-4 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 sm:mx-5"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span className="whitespace-pre-line break-words">{`Κάποιο email δεν στάλθηκε. Επικοινωνήστε εσείς με την επιχείρηση.\n${r.mailError}`}</span></p>}
                <details className="group">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5 [&::-webkit-details-marker]:hidden">
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />Απαντήσεις και σημειώσεις{r.notes && <span className="font-normal text-neutral-600">(υπάρχει σημείωση)</span>}
                  </summary>
                  <div className="grid gap-x-10 gap-y-6 px-4 pb-5 pt-2 sm:px-5 lg:grid-cols-[1fr_22rem]">
                    <div>
                      <h2 className="font-semibold">Οι απαντήσεις</h2>
                      <Pairs rows={details.answers} />
                      {r.afm && <Registry id={r.id} facts={r.registry as RegistryFacts | null} />}
                    </div>
                    <div className="space-y-6">
                      {superAdmin && contact}
                      <RequestNotes id={r.id} notes={r.notes ?? ""} />
                      {details.points.length > 0 && <div><h2 className="font-semibold">{r.verdict === "bad" ? "Τι την αποκλείει" : "Τι να ελέγξετε"}</h2><ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{details.points.map((x) => <li key={x}>{x}</li>)}</ul></div>}
                      <div>
                        <h2 className="font-semibold">Στοιχεία</h2>
                        <Pairs rows={[["Email", r.email], ["ΑΦΜ", r.afm ?? "Δεν δόθηκε"], ...details.facts, ...(r.people && r.hours ? [["Εκπαίδευση", `${AI_SKILLS.el.check.charts.hoursSplit(r.people, r.hours)}, περίπου ${money(r.people * r.hours * AI_SKILLS_TRAINING_RATE)}`] as [string, string]] : [])]} />
                      </div>
                      {(superAdmin || !r.dossier?.files.length) && <DeleteRequest id={r.id} name={r.company ?? r.name} />}
                    </div>
                  </div>
                </details>
                  </td></tr>
                </tbody>
              );
            })}
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Σελίδες" className="flex items-center justify-between gap-3 text-sm">
          {page > 1 ? <Button asChild variant="outline" className="h-11 md:h-9"><Link href={href({ page: String(page - 1) })}>Νεότερα</Link></Button> : <span />}
          <span>Σελίδα {page} από {pages}</span>
          {page < pages ? <Button asChild variant="outline" className="h-11 md:h-9"><Link href={href({ page: String(page + 1) })}>Παλαιότερα</Link></Button> : <span />}
        </nav>
      )}
    </div>
  );
}

/** The questionnaire fills the score, what was saved goes on top. */
function ScoreMenu({ r }: { r: Prisma.AiSkillsRequestGetPayload<object> & { dossier: DossierSummary | null } }) {
  const details = r.details as unknown as AiSkillsDetails, saved = r.score as SavedScore | null;
  const { docs, ready } = summary(r.dossier);
  const start = scoreStart({ people: r.people, hours: r.hours, answers: details.answers, founded: (r.registry as RegistryFacts | null)?.founded, position: readDocs(r.dossier?.docs).find((x) => x.key === "declD")?.fields });
  return (
    <RequestMenu id={r.id} company={r.company ?? r.name} dossierHref={`${PATH}/${r.id}`} context={start.context} goal={saved?.goal ?? {}}
      inputs={{ ...start.inputs, ...Object.fromEntries(Object.entries(saved?.inputs ?? {}).filter(([, v]) => v)) }}
      excluded={r.verdict === "bad" ? details.points : []} missingDocs={r.dossier ? docs.length - ready : null}
      readable={Boolean(r.dossier?.files.some((f) => ["goal", "accounts2025"].includes(f.docKey) && ["ok", "accepted", "review"].includes(f.state)))} />
  );
}

/** The one thing to do now about the documents. */
function NextStep({ id, dossier }: { id: string; dossier: DossierSummary | null }) {
  const { now, review, oursLeft } = summary(dossier);
  const ourTurn = now && !now.missing.length && oursLeft > 0;
  if (now?.overdue) return <div className="flex flex-wrap items-center gap-2"><Remind id={id} strong /><Button asChild variant="outline" className="h-11 md:h-9"><Link href={`${PATH}/${id}`}>Φάκελος</Link></Button></div>;
  return <Button asChild variant={!now || review || ourTurn ? "default" : "outline"} className="h-11 md:h-9"><Link href={`${PATH}/${id}`}>{!now ? "Ζητήστε δικαιολογητικά" : review ? "Ελέγξτε τα έγγραφα" : ourTurn ? "Συμπληρώστε τα δικά μας" : "Δείτε τον φάκελο"}</Link></Button>;
}

/** GEMI data the customer does not see. */
function Registry({ id, facts }: { id: string; facts: RegistryFacts | null }) {
  return (
    <section className="mt-6">
      <h2 className="font-semibold">Από το ΓΕΜΗ, για τον φάκελο και τη βαθμολογία</h2>
      <p className="mt-1 text-sm text-neutral-600">{!facts ? "Δεν έχουμε πάρει ακόμη στοιχεία." : facts.found ? `Ο πελάτης δεν τα βλέπει. Ενημέρωση ${when(new Date(facts.at))}` : "Δεν υπάρχει εγγραφή. Είναι φυσιολογικό για ελεύθερους επαγγελματίες."}</p>
      {facts?.found && (
        <dl className="mt-1 text-sm">
          {registryRows(facts, money, date).map(([label, value, why]) => (
            <div key={label} className="grid grid-cols-2 gap-4 border-b py-2"><dt className="text-neutral-600">{label}</dt><dd className="break-words font-medium">{value}{why && <span className="mt-0.5 block font-normal text-neutral-600">{why}</span>}</dd></div>
          ))}
        </dl>
      )}
      <RefreshRegistry id={id} first={!facts} />
    </section>
  );
}

function Pairs({ rows }: { rows: [string, string][] }) {
  return <dl className="mt-1 text-sm">{rows.map(([k, v]) => <div key={k} className="grid grid-cols-2 gap-4 border-b py-2"><dt className="text-neutral-600">{k}</dt><dd className="break-words font-medium">{v}</dd></div>)}</dl>;
}

"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Check, Clock, Copy, ExternalLink, Loader2, Trash2, Upload, X } from "lucide-react";
import { assignDocument, finishDocuments, keepMyFile, removeMyFile, sendMyAccountant } from "@/app/lib/actions/ai-skills-documents";
import { GOV_RECIPIENT, GOV_URL } from "@/lib/ai-skills-declarations";
import { DOC_STEPS, docOf, isGov, isOurs, MAX_FILE, MAX_FILES, type DocKey, type DocState, type DocStep } from "@/lib/ai-skills-documents";

export type WizardDoc = { key: DocKey; text: string | null; state: DocState; byAccountant: boolean; files: { id: string; name: string; state: string; note: string | null; removable: boolean }[] };
type Accountant = { name: string; email: string; phone: string; sent: boolean };

const focus = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-monks-black";
const pill = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold transition-colors disabled:opacity-60 max-sm:w-full ${focus}`;
const primary = `${pill} bg-monks-accent text-white hover:bg-white hover:text-monks-black`;
const secondary = `${pill} border border-white/50 hover:border-white`;
const small = "text-[length:var(--fs-14)]";
const ready = (d: WizardDoc) => d.state === "ok" || d.state === "review";

export default function DocumentsWizard({ company, who, docs, accountant, receipt }: { company: string; who: "customer" | "accountant"; docs: WizardDoc[]; accountant: Accountant | null; receipt: boolean }) {
  const steps = (Object.keys(DOC_STEPS) as DocStep[]).filter((s) => docs.some((d) => docOf(d.key).step === s));
  const [step, setStep] = useState(() => { const i = steps.findIndex((s) => docs.some((d) => docOf(d.key).step === s && !ready(d) && !d.byAccountant)); return i < 0 ? steps.length : i; });
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const go = (i: number) => { moved.current = true; setStep(i); };
  useEffect(() => { if (moved.current) { heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); } }, [step]);

  const done = docs.filter(ready).length;
  const last = step >= steps.length;
  const here = last ? [] : docs.filter((d) => docOf(d.key).step === steps[step]);
  const names = [...steps.map((s) => DOC_STEPS[s]), "Τέλος"];

  return (
    <main className="min-h-dvh bg-monks-black text-white lg:grid lg:grid-cols-[20rem_1fr]">
      <aside className="relative overflow-hidden border-white/15 px-6 py-6 lg:border-r lg:px-8 lg:py-10">
        <Image src="/ai-skills/brain.webp" alt="" fill sizes="(min-width: 1024px) 20rem, 100vw" className="object-cover opacity-30" priority />
        <div className="relative lg:sticky lg:top-10">
          <Image src="/ai-skills/mail-logo.png" alt="DGSOFT" width={130} height={28} className="h-auto w-[8.125rem]" />
          <p className="mt-6 text-[length:var(--fs-40)] font-bold leading-none tabular-nums lg:mt-12" aria-live="polite">{done} από {docs.length}</p>
          <p className="mt-2">έγγραφα έτοιμα</p>
          <div className="mt-4 flex gap-1" aria-hidden="true">{docs.map((d) => <span key={d.key} className={`h-2 flex-1 rounded-sm transition-colors duration-300 ${ready(d) ? "bg-monks-accent" : "bg-white/25"}`} />)}</div>
          <p className="mt-6 break-words font-semibold lg:mt-12">{company}</p>
          <p className={`mt-1 text-neutral-300 ${small}`}>Οι αιτήσεις γίνονται από 14/1 έως 25/2/2027</p>
          <p className={`mt-4 text-neutral-300 max-lg:hidden ${small}`}>Χρειάζεστε βοήθεια; <a href="tel:+302105711581" className={`whitespace-nowrap font-semibold text-white underline underline-offset-4 ${focus}`}>210 5711581</a></p>
        </div>
      </aside>

      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 lg:px-12 lg:py-10">
        <nav aria-label="Βήματα"><ol className="flex gap-2">
          {names.map((name, i) => (
            <li key={name} className="flex-1"><button type="button" onClick={() => go(i)} aria-current={i === step ? "step" : undefined}
              className={`min-h-12 w-full border-t-4 pt-2 text-left ${small} ${focus} ${i === step ? "border-monks-accent font-semibold" : i < step ? "border-white" : "border-white/25 text-neutral-400 hover:text-white"}`}>{name}</button></li>
          ))}
        </ol></nav>

        <h1 ref={heading} tabIndex={-1} className="mt-8 text-[length:var(--fs-28)] font-bold leading-tight focus:outline-none">
          {last ? (done === docs.length ? "Έχουμε ό,τι χρειαζόμαστε" : "Δείτε τι λείπει") : { company: "Εταιρικά έγγραφα", finance: "Οικονομικά στοιχεία", declarations: "Έγγραφα για υπογραφή", gov: "Δηλώσεις στο gov.gr" }[steps[step]]}
        </h1>
        {last ? <Finish docs={docs} receipt={receipt} /> : (
          <>
            <p className="mt-2 max-w-[62ch] leading-relaxed text-neutral-300">PDF, JPG ή PNG έως 10 MB, έως {MAX_FILES} αρχεία σε κάθε έγγραφο. Τα διαβάζει αυτόματο σύστημα τεχνητής νοημοσύνης και σας λέει αμέσως αν είναι σωστά.{!docs.some((d) => isOurs(d.key)) && " Τη μελέτη και τις δηλώσεις τις ετοιμάζουμε εμείς."}</p>
            <ul className="mt-5 space-y-4">{here.map((d) => <DocCard key={d.key} doc={d} accountant={accountant} />)}</ul>
            {accountant && docs.some((d) => d.byAccountant) && <AccountantForm accountant={accountant} docs={docs.filter((d) => d.byAccountant)} />}
          </>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          {!last && <button type="button" className={primary} onClick={() => go(step + 1)}>Συνέχεια</button>}
          {step > 0 && <button type="button" className={secondary} onClick={() => go(step - 1)}>Πίσω</button>}
        </div>
        <p className={`mt-8 max-w-[68ch] leading-relaxed text-neutral-400 ${small}`}>Τα αρχεία φυλάσσονται κρυπτογραφημένα και τα βλέπει μόνο ο υπεύθυνος του φακέλου στη DGSOFT. Ο αυτόματος έλεγχος γίνεται από πάροχο που δεν τα κρατά. Μπορείτε να συνεχίσετε όποτε θέλετε από τον ίδιο σύνδεσμο.</p>
      </div>
    </main>
  );
}

/** Runs an action, shows its error, then reloads the data. */
function useAct() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const act = (action: () => Promise<{ error?: string }>, done?: () => void) => start(async () => {
    setError("");
    try { const r = await action(); if (r.error) setError(r.error); else done?.(); router.refresh(); } catch { setError("Κάτι δεν πήγε καλά. Δοκιμάστε ξανά."); }
  });
  return { pending, error, setError, act };
}

const Problem = ({ text }: { text: string }) => (text ? <p role="alert" className={`mt-3 font-semibold text-monks-red-light ${small}`}>{text}</p> : null);

function DocCard({ doc, accountant }: { doc: WizardDoc; accountant: Accountant | null }) {
  const info = docOf(doc.key);
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState("");
  const { pending, error, act } = useAct();
  const busy = pending || Boolean(reading);

  const upload = (files: File[]) => act(async () => {
    try {
      for (const file of files.slice(0, MAX_FILES)) {
        if (file.size > MAX_FILE) return { error: `Το «${file.name}» είναι πάνω από 10 MB. Ανεβάστε μικρότερο.` };
        setReading(file.name);
        const body = new FormData();
        body.set("key", doc.key);
        body.set("file", file);
        const res = await fetch("/api/ai-skills/documents", { method: "POST", body });
        if (!res.ok) return { error: (await res.json().catch(() => null))?.error ?? "Το αρχείο δεν ανέβηκε. Δοκιμάστε ξανά." };
      }
      return files.length > MAX_FILES ? { error: `Ανέβηκαν τα πρώτα ${MAX_FILES} αρχεία.` } : {};
    } finally { setReading(""); }
  });

  const steps = doc.text && !ready(doc);
  const uploadButton = doc.files.length < MAX_FILES || doc.state === "wrong" ? (
    <button type="button" disabled={busy} className={ready(doc) || doc.byAccountant ? secondary : primary} onClick={() => input.current?.click()}>
      <Upload className="h-5 w-5" aria-hidden="true" />{doc.state === "wrong" ? "Ανεβάστε άλλο" : doc.files.length ? "Προσθέστε αρχείο" : doc.byAccountant ? "Το ανεβάζω εγώ" : "Ανεβάστε"}<span className="sr-only">: {info.title}</span>
    </button>
  ) : null;

  return (
    <li className={`rounded-xl border bg-monks-dark p-4 sm:p-5 ${doc.state === "wrong" ? "border-monks-red-light" : "border-white/20"}`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-[length:var(--fs-22)] font-semibold leading-snug">{info.title}</h2>
          <p className={`mt-1 text-neutral-300 ${small}`}>{info.hint}</p>
        </div>
        <div className="flex flex-wrap gap-2 max-sm:w-full">
          <input ref={input} type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="sr-only" tabIndex={-1} aria-label={`Αρχείο για: ${info.title}`}
            onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) upload(files); }} />
          {!steps && uploadButton}
          {accountant && !ready(doc) && !isGov(doc.key) && (
            <button type="button" disabled={busy} className={secondary} aria-pressed={doc.byAccountant} onClick={() => act(() => assignDocument(doc.key, !doc.byAccountant))}>{doc.byAccountant ? "Δεν το έχει ο λογιστής" : "Το έχει ο λογιστής μου"}</button>
          )}
        </div>
      </div>

      {steps && <GovSteps text={doc.text!} title={info.title}>{uploadButton}</GovSteps>}
      {doc.byAccountant && !doc.files.length && !reading && <p className={`mt-4 flex items-center gap-2 border-t border-white/15 pt-3 ${small}`}><Clock className="h-5 w-5 shrink-0" aria-hidden="true" />{accountant?.sent ? `Το περιμένουμε από: ${accountant.name}` : "Συμπληρώστε πιο κάτω τα στοιχεία του λογιστή"}</p>}
      <ul aria-live="polite">
        {doc.files.map((f) => {
          const good = f.state === "ok" || f.state === "accepted", bad = f.state === "wrong" || f.state === "rejected";
          const title = good ? "Είναι το σωστό έγγραφο" : bad ? "Χρειάζεται αλλαγή" : f.state === "checking" ? "Το διαβάζουμε" : "Το λάβαμε";
          return (
            <li key={f.id} className={`mt-4 flex items-start gap-3 border-t border-white/15 pt-3 ${small}`}>
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${good ? "bg-white text-monks-black" : bad ? "bg-monks-accent" : "border border-white/60"}`}>{good ? <Check className="h-4 w-4" aria-hidden="true" /> : bad ? <X className="h-4 w-4" aria-hidden="true" /> : <Clock className="h-4 w-4" aria-hidden="true" />}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{title}</p>
                {f.note && <p>{f.note}</p>}
                <p className="break-all text-neutral-400">{f.name}</p>
                {f.state === "wrong" && f.removable && <button type="button" disabled={busy} onClick={() => act(() => keepMyFile(f.id))} className={`min-h-11 text-left font-semibold underline underline-offset-4 ${focus}`}>Είναι το σωστό, κρατήστε το</button>}
              </div>
              {f.removable && <button type="button" disabled={busy} aria-label={`Αφαίρεση του αρχείου ${f.name}`} title="Αφαίρεση" onClick={() => act(() => removeMyFile(f.id))} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-60 ${focus}`}><Trash2 className="h-5 w-5" aria-hidden="true" /></button>}
            </li>
          );
        })}
        {reading && <li className={`mt-4 flex items-center gap-3 border-t border-white/15 pt-3 ${small}`}><Loader2 className="h-7 w-7 shrink-0 animate-spin text-monks-red-light motion-reduce:animate-none" aria-hidden="true" /><span className="min-w-0"><strong>Το διαβάζουμε, μη φύγετε από τη σελίδα</strong><br /><span className="break-all text-neutral-400">{reading}</span></span></li>}
      </ul>
      <Problem text={error} />
    </li>
  );
}

/** The customer takes our text to gov.gr and comes back with the PDF. */
function GovSteps({ text, title, children }: { text: string; title: string; children: ReactNode }) {
  const [copied, setCopied] = useState<"yes" | "no" | "">("");
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied("yes"); } catch { setCopied("no"); } };
  const number = "flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white font-bold text-monks-black";
  return (
    <ol className="mt-5 space-y-5 border-t border-white/15 pt-5">
      <li className="flex gap-4"><span className={number} aria-hidden="true">1</span><div className="min-w-0 flex-1">
        <p className="font-semibold">Αντιγράψτε το κείμενο</p>
        <p className={`mt-1 text-neutral-300 ${small}`}>Διαβάστε το πρώτα. Είναι υπεύθυνη δήλωση και την υπογράφετε εσείς.</p>
        <textarea readOnly rows={8} value={text} aria-label={`Κείμενο για: ${title}`} onFocus={(e) => e.currentTarget.select()} className={`mt-3 block w-full resize-y rounded-lg bg-white p-4 text-base leading-relaxed text-monks-black ${focus}`} />
        <button type="button" className={`mt-3 ${copied === "yes" ? secondary : primary}`} onClick={copy}>{copied === "yes" ? <Check className="h-5 w-5" aria-hidden="true" /> : <Copy className="h-5 w-5" aria-hidden="true" />}{copied === "yes" ? "Αντιγράφηκε" : "Αντιγραφή κειμένου"}<span className="sr-only">: {title}</span></button>
        <p role="status" className={copied === "no" ? `mt-2 font-semibold text-monks-red-light ${small}` : "sr-only"}>{copied === "no" ? "Δεν αντιγράφηκε. Πατήστε μέσα στο πλαίσιο, επιλέγεται όλο, και αντιγράψτε το." : copied ? "Το κείμενο αντιγράφηκε" : ""}</p>
      </div></li>
      <li className="flex gap-4"><span className={number} aria-hidden="true">2</span><div className="min-w-0 flex-1">
        <p className="font-semibold">Εκδώστε τη δήλωση στο gov.gr</p>
        <p className={`mt-1 max-w-[62ch] text-neutral-300 ${small}`}>Συνδεθείτε με τους κωδικούς Taxisnet του νόμιμου εκπροσώπου. Επικολλήστε το κείμενο, γράψτε αποδέκτη <strong className="text-white">{GOV_RECIPIENT}</strong> και αποθηκεύστε το PDF. Τους κωδικούς τους γράφετε μόνο στο gov.gr, εμείς δεν τους ζητάμε ποτέ.</p>
        <a href={GOV_URL} target="_blank" rel="noopener noreferrer" className={`mt-3 ${secondary}`}><ExternalLink className="h-5 w-5" aria-hidden="true" />Ανοίξτε το gov.gr<span className="sr-only"> σε νέα καρτέλα</span></a>
        <p className={`mt-2 text-neutral-400 ${small}`}>Αν δεν χωράει όλο το κείμενο, μην το κόψετε. Καλέστε μας στο 210 5711581.</p>
      </div></li>
      <li className="flex gap-4"><span className={number} aria-hidden="true">3</span><div className="min-w-0 flex-1">
        <p className="font-semibold">Ανεβάστε εδώ το PDF</p>
        <div className="mt-3">{children}</div>
      </div></li>
    </ol>
  );
}

function AccountantForm({ accountant, docs }: { accountant: Accountant; docs: WizardDoc[] }) {
  const { pending, error, act } = useAct();
  const [sent, setSent] = useState(false);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setSent(false);
    act(() => sendMyAccountant({ name: String(data.get("name")), email: String(data.get("email")), phone: String(data.get("phone")) }), () => setSent(true));
  };
  const field = "mt-1 block min-h-12 w-full rounded-lg border border-neutral-500 bg-white px-3 text-base text-monks-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-monks-accent";
  return (
    <form onSubmit={submit} className="mt-4 rounded-xl bg-white p-4 text-monks-black sm:p-5">
      <h2 className="text-[length:var(--fs-22)] font-semibold">Ποιος είναι ο λογιστής σας;</h2>
      <p className={`mt-1 text-neutral-700 ${small}`}>Θα πάρει email με σύνδεσμο μόνο για: {docs.map((d) => docOf(d.key).title).join(", ")}.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <label className={`font-semibold ${small}`}>Ονοματεπώνυμο<input name="name" required maxLength={120} defaultValue={accountant.name} className={field} /></label>
        <label className={`font-semibold ${small}`}>Email<input name="email" type="email" required maxLength={255} defaultValue={accountant.email} className={field} /></label>
        <label className={`font-semibold ${small}`}>Τηλέφωνο<input name="phone" type="tel" maxLength={40} defaultValue={accountant.phone} className={field} /></label>
      </div>
      <button type="submit" disabled={pending} className="mt-4 inline-flex min-h-12 items-center justify-center rounded-full bg-monks-accent px-6 font-semibold text-white transition-colors hover:bg-monks-black disabled:opacity-60 max-sm:w-full">{pending ? "Στέλνουμε" : accountant.sent ? "Στείλτε ξανά στον λογιστή" : "Στείλτε στον λογιστή"}</button>
      {sent && !pending && <p role="status" className={`mt-3 flex items-center gap-2 font-semibold ${small}`}><Check className="h-5 w-5" aria-hidden="true" />Το email έφυγε για τον λογιστή σας</p>}
      {error && <p role="alert" className={`mt-3 font-semibold text-[#b80000] ${small}`}>{error}</p>}
    </form>
  );
}

function Finish({ docs, receipt }: { docs: WizardDoc[]; receipt: boolean }) {
  const { pending, error, act } = useAct();
  const missing = docs.filter((d) => !ready(d));
  const some = docs.some((d) => d.files.length);
  return (
    <>
      <p className="mt-2 max-w-[62ch] leading-relaxed text-neutral-300">{missing.length ? "Μπορείτε να μας ενημερώσετε τώρα και να στείλετε τα υπόλοιπα αργότερα, από τον ίδιο σύνδεσμο." : docs.some((d) => isOurs(d.key)) ? "Σύμβουλός μας θα δει τον φάκελο και θα επικοινωνήσει μαζί σας." : "Τώρα ετοιμάζουμε εμείς τη μελέτη και τις δηλώσεις. Θα σας τις στείλουμε για έγκριση και υπογραφή."}</p>
      <ul className="mt-5 divide-y divide-white/15 border-y border-white/15">
        {docs.map((d) => {
          const [text, Icon, color] = d.state === "ok" ? ["Έτοιμο", Check, "bg-white text-monks-black"] as const : d.state === "review" ? ["Το λάβαμε, θα το δούμε", Clock, "border border-white/60"] as const : d.state === "wrong" ? ["Χρειάζεται αλλαγή", X, "bg-monks-accent"] as const : d.state === "checking" ? ["Το διαβάζουμε", Clock, "border border-white/60"] as const : [d.byAccountant ? "Το περιμένουμε από τον λογιστή" : "Λείπει", X, "border border-white/60"] as const;
          return <li key={d.key} className="flex items-center gap-3 py-3"><span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${color}`}><Icon className="h-4 w-4" aria-hidden="true" /></span><span className="min-w-0 flex-1 font-semibold">{docOf(d.key).title}</span><span className={`text-right text-neutral-300 ${small}`}>{text}</span></li>;
        })}
      </ul>
      {some && (receipt
        ? <p role="status" className="mt-5 flex items-center gap-2 font-semibold"><Check className="h-5 w-5" aria-hidden="true" />Στείλαμε email με όσα λάβαμε</p>
        : <button type="button" disabled={pending} className={`mt-6 ${primary}`} onClick={() => act(finishDocuments)}>{pending ? "Στέλνουμε" : missing.length ? "Τελείωσα για τώρα" : "Ολοκλήρωση"}</button>)}
      <Problem text={error} />
    </>
  );
}

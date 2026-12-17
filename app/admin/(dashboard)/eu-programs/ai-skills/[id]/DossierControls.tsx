"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, Check, Copy, ExternalLink, PenLine, Send, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { copyDocumentsLink, decideDocument, remindDocuments, saveDocuments, saveGovText, sendAccountant, setForSignature } from "@/app/lib/actions/ai-skills-documents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { declarationText, JOBS, QUALIFICATIONS, type GovFields, type GovKey } from "@/lib/ai-skills-declarations";
import { MAX_FILE, type DocKey } from "@/lib/ai-skills-documents";

function useRun() {
  const [pending, start] = useTransition();
  const run = (action: () => Promise<{ error?: string }>, done: string, after?: () => void) => start(async () => {
    try { const r = await action(); if (r.error) toast.error(r.error); else { toast.success(done); after?.(); } } catch { toast.error("Δεν έγινε. Δοκιμάστε ξανά."); }
  });
  return [pending, run] as const;
}

export function Remind({ id, strong }: { id: string; strong: boolean }) {
  const [pending, run] = useRun();
  return <Button type="button" variant={strong ? "default" : "outline"} className="h-11 md:h-9" disabled={pending} onClick={() => run(() => remindDocuments(id), "Η υπενθύμιση στάλθηκε")}><Bell aria-hidden="true" />{pending ? "Στέλνουμε" : "Στείλτε υπενθύμιση"}</Button>;
}

function CopyLink({ id, who, disabled }: { id: string; who: "customer" | "accountant"; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const copy = () => start(async () => {
    try { await navigator.clipboard.writeText(await copyDocumentsLink(id, who)); toast.success("Ο σύνδεσμος αντιγράφηκε. Στείλτε τον μόνο στον παραλήπτη του."); } catch { toast.error("Δεν αντιγράφηκε. Δοκιμάστε ξανά."); }
  });
  return <Button type="button" variant="outline" className="h-11 md:h-9" disabled={pending || disabled} onClick={copy}><Copy aria-hidden="true" />Αντιγραφή συνδέσμου</Button>;
}

type Pick = { key: string; title: string; on: boolean; why?: string; locked?: boolean; ours?: boolean };
function Picks({ docs, picked, onChange, name }: { docs: Pick[]; picked: string[]; onChange: (keys: string[]) => void; name: string }) {
  return (
    <ul className="mt-3">
      {docs.map((d) => (
        <li key={d.key} className="border-b">
          <label className={`flex min-h-11 md:min-h-9 items-start gap-3 py-2.5 text-sm ${d.locked ? "" : "cursor-pointer"}`}>
            <input type="checkbox" name={name} checked={d.locked || picked.includes(d.key)} disabled={d.locked} onChange={(e) => onChange(e.target.checked ? [...picked, d.key] : picked.filter((k) => k !== d.key))} className="mt-0.5 h-5 w-5 shrink-0 accent-primary" />
            <span><span className="font-medium">{d.title}</span>{(d.why || d.locked) && <span className="block text-neutral-600">{d.locked ? "Έχει ήδη ανέβει αρχείο" : d.why}</span>}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

export function ChooseDocuments({ id, afm, sent, company, docs }: { id: string; afm: string | null; sent: boolean; company: string; docs: Pick[] }) {
  const saved = docs.filter((d) => d.on).map((d) => d.key);
  const [picked, setPicked] = useState(saved);
  const [number, setNumber] = useState("");
  const [pending, run] = useRun();
  const changed = picked.length !== saved.length || picked.some((k) => !saved.includes(k));
  return (
    <section className="rounded-lg border bg-card p-5">
      <h2 className="text-lg font-semibold">{sent ? "Τι περιέχει ο φάκελος" : "Τι χρειάζεται ο φάκελος"}</h2>
      <p className="mt-1 text-sm text-neutral-600">Τα προτείνουμε από τη νομική μορφή και τις απαντήσεις. Αλλάξτε ό,τι χρειάζεται.</p>
      {!afm && <label className="mt-4 block text-sm font-semibold">ΑΦΜ επιχείρησης<Input value={number} onChange={(e) => setNumber(e.target.value)} inputMode="numeric" maxLength={11} className="mt-1 h-11 md:h-9 max-w-60 border-neutral-400 max-md:text-base" /><span className="mt-1 block font-normal text-neutral-600">Με αυτό ονομάζεται ο φάκελος στο Bunny</span></label>}
      <h3 className="mt-5 font-semibold">Από τον πελάτη και τον λογιστή του</h3>
      <Picks docs={docs.filter((d) => !d.ours)} picked={picked} onChange={setPicked} name="docs" />
      <h3 className="mt-6 font-semibold">Τα ετοιμάζει η DGSOFT</h3>
      <p className="mt-1 text-sm text-neutral-600">Ο πελάτης δεν τα βλέπει, μέχρι να του τα ζητήσετε.</p>
      <Picks docs={docs.filter((d) => d.ours)} picked={picked} onChange={setPicked} name="docs" />
      <div className="mt-4 flex flex-wrap gap-2">
        {sent && changed && <Button type="button" className="h-11 md:h-9" disabled={pending} onClick={() => run(() => saveDocuments(id, picked, number, false), "Η λίστα αποθηκεύτηκε")}>Αποθήκευση λίστας</Button>}
        <Button type="button" variant={sent ? "outline" : "default"} className="h-11 md:h-9" disabled={pending || !picked.length}
          onClick={() => { if (!sent || confirm(`Να σταλεί ξανά ο σύνδεσμος στον πελάτη «${company}»;`)) run(() => saveDocuments(id, picked, number, true), "Ο σύνδεσμος στάλθηκε στον πελάτη"); }}><Send aria-hidden="true" />{pending ? "Στέλνουμε" : sent ? "Στείλτε ξανά τον σύνδεσμο" : "Στείλτε τον σύνδεσμο"}</Button>
        {sent ? <CopyLink id={id} who="customer" /> : <SaveAndCopy id={id} keys={picked} afm={number} />}
      </div>
    </section>
  );
}

/** Before anything was sent, the list has to be saved for the link to exist. */
function SaveAndCopy({ id, keys, afm }: { id: string; keys: string[]; afm: string }) {
  const [pending, run] = useRun();
  return <Button type="button" variant="outline" className="h-11 md:h-9" disabled={pending || !keys.length} onClick={() => run(async () => {
    const r = await saveDocuments(id, keys, afm, false);
    if (!r.error) await navigator.clipboard.writeText(await copyDocumentsLink(id, "customer"));
    return r;
  }, "Ο σύνδεσμος αντιγράφηκε. Δεν στάλθηκε email.")}><Copy aria-hidden="true" />Αντιγραφή συνδέσμου</Button>;
}

export function Accountant({ id, value, docs, sentAt }: { id: string; value: { name: string; email: string; phone: string }; docs: Pick[]; sentAt: string | null }) {
  const [form, setForm] = useState(value);
  const [picked, setPicked] = useState(docs.filter((d) => d.on).map((d) => d.key));
  const [pending, run] = useRun();
  const field = (key: keyof typeof form, label: string, type: string) => (
    <label className="mt-3 block text-sm font-semibold">{label}<Input type={type} value={form[key]} maxLength={key === "email" ? 255 : 120} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="mt-1 h-11 md:h-9 border-neutral-400 font-normal max-md:text-base" /></label>
  );
  return (
    <section className="rounded-lg border bg-card p-5">
      <h2 className="text-lg font-semibold">Λογιστής</h2>
      <p className="mt-1 text-sm text-neutral-600">Παίρνει δικό του σύνδεσμο και βλέπει μόνο όσα διαλέξετε εδώ.{sentAt && ` Τελευταία αποστολή: ${sentAt}`}</p>
      {field("name", "Ονοματεπώνυμο", "text")}{field("email", "Email", "email")}{field("phone", "Τηλέφωνο", "tel")}
      <p className="mt-5 text-sm font-semibold">Τι του ζητάμε</p>
      <Picks docs={docs} picked={picked} onChange={setPicked} name="accountant" />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" className="h-11 md:h-9" disabled={pending || !picked.length} onClick={() => run(() => sendAccountant(id, form, picked), "Ο σύνδεσμος στάλθηκε στον λογιστή")}><Send aria-hidden="true" />{pending ? "Στέλνουμε" : "Στείλτε στον λογιστή"}</Button>
        {sentAt && <CopyLink id={id} who="accountant" />}
      </div>
    </section>
  );
}

export function ReviewFile({ file, when }: { file: { id: string; name: string; state: string; note: string | null }; when: string }) {
  const [pending, run] = useRun();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <div className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded-md bg-muted/50 p-3 text-sm">
      <div className="min-w-0 flex-1 basis-64">
        <a href={`/api/admin/ai-skills-documents/${file.id}`} target="_blank" rel="noopener" className="inline-flex min-h-11 md:min-h-9 items-center gap-2 break-all font-semibold text-primary underline underline-offset-4"><ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />{file.name}</a>
        <p className="text-neutral-600">{when}</p>
        {file.note && <p className="mt-1">{file.note}</p>}
        {file.state === "accepted" && <p className="mt-1">Το δεχτήκατε εσείς</p>}
      </div>
      {asking ? (
        <form className="w-full" onSubmit={(e) => { e.preventDefault(); run(() => decideDocument(file.id, false, reason), "Ο πελάτης θα το δει στον σύνδεσμό του. Στείλτε του και υπενθύμιση.", () => setAsking(false)); }}>
          <label className="block font-semibold">Τι πρέπει να αλλάξει<Input autoFocus value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Για παράδειγμα: λείπει η δεύτερη σελίδα" className="mt-1 h-11 md:h-9 border-neutral-400 bg-card font-normal max-md:text-base" /></label>
          <div className="mt-2 flex gap-2"><Button type="submit" className="h-11 md:h-9" disabled={pending}>Ζητήστε αλλαγή</Button><Button type="button" variant="ghost" className="h-11 md:h-9" onClick={() => setAsking(false)}>Άκυρο</Button></div>
        </form>
      ) : (
        <div className="flex gap-2">
          {file.state !== "accepted" && <Button type="button" variant="outline" className="h-11 md:h-9" disabled={pending} onClick={() => run(() => decideDocument(file.id, true, ""), "Το έγγραφο έγινε δεκτό")}><Check aria-hidden="true" />Δεκτό</Button>}
          {file.state !== "rejected" && <Button type="button" variant="outline" className="h-11 md:h-9" disabled={pending} onClick={() => setAsking(true)}><X aria-hidden="true" />Δεν κάνει</Button>}
        </div>
      )}
    </div>
  );
}

/** For our own forms, and for what the customer sent by email. */
export function AdminUpload({ id, docKey, title }: { id: string; docKey: DocKey; title: string }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [pending, run] = useRun();
  const upload = (file: File) => run(async () => {
    if (file.size > MAX_FILE) return { error: "Το αρχείο είναι πάνω από 10 MB. Ανεβάστε μικρότερο." };
    const body = new FormData();
    body.set("request", id);
    body.set("key", docKey);
    body.set("file", file);
    const res = await fetch("/api/admin/ai-skills-documents", { method: "POST", body });
    return res.ok ? {} : { error: (await res.json().catch(() => null))?.error ?? "Το αρχείο δεν ανέβηκε. Δοκιμάστε ξανά." };
  }, "Το αρχείο ανέβηκε και ελέγχθηκε", () => router.refresh());
  return (
    <>
      <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" tabIndex={-1} aria-label={`Αρχείο για: ${title}`} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) upload(file); }} />
      <Button type="button" variant="outline" className="h-11 md:h-9" disabled={pending} onClick={() => input.current?.click()}><Upload aria-hidden="true" />{pending ? "Το διαβάζουμε" : "Ανεβάστε"}<span className="sr-only">: {title}</span></Button>
    </>
  );
}

export function Signature({ id, docKey, asked }: { id: string; docKey: DocKey; asked: boolean }) {
  const [pending, run] = useRun();
  return <Button type="button" variant="outline" className="h-11 md:h-9" disabled={pending} onClick={() => run(() => setForSignature(id, docKey, !asked), asked ? "Ο πελάτης δεν το βλέπει πια" : "Μπήκε στη σελίδα του πελάτη. Στείλτε του το συμπληρωμένο έντυπο με email και ξανά τον σύνδεσμο.")}><PenLine aria-hidden="true" />{asked ? "Θα το ανεβάσουμε εμείς" : "Ζητήστε υπογραφή"}</Button>;
}

/** The blanks of a gov.gr declaration. The rest of the text is the official one. */
export function GovText({ id, docKey, value, asked, company, afm }: { id: string; docKey: GovKey; value: GovFields; asked: boolean; company: string; afm: string }) {
  const [f, setF] = useState(value);
  const [exempt, setExempt] = useState(Boolean(value.exempt));
  const [pending, run] = useRun();
  const fields: GovFields = docKey === "declD" ? f : exempt ? { exempt: f.exempt } : { registered: f.registered };
  const made = declarationText(docKey, fields, company, afm);
  const input = "mt-1 h-11 border-neutral-400 font-normal max-md:text-base md:h-9";
  const check = "flex min-h-11 cursor-pointer items-center gap-3 text-sm md:min-h-9";
  return (
    <details className="mt-3 rounded-md border bg-muted/30 px-4">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary">{asked ? "Δείτε ή αλλάξτε το κείμενο" : "Ετοιμάστε το κείμενο για το gov.gr"}</summary>
      <div className="space-y-3 pb-4">
        {docKey === "declA" ? (
          <>
            {exempt
              ? <label className="block text-sm font-semibold">Γιατί δεν είναι υπόχρεη<Input value={f.exempt ?? ""} maxLength={300} onChange={(e) => setF({ ...f, exempt: e.target.value })} className={input} /></label>
              : <label className="block text-sm font-semibold">Ημερομηνία εγγραφής στο Μητρώο Πραγματικών Δικαιούχων<Input type="date" value={f.registered ?? ""} onChange={(e) => setF({ ...f, registered: e.target.value })} className={`${input} max-w-60`} /></label>}
            <label className={check}><input type="checkbox" checked={exempt} onChange={(e) => setExempt(e.target.checked)} className="h-5 w-5 shrink-0 accent-primary" />Η επιχείρηση δεν είναι υπόχρεη εγγραφής</label>
          </>
        ) : (
          <>
            <label className="block text-sm font-semibold">Ειδικότητα<select value={f.job ?? ""} onChange={(e) => setF({ ...f, job: e.target.value })} className={`${input} block w-full max-w-md rounded-md border bg-card px-3 text-sm`}><option value="">Διαλέξτε</option>{JOBS.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="block text-sm font-semibold">ΕΜΕ, έως 1,5<Input value={f.fte ?? ""} inputMode="decimal" maxLength={4} onChange={(e) => setF({ ...f, fte: e.target.value })} className={`${input} max-w-28`} /></label>
            <fieldset><legend className="text-sm font-semibold">Πρόσθετα προσόντα, μόνο όσα θα έχει σίγουρα</legend>
              {QUALIFICATIONS.map((x) => <label key={x} className={check}><input type="checkbox" checked={f.extra?.includes(x) ?? false} onChange={(e) => setF({ ...f, extra: e.target.checked ? [...(f.extra ?? []), x] : f.extra?.filter((y) => y !== x) })} className="h-5 w-5 shrink-0 accent-primary" />{x}</label>)}
            </fieldset>
          </>
        )}
        {"text" in made
          ? <div><label className="block text-sm font-semibold">Το κείμενο<textarea readOnly rows={10} value={made.text} className="mt-1 block w-full resize-y rounded-md border border-neutral-400 bg-card p-3 text-sm font-normal max-md:text-base" /></label><Button type="button" variant="outline" className="mt-2 h-11 md:h-9" onClick={() => navigator.clipboard.writeText(made.text).then(() => toast.success("Το κείμενο αντιγράφηκε"), () => toast.error("Δεν αντιγράφηκε. Δοκιμάστε ξανά."))}><Copy aria-hidden="true" />Αντιγραφή κειμένου</Button></div>
          : <p className="text-sm text-neutral-600">{made.error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="h-11 md:h-9" disabled={pending || "error" in made} onClick={() => run(() => saveGovText(id, docKey, fields), "Το κείμενο μπήκε στη σελίδα του πελάτη. Στείλτε του ξανά τον σύνδεσμο.")}>{asked ? "Αποθήκευση" : "Βάλτε το στη σελίδα του πελάτη"}</Button>
          {asked && <Button type="button" variant="outline" className="h-11 md:h-9" disabled={pending} onClick={() => run(() => setForSignature(id, docKey, false), "Ο πελάτης δεν το βλέπει πια")}>Αφαίρεση από τη σελίδα του</Button>}
        </div>
      </div>
    </details>
  );
}

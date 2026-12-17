"use client";

import { useState, useTransition } from "react";
import { RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteAiSkillsRequest, refreshAiSkillsRegistry, updateAiSkillsRequest } from "@/app/lib/actions/ai-skills";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AI_SKILLS_STATUSES } from "@/lib/ai-skills-request";

/** Runs a server action and says how it went. */
function useSave(failed = "Δεν αποθηκεύτηκε. Δοκιμάστε ξανά.") {
  const [pending, start] = useTransition();
  const save = (action: () => Promise<void>, done: string) => start(async () => {
    try { await action(); toast.success(done); } catch { toast.error(failed); }
  });
  return [pending, save] as const;
}

export function RequestStatus({ id, status }: { id: string; status: string }) {
  const [pending, save] = useSave();
  return (
    <select aria-label="Στάδιο" value={status} disabled={pending} onChange={(e) => { const next = e.target.value; save(() => updateAiSkillsRequest(id, { status: next }), "Το στάδιο άλλαξε"); }}
      className="h-11 md:h-9 rounded-md border border-neutral-400 bg-card px-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 max-md:text-base">
      {Object.entries(AI_SKILLS_STATUSES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  );
}

export function RequestNotes({ id, notes }: { id: string; notes: string }) {
  const [text, setText] = useState(notes);
  const [pending, save] = useSave();
  return (
    <div>
      <label htmlFor={`notes-${id}`} className="font-semibold">Σημειώσεις</label>
      <Textarea id={`notes-${id}`} rows={4} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Τι συμφωνήσατε, τι μένει" className="mt-2 border-neutral-400 bg-card text-sm max-md:text-base" />
      <Button type="button" className="mt-2 h-11 md:h-9" disabled={pending || text.trim() === notes} onClick={() => save(() => updateAiSkillsRequest(id, { notes: text }), "Η σημείωση αποθηκεύτηκε")}>Αποθήκευση</Button>
    </div>
  );
}

export function RefreshRegistry({ id, first }: { id: string; first: boolean }) {
  const [pending, save] = useSave("Το ΓΕΜΗ δεν απάντησε. Δοκιμάστε ξανά σε λίγα λεπτά.");
  return (
    <Button type="button" variant="outline" className="mt-3 h-11 md:h-9" disabled={pending} onClick={() => save(() => refreshAiSkillsRegistry(id), "Πήραμε τα στοιχεία από το ΓΕΜΗ")}>
      <RefreshCw className={pending ? "animate-spin motion-reduce:animate-none" : ""} aria-hidden="true" />{pending ? "Ρωτάμε το ΓΕΜΗ" : first ? "Πάρτε τα από το ΓΕΜΗ" : "Ανανέωση"}
    </Button>
  );
}

export function DeleteRequest({ id, name }: { id: string; name: string }) {
  const [pending, save] = useSave();
  return (
    <Button type="button" variant="ghost" className="h-11 md:h-9 px-2 text-red-700 hover:bg-red-50 hover:text-red-800" disabled={pending}
      onClick={() => { if (confirm(`Οριστική διαγραφή του αιτήματος «${name}»; Δεν επαναφέρεται.`)) save(() => deleteAiSkillsRequest(id), "Το αίτημα διαγράφηκε"); }}>
      <Trash2 aria-hidden="true" />Διαγραφή αιτήματος
    </Button>
  );
}

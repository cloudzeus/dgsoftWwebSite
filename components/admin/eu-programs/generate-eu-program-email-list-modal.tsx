"use client";

import * as React from "react";
import { Loader2, Mail, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  previewEuProgramRecipientList,
  saveEuProgramRecipientList,
  type EuProgramRecipientPreviewRow,
  type EuProgramRecipientStored,
} from "@/app/lib/actions/eu-program-recipient-list";

function rowKey(r: EuProgramRecipientPreviewRow) {
  return `${r.trdrId}::${r.email.toLowerCase()}`;
}

type ProgramRef = { id: string; nameEL: string };

export function GenerateEuProgramEmailListModal({
  program,
  open,
  onOpenChange,
  onSaved,
}: {
  program: ProgramRef | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}) {
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [rows, setRows] = React.useState<EuProgramRecipientPreviewRow[]>([]);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  React.useEffect(() => {
    if (!open || !program) {
      setRows([]);
      setSelected(new Set());
      return;
    }

    let cancelled = false;
    setLoading(true);
    previewEuProgramRecipientList(program.id)
      .then((list) => {
        if (cancelled) return;
        setRows(list);
        setSelected(new Set(list.map(rowKey)));
      })
      .catch((e: Error) => {
        toast.error(e.message || "Αποτυχία φόρτωσης παραληπτών");
        setRows([]);
        setSelected(new Set());
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, program?.id]);

  const toggle = (key: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(rows.map(rowKey)));
  const selectNone = () => setSelected(new Set());

  const handleSave = async () => {
    if (!program) return;
    const chosen: EuProgramRecipientStored[] = rows
      .filter((r) => selected.has(rowKey(r)))
      .map((r) => ({
        email: r.email,
        trdrId: r.trdrId,
        customerName: r.customerName,
        customerCode: r.customerCode,
      }));
    if (chosen.length === 0) {
      toast.error("Επιλέξτε τουλάχιστον έναν παραλήπτη");
      return;
    }
    setSaving(true);
    try {
      await saveEuProgramRecipientList(program.id, chosen);
      toast.success(`Αποθηκεύτηκε λίστα (${chosen.length} παραλήπτες)`);
      onOpenChange(false);
      onSaved?.();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Αποτυχία αποθήκευσης λίστας");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.08)]">

        {/* Header */}
        <DialogHeader className="px-5 py-4 border-b border-border bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-sm font-bold text-foreground">
                Δημιουργία Λίστας Email
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {program ? program.nameEL : "Επιλέξτε πρόγραμμα για να συνεχίσετε"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Body — canvas */}
        <div className="bg-muted px-4 py-4 max-h-[70vh] overflow-y-auto space-y-3">

          {/* Info card */}
          {program && (
            <div className="bg-white border border-border rounded-lg p-4 space-y-1">
              <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground">ΚΑΝΟΝΕΣ ΑΝΤΙΣΤΟΙΧΙΣΗΣ</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Η αντιστοίχιση χρησιμοποιεί τους ίδιους κανόνες ΚΑΔ με την επικύρωση προγράμματος και τις συνδεδεμένες περιοχές
                (διεύθυνση → αντιστοίχιση περιοχής). Όλοι οι αντίστοιχοι πελάτες είναι προεπιλεγμένοι — αποεπιλέξτε γραμμές πριν αποθηκεύσετε.
              </p>
            </div>
          )}

          {/* Selection controls card */}
          <div className="bg-white border border-border rounded-lg px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground">
                  {loading ? "Φόρτωση παραληπτών…" : `${selected.size} από ${rows.length} επιλεγμένοι`}
                </span>
              </div>
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={selectAll}
                  disabled={loading || rows.length === 0}
                  className="h-7 px-3 text-xs font-semibold text-primary hover:bg-primary/10"
                >
                  Επιλογή όλων
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={selectNone}
                  disabled={loading || rows.length === 0}
                  className="h-7 px-3 text-xs font-semibold text-muted-foreground hover:bg-border"
                >
                  Εκκαθάριση
                </Button>
              </div>
            </div>
          </div>

          {/* Recipients list card */}
          <div className="bg-white border border-border rounded-lg overflow-hidden">
            <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground px-4 pt-3 pb-2">ΠΑΡΑΛΗΠΤΕΣ</p>
            {loading ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span className="text-xs font-semibold">Δημιουργία λίστας παραληπτών…</span>
              </div>
            ) : rows.length === 0 ? (
              <p className="py-10 text-center text-xs text-muted-foreground px-4">
                Δεν βρέθηκαν πελάτες που να ταιριάζουν με τους ΚΑΔ και τις περιοχές του προγράμματος (με γνωστό email και αντιστοίχιση διεύθυνσης).
              </p>
            ) : (
              <div className="divide-y divide-border">
                {rows.map((r) => {
                  const k = rowKey(r);
                  const isOn = selected.has(k);
                  return (
                    <div
                      key={k}
                      className={`flex items-center gap-3 px-4 py-2.5 transition-colors ${isOn ? "bg-white" : "bg-muted"} hover:bg-muted`}
                    >
                      <Checkbox
                        id={k}
                        checked={isOn}
                        onCheckedChange={(c) => toggle(k, c === true)}
                        className="border-input data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                      />
                      <Label htmlFor={k} className="flex-1 cursor-pointer font-normal leading-snug">
                        <span className="font-semibold text-xs text-foreground">{r.customerName}</span>
                        <span className="text-muted-foreground text-xs ml-2 font-mono">{r.customerCode}</span>
                        <br />
                        <span className="text-xs text-primary">{r.email}</span>
                      </Label>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-border bg-white flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={saving}
            className="h-8 px-4 text-xs font-semibold text-muted-foreground hover:bg-border hover:text-foreground rounded"
          >
            Ακύρωση
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving || loading || selected.size === 0}
            className="h-8 px-5 text-xs font-semibold bg-primary hover:bg-primary/90 text-white rounded shadow-[0_1px_2px_rgba(0,0,0,0.1),0_2px_4px_rgba(0,120,212,0.25)] transition-colors active:scale-95"
          >
            {saving ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin mr-1.5" />
                Αποθήκευση…
              </>
            ) : (
              `Αποθήκευση λίστας${selected.size > 0 ? ` (${selected.size})` : ""}`
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

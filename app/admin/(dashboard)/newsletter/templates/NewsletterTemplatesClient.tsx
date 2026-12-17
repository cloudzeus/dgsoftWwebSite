"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { VisualDesigner } from "@/components/newsletter/visual-designer";
import {
  createNewsletterTemplate,
  updateNewsletterTemplate,
  deleteNewsletterTemplate,
} from "@/app/lib/actions/newsletter";
import type { NewsletterContent } from "@/lib/newsletter-blocks";
import { PlusIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

type Template = {
  id: string;
  name: string;
  description: string | null;
  content: unknown;
  htmlCache: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function NewsletterTemplatesClient({
  initialTemplates,
}: {
  initialTemplates: Template[];
}) {
  const [templates, setTemplates] = React.useState<Template[]>(initialTemplates);
  const [open, setOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [content, setContent] = React.useState<NewsletterContent>({ blocks: [] });
  const [saving, setSaving] = React.useState(false);

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setContent({ blocks: [] });
    setOpen(true);
  };

  const openEdit = (t: Template) => {
    setEditingId(t.id);
    setName(t.name);
    setDescription(t.description ?? "");
    const c = t.content as NewsletterContent | null;
    setContent({
      blocks: c?.blocks ?? [],
      bodyOptions: c?.bodyOptions ?? {},
    });
    setOpen(true);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Το όνομα είναι υποχρεωτικό");
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await updateNewsletterTemplate(editingId, { name: trimmed, description: description.trim() || null, content });
        setTemplates((prev) =>
          prev.map((p) => (p.id === editingId ? { ...p, name: trimmed, description: description.trim() || null, content, updatedAt: new Date() } : p))
        );
        toast.success("Το πρότυπο ενημερώθηκε");
      } else {
        const created = await createNewsletterTemplate({
          name: trimmed,
          description: description.trim() || null,
          content,
        });
        setTemplates((prev) => [created as Template, ...prev]);
        toast.success("Το πρότυπο δημιουργήθηκε");
      }
      setOpen(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Αποτυχία αποθήκευσης");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Διαγραφή αυτού του προτύπου;")) return;
    try {
      await deleteNewsletterTemplate(id);
      setTemplates((prev) => prev.filter((p) => p.id !== id));
      toast.success("Το πρότυπο διαγράφηκε");
      if (editingId === id) setOpen(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Αποτυχία διαγραφής");
    }
  };

  return (
    <div className="space-y-4">
      <Button onClick={openCreate} className="gap-2">
        <PlusIcon className="h-4 w-4" />
        Νέο πρότυπο
      </Button>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {templates.map((t) => (
          <Card key={t.id}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-base">{t.name}</CardTitle>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(t)}>
                  <PencilIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-destructive hover:text-destructive"
                  onClick={() => handleDelete(t.id)}
                >
                  <Trash2Icon className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {t.description && (
                <CardDescription className="text-xs">{t.description}</CardDescription>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                Ενημερώθηκε {new Date(t.updatedAt).toLocaleDateString("el-GR")}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90vh] max-w-4xl flex-col gap-0 overflow-hidden p-0 rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.08)]">
          <DialogHeader className="shrink-0 px-5 py-4 border-b border-border bg-white">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
                <PlusIcon className="w-4 h-4 text-primary" />
              </div>
              <DialogTitle className="text-sm font-bold text-foreground">{editingId ? "Επεξεργασία προτύπου" : "Νέο πρότυπο"}</DialogTitle>
              <DialogDescription className="sr-only">Επεξεργαστείτε το όνομα και το περιεχόμενο του προτύπου.</DialogDescription>
            </div>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto bg-muted px-5 py-4 space-y-3">
            <div className="bg-white border border-border rounded-lg p-4 space-y-3">
              <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Στοιχεία Προτύπου</p>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-muted-foreground">Όνομα</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Όνομα προτύπου"
                  className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-muted-foreground">Περιγραφή (προαιρετικό)</Label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Σύντομη περιγραφή"
                  className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                />
              </div>
            </div>
            <div className="bg-white border border-border rounded-lg p-4 space-y-3">
              <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Περιεχόμενο</p>
              <VisualDesigner value={content} onChange={setContent} />
            </div>
          </div>
          <div className="shrink-0 px-5 py-3 border-t border-border bg-white flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)} className="h-8 px-4 text-xs font-semibold text-muted-foreground hover:bg-border rounded">
              Ακύρωση
            </Button>
            <Button onClick={handleSave} disabled={saving} className="h-8 px-5 text-xs font-semibold bg-primary hover:bg-primary/90 text-white rounded shadow-[0_1px_2px_rgba(0,0,0,0.1),0_2px_4px_rgba(0,120,212,0.25)]">
              {saving ? "Αποθήκευση…" : editingId ? "Ενημέρωση" : "Δημιουργία"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

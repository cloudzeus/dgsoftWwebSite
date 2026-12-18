"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MultiSelectFilter } from "@/components/newsletter/multi-select-filter";
import { CustomerMultiSelect, type CustomerOption } from "@/components/newsletter/customer-multi-select";
import {
  createNewsletterCampaign,
  updateNewsletterCampaign,
  buildCampaignRecipients,
  sendNewsletterCampaign,
  resetNewsletterCampaign,
  sendNewsletterTestEmail,
  getNewsletterCampaigns,
  getNewsletterCampaign,
  getCampaignMailgunStats,
  type CampaignStats,
  getNewsletterCustomersByIds,
  type NewsletterFilters,
  type EmailFieldKey,
  type RegionOption,
  type CityOption,
  type LegalOption,
  type KadOption,
  type TrdpOption,
  type TrdBusinessOption,
} from "@/app/lib/actions/newsletter";
import { Checkbox } from "@/components/ui/checkbox";
import { CampaignStatsPanel } from "@/components/newsletter/campaign-stats-panel";
import { PlusIcon, SendIcon, UsersIcon, Loader2Icon, PencilIcon, MailIcon, Wand2Icon } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

type Template = { id: string; name: string };
type Campaign = {
  id: string;
  name: string;
  subject: string;
  status: string;
  sentAt: Date | null;
  filters?: unknown;
  templateId: string | null;
  _count: { recipients: number };
  template: { name: string } | null;
  companyCount?: number;
  lastError?: string | null;
  sentCount?: number;
  failedCount?: number;
};

/** Renders a localized date only after mount — server renders nothing, so it can never cause a hydration mismatch. */
function ClientDate({ value }: { value: Date | string }) {
  const [text, setText] = React.useState("");
  React.useEffect(() => {
    setText(new Date(value).toLocaleString("el-GR", { timeZone: "Europe/Athens" }));
  }, [value]);
  return <span suppressHydrationWarning>{text}</span>;
}

type FilterOptions = {
  regions: RegionOption[];
  nomoi: RegionOption[];
  dimoi: RegionOption[];
  cities: CityOption[];
  legalStatuses: LegalOption[];
  kadCodes: KadOption[];
  trdpGroups: TrdpOption[];
  trdBusinesses: TrdBusinessOption[];
};

export function NewsletterCampaignsClient({
  initialCampaigns,
  filterOptions,
  templates,
}: {
  initialCampaigns: Campaign[];
  filterOptions: FilterOptions;
  templates: Template[];
}) {
  const [campaigns, setCampaigns] = React.useState<Campaign[]>(initialCampaigns);
  const [open, setOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [name, setName] = React.useState("");
  const [subject, setSubject] = React.useState("");
  const [templateId, setTemplateId] = React.useState<string>("");
  const [filters, setFilters] = React.useState<NewsletterFilters>({});
  const [selectedCustomers, setSelectedCustomers] = React.useState<CustomerOption[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [building, setBuilding] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState<string | null>(null);
  const [testEmail, setTestEmail] = React.useState("");
  const [testSending, setTestSending] = React.useState(false);
  const [campaignDetail, setCampaignDetail] = React.useState<{
    id: string;
    recipients: { status: string; email: string; error: string | null }[];
  } | null>(null);
  const [campaignStats, setCampaignStats] = React.useState<CampaignStats | null>(null);
  const [statsLoading, setStatsLoading] = React.useState(false);
  const statsRef = React.useRef<HTMLDivElement>(null);
  // The panel renders below all campaign cards; without this the click looks like it did nothing.
  React.useEffect(() => {
    if (campaignDetail) statsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [campaignDetail?.id]);

  const updateFilter = <K extends keyof NewsletterFilters>(key: K, value: NewsletterFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setSubject("");
    setTemplateId("");
    setFilters({});
    setSelectedCustomers([]);
    setTestEmail("");
    setOpen(true);
  };

  const openEdit = async (c: Campaign) => {
    const f = (c.filters as NewsletterFilters | null) ?? {};
    setEditingId(c.id);
    setName(c.name);
    setSubject(c.subject);
    setTemplateId(c.templateId ?? "");
    setFilters(f);
    setTestEmail("");
    const ids = f.manualTrdrIds ?? [];
    if (ids.length > 0) {
      const list = await getNewsletterCustomersByIds(ids);
      setSelectedCustomers(list);
    } else {
      setSelectedCustomers([]);
    }
    setOpen(true);
  };

  const handleTestCampaign = async () => {
    const email = testEmail.trim();
    if (!email) {
      toast.error("Εισάγετε διεύθυνση email για την προεπισκόπηση");
      return;
    }
    setTestSending(true);
    try {
      const result = await sendNewsletterTestEmail({
        templateId: templateId || null,
        subject: subject.trim() || "Newsletter preview",
        to: email,
      });
      if (result.success) {
        toast.success(`Δοκιμαστικό email στάλθηκε στο ${email}`);
      } else {
        toast.error(result.error ?? "Αποτυχία αποστολής δοκιμής");
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Αποτυχία αποστολής δοκιμής");
    } finally {
      setTestSending(false);
    }
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Το όνομα εκστρατείας είναι υποχρεωτικό");
      return;
    }
    if (!subject.trim()) {
      toast.error("Το θέμα είναι υποχρεωτικό");
      return;
    }
    const filtersToSave: NewsletterFilters = {
      ...filters,
      manualTrdrIds: selectedCustomers.map((c) => c.id),
    };
    setSaving(true);
    try {
      if (editingId) {
        await updateNewsletterCampaign(editingId, {
          name: trimmedName,
          subject: subject.trim(),
          templateId: templateId || null,
          filters: filtersToSave,
        });
        const list = await getNewsletterCampaigns();
        setCampaigns(list as Campaign[]);
        toast.success("Η εκστρατεία ενημερώθηκε");
      } else {
        await createNewsletterCampaign({
          name: trimmedName,
          subject: subject.trim(),
          templateId: templateId || null,
          filters: filtersToSave,
        });
        const list = await getNewsletterCampaigns();
        setCampaigns(list as Campaign[]);
        toast.success("Η εκστρατεία δημιουργήθηκε");
      }
      setOpen(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Αποτυχία αποθήκευσης");
    } finally {
      setSaving(false);
    }
  };

  const handleBuildRecipients = async (campaignId: string) => {
    setBuilding(campaignId);
    try {
      const { count, error } = await buildCampaignRecipients(campaignId);
      if (error) {
        toast.error(error);
        return;
      }
      toast.success(`Δημιουργήθηκαν παραλήπτες: ${count} επαφή(-ές)`);
      const list = await getNewsletterCampaigns();
      setCampaigns(list as Campaign[]);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Αποτυχία δημιουργίας");
    } finally {
      setBuilding(null);
    }
  };

  const handleSend = async (campaignId: string) => {
    if (!confirm("Αποστολή εκστρατείας τώρα; Τα emails θα αποσταλούν μέσω Mailgun.")) return;
    setSending(campaignId);
    try {
      const result = await sendNewsletterCampaign(campaignId);
      if (result.errors?.length) {
        result.errors.forEach((err) => toast.error(err));
      }
      toast.success(`Εστάλησαν: ${result.sent}, Απέτυχαν: ${result.failed}`);
      const list = await getNewsletterCampaigns();
      setCampaigns(list as Campaign[]);
      if (campaignDetail?.id === campaignId) {
        const detail = await getNewsletterCampaign(campaignId);
        if (detail?.recipients) setCampaignDetail({ id: campaignId, recipients: detail.recipients });
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Αποτυχία αποστολής");
    } finally {
      setSending(null);
    }
  };

  const handleReset = async (campaignId: string) => {
    setSending(campaignId);
    try {
      const result = await resetNewsletterCampaign(campaignId);
      if (!result.success) {
        toast.error(result.error ?? "Αποτυχία επαναφοράς");
        return;
      }
      toast.success("Η αποστολή σταμάτησε. Μπορείτε να ξαναδοκιμάσετε.");
      const list = await getNewsletterCampaigns();
      setCampaigns(list as Campaign[]);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Αποτυχία επαναφοράς");
    } finally {
      setSending(null);
    }
  };

  const openStats = async (c: Campaign) => {
    const detail = await getNewsletterCampaign(c.id);
    if (!detail?.recipients) {
      setCampaignDetail(null);
      setCampaignStats(null);
      return;
    }
    setCampaignDetail({ id: c.id, recipients: detail.recipients });
    setCampaignStats(null);
    setStatsLoading(true);
    try {
      const stats = await getCampaignMailgunStats(c.id);
      setCampaignStats(stats);
    } catch {
      setCampaignStats(null);
    } finally {
      setStatsLoading(false);
    }
  };

  const regionOptions = filterOptions.regions.map((r) => ({ value: r.id, label: r.path || r.nameEL }));
  const nomosOptions = filterOptions.nomoi.map((r) => ({ value: r.id, label: r.path || r.nameEL }));
  const dimosOptions = filterOptions.dimoi.map((r) => ({ value: r.id, label: r.path || r.nameEL }));
  const cityOptions = filterOptions.cities.map((c) => ({ value: c.value, label: c.value }));
  const legalOptions = filterOptions.legalStatuses.map((l) => ({ value: l.value, label: l.value }));
  const kadOptions = filterOptions.kadCodes.map((k) => ({ value: k.value, label: k.label, chipLabel: k.value }));
  const trdpOptions = filterOptions.trdpGroups.map((t) => ({ value: String(t.code), label: t.name ?? `Code ${t.code}` }));
  const trdbOptions = filterOptions.trdBusinesses.map((t) => ({ value: String(t.code), label: t.name ?? `Code ${t.code}` }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/admin/newsletter/wizard"
          className="inline-flex items-center gap-2 h-9 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-white rounded shadow-[0_1px_2px_rgba(0,0,0,0.1),0_2px_4px_rgba(0,120,212,0.25)] transition-colors"
        >
          <Wand2Icon className="h-4 w-4" />
          Οδηγός Δημιουργίας
        </Link>
        <Button onClick={openCreate} variant="outline" className="gap-2 h-9">
          <PlusIcon className="h-4 w-4" />
          Νέα εκστρατεία
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {campaigns.map((c) => (
          <Card key={c.id} className="min-w-0 break-words">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-base">{c.name}</CardTitle>
              <Badge variant={c.status === "sent" ? "default" : c.status === "failed" ? "destructive" : "secondary"}>
                {({ sent: "Στάλθηκε", failed: "Απέτυχε", draft: "Πρόχειρο", sending: "Στέλνεται", scheduled: "Προγραμματισμένη" } as Record<string, string>)[c.status] ?? c.status}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground truncate" title={c.subject}>
                {c.subject}
              </p>
              <p className="text-xs">
                Πρότυπο: {c.template?.name ?? "—"} · Παραλήπτες: {c._count?.recipients ?? 0}
                {(c.companyCount ?? 0) > 0 && ` · Εταιρείες: ${c.companyCount}`}
              </p>
              {c.sentAt && (
                <p className="text-xs text-muted-foreground">
                  Εστάλη <ClientDate value={c.sentAt} />
                  {(c.sentCount ?? 0) > 0 || (c.failedCount ?? 0) > 0
                    ? ` · OK: ${c.sentCount ?? 0} · Σφάλματα: ${c.failedCount ?? 0}`
                    : ""}
                </p>
              )}
              {c.lastError && (
                <div className="rounded border border-red-200 bg-red-50 p-2 text-xs leading-snug text-red-700">
                  <p className="font-semibold">Σφάλματα αποστολής{(c.failedCount ?? 0) > 0 ? ` (${c.failedCount})` : ""}</p>
                  <p className="mt-0.5 max-h-16 overflow-y-auto break-words font-mono">{c.lastError}</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleBuildRecipients(c.id)}
                  disabled={building === c.id || c.status === "sending"}
                >
                  {building === c.id ? <Loader2Icon className="h-4 w-4 animate-spin" /> : <UsersIcon className="h-4 w-4" />}
                  Δημιουργία λίστας
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleSend(c.id)}
                  disabled={sending === c.id || (c._count?.recipients ?? 0) === 0}
                >
                  {sending === c.id ? <Loader2Icon className="h-4 w-4 animate-spin" /> : <SendIcon className="h-4 w-4" />}
                  Αποστολή
                </Button>
                {c.status === "sending" && (
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleReset(c.id)}
                    disabled={sending === c.id}
                    title="Διακοπή / επαναφορά κολλημένης αποστολής"
                  >
                    Διακοπή
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => openStats(c)}>
                  Στατιστικά
                </Button>
                <Button size="sm" variant="ghost" onClick={() => openEdit(c)} title="Επεξεργασία εκστρατείας">
                  <PencilIcon className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {campaignDetail && (
        <div ref={statsRef} className="scroll-mt-4">
        <CampaignStatsPanel
          recipients={campaignDetail.recipients}
          stats={campaignStats}
          loading={statsLoading}
          onClose={() => {
            setCampaignDetail(null);
            setCampaignStats(null);
          }}
        />
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.08)]">
          <DialogHeader className="px-5 py-4 border-b border-border bg-white">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
                <MailIcon className="w-4 h-4 text-primary" />
              </div>
              <div>
                <DialogTitle className="text-sm font-bold text-foreground">
                  {editingId ? "Επεξεργασία εκστρατείας" : "Νέα εκστρατεία"}
                </DialogTitle>
                <DialogDescription className="sr-only">Ρύθμιση παραληπτών και προτύπου για την εκστρατεία.</DialogDescription>
                <p className="text-xs text-muted-foreground">Ρύθμιση παραληπτών και προτύπου</p>
              </div>
            </div>
          </DialogHeader>
          <div className="bg-muted max-h-[75vh] overflow-y-auto px-5 py-4 space-y-3">
            {/* Basic details */}
            <div className="bg-white border border-border rounded-lg p-4 space-y-3">
              <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Στοιχεία Εκστρατείας</p>
              <div className="grid gap-3">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-muted-foreground">Όνομα εκστρατείας</Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="π.χ. Ενημερωτικό Δελτίο Q1 2025"
                    className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-muted-foreground">Θέμα email</Label>
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Γραμμή θέματος"
                    className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold text-muted-foreground">Πρότυπο</Label>
                  <Select value={templateId} onValueChange={setTemplateId}>
                    <SelectTrigger className="h-9 rounded border-input focus:ring-primary text-sm">
                      <SelectValue placeholder="Επιλογή προτύπου" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[15rem] overflow-y-scroll">
                      {templates.map((t) => (
                        <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            {/* Manual customers */}
            <div className="bg-white border border-border rounded-lg p-4 space-y-3">
              <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Χειροκίνητοι Παραλήπτες</p>
              <CustomerMultiSelect
                selected={selectedCustomers}
                onChange={(next) => {
                  setSelectedCustomers(next);
                  setFilters((prev) => ({ ...prev, manualTrdrIds: next.map((c) => c.id) }));
                }}
                placeholder="Αναζήτηση και προσθήκη πελατών…"
              />
            </div>

            {/* Test send */}
            <div className="bg-white border border-border rounded-lg p-4 space-y-3">
              <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Δοκιμαστικό Email</p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-[12.5rem] flex-1 space-y-1">
                  <Label className="text-xs font-semibold text-muted-foreground">Αποστολή προεπισκόπησης σε</Label>
                  <Input
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="h-9 rounded border-input focus-visible:ring-primary text-sm"
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleTestCampaign}
                  disabled={testSending || !testEmail.trim()}
                  className="h-9 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-white rounded gap-1.5"
                >
                  {testSending ? <Loader2Icon className="h-3.5 w-3.5 animate-spin" /> : <MailIcon className="h-3.5 w-3.5" />}
                  Αποστολή δοκιμής
                </Button>
              </div>
            </div>

            {/* Email fields */}
            <div className="bg-white border border-border rounded-lg p-4 space-y-3">
              <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Πεδία Email</p>
              <p className="text-xs text-muted-foreground">
                Επιλέξτε ποια πεδία email πελάτη να χρησιμοποιηθούν. Πολλαπλές διευθύνσεις σε ένα πεδίο (διαχωριστής ;) χρησιμοποιούνται όλες.
              </p>
              <div className="flex flex-wrap gap-4">
                {(["EMAIL", "EMAILACC", "CCCEMAILMAR"] as EmailFieldKey[]).map((field) => {
                  const selected = (filters.emailFields?.length ? filters.emailFields : ["EMAIL", "EMAILACC", "CCCEMAILMAR"]).includes(field);
                  return (
                    <label key={field} className="flex items-center gap-2 cursor-pointer text-sm font-semibold text-muted-foreground">
                      <Checkbox
                        checked={selected}
                        onCheckedChange={(checked) => {
                          const current = filters.emailFields?.length ? [...filters.emailFields] : (["EMAIL", "EMAILACC", "CCCEMAILMAR"] as EmailFieldKey[]);
                          const next = checked ? (current.includes(field) ? current : [...current, field]) : current.filter((f) => f !== field);
                          updateFilter("emailFields", next.length === 3 ? undefined : next);
                        }}
                      />
                      <span>{field}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Recipient filters */}
            <div className="bg-white border border-border rounded-lg p-4 space-y-3">
              <p className="text-[length:var(--text-2xs)] font-bold text-muted-foreground mb-3">Φίλτρα Παραληπτών</p>
              <p className="text-xs text-muted-foreground">
                Επιλέξτε περιοχές, πόλεις, νομική μορφή, ΚΑΔ, TRDPGROUP, TRDBUSINESS για δημιουργία λίστας. Στη συνέχεια πατήστε «Δημιουργία λίστας» στην κάρτα εκστρατείας.
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <MultiSelectFilter
                  label="Περιφέρεια"
                  options={regionOptions}
                  value={filters.regionIds ?? []}
                  onChange={(v) => updateFilter("regionIds", v)}
                />
                <MultiSelectFilter
                  label="Νομός / Περιφερειακή Ενότητα"
                  options={nomosOptions}
                  value={filters.nomosIds ?? []}
                  onChange={(v) => updateFilter("nomosIds", v)}
                />
                <MultiSelectFilter
                  label="Δήμος"
                  options={dimosOptions}
                  value={filters.dimosIds ?? []}
                  onChange={(v) => updateFilter("dimosIds", v)}
                />
                <MultiSelectFilter
                  label="Πόλη"
                  options={cityOptions}
                  value={filters.cities ?? []}
                  onChange={(v) => updateFilter("cities", v)}
                />
                <MultiSelectFilter
                  label="Νομική μορφή"
                  options={legalOptions}
                  value={filters.legalStatuses ?? []}
                  onChange={(v) => updateFilter("legalStatuses", v)}
                />
                <MultiSelectFilter
                  label="KAD"
                  options={kadOptions}
                  value={filters.kadCodes ?? []}
                  onChange={(v) => updateFilter("kadCodes", v)}
                />
                <MultiSelectFilter
                  label="TRDPGROUP"
                  options={trdpOptions}
                  value={filters.trdpGroupIds ?? []}
                  onChange={(v) => updateFilter("trdpGroupIds", v)}
                />
                <MultiSelectFilter
                  label="TRDBUSINESS"
                  options={trdbOptions}
                  value={filters.trdBusinessIds ?? []}
                  onChange={(v) => updateFilter("trdBusinessIds", v)}
                />
              </div>
            </div>
          </div>
          <div className="px-5 py-3 border-t border-border bg-white flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)} className="h-8 px-4 text-xs font-semibold text-muted-foreground hover:bg-border rounded">Ακύρωση</Button>
            <Button onClick={handleSave} disabled={saving} className="h-8 px-5 text-xs font-semibold bg-primary hover:bg-primary/90 text-white rounded shadow-[0_1px_2px_rgba(0,0,0,0.1),0_2px_4px_rgba(0,120,212,0.25)]">
              {saving ? "Αποθήκευση…" : editingId ? "Ενημέρωση" : "Δημιουργία"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

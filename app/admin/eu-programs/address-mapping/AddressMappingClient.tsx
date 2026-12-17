"use client";

import * as React from "react";
import {
  MapPin,
  Loader2,
  CheckCircle2,
  Edit3,
  Sparkles,
  Save,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { toast } from "sonner";
import {
  type DistinctAddressRow,
  type PeriferiaOption,
  runSuggestAndSave,
  saveAddressMapping,
  setAddressMappingConfirmed,
  suggestAndSaveGroup,
  getDistinctCustomerAddresses,
} from "@/app/lib/actions/address-region";
import { getCityZipGroupKey } from "@/lib/address-region-utils";
import { useRouter } from "next/navigation";

type Props = {
  initialAddresses: DistinctAddressRow[];
  periferiesOptions: PeriferiaOption[];
};

export function AddressMappingClient({
  initialAddresses,
  periferiesOptions,
}: Props) {
  const router = useRouter();
  const [addresses, setAddresses] = React.useState<DistinctAddressRow[]>(initialAddresses);
  const [editingKey, setEditingKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    setAddresses(initialAddresses);
  }, [initialAddresses]);
  const [suggestingKey, setSuggestingKey] = React.useState<string | null>(null);
  const [savingKey, setSavingKey] = React.useState<string | null>(null);
  const [selectedPeriferia, setSelectedPeriferia] = React.useState<Record<string, string>>({});

  const handleSuggest = async (row: DistinctAddressRow) => {
    setSuggestingKey(row.addressKey);
    try {
      const result = await runSuggestAndSave(row);
      if (result.success) {
        toast.success(
          result.periferiaId
            ? "Mapping suggested and saved. Confirm or edit below."
            : "No match (outside Greece or ambiguous)."
        );
        router.refresh();
      } else {
        toast.error(result.error ?? "Suggestion failed");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Suggestion failed");
    } finally {
      setSuggestingKey(null);
    }
  };

  const handleSave = async (row: DistinctAddressRow, periferiaId: string) => {
    setSavingKey(row.addressKey);
    try {
      const result = await saveAddressMapping({
        addressKey: row.addressKey,
        rawAddress: row.rawAddress,
        rawCity: row.rawCity,
        rawZip: row.rawZip,
        countryCode: row.countryCode,
        latitude: row.latitude,
        longitude: row.longitude,
        periferiaId,
        confirmed: row.confirmed,
      });
      if (result.success) {
        toast.success("Mapping saved");
        setEditingKey(null);
        router.refresh();
      } else {
        toast.error(result.error ?? "Save failed");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSavingKey(null);
    }
  };

  const handleConfirm = async (row: DistinctAddressRow, confirmed: boolean) => {
    try {
      const result = await setAddressMappingConfirmed(row.addressKey, confirmed);
      if (result.success) {
        toast.success(confirmed ? "Marked as confirmed" : "Unconfirmed");
        router.refresh();
      } else {
        toast.error(result.error ?? "Update failed");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Update failed");
    }
  };

  const handleSuggestAll = async () => {
    const toRun = addresses.filter((a) => !a.periferiaId);
    if (toRun.length === 0) {
      toast.info("All addresses already have a mapping. Nothing to suggest.");
      return;
    }
    const groups = new Map<string, DistinctAddressRow[]>();
    for (const row of toRun) {
      const key = getCityZipGroupKey(row.rawCity, row.rawZip);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(row);
    }
    const groupList = Array.from(groups.values());
    const tid = toast.loading(`Area 1 / ${groupList.length} (1 query per city+zip)…`);
    let totalSaved = 0;
    let failedError: string | null = null;
    for (let i = 0; i < groupList.length; i++) {
      const group = groupList[i];
      setSuggestingKey(group[0]?.addressKey ?? null);
      toast.loading(`Area ${i + 1} / ${groupList.length}: ${group.length} address(es)…`, { id: tid });
      try {
        const result = await suggestAndSaveGroup(group);
        if (result.success) {
          totalSaved += result.saved;
        } else {
          failedError = result.error ?? "AI suggestion failed";
          toast.error(failedError, { id: tid, duration: 8000 });
          break;
        }
      } catch (e) {
        failedError = e instanceof Error ? e.message : "Suggest failed";
        toast.error(failedError, { id: tid, duration: 8000 });
        break;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    setSuggestingKey(null);
    if (failedError == null) {
      toast.success(`Saved ${totalSaved} mapping(s) in ${groupList.length} area(s).`, { id: tid, duration: 4000 });
    }
    try {
      const fresh = await getDistinctCustomerAddresses();
      setAddresses(fresh);
    } catch (_) {}
    router.refresh();
  };

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/10 px-3 py-2.5 shadow-sm bg-card">
        <Button
          size="sm"
          variant="outline"
          onClick={handleSuggestAll}
          className="h-8 gap-1.5 border-emerald-500/25 text-xs font-medium text-emerald-900 bg-emerald-50"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Πρόταση για όλες με AI
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => router.refresh()}
          className="h-8 gap-1.5 text-xs border-slate-200/80 bg-background/80 hover:bg-muted/50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Ανανέωση
        </Button>
        <span className="ml-auto text-[length:var(--text-2xs)] text-muted-foreground tabular-nums">
          {addresses.length.toLocaleString("el-GR")} διευθύνσεις
        </span>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-auto pb-4">
        {addresses.length === 0 ? (
          <Card className="overflow-hidden rounded-lg border border-primary/15 shadow-md bg-card">
            <CardContent className="flex flex-col items-center gap-2 py-14 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted/80 text-muted-foreground ring-1 ring-border">
                <MapPin className="h-5 w-5" />
              </span>
              <p className="text-sm font-medium text-foreground">Δεν υπάρχουν διευθύνσεις</p>
              <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
                Ενημερώστε πρώτα τους πελάτες από το SoftOne.
              </p>
            </CardContent>
          </Card>
        ) : (
          addresses.map((row) => (
            <Card
              key={row.addressKey}
              className="group overflow-hidden rounded-lg border border-primary/12 bg-card/80 shadow-sm transition-all hover:border-primary/20 hover:shadow-lg"
            >
              <CardHeader className="border-b border-border/60 py-3 pl-4 pr-3 bg-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/15 transition-transform group-hover:scale-[1.02]">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-semibold leading-snug tracking-tight text-foreground">
                      {[row.rawAddress, row.rawCity, row.rawZip].filter(Boolean).join(", ") || "(no address)"}
                    </span>
                    <Badge className="h-6 shrink-0 gap-1 border-0 px-2 text-[length:var(--text-2xs)] font-medium text-white shadow-sm bg-emerald-700 hover:bg-emerald-700">
                      {row.customerCount} {row.customerCount === 1 ? "πελάτης" : "πελάτες"}
                    </Badge>
                    {(row.latitude != null || row.longitude != null) && (
                      <span className="text-[length:var(--text-2xs)] font-mono text-muted-foreground">
                        {row.latitude?.toFixed(4)}, {row.longitude?.toFixed(4)}
                      </span>
                    )}
                  </div>
                  {row.confirmed && (
                    <Badge className="h-6 shrink-0 gap-1 border-0 text-[length:var(--text-2xs)] text-white shadow-sm bg-emerald-700 hover:bg-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Confirmed
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-[12.5rem] flex-1 space-y-1.5">
                    <Label className="text-[length:var(--text-2xs)] font-bold text-primary">
                      Περιφέρεια, νομός, δήμος
                    </Label>
                    {editingKey === row.addressKey ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          value={selectedPeriferia[row.addressKey] ?? row.periferiaId ?? ""}
                          onValueChange={(v) =>
                            setSelectedPeriferia((prev) => ({
                              ...prev,
                              [row.addressKey]: v,
                            }))
                          }
                        >
                          <SelectTrigger className="h-8 w-[17.5rem] max-w-full text-xs">
                            <SelectValue placeholder="Select Δήμος…" />
                          </SelectTrigger>
                          <SelectContent>
                            {periferiesOptions.map((p) => (
                              <SelectItem key={p.id} value={p.id} className="text-xs">
                                {p.path}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          size="sm"
                          className="h-8 gap-1 text-xs"
                          disabled={savingKey === row.addressKey}
                          onClick={() => {
                            const pid = selectedPeriferia[row.addressKey] ?? row.periferiaId;
                            if (pid) handleSave(row, pid);
                          }}
                        >
                          {savingKey === row.addressKey ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          Αποθήκευση
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setEditingKey(null)}>
                          Ακύρωση
                        </Button>
                      </div>
                    ) : (
                      <p className="text-xs leading-relaxed text-foreground/90">
                        {row.periferiaPath ?? <span className="italic text-muted-foreground">Δεν έχει οριστεί</span>}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {editingKey !== row.addressKey && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 border-slate-200/90 text-xs"
                          onClick={() => {
                            setEditingKey(row.addressKey);
                            if (row.periferiaId)
                              setSelectedPeriferia((prev) => ({
                                ...prev,
                                [row.addressKey]: row.periferiaId!,
                              }));
                          }}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Αλλαγή
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 border-primary/25 bg-primary/10 text-xs font-medium text-primary hover:bg-primary/10"
                          disabled={suggestingKey !== null}
                          onClick={() => handleSuggest(row)}
                        >
                          {suggestingKey === row.addressKey ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          Πρόταση με AI
                        </Button>
                        {row.periferiaId && (
                          <Button
                            size="sm"
                            variant={row.confirmed ? "secondary" : "default"}
                            className={`h-8 gap-1 text-xs ${!row.confirmed ? "text-white border-0 bg-emerald-700 hover:bg-emerald-700" : ""}`}
                            onClick={() => handleConfirm(row, !row.confirmed)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {row.confirmed ? "Unconfirm" : "Confirm"}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

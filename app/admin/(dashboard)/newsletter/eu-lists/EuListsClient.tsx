"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  Loader2,
  Mail,
  MapPin,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  deleteEuProgramRecipientList,
  getEuProgramRecipientListTableDetail,
  type EuListCriteriaSummary,
  type EuListRecipientTableRow,
  type EuProgramRecipientListSummary,
} from "@/app/lib/actions/eu-program-recipient-list";

/** Fixed locale + timezone so SSR and the browser emit the same string (avoids hydration mismatch). */
const EU_LIST_DATE_FMT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Europe/Athens",
});

function formatEuListDate(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  return EU_LIST_DATE_FMT.format(d);
}

function CriteriaPanel({ criteria }: { criteria: EuListCriteriaSummary }) {
  return (
    <div className="rounded-lg overflow-hidden border border-primary/15 shadow-sm bg-card">
      <div className="flex flex-col divide-y divide-border/60">
        <div className="relative p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3 pl-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 ring-1 ring-amber-500/30">
              <FileCode2 className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[length:var(--text-2xs)] font-bold text-amber-700/90">
                Επιλέξιμοι ΚΑΔ
              </p>
              <p className="text-[length:var(--text-2xs)] text-muted-foreground">Αντιστοίχιση προθέματος με πρόγραμμα</p>
            </div>
          </div>
          {criteria.programKadLabels.length === 0 ? (
            <p className="text-xs leading-relaxed text-muted-foreground pl-2 pr-1">
              Κανένας συνδεδεμένος — <span className="text-sky-700 font-medium">όλοι</span> οι ΚΑΔ πελατών είναι επιλέξιμοι.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 pl-2">
              {criteria.programKadLabels.map((k) => (
                <Badge
                  key={k}
                  className="font-mono text-[length:var(--text-2xs)] px-2 py-0.5 font-medium border-0 text-amber-950 shadow-sm ring-1 ring-amber-500/25 bg-emerald-50"
                >
                  {k}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="relative p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3 pl-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30">
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[length:var(--text-2xs)] font-bold text-emerald-700/90">
                Περιοχές Προγράμματος
              </p>
              <p className="text-[length:var(--text-2xs)] text-muted-foreground">Διεύθυνση → Περιφέρεια</p>
            </div>
          </div>
          {!criteria.regionFilterActive ? (
            <p className="text-xs leading-relaxed text-muted-foreground pl-2 pr-1">
              <span className="inline-flex items-center rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[length:var(--text-2xs)] font-medium text-slate-800 mr-1">
                Άνοιγμα
              </span>
              Χωρίς περιφερειακό φίλτρο — όλες οι διευθύνσεις επιτρέπονται (ισχύουν οι κανόνες ΚΑΔ).
            </p>
          ) : criteria.programRegionLabels.length === 0 ? (
            <p className="text-xs text-amber-800/80 pl-2">Περιοχές συνδεδεμένες αλλά τα ονόματα λείπουν.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5 pl-2">
              {criteria.programRegionLabels.map((r) => (
                <Badge
                  key={r}
                  className="text-[length:var(--text-2xs)] px-2 py-0.5 font-normal border-0 text-emerald-950 shadow-sm ring-1 ring-emerald-500/20 max-w-[12.5rem] truncate bg-emerald-50"
                  title={r}
                >
                  {r}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-primary/25 px-4 py-2.5 bg-card">
        <p className="text-[length:var(--text-2xs)] leading-snug text-muted-foreground text-center sm:text-left">
          <span className="text-primary font-semibold">Αντιστοίχιση ΚΑΔ</span> στήλη = κωδικός εταιρείας vs πρόθεμα προγράμματος ·{" "}
          <span className="text-emerald-700 font-semibold">Περιοχή</span> = αντιστοιχισμένη διεύθυνση όταν ισχύει περιφερειακό φίλτρο
        </p>
      </div>
    </div>
  );
}

function SortableHeader({ column, label }: { column: { getIsSorted: () => false | "asc" | "desc"; toggleSorting: (desc?: boolean) => void }; label: string }) {
  const sorted = column.getIsSorted();
  return (
    <Button
      variant="ghost"
      className="-ml-2.5 h-7 px-1.5 text-[length:var(--text-2xs)] font-bold text-muted-foreground hover:text-foreground"
      onClick={() => column.toggleSorting(sorted === "asc")}
    >
      {label}
      {sorted === "asc" ? (
        <ArrowUp className="ml-0.5 h-3 w-3 shrink-0" />
      ) : sorted === "desc" ? (
        <ArrowDown className="ml-0.5 h-3 w-3 shrink-0" />
      ) : (
        <ArrowUpDown className="ml-0.5 h-3 w-3 shrink-0 opacity-35" />
      )}
    </Button>
  );
}

function KadMatchCell({ text }: { text: string }) {
  const open = text.startsWith("Any KAD");
  const dash = text === "—";
  return (
    <span
      className={
        dash
          ? "inline-block max-w-[min(200px,28vw)] text-[length:var(--text-2xs)] leading-tight text-muted-foreground"
          : open
            ? "inline-flex max-w-[min(200px,28vw)] rounded-md bg-slate-100 px-1.5 py-1 text-[length:var(--text-2xs)] leading-tight text-slate-700 ring-1 ring-slate-200/80"
            : "inline-flex max-w-[min(220px,30vw)] rounded-md bg-primary/10 px-1.5 py-1 text-[length:var(--text-2xs)] leading-tight text-primary ring-1 ring-primary/25"
      }
    >
      {text}
    </span>
  );
}

function RegionMatchCell({ text }: { text: string }) {
  const open = text.startsWith("Not filtered");
  const mapped = text.startsWith("Mapped:");
  const noMap = text.startsWith("No address");
  return (
    <span
      className={
        open
          ? "inline-flex max-w-[min(200px,28vw)] rounded-md bg-slate-100 px-1.5 py-1 text-[length:var(--text-2xs)] leading-tight text-slate-600 ring-1 ring-slate-200/70"
          : mapped
            ? "inline-flex max-w-[min(200px,28vw)] rounded-md bg-emerald-500/12 px-1.5 py-1 text-[length:var(--text-2xs)] leading-tight text-emerald-900 ring-1 ring-emerald-500/25"
            : noMap
              ? "inline-flex max-w-[min(200px,28vw)] rounded-md bg-amber-500/12 px-1.5 py-1 text-[length:var(--text-2xs)] leading-tight text-amber-950 ring-1 ring-amber-500/30"
              : "inline-block max-w-[min(200px,28vw)] text-[length:var(--text-2xs)] leading-tight text-muted-foreground"
      }
    >
      {text}
    </span>
  );
}

const columns: ColumnDef<EuListRecipientTableRow>[] = [
  {
    accessorKey: "customerName",
    header: ({ column }) => <SortableHeader column={column} label="Εταιρεία" />,
    cell: ({ row }) => (
      <span className="font-medium text-xs leading-tight text-foreground">{row.original.customerName}</span>
    ),
  },
  {
    accessorKey: "customerCode",
    header: ({ column }) => <SortableHeader column={column} label="Κωδικός" />,
    cell: ({ row }) => (
      <span className="font-mono text-[length:var(--text-2xs)] leading-tight text-muted-foreground tabular-nums">{row.original.customerCode}</span>
    ),
  },
  {
    accessorKey: "email",
    header: ({ column }) => <SortableHeader column={column} label="Email" />, // Email is the same in Greek
    cell: ({ row }) => (
      <span className="text-[length:var(--text-2xs)] leading-tight text-sky-700 break-all">{row.original.email}</span>
    ),
  },
  {
    accessorKey: "kadMatch",
    header: ({ column }) => <SortableHeader column={column} label="ΚΑΔ" />,
    cell: ({ row }) => <KadMatchCell text={row.original.kadMatch} />,
  },
  {
    accessorKey: "regionMatch",
    header: ({ column }) => <SortableHeader column={column} label="Περιοχή" />,
    cell: ({ row }) => <RegionMatchCell text={row.original.regionMatch} />,
  },
];

function RecipientsModalTable({ data }: { data: EuListRecipientTableRow[] }) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = React.useState("");

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    globalFilterFn: (row, _columnId, filterValue) => {
      const q = String(filterValue).toLowerCase();
      if (!q) return true;
      const r = row.original;
      return [r.customerName, r.customerCode, r.email, r.kadMatch, r.regionMatch].some((v) =>
        String(v).toLowerCase().includes(q)
      );
    },
    initialState: { pagination: { pageSize: 25 } },
  });

  return (
    <div className="flex flex-col gap-2.5 min-h-0">
      <Input
        placeholder="Φίλτρο…"
        value={globalFilter}
        onChange={(e) => setGlobalFilter(e.target.value)}
        className="max-w-sm h-8 text-xs rounded-lg border-slate-200/80 bg-white/80 shadow-sm"
      />
      <div className="rounded-xl border border-slate-200/90 shadow-sm bg-white/60 max-h-[min(52vh,520px)] overflow-y-auto">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="hover:bg-transparent border-b border-slate-200/70 bg-muted/50">
                {hg.headers.map((h) => (
                  <TableHead key={h.id} className="whitespace-nowrap py-2 px-2.5">
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row, i) => (
                <TableRow
                  key={row.id}
                  className={
                    i % 2 === 0
                      ? "border-b border-slate-100/90 bg-transparent"
                      : "border-b border-slate-100/90 bg-slate-50/40"
                  }
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="align-top py-1.5 px-2.5">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-20 text-center text-muted-foreground text-xs">
                  Δεν υπάρχουν εγγραφές.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between gap-2 text-[length:var(--text-2xs)] text-muted-foreground">
        <span>
          {table.getFilteredRowModel().rows.length} εγγραφ{table.getFilteredRowModel().rows.length === 1 ? "ή" : "ές"}
          {globalFilter ? ` (φιλτράρισμα)` : ""}
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-7 w-7 px-0"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="tabular-nums">
            {table.getState().pagination.pageIndex + 1} / {table.getPageCount() || 1}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="h-7 w-7 px-0"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function EuListsClient({ initialLists }: { initialLists: EuProgramRecipientListSummary[] }) {
  const router = useRouter();
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [viewId, setViewId] = React.useState<string | null>(null);
  const [viewLoading, setViewLoading] = React.useState(false);
  const [viewDetail, setViewDetail] = React.useState<{
    programNameSnapshot: string;
    euProgramId: string;
    criteria: EuListCriteriaSummary;
    rows: EuListRecipientTableRow[];
  } | null>(null);

  const openView = async (id: string) => {
    setViewId(id);
    setViewDetail(null);
    setViewLoading(true);
    try {
      const detail = await getEuProgramRecipientListTableDetail(id);
      if (!detail) {
        toast.error("Η λίστα δεν βρέθηκε");
        setViewId(null);
        return;
      }
      setViewDetail(detail);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Αποτυχία φόρτωσης λίστας");
      setViewId(null);
    } finally {
      setViewLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Διαγραφή αυτής της αποθηκευμένης λίστας; Η ενέργεια δεν μπορεί να αναιρεθεί.")) return;
    setDeletingId(id);
    try {
      await deleteEuProgramRecipientList(id);
      toast.success("Η λίστα διαγράφηκε");
      router.refresh();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Αποτυχία διαγραφής");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      {initialLists.length === 0 ? (
        <Card className="overflow-hidden rounded-lg border border-primary/15 shadow-md bg-card">
          <CardHeader className="p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-primary ring-1 ring-primary/20 bg-primary/10">
                <Mail className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <CardTitle className="text-sm font-semibold tracking-tight">Δεν υπάρχουν λίστες ακόμη</CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  Ανοίξτε{" "}
                  <Link href="/admin/eu-programs" className="text-primary font-medium underline underline-offset-2">
                    Ευρωπαϊκά Προγράμματα
                  </Link>
                  , κατόπιν <span className="text-foreground/80">Ενέργειες → Δημιουργία λίστας email</span> και αποθηκεύστε για να δείτε κάρτες εδώ.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {initialLists.map((list) => (
            <Card
              key={list.id}
              className="group flex flex-col overflow-hidden rounded-lg border border-primary/15 shadow-sm transition-all hover:border-primary/25 hover:shadow-lg hover:shadow-primary/10 bg-card"
            >
              <CardHeader className="space-y-3 p-4 pb-3">
                <div className="flex gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-primary ring-1 ring-primary/20 transition-transform group-hover:scale-[1.02] bg-primary/10">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <CardTitle className="text-sm font-semibold leading-snug tracking-tight text-foreground line-clamp-3">
                      {list.programNameSnapshot}
                    </CardTitle>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        className="h-6 gap-1 border-0 px-2 text-[length:var(--text-2xs)] font-medium tabular-nums text-white shadow-sm bg-emerald-700 hover:bg-emerald-700"
                      >
                        <Users className="h-3 w-3 text-white/90" />
                        {list.recipientCount} παραλήπτες
                      </Badge>
                      <Badge
                        variant="outline"
                        className="h-6 border-slate-200/80 bg-white/50 px-2 text-[length:var(--text-2xs)] font-normal text-muted-foreground"
                      >
                        {formatEuListDate(list.createdAt)}
                      </Badge>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 px-4 pb-3 pt-0">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 w-full text-xs border-primary/20 bg-primary/[0.04] hover:bg-primary/[0.08] text-primary"
                  asChild
                >
                  <Link href={`/admin/eu-programs/${list.euProgramId}`}>
                    <Briefcase className="h-3.5 w-3.5 mr-1.5" />
                    Άνοιγμα προγράμματος
                  </Link>
                </Button>
              </CardContent>
              <CardFooter className="flex flex-wrap gap-2 border-t border-border/60 bg-muted/20 px-4 py-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-8 flex-1 text-xs bg-primary/10 text-primary hover:bg-primary/10 hover:bg-primary/10 border border-primary/25"
                  onClick={() => openView(list.id)}
                >
                  <Mail className="h-3.5 w-3.5 mr-1.5" />
                  Παραλήπτες
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={deletingId === list.id}
                  onClick={() => handleDelete(list.id)}
                >
                  {deletingId === list.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                      Διαγραφή
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <Dialog
        open={viewId != null}
        onOpenChange={(o) => {
          if (!o) {
            setViewId(null);
            setViewDetail(null);
          }
        }}
      >
        <DialogContent className="max-w-5xl w-[calc(100vw-2rem)] max-h-[90vh] flex flex-col gap-0 p-0 overflow-hidden rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.12),0_2px_6px_rgba(0,0,0,0.08)]">
          <DialogHeader className="px-5 py-4 shrink-0 border-b border-border bg-white">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <DialogTitle className="text-sm font-bold text-foreground">
                  Εταιρείες &amp; κριτήρια αντιστοίχισης
                </DialogTitle>
                <DialogDescription asChild>
                  <div className="flex items-center gap-3 mt-0.5">
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      {viewDetail?.programNameSnapshot ?? "…"}
                    </p>
                    {viewDetail ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[length:var(--text-2xs)] gap-1 text-primary hover:bg-primary/10 shrink-0"
                        asChild
                      >
                        <Link href={`/admin/eu-programs/${viewDetail.euProgramId}`}>
                          <Briefcase className="h-3 w-3" />
                          Άνοιγμα ΕΕ προγράμματος
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto bg-muted px-5 py-4 space-y-3 min-h-0">
            {viewLoading ? (
              <div className="flex flex-col items-center justify-center py-14 text-muted-foreground gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="text-xs font-semibold">Φόρτωση εταιρειών…</span>
              </div>
            ) : viewDetail ? (
              <>
                <CriteriaPanel criteria={viewDetail.criteria} />
                <RecipientsModalTable data={viewDetail.rows} />
              </>
            ) : (
              <p className="text-center text-muted-foreground py-8 text-xs">Δεν υπάρχουν δεδομένα.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

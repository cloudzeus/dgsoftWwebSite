"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  MousePointerClick,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getMailgunEventsPage, getMailgunNewsletterReports, type MailgunReportsPayload } from "@/app/lib/actions/mailgun-reports";
import type { MailgunStatsBucket } from "@/lib/mailgun-reporting";

const EVENT_TIME_FMT = new Intl.DateTimeFormat("el-GR", {
  timeZone: "Europe/Athens",
  dateStyle: "medium",
  timeStyle: "short",
  hourCycle: "h23",
});

function formatEventTime(ts: number | undefined): string {
  if (ts == null || !Number.isFinite(ts)) return "—";
  return EVENT_TIME_FMT.format(new Date(ts * 1000));
}

function bucketMetrics(row: MailgunStatsBucket) {
  const acc = row.accepted;
  const accepted = (acc?.outgoing ?? 0) + (acc?.incoming ?? 0);
  const del = row.delivered;
  const delivered =
    del && typeof del.total === "number"
      ? del.total
      : (del?.smtp ?? 0) + (del?.http ?? 0);
  const f = row.failed;
  let failed = 0;
  if (f && typeof f === "object") {
    const fs = f as { permanent?: { total?: number }; temporary?: { total?: number }; total?: number };
    failed =
      typeof fs.total === "number"
        ? fs.total
        : (fs.permanent?.total ?? 0) + (fs.temporary?.total ?? 0);
  }
  const o = row.opened;
  const opened = typeof o === "number" ? o : typeof o === "object" && o?.total != null ? o.total : 0;
  const c = row.clicked;
  const clicked = typeof c === "number" ? c : typeof c === "object" && c?.total != null ? c.total : 0;
  return { accepted, delivered, failed, opened, clicked };
}

function formatBucketTime(iso: string): string {
  try {
    return EVENT_TIME_FMT.format(new Date(iso));
  } catch {
    return iso;
  }
}

export function NewsletterReportsClient({ initial }: { initial?: MailgunReportsPayload }) {
  // No initial data: the page shell renders instantly and Mailgun loads here, off the SSR path.
  const [data, setData] = React.useState<MailgunReportsPayload | null>(initial ?? null);
  const [duration, setDuration] = React.useState(initial?.duration ?? "7d");
  const [pending, startTransition] = React.useTransition();

  const load = (d: string) => {
    setDuration(d);
    startTransition(async () => {
      const next = await getMailgunNewsletterReports(d);
      setData(next);
    });
  };

  const loadedOnce = React.useRef(false);
  React.useEffect(() => {
    if (!loadedOnce.current && !data) load(duration);
    loadedOnce.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [loadingMore, setLoadingMore] = React.useState(false);
  const loadMore = async () => {
    if (!data?.eventsNext || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await getMailgunEventsPage(data.eventsNext);
      setData((d) => (d ? { ...d, events: [...d.events, ...page.events], eventsNext: page.next, eventsError: page.error ?? d.eventsError } : d));
    } finally {
      setLoadingMore(false);
    }
  };

  const { accepted, delivered, failed, opened, clicked, unsubscribed, complained } =
    data?.totals ?? { accepted: 0, delivered: 0, failed: 0, opened: 0, clicked: 0, unsubscribed: 0, complained: 0 };
  const share = (part: number, whole: number) => (whole ? Math.min(100, Math.round((part / whole) * 1000) / 10) : 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Αναφορές αποστολών</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Όλα τα email που έφυγαν από το {data?.domainName || "Mailgun"}</p>
        </div>
        <div className="flex items-center gap-2">
          {pending && <Loader2 className="h-4 w-4 animate-spin" aria-label="Φορτώνει" />}
          <Select value={duration} onValueChange={load} disabled={pending}>
            <SelectTrigger aria-label="Περίοδος" className="h-11 w-44 bg-card lg:h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="24h">Τελευταίο 24ωρο</SelectItem>
              <SelectItem value="7d">Τελευταίες 7 ημέρες</SelectItem>
              <SelectItem value="1m">Τελευταίος μήνας</SelectItem>
              <SelectItem value="3m">Τελευταίοι 3 μήνες</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {!data ? (
        <p className="flex items-center gap-2 rounded-lg border bg-card p-6 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Φορτώνει τα στοιχεία αποστολών από το Mailgun…</p>
      ) : !data.configured ? (
        <p className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />Το Mailgun δεν έχει ρυθμιστεί. Χρειάζονται οι μεταβλητές MAILGUN_API_KEY και MAILGUN_DOMAIN.</p>
      ) : (
        <>
          {[data.domainError, data.statsError, data.eventsError].filter(Boolean).map((e) => <p key={e} className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">Το Mailgun δεν απάντησε σωστά: {e}</p>)}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard label="Παραδόθηκαν" value={delivered} icon={<CheckCircle2 className="h-4 w-4" />} share={share(delivered, accepted)} hint={`${share(delivered, accepted).toLocaleString("el-GR")}% από ${accepted.toLocaleString("el-GR")} που στάλθηκαν`} />
            <MetricCard label="Ανοίγματα" value={opened} icon={<Mail className="h-4 w-4" />} share={share(opened, delivered)} hint={`${share(opened, delivered).toLocaleString("el-GR")} ανά 100 παραδοτέα`} />
            <MetricCard label="Κλικ σε σύνδεσμο" value={clicked} icon={<MousePointerClick className="h-4 w-4" />} share={share(clicked, delivered)} hint={`${share(clicked, delivered).toLocaleString("el-GR")} ανά 100 παραδοτέα`} />
            <MetricCard label="Δεν παραδόθηκαν" value={failed} icon={<XCircle className="h-4 w-4" />} hint={`${unsubscribed.toLocaleString("el-GR")} διαγραφές, ${complained.toLocaleString("el-GR")} αναφορές ως spam`} />
          </div>

          <section className="overflow-hidden rounded-lg border bg-card">
            <h2 className="px-4 py-3 text-base font-semibold">Ανά ημέρα</h2>
            <div className="overflow-x-auto border-t">
              <Table>
                <TableHeader><TableRow className="bg-muted/50 hover:bg-muted/50"><TableHead className="pl-4">Πότε</TableHead>{["Στάλθηκαν", "Παραδόθηκαν", "Απέτυχαν", "Ανοίγματα", "Κλικ"].map((h) => <TableHead key={h} className="text-right last:pr-4">{h}</TableHead>)}</TableRow></TableHeader>
                <TableBody>
                  {data.statsRows.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Δεν στάλθηκαν email σε αυτή την περίοδο.</TableCell></TableRow>}
                  {[...data.statsRows].sort((x, y) => new Date(y.time).getTime() - new Date(x.time).getTime()).map((row) => {
                    const m = bucketMetrics(row);
                    return <TableRow key={row.time}><TableCell className="whitespace-nowrap pl-4">{formatBucketTime(row.time)}</TableCell>{[m.accepted, m.delivered, m.failed, m.opened, m.clicked].map((v, i) => <TableCell key={i} className="text-right tabular-nums last:pr-4">{v.toLocaleString("el-GR")}</TableCell>)}</TableRow>;
                  })}
                </TableBody>
              </Table>
            </div>
          </section>

          <section className="overflow-hidden rounded-lg border bg-card">
            <h2 className="px-4 py-3 text-base font-semibold">Τελευταίες κινήσεις</h2>
            <div className="overflow-x-auto border-t">
              <Table>
                <TableHeader><TableRow className="bg-muted/50 hover:bg-muted/50"><TableHead className="pl-4">Πότε</TableHead><TableHead>Τι έγινε</TableHead><TableHead>Παραλήπτης</TableHead><TableHead className="pr-4">Θέμα</TableHead></TableRow></TableHeader>
                <TableBody>
                  {data.events.length === 0 && <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">Δεν υπάρχουν κινήσεις.</TableCell></TableRow>}
                  {data.events.map((ev, i) => {
                    const subject = ev.message?.headers?.subject ?? "—";
                    const to = ev.recipient ?? ev.message?.headers?.to ?? "—";
                    return (
                      <TableRow key={ev.id ?? `${ev.timestamp}-${i}`}>
                        <TableCell className="whitespace-nowrap pl-4">{formatEventTime(ev.timestamp)}</TableCell>
                        <TableCell><Badge variant="outline" className={`border-transparent ${EVENT_COLORS[ev.event ?? ""] ?? "bg-secondary text-secondary-foreground"}`}>{EVENTS[ev.event ?? ""] ?? ev.event ?? "—"}</Badge></TableCell>
                        <TableCell className="max-w-[18rem] truncate" title={to}>{to}</TableCell>
                        <TableCell className="max-w-[min(32rem,40vw)] truncate pr-4" title={subject}>{subject}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            {data.eventsNext && (
              <div className="border-t p-3 text-center">
                <button type="button" onClick={loadMore} disabled={loadingMore} className="inline-flex items-center gap-2 rounded-md border px-4 py-1.5 text-sm hover:bg-muted disabled:opacity-50">
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Φόρτωσε άλλες 50 κινήσεις
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/* One color per outcome so «Άνοιξε» and «Κλικ» stop looking alike. */
const EVENT_COLORS: Record<string, string> = {
  accepted: "bg-sky-100 text-sky-800",
  delivered: "bg-emerald-100 text-emerald-800",
  opened: "bg-blue-100 text-blue-800",
  clicked: "bg-violet-100 text-violet-800",
  failed: "bg-red-100 text-red-700",
  rejected: "bg-red-100 text-red-700",
  unsubscribed: "bg-amber-100 text-amber-800",
  complained: "bg-orange-100 text-orange-800",
  stored: "bg-slate-100 text-slate-700",
};

const EVENTS: Record<string, string> = { accepted: "Στάλθηκε", delivered: "Παραδόθηκε", failed: "Δεν παραδόθηκε", rejected: "Απορρίφθηκε", opened: "Άνοιξε", clicked: "Κλικ", unsubscribed: "Διαγραφή", complained: "Αναφορά spam", stored: "Αποθηκεύτηκε" };

function MetricCard({ label, value, icon, hint, share }: { label: string; value: number; icon: React.ReactNode; hint: string; share?: number }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="flex items-center justify-between gap-2 text-sm text-muted-foreground">{label}<span aria-hidden="true">{icon}</span></p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value.toLocaleString("el-GR")}</p>
      {share !== undefined && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className="h-full rounded-r-full bg-primary" style={{ width: `${share}%` }} /></div>}
      <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

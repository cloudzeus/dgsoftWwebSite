"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2Icon } from "lucide-react";
import type { CampaignPerson, CampaignStats } from "@/app/lib/actions/newsletter";

type Recipient = { status: string; email: string; error: string | null };

const FUNNEL_COLORS = ["#0078D4", "#2E9E5B", "#8B5CF6", "#E3008C"];
const DONUT_COLORS: Record<string, string> = {
  Παραδόθηκαν: "#2E9E5B",
  Απέτυχαν: "#D13438",
  Εκκρεμή: "#A19F9D",
  "Κατάργηση εγγραφής": "#F7A600",
};

function Kpi({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: string; tone?: "ok" | "warn" | "bad" }) {
  const toneClass =
    tone === "ok" ? "text-emerald-600" : tone === "warn" ? "text-amber-600" : tone === "bad" ? "text-red-600" : "text-foreground";
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-[length:var(--text-2xs)] font-medium text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${toneClass}`}>{value}</p>
      {sub && <p className="text-[length:var(--text-2xs)] text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Plain-Greek reason for a raw Mailgun/SMTP failure, with what to do about it. */
const FAIL_KINDS = [
  { re: /no mx|no such host|name or service not known/i, label: "Ανύπαρκτο domain", hint: "Η εταιρεία άλλαξε/έκλεισε διεύθυνση — διορθώστε την στο πελατολόγιο.", retry: false },
  { re: /previously bounced/i, label: "Σε λίστα αποτυχιών Mailgun", hint: "Παλιότερο bounce — δεν ξαναστέλνεται αν δεν καθαριστεί η διεύθυνση.", retry: false },
  { re: /not a valid address/i, label: "Άκυρη διεύθυνση", hint: "Το πεδίο δεν περιέχει σωστό email — διορθώστε το στο πελατολόγιο.", retry: false },
  { re: /spamcop|rbl|dnsbl|blacklist|junkmail/i, label: "Μπλοκαρισμένο από φίλτρο spam", hint: "Προσωρινό μπλόκο της IP αποστολής — συνήθως περνάει σε επανάληψη.", retry: true },
  { re: /i\/o timeout|unable to connect|connection failed/i, label: "Ο server τους δεν απαντούσε", hint: "Προσωρινό πρόβλημα στον παραλήπτη — δοκιμάστε ξανά αργότερα.", retry: true },
  { re: /storage|quota|mailbox.*full|full.*mailbox/i, label: "Γεμάτο γραμματοκιβώτιο", hint: "Μπορεί να αδειάσει — δοκιμάστε ξανά σε λίγες μέρες.", retry: true },
  { re: /suspended|doesn'?t exist|does not exist|user unknown|undeliverable|access denied|rejected/i, label: "Ανενεργός ή ανύπαρκτος λογαριασμός", hint: "Ζητήστε νέα διεύθυνση από την εταιρεία.", retry: false },
] as const;
const failKind = (error: string | null) => FAIL_KINDS.find((k) => error && k.re.test(error)) ?? { label: "Άλλο σφάλμα", hint: "Δείτε το πλήρες μήνυμα στη λίστα παραληπτών.", retry: false };

/** The failures grouped by reason, so the picture is readable without going mail by mail. */
function FailureBreakdown({ people }: { people: CampaignPerson[] }) {
  const failed = people.filter((x) => x.state === "failed");
  if (!failed.length) return null;
  const groups = new Map<string, { hint: string; retry: boolean; count: number }>();
  for (const x of failed) {
    const k = failKind(x.error);
    const g = groups.get(k.label) ?? { hint: k.hint, retry: k.retry, count: 0 };
    g.count++;
    groups.set(k.label, g);
  }
  const rows = [...groups.entries()].sort((a, b) => b[1].count - a[1].count);
  const most = rows[0][1].count;
  return (
    <section aria-label="Αιτίες αποτυχίας" className="rounded-lg border p-3">
      <p className="text-xs font-semibold text-muted-foreground">Γιατί δεν έφτασαν ({failed.length})</p>
      <ul className="mt-2 space-y-2">
        {rows.map(([label, g]) => (
          <li key={label} className="grid items-center gap-x-4 gap-y-0.5 text-sm sm:grid-cols-[15rem_1fr]">
            <span className="flex items-baseline justify-between gap-2 sm:justify-start">
              <span className="font-semibold">{label}</span>
              <span className="font-semibold tabular-nums">{g.count}</span>
            </span>
            <span className="min-w-0">
              <span className="block h-2 rounded-r bg-red-300" style={{ width: `${Math.max(2, (g.count / most) * 100)}%` }} aria-hidden="true" />
              <span className="block text-[length:var(--text-2xs)] text-neutral-600">{g.hint}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STATES: Record<CampaignPerson["state"], { label: string; color: string }> = {
  clicked: { label: "Έκανε κλικ", color: "border-emerald-300 bg-emerald-50 text-emerald-800" },
  opened: { label: "Το άνοιξε", color: "border-emerald-300 bg-emerald-50 text-emerald-800" },
  delivered: { label: "Έφτασε, δεν άνοιξε", color: "border-neutral-300 bg-neutral-50 text-neutral-700" },
  sent: { label: "Στάλθηκε", color: "border-neutral-300 bg-neutral-50 text-neutral-700" },
  pending: { label: "Εκκρεμεί", color: "border-neutral-300 bg-neutral-50 text-neutral-700" },
  failed: { label: "Δεν έφτασε", color: "border-red-300 bg-red-50 text-red-800" },
  unsubscribed: { label: "Έχει διαγραφεί", color: "border-neutral-300 bg-neutral-50 text-neutral-700" },
};
const FILTERS: [string, CampaignPerson["state"][]][] = [
  ["Όλοι", []], ["Το άνοιξαν", ["opened", "clicked"]], ["Έκαναν κλικ", ["clicked"]], ["Δεν το άνοιξαν", ["delivered"]], ["Δεν έφτασε", ["failed"]],
];
const when = (d: Date | null) => (d ? new Date(d).toLocaleString("el-GR", { timeZone: "Europe/Athens", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

/** Every recipient with what they did, filtered by outcome. */
function People({ people }: { people: CampaignPerson[] }) {
  const [filter, setFilter] = React.useState(0);
  const [query, setQuery] = React.useState("");
  const [shown, setShown] = React.useState(50);
  const q = query.trim().toLowerCase();
  const inFilter = (i: number) => people.filter((x) => !FILTERS[i][1].length || FILTERS[i][1].includes(x.state));
  const rows = inFilter(filter).filter((x) => !q || `${x.name ?? ""} ${x.email}`.toLowerCase().includes(q))
    .sort((a, b) => Number(b.clickedAt ?? b.openedAt ?? 0) - Number(a.clickedAt ?? a.openedAt ?? 0));
  return (
    <section aria-label="Παραλήπτες">
      <p className="text-base font-semibold">Ποιος το άνοιξε</p>
      <p className="mt-1 text-sm text-neutral-600">Κάποια προγράμματα email ανοίγουν μόνα τους τα μηνύματα ή κρύβουν το άνοιγμα. Το κλικ είναι πιο σίγουρο.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {FILTERS.map(([label], i) => (
          <Button key={label} type="button" variant={filter === i ? "default" : "outline"} aria-pressed={filter === i} className="h-11" onClick={() => { setFilter(i); setShown(50); }}>{label} <span className="tabular-nums">{inFilter(i).length}</span></Button>
        ))}
        <Input type="search" aria-label="Αναζήτηση παραλήπτη" placeholder="Επωνυμία ή email" value={query} onChange={(e) => setQuery(e.target.value)} className="h-11 w-full sm:w-64" />
      </div>
      {rows.length === 0 ? <p className="py-6 text-sm text-neutral-600">Κανένας παραλήπτης εδώ</p> : (
        <ul className="mt-3 border-t">
          {rows.slice(0, shown).map((x) => (
            <li key={x.id} className="grid gap-x-4 gap-y-1 border-b py-2.5 text-sm sm:grid-cols-[1fr_11rem_12rem] sm:items-center">
              <span className="min-w-0"><span className="block break-words font-semibold">{x.name ?? x.email}</span>{x.name && <span className="block break-all text-neutral-600">{x.email}</span>}{x.state === "failed" && x.error && <><span className="block text-red-800">{failKind(x.error).label}</span><span className="block break-words text-[length:var(--text-2xs)] text-neutral-500">{x.error}</span></>}</span>
              <span><span className={`inline-block rounded-md border px-2 py-0.5 font-semibold ${STATES[x.state].color}`}>{STATES[x.state].label}</span></span>
              <span className="tabular-nums text-neutral-600">{when(x.clickedAt ?? x.openedAt ?? x.deliveredAt)}</span>
            </li>
          ))}
        </ul>
      )}
      {rows.length > shown && <Button type="button" variant="outline" className="mt-3 h-11" onClick={() => setShown(shown + 50)}>Δείτε άλλους {Math.min(50, rows.length - shown)}</Button>}
    </section>
  );
}

export function CampaignStatsPanel({
  recipients,
  stats,
  loading,
  onClose,
}: {
  recipients: Recipient[];
  stats: CampaignStats | null;
  loading: boolean;
  onClose: () => void;
}) {
  const t = stats?.totals;

  const funnelData = t
    ? [
        { name: "Εστάλησαν", value: t.sent },
        { name: "Παραδόθηκαν", value: t.delivered },
        { name: "Ανοίχτηκαν", value: t.opened },
        { name: "Κλικ", value: t.clicked },
      ]
    : [];

  const donutData = t
    ? [
        { name: "Παραδόθηκαν", value: t.delivered },
        { name: "Απέτυχαν", value: t.failed },
        { name: "Εκκρεμή", value: t.pending },
        { name: "Κατάργηση εγγραφής", value: t.unsubscribed },
      ].filter((d) => d.value > 0)
    : [];

  const timeline = (stats?.timeline ?? []).map((p) => ({
    ...p,
    label: p.t.slice(5, 16).replace("T", " "), // MM-DD HH:00
  }));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          Στατιστικά εκστρατείας
          {loading && <Loader2Icon className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
        </CardTitle>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Κλείσιμο
        </Button>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* KPI cards */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Kpi label="Παραλήπτες" value={t?.recipients ?? recipients.length} />
          <Kpi label="Εστάλησαν" value={t?.sent ?? 0} />
          <Kpi label="Παραδόθηκαν" value={t?.delivered ?? 0} sub={stats ? `${stats.deliveryRate}% όσων στάλθηκαν` : undefined} tone="ok" />
          <Kpi label="Ανοίχτηκαν" value={t?.opened ?? 0} sub={stats ? `${stats.openRate}% όσων το έλαβαν` : undefined} tone="ok" />
          <Kpi label="Κλικ" value={t?.clicked ?? 0} sub={stats ? `${stats.clickRate}% όσων το έλαβαν` : undefined} tone="ok" />
          <Kpi label="Απέτυχαν" value={t?.failed ?? 0} tone={t && t.failed > 0 ? "bad" : undefined} />
        </div>

        {stats?.mailgunError && (
          <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[length:var(--text-2xs)] text-amber-800">
            Τα δεδομένα παράδοσης/ανοιγμάτων δεν φορτώθηκαν από το Mailgun: {stats.mailgunError}
          </div>
        )}

        {t && (t.sent > 0 || t.delivered > 0) && (
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Funnel */}
            <div className="rounded-lg border p-3">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Funnel παράδοσης</p>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={funnelData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EDEBE9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip cursor={{ fill: "rgba(0,120,212,0.06)" }} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {funnelData.map((_, i) => (
                      <Cell key={i} fill={FUNNEL_COLORS[i % FUNNEL_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Status donut */}
            <div className="rounded-lg border p-3">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Κατάσταση παραληπτών</p>
              {donutData.length > 0 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={donutData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} paddingAngle={2}>
                      {donutData.map((d, i) => (
                        <Cell key={i} fill={DONUT_COLORS[d.name] ?? "#0078D4"} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="py-16 text-center text-xs text-muted-foreground">Δεν υπάρχουν δεδομένα.</p>
              )}
            </div>
          </div>
        )}

        {/* Opens/clicks over time */}
        {timeline.length > 1 && (
          <div className="rounded-lg border p-3">
            <p className="mb-2 text-xs font-semibold text-muted-foreground">Ανοίγματα & κλικ στον χρόνο</p>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={timeline} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EDEBE9" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="opened" name="Ανοίγματα" stroke="#2E9E5B" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="clicked" name="Κλικ" stroke="#8B5CF6" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {stats && stats.people.length > 0 && <FailureBreakdown people={stats.people} />}

        {stats && stats.people.length > 0 && <People people={stats.people} />}
      </CardContent>
    </Card>
  );
}

"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

type CampaignStat = {
  name: string;
  sentAt: string | null;
  recipients: number;
};

function shortLabel(name: string): string {
  return name.length > 18 ? name.slice(0, 16) + "…" : name;
}

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload as CampaignStat;
  return (
    <div className="bg-white border border-border rounded-lg px-3 py-2 text-xs shadow-[0_2px_8px_rgba(0,0,0,0.12)]">
      <p className="font-semibold text-foreground mb-1 max-w-[11.25rem] break-words">{d.name}</p>
      <p className="text-muted-foreground">
        {d.sentAt
          ? new Date(d.sentAt).toLocaleDateString("el-GR", { day: "2-digit", month: "short", year: "numeric" })
          : "—"}
      </p>
      <p className="text-primary font-semibold mt-1">
        {d.recipients.toLocaleString("el-GR")} παραλήπτες
      </p>
    </div>
  );
}

export function CampaignChart({ data }: { data: CampaignStat[] }) {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-[13.75rem] text-sm text-muted-foreground">
        Δεν υπάρχουν αποστολές εκστρατειών ακόμα.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
        <XAxis
          dataKey="name"
          tickFormatter={shortLabel}
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: "var(--text-xs)" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: "var(--text-xs)" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => v.toLocaleString("el-GR")}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--primary) / 0.06)" }} />
        <Bar dataKey="recipients" radius={[4, 4, 0, 0]} maxBarSize={56}>
          {data.map((_, i) => (
            <Cell
              key={i}
              fill={i === data.length - 1 ? "hsl(var(--primary))" : "hsl(var(--primary) / 0.45)"}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

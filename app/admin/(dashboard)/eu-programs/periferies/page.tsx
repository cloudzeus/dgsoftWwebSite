import { Metadata } from "next"
import { getAllPeriferies } from "@/app/lib/actions/eu-program"
import { PeriferiasTableClient } from "@/app/admin/eu-programs/periferies/PeriferiasTableClient"
import { ExportPeriferiesJsonButton } from "@/app/admin/eu-programs/periferies/ExportPeriferiesJsonButton"

export const metadata: Metadata = { title: "Periferies | Admin Dashboard" }

export default async function PeriferiesPage() {
  const periferies = await getAllPeriferies()

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Περιφέρειες</h1>
        <ExportPeriferiesJsonButton data={periferies} />
      </div>
      <PeriferiasTableClient data={periferies as any} />
    </div>
  )
}

import { Metadata } from "next"
import { getWorks, getWorkCustomers, getWorkServices } from "@/app/lib/actions/work"
import { DataTableWorks } from "@/components/admin/works/data-table-works"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Έργα | Admin" }

export default async function WorksPage() {
  const [works, customers, services] = await Promise.all([
    getWorks(),
    getWorkCustomers(),
    getWorkServices(),
  ])

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Διαχείριση Έργων</h1>
          <p className="text-sm text-muted-foreground mt-1">Διαχείριση έργων χαρτοφυλακίου, μελετών περίπτωσης και ιστοριών επιτυχίας.</p>
        </div>
      </div>
      <DataTableWorks
        data={works as any}
        allCustomers={customers as any}
        allServices={services as any}
      />
    </div>
  )
}

export const dynamic = "force-dynamic"
import { Metadata } from "next"
import { getLocations } from "@/app/lib/actions/location"
import { DataTableLocations } from "@/components/admin/locations/data-table-locations"

export const metadata: Metadata = { title: "Τοποθεσίες | Admin" }

export default async function LocationsPage() {
  const locations = await getLocations()

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Τοποθεσίες (Παρουσία)</h1>
      </div>
      <DataTableLocations data={locations as any} />
    </div>
  )
}

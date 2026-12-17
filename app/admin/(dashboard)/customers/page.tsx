import { Metadata } from "next"
import { getCustomers, getSoftOneLookups } from "@/app/lib/actions/trdr"
import { getAddressRegionMap } from "@/app/lib/actions/address-region"
import { CustomersDataTable } from "@/components/admin/customers/data-table-customers"
import { SyncAllFromSoftOneButton } from "@/components/admin/customers/sync-all-from-softone-button"
import { SyncLookupsButton } from "@/components/admin/customers/sync-lookups-button"
import { SyncKadLegalButton } from "@/components/admin/customers/sync-kad-legal-button"
import { SyncGeodataButton } from "@/components/admin/customers/sync-geodata-button"
import { SyncEmailAccButton } from "@/components/admin/customers/sync-emailacc-button"

export const metadata: Metadata = { title: "Πελάτες | Admin" }

export default async function CustomersPage() {
  const [customers, lookups, addressRegionMap] = await Promise.all([
    getCustomers(),
    getSoftOneLookups(),
    getAddressRegionMap(),
  ])

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Πελάτες</h1>
        <div className="flex flex-wrap items-center gap-2">
          <SyncAllFromSoftOneButton />
          <SyncLookupsButton />
          <SyncKadLegalButton />
          <SyncGeodataButton />
          <SyncEmailAccButton />
        </div>
      </div>
      <CustomersDataTable
        data={customers}
        lookups={lookups}
        addressRegionMap={addressRegionMap}
      />
    </div>
  )
}

import { Metadata } from "next"
import { getServices, getServiceCategories } from "@/app/lib/actions/service"
import { ServicesTableClient } from "@/app/admin/services/ServicesTableClient"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Υπηρεσίες | Admin" }

export default async function ServicesPage() {
  const [services, categories] = await Promise.all([
    getServices(),
    getServiceCategories(),
  ])

  return (
    <div className="flex flex-1 flex-col space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Διαχείριση Υπηρεσιών</h1>
      </div>
      <ServicesTableClient initialServices={services} categories={categories} />
    </div>
  )
}

import { Metadata } from "next"

export const dynamic = "force-dynamic"
import { getUsers } from "@/app/lib/actions/user"
import { DataTableUsers } from "@/components/admin/users/data-table-users"

export const metadata: Metadata = { title: "Χρήστες Συστήματος | Admin" }

export default async function UsersPage() {
  const users = await getUsers()

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Χρήστες Συστήματος</h1>
      </div>
      <DataTableUsers data={users as any} />
    </div>
  )
}

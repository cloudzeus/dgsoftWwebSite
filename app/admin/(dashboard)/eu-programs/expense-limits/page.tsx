import { Metadata } from "next"
import { getEuProgramExpenseLimits } from "@/app/lib/actions/eu-program"
import { ExpenseLimitsClient } from "@/components/admin/eu-programs/expense-limits-client"
import { ClipboardList } from "lucide-react"

export const metadata: Metadata = { title: "Program Expense Limits | Admin Dashboard" }

export default async function ExpenseLimitsPage() {
  const limits = await getEuProgramExpenseLimits()

  return (
    <div className="bg-muted">
      {/* Page header */}
      <div className="bg-white border-b border-border px-5 py-4 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
          <ClipboardList className="w-4 h-4 text-primary" />
        </div>
        <div>
          <h1 className="text-base font-bold text-foreground leading-tight">Όρια δαπανών</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Ανά πρόγραμμα ΕΣΠΑ — κλικ για ανάπτυξη κατηγοριών
          </p>
        </div>
      </div>

      <div className="p-5">
        <ExpenseLimitsClient limits={limits} />
      </div>
    </div>
  )
}

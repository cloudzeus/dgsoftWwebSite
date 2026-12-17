import { Metadata } from "next"
import Link from "next/link"
import { getEuPrograms } from "@/app/lib/actions/eu-program"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ChevronRight } from "lucide-react"

export const metadata: Metadata = { title: "Expense Categories — Select program | Admin" }

export default async function ExpenseCategoriesProgramPickerPage() {
  const programs = await getEuPrograms()

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Είδη δαπανών</h1>
        <p className="mt-0.5 max-w-3xl text-sm text-muted-foreground">Διαλέξτε πρόγραμμα για να δείτε κωδικούς ΟΠΣΚΕ, ποσοστά και μέγιστα ποσά.</p>
      </div>

      <Card className="overflow-hidden rounded-lg border border-primary/12 bg-card/80 shadow-sm">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border/60 hover:bg-transparent bg-muted/50">
                <TableHead className="h-10 pl-4 text-[length:var(--text-2xs)] font-bold text-muted-foreground md:pl-6">
                  Πρόγραμμα
                </TableHead>
                <TableHead className="h-10 w-[11.25rem] pr-4 text-right text-[length:var(--text-2xs)] font-bold text-muted-foreground md:pr-6">
                  <span className="sr-only">Ενέργεια</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {programs.map((p: { id: string; nameEL: string; nameEN?: string | null }) => (
                <TableRow
                  key={p.id}
                  className="border-b border-border/60 transition-colors hover:bg-muted/40"
                >
                  <TableCell className="py-3 pl-4 md:pl-6">
                    <div className="flex max-w-xl flex-col gap-0.5">
                      <span className="text-sm font-semibold leading-snug tracking-tight text-foreground line-clamp-2">
                        {p.nameEL}
                      </span>
                      {p.nameEN ? (
                        <span className="line-clamp-1 text-[length:var(--text-2xs)] leading-tight text-muted-foreground">
                          {p.nameEN}
                        </span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="py-3 pr-4 text-right md:pr-6">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 border-primary/20 bg-primary/[0.04] text-xs text-primary hover:bg-primary/[0.08]"
                      asChild
                    >
                      <Link href={`/admin/eu-programs/${p.id}/expense-categories`}>
                        Άνοιγμα
                        <ChevronRight className="ml-1 h-3.5 w-3.5 opacity-70" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {programs.length === 0 && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={2} className="py-14 text-center text-xs text-muted-foreground">
                    Δεν υπάρχουν προγράμματα ακόμη. Φτιάξτε ένα από τα Προγράμματα. </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

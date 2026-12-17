import { Metadata } from "next"
import { getNewsletterSenderProfiles, getPresencesWithoutProfile } from "@/app/lib/actions/newsletter-sender-profiles"
import { NewsletterCompaniesClient } from "./NewsletterCompaniesClient"
import { BuildingIcon } from "lucide-react"

export const metadata: Metadata = { title: "Εταιρείες Αποστολής | Admin" }

export default async function NewsletterCompaniesPage() {
  const [profiles, available] = await Promise.all([
    getNewsletterSenderProfiles(),
    getPresencesWithoutProfile(),
  ])

  return (
    <div className="bg-muted">
      <div className="bg-white border-b border-border px-5 py-4 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
          <BuildingIcon className="w-4 h-4 text-primary" />
        </div>
        <div>
          <h1 className="text-base font-bold text-foreground leading-tight">Εταιρείες Αποστολής</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Στοιχεία εταιρειών για χρήση στα newsletter — λογότυπα, social, διεύθυνση
          </p>
        </div>
      </div>
      <div className="p-5">
        <NewsletterCompaniesClient profiles={profiles} availableLocations={available} />
      </div>
    </div>
  )
}

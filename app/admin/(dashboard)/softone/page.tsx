import { cookies } from "next/headers"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { PlugIcon, CheckCircleIcon, XCircleIcon, BoxIcon } from "lucide-react"
import { getSoftOneStatus, getSoftOneObjects } from "@/lib/softone"
import { SOFTONE_CLIENT_ID_COOKIE } from "@/lib/softone-cookie"
import {
  revalidateSoftOneAction,
  loginSoftOneAction,
  logoutSoftOneAction,
  showObjectsAction,
} from "./actions"
import { ObjectCardsWithSearch } from "./object-cards-with-search"

export const dynamic = "force-dynamic"

type Props = { searchParams: Promise<{ error?: string; showObjects?: string }> }

export default async function SoftOnePage({ searchParams }: Props) {
  const { error: errorParam, showObjects: showObjectsParam } = await searchParams
  const cookieStore = await cookies()
  const clientId = cookieStore.get(SOFTONE_CLIENT_ID_COOKIE)?.value
  const status = await getSoftOneStatus(clientId)

  let objectsResult: Awaited<ReturnType<typeof getSoftOneObjects>> | null = null
  if (showObjectsParam && clientId) {
    objectsResult = await getSoftOneObjects(clientId)
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">SoftOne</h1>
        <p className="text-muted-foreground">
          Αν το site μιλάει με το SoftOne
        </p>
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PlugIcon className="h-5 w-5" />
            Σύνδεση
          </CardTitle>
          <CardDescription>
            Η σύνδεση κρατάει όσο είναι ανοιχτός ο browser.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {errorParam && (
            <div className="rounded-md bg-destructive/10 text-destructive text-sm p-3">
              {decodeURIComponent(errorParam)}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <form action={revalidateSoftOneAction}>
              <Button type="submit" variant="default">
                Έλεγχος
              </Button>
            </form>
            <form action={loginSoftOneAction}>
              <Button type="submit" variant="secondary">
                Σύνδεση στο SoftOne
              </Button>
            </form>
            <form action={logoutSoftOneAction}>
              <Button type="submit" variant="outline">
                Αποσύνδεση
              </Button>
            </form>
            <form action={showObjectsAction}>
              <Button
                type="submit"
                variant="secondary"
                disabled={!status.authentication.valid}
                title={!status.authentication.valid ? "Συνδεθείτε πρώτα" : "Όλα τα αντικείμενα του SoftOne"}
              >
                <BoxIcon className="h-4 w-4" />
                Αντικείμενα
              </Button>
            </form>
          </div>

          <div className="grid gap-4 rounded-lg border p-4">
            <p className="text-xs text-muted-foreground font-medium">Συνδεθείτε, ανοίξτε τα αντικείμενα και μετά τους πίνακες και τα πεδία τους.</p>
            <div className="flex items-start gap-3">
              {status.connection.ok ? (
                <CheckCircleIcon className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
              ) : (
                <XCircleIcon className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-medium">Επικοινωνία</p>
                <p className="text-sm text-muted-foreground">
                  {status.connection.ok
                    ? "Το SoftOne απαντά."
                    : "Το SoftOne δεν απαντά."}
                </p>
                {status.connection.message && (
                  <p className="text-xs text-muted-foreground mt-1 font-mono">
                    {status.connection.message}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-start gap-3">
              {status.authentication.valid ? (
                <CheckCircleIcon className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
              ) : (
                <XCircleIcon className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-medium">Είσοδος</p>
                <p className="text-sm text-muted-foreground">
                  {status.authentication.valid
                    ? "Η σύνδεση ισχύει."
                    : status.authentication.hasToken
                      ? "Η σύνδεση έληξε. Συνδεθείτε ξανά."
                      : "Δεν έχετε συνδεθεί ακόμη."}
                </p>
                {status.authentication.message && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {status.authentication.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {showObjectsParam && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Αντικείμενα</h2>
          {!clientId ? (
            <p className="text-sm text-muted-foreground">
              Log in to SoftOne first, then click “Get all objects”.
            </p>
          ) : objectsResult && "success" in objectsResult && objectsResult.success ? (
            <ObjectCardsWithSearch objects={objectsResult.objects} />
          ) : objectsResult && "message" in objectsResult ? (
            <div className="rounded-md bg-destructive/10 text-destructive text-sm p-3">
              {(objectsResult as { message?: string }).message ?? "Failed to load objects"}
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}

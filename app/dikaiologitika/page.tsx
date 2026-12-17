import type { Metadata } from "next";
import { docState, type DocKey } from "@/lib/ai-skills-documents";
import { companyOf, currentVisitor, govText } from "@/lib/ai-skills-dossier";
import DocumentsWizard, { type WizardDoc } from "./DocumentsWizard";

export const metadata: Metadata = { title: "Δικαιολογητικά AI SKILLS", robots: { index: false, follow: false }, alternates: { canonical: null }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const v = await currentVisitor();
  if (!v || v.closed) {
    return (
      <main className="flex min-h-dvh items-center bg-monks-black px-6 py-16 text-white">
        <div className="mx-auto max-w-xl">
          <h1 className="text-[length:var(--fs-40)] font-bold leading-tight">{v ? "Ο φάκελος έχει κλείσει" : "Ανοίξτε τον σύνδεσμο από το email σας"}</h1>
          <p className="mt-4 leading-relaxed text-neutral-300">{v ? "Δεν χρειάζεται να ανεβάσετε κάτι άλλο." : "Η σελίδα ανοίγει μόνο με τον προσωπικό σύνδεσμο που σας στείλαμε. Αν τον ανοίξατε και βλέπετε αυτό το μήνυμα, δεν ισχύει πια."}</p>
          <p className="mt-4 leading-relaxed">Χρειάζεστε βοήθεια; Καλέστε στο <a href="tel:+302105711581" className="font-semibold underline underline-offset-4">210 5711581</a></p>
        </div>
      </main>
    );
  }
  const { dossier: d, who, mine } = v;
  // Only what the visitor needs: no storage path, no key.
  const docs: WizardDoc[] = mine.map((key: DocKey) => {
    const files = d.files.filter((f) => f.docKey === key);
    return {
      key, text: govText(d, key), state: docState(files), byAccountant: who === "customer" && d.docs.some((x) => x.key === key && x.by === "accountant"),
      files: files.map(({ id, name, state, note, by }) => ({ id, name, state, note, removable: state !== "accepted" && state !== "checking" && by !== "dgsoft" && (who === "customer" || by === who) })),
    };
  });
  return (
    <DocumentsWizard company={companyOf(d)} who={who} docs={docs} receipt={Boolean(d.noticeAt && d.lastUploadAt && d.noticeAt >= d.lastUploadAt)}
      accountant={who === "customer" ? { name: d.accountantName ?? "", email: d.accountantEmail ?? "", phone: d.accountantPhone ?? "", sent: Boolean(d.accountantSentAt) } : null} />
  );
}

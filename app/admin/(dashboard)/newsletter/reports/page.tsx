import { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { NewsletterReportsClient } from "./NewsletterReportsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Newsletter reports (Mailgun) | Admin",
  description: "Mailgun domain stats and event log for newsletter sending",
};

export default async function NewsletterReportsPage() {
  const session = await auth();
  if (!session || session.user?.role !== "ADMIN") redirect("/admin/login");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <NewsletterReportsClient />
    </div>
  );
}

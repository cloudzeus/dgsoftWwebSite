import { Metadata } from "next";
import {
  getDistinctCustomerAddresses,
  getPeriferiesFlattened,
} from "@/app/lib/actions/address-region";
import { AddressMappingClient } from "@/app/admin/eu-programs/address-mapping/AddressMappingClient";

export const metadata: Metadata = {
  title: "Address → Region mapping | EU Programs",
  description: "Map customer addresses to periferies/nomoi/dimos for funding programs",
};

export const dynamic = "force-dynamic";

export default async function AddressMappingPage() {
  const [addresses, periferiesOptions] = await Promise.all([
    getDistinctCustomerAddresses(),
    getPeriferiesFlattened(),
  ]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Διευθύνσεις πελατών</h1>
        <p className="mt-0.5 max-w-3xl text-sm text-muted-foreground">Σε ποια περιφέρεια, νομό και δήμο ανήκει κάθε διεύθυνση. Το AI προτείνει, εσείς επιβεβαιώνετε.</p>
      </div>

      <AddressMappingClient
        initialAddresses={addresses}
        periferiesOptions={periferiesOptions}
      />
    </div>
  );
}

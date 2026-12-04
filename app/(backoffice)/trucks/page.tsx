import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { TruckCreateForm, TruckRowForm } from "@/components/CatalogForms";
import { PitTabs } from "@/components/backoffice/PitTabs";

export default async function TrucksPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: trucks } = await supabase
    .from("trucks")
    .select("id, truck_number, tare_tons, active")
    .order("truck_number");

  return (
    <main className="w-full flex-1 px-4 py-6">
      <header className="mx-auto mb-4 w-full max-w-7xl space-y-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Trucks</h1>
          <p className="text-sm text-zinc-500">
            Registered trucks print Gross / Tare / Net (Gross = Tare + Net, Tare = empty truck). Others print Net only.
          </p>
        </div>
        <PitTabs active="/trucks" />
      </header>

      <div className="mx-auto w-full max-w-7xl space-y-4">
        <TruckCreateForm />
        {(trucks ?? []).map((t) => (
          <TruckRowForm key={t.id} truck={t} />
        ))}
      </div>
    </main>
  );
}

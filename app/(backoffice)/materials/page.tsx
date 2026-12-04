import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MaterialCreateForm, MaterialRowForm } from "@/components/CatalogForms";
import { PitTabs } from "@/components/backoffice/PitTabs";

export default async function MaterialsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: materials } = await supabase
    .from("materials")
    .select("id, name, price_per_ton, active")
    .order("name");

  return (
    <main className="w-full flex-1 px-4 py-6">
      <header className="mx-auto mb-4 w-full max-w-7xl space-y-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Materials & prices</h1>
          <p className="text-sm text-zinc-500">Price changes apply to future tickets only.</p>
        </div>
        <PitTabs active="/materials" />
      </header>

      <div className="mx-auto w-full max-w-7xl space-y-4">
        <MaterialCreateForm />
        {(materials ?? []).map((m) => (
          <MaterialRowForm key={m.id} material={m} />
        ))}
      </div>
    </main>
  );
}

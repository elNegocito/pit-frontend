import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CustomerMergeForm, CustomerRenameForm } from "@/components/CatalogForms";
import { PitTabs } from "@/components/backoffice/PitTabs";
import { card } from "@/lib/backoffice/ui";

export default async function CustomersPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: customers } = await supabase
    .from("customers")
    .select("id, name")
    .order("name");
  const { count } = await supabase.from("orders").select("id", { count: "exact", head: true });

  const list = customers ?? [];

  return (
    <main className="w-full flex-1 px-4 py-6">
      <header className="mx-auto mb-4 w-full max-w-7xl space-y-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Customers ({list.length})</h1>
          <p className="text-sm text-zinc-500">
            Fix typos by renaming, or merge duplicates into one ({count ?? 0} orders total).
          </p>
        </div>
        <PitTabs active="/customers" />
      </header>

      <div className="mx-auto w-full max-w-7xl space-y-4">
        <CustomerMergeForm customers={list} />
        {list.map((c) => (
          <CustomerRenameForm key={c.id} customer={c} />
        ))}
        {list.length === 0 && (
          <p className={`${card} p-6 text-center text-sm text-zinc-600`}>
            No customers yet — they are created automatically from the entry form.
          </p>
        )}
      </div>
    </main>
  );
}

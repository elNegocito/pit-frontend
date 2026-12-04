import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { JobOrderCreateForm, JobOrderRowForm } from "@/components/CatalogForms";
import type { JobOrder } from "@/lib/types";
import { PitTabs } from "@/components/backoffice/PitTabs";

export default async function JobOrdersPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: orders }, { data: customers }] = await Promise.all([
    supabase.from("job_orders").select("id, code, customer_id, active, customers(name)").order("code"),
    supabase.from("customers").select("id, name").order("name"),
  ]);

  return (
    <main className="w-full flex-1 px-4 py-6">
      <header className="mx-auto mb-4 w-full max-w-7xl space-y-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Orders (projects)</h1>
          <p className="text-sm text-zinc-500">
            One order per customer. It is printed on that customer&apos;s tickets automatically.
          </p>
        </div>
        <PitTabs active="/job-orders" />
      </header>

      <div className="mx-auto w-full max-w-7xl space-y-4">
        <JobOrderCreateForm customers={customers ?? []} />
        {((orders ?? []) as unknown as JobOrder[]).map((o) => (
          <JobOrderRowForm key={o.id} order={o} customers={customers ?? []} />
        ))}
      </div>
    </main>
  );
}

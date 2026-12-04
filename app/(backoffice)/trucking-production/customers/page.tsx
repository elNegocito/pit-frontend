import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInPit } from "@/lib/timezone";
import { reportPeriod } from "@/lib/trucking-production/period";
import type { ProductionCustomer } from "@/lib/trucking-production/fields";
import { card } from "@/lib/backoffice/ui";
import { CustomerForm } from "../forms";
import { TruckingHeader } from "../TruckingHeader";

export default async function ProductionCustomersPage({ searchParams }: PageProps<"/trucking-production/customers">) {
  await requireAdmin();
  const { query } = reportPeriod(await searchParams, todayInPit());
  const db = await createClient();
  const { data, error } = await db.from("trucking_production_customers")
    .select("id, name, rate_per_ton").order("name").returns<ProductionCustomer[]>();

  return (
    <main className="w-full flex-1 px-4 py-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <TruckingHeader active="customers" title="Customers & rates" description="Rate changes apply to new entries for that customer. Saved entries keep their recorded rate." query={query} />
        {error ? <p role="alert" className={`${card} p-4 text-red-700`}>Could not load customers.</p> : (
          <>
            <section className={`${card} p-4`}>
              <h2 className="font-semibold">Add customer</h2>
              <CustomerForm />
            </section>
            <section aria-labelledby="customer-list" className="space-y-2">
              <h2 id="customer-list" className="text-lg font-semibold">Customer catalog</h2>
              {!data?.length && <p className={`${card} p-4 text-sm text-zinc-600`}>No customers yet.</p>}
              {data?.map((customer) => (
                <details key={customer.id} className={`${card} p-4`}>
                  <summary className="cursor-pointer font-medium text-pine-950">
                    {customer.name} <span className="ml-2 rounded bg-pine-50 px-2 py-0.5 text-sm text-pine-700 tabular-nums">${customer.rate_per_ton}/ton</span>
                  </summary>
                  <CustomerForm key={`${customer.name}:${customer.rate_per_ton}`} customer={customer} />
                </details>
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

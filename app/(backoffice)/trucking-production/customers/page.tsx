import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInPit } from "@/lib/timezone";
import { reportPeriod } from "@/lib/trucking-production/period";
import type { ProductionCustomer } from "@/lib/trucking-production/fields";
import { btnPrimary, card, textLink } from "@/lib/backoffice/ui";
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
            <Link className={btnPrimary} href={`/trucking-production/customers/new?${query}`}>Add customer</Link>
            <section aria-labelledby="customer-list" className={`${card} divide-y divide-rule`}>
              <h2 id="customer-list" className="px-4 py-3 font-semibold">Customer catalog</h2>
              {!data?.length && <p className="p-4 text-sm text-zinc-600">No customers yet.</p>}
              {data?.map((customer) => (
                <div key={customer.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div><p className="font-medium">{customer.name}</p><p className="text-sm text-zinc-600">${customer.rate_per_ton} / ton</p></div>
                  <Link className={textLink} href={`/trucking-production/customers/${customer.id}?${query}`}>Edit customer</Link>
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

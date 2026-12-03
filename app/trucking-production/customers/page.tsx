import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ProductionCustomer } from "@/lib/trucking-production/fields";
import { CustomerForm } from "../forms";

export default async function ProductionCustomersPage() {
  await requireAdmin();
  const db = await createClient();
  const { data, error } = await db.from("trucking_production_customers")
    .select("id, name, rate_per_ton").order("name").returns<ProductionCustomer[]>();

  return (
    <main className="min-h-full bg-zinc-100 px-4 py-6">
      <div className="mx-auto max-w-3xl space-y-4">
        <header>
          <Link href="/trucking-production" className="text-sm text-blue-700">← Trucking production</Link>
          <h1 className="text-2xl font-semibold">Trucking customers</h1>
          <p className="text-sm text-zinc-600">Rate changes apply to new entries for that customer. Saved entries keep their recorded rate.</p>
        </header>
        {error ? <p role="alert" className="rounded-xl border bg-white p-4 text-red-700">Could not load customers.</p> : (
          <>
            <section className="rounded-xl border bg-white p-4">
              <h2 className="font-semibold">Add customer</h2>
              <CustomerForm />
            </section>
            {data?.map((customer) => (
              <details key={customer.id} className="rounded-xl border bg-white p-4">
                <summary className="cursor-pointer font-semibold">{customer.name} · ${customer.rate_per_ton}/ton</summary>
                <CustomerForm key={`${customer.name}:${customer.rate_per_ton}`} customer={customer} />
              </details>
            ))}
          </>
        )}
      </div>
    </main>
  );
}

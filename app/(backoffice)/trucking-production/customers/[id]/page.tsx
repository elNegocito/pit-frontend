import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInPit } from "@/lib/timezone";
import { reportPeriod } from "@/lib/trucking-production/period";
import type { ProductionCustomer } from "@/lib/trucking-production/fields";
import { btn, card } from "@/lib/backoffice/ui";
import { CustomerForm } from "../../forms";
import { TruckingHeader } from "../../TruckingHeader";

export default async function EditProductionCustomer({ params, searchParams }: PageProps<"/trucking-production/customers/[id]">) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (id !== "new" && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const period = reportPeriod(sp, todayInPit());
  const db = await createClient();
  const record = id === "new" ? null : await db.from("trucking_production_customers").select("id, name, rate_per_ton").eq("id", id).maybeSingle<ProductionCustomer>();
  if (record?.error) throw new Error("Could not load this customer.");
  if (record && !record.data) notFound();
  const customer = record?.data ?? undefined;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <TruckingHeader active="customers" title={customer ? `Edit ${customer.name}` : "Add trucking customer"} description="Set the price per ton for new entries." query={period.query} />
      <Link className={btn} href={`/trucking-production/customers?${period.query}`}>← Customers & rates</Link>
      <div className={`${card} max-w-3xl p-5`}>
        <CustomerForm customer={customer} period={period} />
      </div>
    </main>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatTicketDate } from "@/lib/timezone";
import { validDate, type ProductionCustomer, type ProductionEntry } from "@/lib/trucking-production/fields";
import { reportPeriod } from "@/lib/trucking-production/period";
import { btn, card } from "@/lib/backoffice/ui";
import { TruckingHeader } from "../../../../TruckingHeader";
import { EntryForm } from "../../../../forms";

export default async function TruckEntryPage({ params, searchParams }: PageProps<"/trucking-production/workdays/[date]/entries/[id]">) {
  await requireAdmin();
  const [{ date, id }, sp] = await Promise.all([params, searchParams]);
  if (!validDate(date) || (id !== "new" && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))) notFound();
  const { query, weekly } = reportPeriod(sp, date);
  const db = await createClient();
  const [record, catalog] = await Promise.all([
    id === "new" ? db.from("trucking_production_days").select("work_date").eq("work_date", date).maybeSingle()
      : db.from("trucking_production_results").select("*").eq("work_date", date).eq("id", id).maybeSingle<ProductionEntry>(),
    db.from("trucking_production_customers").select("id, name, rate_per_ton").order("name").returns<ProductionCustomer[]>(),
  ]);
  if (record.error || catalog.error) throw new Error("Could not load the truck entry form.");
  if (!record.data) notFound();
  const entry = "truck" in record.data ? record.data as ProductionEntry : undefined;
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <TruckingHeader active="production" title={entry ? `Edit truck ${entry.truck}` : "Add truck entry"} description={formatTicketDate(date)} query={query} />
      <Link className={btn} href={`/trucking-production/workdays/${date}?${query}`}>← Workday</Link>
      <div className={`${card} p-5`}>
        <EntryForm date={date} entry={entry} weekly={weekly} customers={catalog.data} />
      </div>
    </main>
  );
}

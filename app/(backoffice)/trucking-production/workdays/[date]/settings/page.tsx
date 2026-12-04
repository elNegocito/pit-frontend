import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatTicketDate } from "@/lib/timezone";
import { validDate, type ProductionDay } from "@/lib/trucking-production/fields";
import { reportPeriod } from "@/lib/trucking-production/period";
import { btn } from "@/lib/backoffice/ui";
import { TruckingHeader } from "../../../TruckingHeader";
import { DayForm } from "../../../forms";

export default async function WorkdaySettings({ params, searchParams }: PageProps<"/trucking-production/workdays/[date]/settings">) {
  await requireAdmin();
  const [{ date }, sp] = await Promise.all([params, searchParams]);
  if (!validDate(date)) notFound();
  const { query, weekly } = reportPeriod(sp, date);
  const db = await createClient();
  const { data, error } = await db.from("trucking_production_daily").select("*").eq("work_date", date).maybeSingle<ProductionDay>();
  if (error) throw new Error("Could not load the workday settings.");
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <TruckingHeader active="production" title={data ? "Workday rates and goal" : "Set up workday"} description={formatTicketDate(date)} query={query} />
      <Link className={btn} href={`/trucking-production/workdays/${date}?${query}`}>← Workday</Link>
      <DayForm date={date} day={data ?? undefined} weekly={weekly} />
    </main>
  );
}

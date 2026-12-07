import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatTicketDate } from "@/lib/timezone";
import { validDate, type ProductionDay, type ProductionDispatch, type ProductionMaterial, type WorkdayDispatch, type WorkdayMaterial } from "@/lib/trucking-production/fields";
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
  const [summary, materialCatalog, dispatchCatalog, savedMaterials, savedDispatches] = await Promise.all([
    db.from("trucking_production_daily").select("*").eq("work_date", date).maybeSingle<ProductionDay>(),
    db.from("trucking_production_materials").select("id, name, default_rate_per_ton, active").order("name").returns<ProductionMaterial[]>(),
    db.from("trucking_production_dispatches").select("id, name, default_load_goal, active").order("name").returns<ProductionDispatch[]>(),
    db.from("trucking_production_workday_material_rates").select("material_id, rate_per_ton").eq("work_date", date),
    db.from("trucking_production_workday_dispatch_goals").select("dispatch_id, load_goal").eq("work_date", date),
  ]);
  if (summary.error || materialCatalog.error || dispatchCatalog.error || savedMaterials.error || savedDispatches.error) throw new Error("Could not load the workday settings.");
  const day = summary.data ?? undefined;
  const materialRates = new Map((savedMaterials.data ?? []).map((row) => [row.material_id, Number(row.rate_per_ton)]));
  const dispatchGoals = new Map((savedDispatches.data ?? []).map((row) => [row.dispatch_id, Number(row.load_goal)]));
  const materials: WorkdayMaterial[] = day
    ? (materialCatalog.data ?? []).filter((row) => materialRates.has(row.id)).map((row) => ({ ...row, material_id: row.id, rate_per_ton: materialRates.get(row.id)! }))
    : (materialCatalog.data ?? []).filter((row) => row.active).map((row) => ({ ...row, material_id: row.id, rate_per_ton: row.default_rate_per_ton }));
  const dispatches: WorkdayDispatch[] = day
    ? (dispatchCatalog.data ?? []).filter((row) => dispatchGoals.has(row.id)).map((row) => ({ ...row, dispatch_id: row.id, load_goal: dispatchGoals.get(row.id)! }))
    : (dispatchCatalog.data ?? []).filter((row) => row.active).map((row) => ({ ...row, dispatch_id: row.id, load_goal: row.default_load_goal }));
  const materialIds = new Set((savedMaterials.data ?? []).map((row) => row.material_id));
  const dispatchIds = new Set((savedDispatches.data ?? []).map((row) => row.dispatch_id));
  const missingMaterials = day ? (materialCatalog.data ?? []).filter((row) => row.active && !materialIds.has(row.id)).length : 0;
  const missingDispatches = day ? (dispatchCatalog.data ?? []).filter((row) => row.active && !dispatchIds.has(row.id)).length : 0;
  const formKey = `${date}-${(savedMaterials.data ?? []).map((row) => `${row.material_id}:${row.rate_per_ton}`).join(",")}-${(savedDispatches.data ?? []).map((row) => `${row.dispatch_id}:${row.load_goal}`).join(",")}`;
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <TruckingHeader active="production" title={day ? "Workday rates and goals" : "Set up workday"} description={formatTicketDate(date)} query={query} />
      <Link className={btn} href={`/trucking-production/workdays/${date}?${query}`}>← Workday</Link>
      <DayForm key={formKey} date={date} day={day} weekly={weekly} materials={materials} dispatches={dispatches} missingMaterials={missingMaterials} missingDispatches={missingDispatches} />
    </main>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatTicketDate } from "@/lib/timezone";
import { validDate, type EntryCustomer, type EntryDispatch, type EntryMaterial, type ProductionCustomer, type ProductionDispatch, type ProductionEntry, type ProductionMaterial, type WorkdayDispatch, type WorkdayMaterial } from "@/lib/trucking-production/fields";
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
  const record = id === "new" ? await db.from("trucking_production_days").select("work_date").eq("work_date", date).maybeSingle()
    : await db.from("trucking_production_results").select("*").eq("work_date", date).eq("id", id).maybeSingle<ProductionEntry>();
  if (record.error) throw new Error("Could not load the truck entry form.");
  if (!record.data) notFound();
  const entry = "truck" in record.data ? record.data as ProductionEntry : undefined;
  const [customersResult, materialResult, dispatchResult, dayMaterialsResult, dayDispatchesResult, suggestionResult,
    entryMaterialsResult, entryDispatchesResult, entryCustomersResult] = await Promise.all([
    db.from("trucking_production_customers").select("id, name, rate_per_ton").order("name").returns<ProductionCustomer[]>(),
    db.from("trucking_production_materials").select("id, name, default_rate_per_ton, active").order("name").returns<ProductionMaterial[]>(),
    db.from("trucking_production_dispatches").select("id, name, default_load_goal, active").order("name").returns<ProductionDispatch[]>(),
    db.from("trucking_production_workday_material_rates").select("material_id, rate_per_ton").eq("work_date", date),
    db.from("trucking_production_workday_dispatch_goals").select("dispatch_id, load_goal").eq("work_date", date),
    db.from("trucking_production_suggestions").select("kind, value").order("value").returns<{ kind: string; value: string }[]>(),
    entry ? db.from("trucking_production_entry_materials").select("material_id, tons").eq("entry_id", id).returns<EntryMaterial[]>() : Promise.resolve({ data: [] as EntryMaterial[], error: null }),
    entry ? db.from("trucking_production_entry_dispatches").select("dispatch_id, loads").eq("entry_id", id).returns<EntryDispatch[]>() : Promise.resolve({ data: [] as EntryDispatch[], error: null }),
    entry ? db.from("trucking_production_entry_customers").select("customer_id, tons, loads, rate_per_ton").eq("entry_id", id).returns<EntryCustomer[]>() : Promise.resolve({ data: [] as EntryCustomer[], error: null }),
  ]);
  if ([customersResult, materialResult, dispatchResult, dayMaterialsResult, dayDispatchesResult, suggestionResult, entryMaterialsResult, entryDispatchesResult, entryCustomersResult].some((result) => result.error)) {
    throw new Error("Could not load the truck entry details.");
  }
  const materialRates = new Map((dayMaterialsResult.data ?? []).map((row) => [row.material_id, Number(row.rate_per_ton)]));
  const dispatchGoals = new Map((dayDispatchesResult.data ?? []).map((row) => [row.dispatch_id, Number(row.load_goal)]));
  const materials: WorkdayMaterial[] = (materialResult.data ?? []).filter((row) => materialRates.has(row.id)).map((row) => ({ ...row, material_id: row.id, rate_per_ton: materialRates.get(row.id)! }));
  const dispatches: WorkdayDispatch[] = (dispatchResult.data ?? []).filter((row) => dispatchGoals.has(row.id)).map((row) => ({ ...row, dispatch_id: row.id, load_goal: dispatchGoals.get(row.id)! }));
  const loadedMaterials = entryMaterialsResult.data ?? [];
  const legacyMaterialAmounts: Record<string, number> = {
    Ashgrove: Number(entry?.ashgrove_tons ?? 0),
    "Alumina shale": Number(entry?.alumina_tons ?? 0),
    "Silica shale": Number(entry?.silica_tons ?? 0),
    "GP/ASG R.M.": Number(entry?.gp_tons ?? 0),
  };
  const entryMaterials = loadedMaterials.length ? loadedMaterials : materials
    .filter((item) => (legacyMaterialAmounts[item.name] ?? (item.name === (entry?.other_material ?? "") || item.name === "Other material (legacy)" ? Number(entry?.other_quantity ?? 0) : 0)) > 0)
    .map((item) => ({ material_id: item.material_id, tons: legacyMaterialAmounts[item.name] ?? Number(entry?.other_quantity ?? 0) }));
  const loadedDispatches = entryDispatchesResult.data ?? [];
  const legacyDispatchName: Record<string, string> = {
    ashgrove: "GP Ashgrove", asg_rm: "ASG R.M.", alumina_silica: "Amrize Alumina / Silica",
    us_lime: "Amrize US Lime", other: "Other / no dispatch goal",
  };
  const entryDispatches = loadedDispatches.length || !entry?.dispatch_route ? loadedDispatches : dispatches
    .filter((item) => item.name === legacyDispatchName[entry.dispatch_route!])
    .map((item) => ({ dispatch_id: item.dispatch_id, loads: Number(entry.dispatch_loads ?? 0) }));
  const loadedCustomers = entryCustomersResult.data ?? [];
  const entryCustomers = loadedCustomers.length || !entry?.production_customer_id ? loadedCustomers : [{
    customer_id: entry.production_customer_id,
    tons: Number(entry.customer_tons),
    loads: Number(entry.customer_loads),
    rate_per_ton: Number(entry.customer_rate_per_ton ?? 0),
  }];
  const suggestions: Record<string, string[]> = { truck: [], equipment: [], driver: [], excavation: [] };
  for (const item of suggestionResult.data ?? []) suggestions[item.kind]?.push(item.value);
  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <TruckingHeader active="production" title={entry ? `Edit truck ${entry.truck}` : "Add truck entry"} description={formatTicketDate(date)} query={query} />
      <Link className={btn} href={`/trucking-production/workdays/${date}?${query}`}>← Workday</Link>
      <div className={`${card} p-5`}>
        <EntryForm date={date} entry={entry} weekly={weekly} customers={customersResult.data ?? []} materials={materials} dispatches={dispatches} suggestions={suggestions}
          entryMaterials={entryMaterials} entryDispatches={entryDispatches} entryCustomers={entryCustomers} />
      </div>
    </main>
  );
}

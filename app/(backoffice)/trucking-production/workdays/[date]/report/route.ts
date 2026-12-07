import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatTicketDate } from "@/lib/timezone";
import { validDate, type ProductionDay, type ProductionEntry } from "@/lib/trucking-production/fields";
import { isSaturday } from "@/lib/trucking-production/period";
import { buildTruckingPdf } from "@/lib/trucking-production/pdf";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
type Entry = Pick<ProductionEntry, "id" | "truck" | "driver" | "loads" | "gross" | "dispatch_route" | "dispatch_loads">;

export async function GET(request: Request, { params }: { params: Promise<{ date: string }> }) {
  await requireAdmin();
  const { date } = await params;
  if (!validDate(date)) return new Response("Workday not found.", { status: 404 });
  const db = await createClient();
  const day = await db.from("trucking_production_daily").select("*").eq("work_date", date).maybeSingle<ProductionDay>();
  if (day.error) return new Response("Could not load production.", { status: 500 });
  if (!day.data) return new Response("Workday not found.", { status: 404 });

  const entries: Entry[] = [];
  const batchSize = 400;
  for (let offset = 0; ; offset += batchSize) {
    const batch = await db.from("trucking_production_results").select("id, truck, driver, loads, gross, dispatch_route, dispatch_loads")
      .eq("work_date", date).order("truck").order("id").range(offset, offset + batchSize - 1).returns<Entry[]>();
    if (batch.error) return new Response("Could not load truck entries.", { status: 500 });
    entries.push(...batch.data);
    if (batch.data.length < batchSize) break;
  }

  const dispatchLines = entries.length ? await db.from("trucking_production_entry_dispatches")
    .select("entry_id, dispatch_id, loads").in("entry_id", entries.map((entry) => entry.id)) : { data: [], error: null };
  const dispatchCatalog = dispatchLines.data?.length ? await db.from("trucking_production_dispatches")
    .select("id, name").in("id", [...new Set(dispatchLines.data.map((row) => row.dispatch_id))]) : { data: [], error: null };
  if (dispatchLines.error || dispatchCatalog.error) return new Response("Could not load dispatch details.", { status: 500 });
  const dispatchNames = new Map((dispatchCatalog.data ?? []).map((row) => [row.id, row.name]));
  const dispatchByEntry = new Map<string, string[]>();
  const dispatchLoadTotals = new Map<string, number>();
  for (const row of dispatchLines.data ?? []) {
    const current = dispatchByEntry.get(row.entry_id) ?? [];
    current.push(`${dispatchNames.get(row.dispatch_id) ?? "Dispatch"} (${row.loads})`);
    dispatchByEntry.set(row.entry_id, current);
    dispatchLoadTotals.set(row.entry_id, (dispatchLoadTotals.get(row.entry_id) ?? 0) + Number(row.loads));
  }
  const legacyDispatchName: Record<string, string> = {
    ashgrove: "GP Ashgrove", asg_rm: "ASG R.M.", alumina_silica: "Amrize Alumina / Silica",
    us_lime: "Amrize US Lime", other: "Other / no dispatch goal",
  };
  for (const entry of entries) {
    if (dispatchByEntry.has(entry.id) || !entry.dispatch_route) continue;
    dispatchByEntry.set(entry.id, [`${legacyDispatchName[entry.dispatch_route] ?? "Dispatch"} (${entry.dispatch_loads ?? 0})`]);
    dispatchLoadTotals.set(entry.id, Number(entry.dispatch_loads ?? 0));
  }

  const filename = `trucking-workday-${date}.pdf`;
  const doc = buildTruckingPdf({
    title: "Truck entries",
    period: formatTicketDate(date),
    filename,
    summary: [
      ["Gross revenue", money.format(day.data.gross)],
      ["Revenue goal", isSaturday(date) ? "Saturday - no goal" : money.format(day.data.revenue_goal)],
      ["Loads", day.data.loads],
    ],
    tables: [{
      title: "Workday activity",
      columns: ["Truck", "Driver", "Loads", "Dispatch route", "Dispatch loads", "Gross"],
      rows: entries.map((entry) => [entry.truck, entry.driver || "-", entry.loads,
        dispatchByEntry.get(entry.id)?.join(", ") || "-", dispatchLoadTotals.get(entry.id) ?? "-", money.format(entry.gross)]),
    }],
  });
  const print = new URL(request.url).searchParams.get("print") === "1";
  if (print) doc.autoPrint();
  return new Response(doc.output("arraybuffer"), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${print ? "inline" : "attachment"}; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

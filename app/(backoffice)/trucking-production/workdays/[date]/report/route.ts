import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatTicketDate } from "@/lib/timezone";
import { dispatchRoutes, validDate, type ProductionDay, type ProductionEntry } from "@/lib/trucking-production/fields";
import { isSaturday } from "@/lib/trucking-production/period";
import { buildTruckingPdf } from "@/lib/trucking-production/pdf";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
type Entry = Pick<ProductionEntry, "truck" | "driver" | "loads" | "gross" | "dispatch_route" | "dispatch_loads">;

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
    const batch = await db.from("trucking_production_results").select("truck, driver, loads, gross, dispatch_route, dispatch_loads")
      .eq("work_date", date).order("truck").order("id").range(offset, offset + batchSize - 1).returns<Entry[]>();
    if (batch.error) return new Response("Could not load truck entries.", { status: 500 });
    entries.push(...batch.data);
    if (batch.data.length < batchSize) break;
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
        entry.dispatch_route ? dispatchRoutes[entry.dispatch_route] : "-", entry.dispatch_loads ?? "-", money.format(entry.gross)]),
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

import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseFilters } from "@/lib/orders/query";
import { OrdersFilters } from "@/components/OrdersFilters";
import { OrdersTable } from "@/components/OrdersTable";
import { ExportButtons } from "@/components/ExportButtons";
import { ChangesBanner } from "@/components/ChangesBanner";
import { PitTabs } from "@/components/backoffice/PitTabs";
import { card } from "@/lib/backoffice/ui";
import { pitDayStartUtc, todayInPit } from "@/lib/timezone";
import type { TicketEvent } from "@/lib/types";

const PAGE_SIZE = 50;

const SELECT =
  "id, date, material_id, truck_number, ticket_number, tons, customer_id, payment, cod_method, gross, created_at, status, edited_at, edit_count, job_order_code, truck_tare_tons, materials(name), customers(name)";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const { filters, sort, dir, page } = parseFilters(sp);
  const supabase = await createClient();

  const ascending = dir === "asc";

  function filtered() {
    let q = supabase.from("orders").select(SELECT, { count: "exact" });
    if (filters.truck) q = q.ilike("truck_number", `%${filters.truck.replace(/[%_\\]/g, "")}%`);
    if (filters.ticket) q = q.ilike("ticket_number", `%${filters.ticket.replace(/[%_\\]/g, "")}%`);
    if (filters.customerId) q = q.eq("customer_id", filters.customerId);
    if (filters.materialId) q = q.eq("material_id", filters.materialId);
    if (filters.payment) q = q.eq("payment", filters.payment);
    if (filters.codMethod) q = q.eq("cod_method", filters.codMethod);
    if (filters.dateFrom) q = q.gte("date", filters.dateFrom);
    if (filters.dateTo) q = q.lte("date", filters.dateTo);
    if (filters.status === "active" || filters.status === "void") q = q.eq("status", filters.status);
    if (filters.status === "modified") q = q.not("edited_at", "is", null);
    if (sort === "customer") q = q.order("name", { referencedTable: "customers", ascending });
    else if (sort === "material") q = q.order("name", { referencedTable: "materials", ascending });
    else q = q.order(sort, { ascending });
    // Unique tiebreaker so pagination is stable when the sort column repeats.
    return q.order("id", { ascending: true });
  }

  const from = (page - 1) * PAGE_SIZE;
  const { data: rows, count } = await filtered().range(from, from + PAGE_SIZE - 1);

  // Totals over the whole filtered set, aggregated in the database
  // (fetching rows would be capped at max_rows = 1000).
  const { data: totals } = await supabase
    .rpc("orders_totals", {
      p_truck: filters.truck.replace(/[%_\\]/g, "") || null,
      p_ticket: filters.ticket.replace(/[%_\\]/g, "") || null,
      p_customer_id: filters.customerId || null,
      p_material_id: filters.materialId || null,
      p_payment: filters.payment || null,
      p_cod_method: filters.codMethod || null,
      p_date_from: filters.dateFrom || null,
      p_date_to: filters.dateTo || null,
      p_status: filters.status || null,
    })
    .single<{ total_tons: number | string; total_gross: number | string; total_loads: number | string }>();
  const totalTons = Number(totals?.total_tons ?? 0);
  const totalGross = Number(totals?.total_gross ?? 0);
  const totalLoads = Number(totals?.total_loads ?? 0);

  // Change history for the rows on this page + today's operator changes
  // (the "notification" banner).
  const ids = (rows ?? []).map((r) => r.id);
  const startOfPitDay = pitDayStartUtc(todayInPit());
  const [{ data: pageEvents }, { data: todayEvents }] = await Promise.all([
    ids.length
      ? supabase
          .from("ticket_events")
          .select("id, order_id, ticket_number, action, changes, created_at")
          .in("order_id", ids)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as TicketEvent[] }),
    supabase
      .from("ticket_events")
      .select("id, order_id, ticket_number, action, changes, created_at")
      .gte("created_at", startOfPitDay)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const eventsByOrder: Record<string, TicketEvent[]> = {};
  for (const e of (pageEvents ?? []) as TicketEvent[]) {
    (eventsByOrder[e.order_id] ??= []).push(e);
  }

  const [{ data: customers }, { data: materials }] = await Promise.all([
    supabase.from("customers").select("id, name").order("name"),
    supabase.from("materials").select("id, name, price_per_ton, active").order("name"),
  ]);

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main className="w-full flex-1 px-4 py-6">
      <header className="mx-auto mb-4 w-full max-w-7xl space-y-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-pine-700 uppercase">PIT #2</p>
          <h1 className="text-2xl font-semibold tracking-tight">Orders ledger</h1>
          <p className="text-sm text-zinc-600">Review tickets, operating totals and recent changes.</p>
        </div>
        <PitTabs active="/dashboard" />
      </header>

      <div className="mx-auto w-full max-w-7xl space-y-4">
        <ChangesBanner events={(todayEvents ?? []) as TicketEvent[]} />
        <div className={`${card} flex flex-wrap items-center gap-4 border-t-2 border-t-ctal-orange p-4 tabular-nums`}>
          <div className="text-sm">
            <span className="text-zinc-500">Loads: </span>
            <strong>{totalLoads}</strong>
            {total !== totalLoads && <span className="text-zinc-400"> (void excluded)</span>}
          </div>
          <div className="text-sm">
            <span className="text-zinc-500">Tons: </span>
            <strong>{totalTons.toFixed(2)}</strong>
          </div>
          <div className="text-sm">
            <span className="text-zinc-500">Gross: </span>
            <strong>${totalGross.toFixed(2)}</strong>
          </div>
          <div className="ml-auto">
            <ExportButtons filters={filters} sort={sort} dir={dir} />
          </div>
        </div>

        <OrdersFilters
          initial={filters}
          sort={sort}
          dir={dir}
          customers={customers ?? []}
          materials={materials ?? []}
        />
        <OrdersTable
          rows={(rows ?? []) as never}
          filters={filters}
          sort={sort}
          dir={dir}
          page={page}
          totalPages={totalPages}
          total={total}
          eventsByOrder={eventsByOrder}
        />
      </div>
    </main>
  );
}

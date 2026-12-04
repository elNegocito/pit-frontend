import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInPit } from "@/lib/timezone";
import { btn, btnPrimary, card } from "@/lib/backoffice/ui";

const counters = [
  ["Orders", "all"], ["On site", "on-site"], ["Pending delivery", "Pending delivery"],
  ["Pick up today", "Pick up today"], ["Overdue", "Overdue"], ["Active", "Active"],
  ["Completed", "Completed"], ["Assigned / en route", "assigned"],
] as const;

export default async function RollOffOverview() {
  await requireAdmin();
  const db = await createClient();
  const stats = await Promise.all(counters.map(([, filter]) => {
    const query = db.from("roll_off_dispatch").select("id", { head: true, count: "exact" });
    if (filter === "all") return query;
    if (filter === "on-site") return query.eq("on_site", true);
    if (filter === "assigned") return query.in("dispatch_status", ["Assigned", "En route"]);
    return query.eq("tracking_status", filter);
  }));
  return (
    <>
      <header>
        <h1 className="text-2xl font-semibold">Roll-off overview</h1>
        <p className="text-sm text-zinc-600">Rental and dispatch status · {todayInPit()} (Chicago)</p>
      </header>
      <div className="flex flex-wrap gap-2">
        <Link className={btnPrimary} href="/roll-off/orders/new">New work order</Link>
        <Link className={btn} href="/roll-off">Open dispatch board</Link>
      </div>
      <section aria-label="Operations overview" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {counters.map(([label, filter], i) => {
          const href = filter === "all" ? "/roll-off" : filter === "on-site" ? "/roll-off?on_site=1" :
            filter === "assigned" ? "/roll-off?assigned=1" : `/roll-off?tracking=${encodeURIComponent(filter)}`;
          return <Link href={href} key={filter} className={`${card} p-3 hover:border-pine-500 hover:bg-pine-50 ${filter === "Overdue" ? "text-red-800" : filter === "Pick up today" ? "text-amber-800" : ""}`}>
            <p className="text-sm">{label}</p><strong className="text-lg">{stats[i].count ?? "—"}</strong>
          </Link>;
        })}
      </section>
    </>
  );
}

import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInPit, addDays } from "@/lib/timezone";
import { validDate, type ProductionCustomer, type ProductionDay, type ProductionEntry } from "@/lib/trucking-production/fields";
import { isSaturday, reportPeriod } from "@/lib/trucking-production/period";
import { PeriodFilter } from "./period-filter";
import { DayForm, EntryForm } from "./forms";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const percent = (gross: number, goal: number) => goal ? `${(gross / goal * 100).toFixed(1)}%` : "—";
const cell = "whitespace-nowrap px-3 py-2";
const entriesPerPage = 50;

export default async function TruckingProductionPage({ searchParams }: PageProps<"/trucking-production">) {
  await requireAdmin();
  const sp = await searchParams;
  const today = todayInPit();
  const period = reportPeriod(sp, today);
  const { start, end, weekly, query } = period;
  const date = validDate(sp.day) && sp.day >= start && sp.day < end ? sp.day : today >= start && today < end ? today : start;
  const page = typeof sp.page === "string" && /^[1-9]\d{0,5}$/.test(sp.page) ? Number(sp.page) : 1;
  const offset = (page - 1) * entriesPerPage;
  const db = await createClient();
  const [summary, details, catalog] = await Promise.all([
    db.from("trucking_production_daily").select("*").gte("work_date", start).lt("work_date", end).order("work_date").returns<ProductionDay[]>(),
    db.from("trucking_production_results").select("*", { count: "exact" }).eq("work_date", date).order("truck").order("id")
      .range(offset, offset + entriesPerPage - 1).returns<ProductionEntry[]>(),
    db.from("trucking_production_customers").select("id, name, rate_per_ton").order("name").returns<ProductionCustomer[]>(),
  ]);
  const days = summary.data ?? [];
  const entries = details.data ?? [];
  const customers = catalog.data ?? [];
  const day = days.find((row) => row.work_date === date);
  const totals = days.reduce((acc, row) => ({
    gross: acc.gross + Number(row.gross), goal: acc.goal + (isSaturday(row.work_date) ? 0 : Number(row.revenue_goal)),
    loads: acc.loads + Number(row.loads),
    targets: acc.targets + (isSaturday(row.work_date) ? 0 : Number(row.target_rows)), met: acc.met + (isSaturday(row.work_date) ? 0 : Number(row.met_rows)),
    missing: acc.missing + (isSaturday(row.work_date) ? 0 : Number(row.missing_loads)),
  }), { gross: 0, goal: 0, loads: 0, targets: 0, met: 0, missing: 0 });
  let runningGross = 0;
  let runningGoal = 0;
  const revenue = [];
  for (const row of days) {
    const gross = Number(row.gross);
    const goal = isSaturday(row.work_date) ? 0 : Number(row.revenue_goal);
    runningGross += gross;
    runningGoal += goal;
    revenue.push({ row, gross, goal, cumulativeGross: runningGross, cumulativeGoal: runningGoal });
  }

  return (
    <main className="min-h-full bg-zinc-100 px-4 py-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <header>
          <Link href="/dashboard" className="text-sm text-blue-700">← Admin dashboard</Link>
          <h1 className="text-2xl font-semibold">Trucking production</h1>
          <Link href="/trucking-production/customers" className="text-sm text-blue-700 underline">Manage customers and rates</Link>
        </header>
        {(summary.error || details.error || catalog.error) ? (
          <p role="alert" className="rounded-xl border border-red-300 bg-white p-4 text-red-700">Production could not be loaded. Verify that the database migration is applied and try again.</p>
        ) : <>
          <PeriodFilter path="/trucking-production" period={period} />
          <section aria-label={weekly ? "Weekly summary" : "Monthly summary"} className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            {[
              ["Actual gross", currency.format(totals.gross)],
              ["Revenue goal", currency.format(totals.goal)],
              ["Variance", currency.format(totals.gross - totals.goal)],
              ["Goal attainment", percent(totals.gross, totals.goal)],
              ["Worked days", days.length],
              ["Total loads", totals.loads],
              ["Load targets met", `${totals.met}/${totals.targets} · ${totals.missing} loads short`],
            ].map(([label, value]) => <div key={label} className="rounded-xl border bg-white p-3"><p className="text-sm text-zinc-600">{label}</p><strong>{value}</strong></div>)}
          </section>
          <div className="overflow-x-auto rounded-xl border bg-white">
            <table className="w-full text-left text-sm">
              <caption className="px-3 py-2 text-left font-semibold">Daily revenue</caption>
              <thead className="bg-zinc-100"><tr>{["Date", "Gross", "Goal", "Variance", "Cumulative gross", "Cumulative goal", "Cumulative variance", "Goal %", "Status"].map((label) => <th key={label} scope="col" className={cell}>{label}</th>)}</tr></thead>
              <tbody>
                {revenue.map(({ row, gross, goal, cumulativeGross, cumulativeGoal }) => (
                  <tr key={row.work_date} className="border-t">
                    <td className={cell}><Link aria-current={date === row.work_date ? "date" : undefined} className="text-blue-700 underline" href={`?${query}&day=${row.work_date}#workday`}>{row.work_date}</Link></td>
                    {[currency.format(gross), currency.format(goal), currency.format(gross - goal), currency.format(cumulativeGross), currency.format(cumulativeGoal), currency.format(cumulativeGross - cumulativeGoal), percent(gross, goal), isSaturday(row.work_date) ? "Saturday · no goal" : !goal ? "No goal" : gross >= goal ? "Met" : "Below goal"].map((value, i) => <td key={i} className={cell}>{value}</td>)}
                  </tr>
                ))}
                {!days.length && <tr><td className={cell} colSpan={9}>No production days recorded for this period.</td></tr>}
              </tbody>
            </table>
          </div>
          <section id="workday" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><h2 className="text-lg font-semibold">Workday · {date}</h2>
                {day && <p className="text-sm text-zinc-600">{day.loads} loads{!isSaturday(date) && ` · ${day.met_rows}/${day.target_rows} load targets met · ${day.missing_loads} loads short`}</p>}
              </div>
              <form action="/trucking-production#workday" className="flex items-end gap-2 text-sm">
                <input type="hidden" name={weekly ? "week" : "month"} value={weekly ? start : start.slice(0, 7)} />
                <label>Work date<input key={date} className="block rounded border bg-white px-3 py-2" type="date" name="day" min={start} max={addDays(end, -1)} defaultValue={date} required /></label>
                <button className="rounded-lg border bg-white px-3 py-2">Open day</button>
              </form>
            </div>
            <DayForm key={`${date}:${day?.revenue_goal}:${day?.ashgrove_rate}:${day?.gp_rate}:${day?.shale_rate}`} date={date} day={day} weekly={weekly} />
            {day && <>
              <details className="rounded-xl border bg-white p-4" key={`new-${date}`}>
                <summary className="cursor-pointer font-semibold">Add truck entry</summary>
                <EntryForm date={date} weekly={weekly} customers={customers} />
              </details>
              <p className="text-sm text-zinc-600">Load targets: 8 for Alumina or Silica; otherwise 5 for Ashgrove or GP. Entries without a driver or these materials have no target.</p>
              {!entries.length && <p className="rounded-xl border bg-white p-4 text-sm">No truck entries on this page.</p>}
              {entries.map((entry) => (
                <details key={entry.id} className="rounded-xl border bg-white p-4">
                  <summary className="cursor-pointer">
                    <strong>{entry.truck}</strong> · {entry.driver || "No driver"} · {entry.loads} loads · {currency.format(entry.gross)}
                    {" · "}{isSaturday(date) || !entry.load_goal ? "No load target" : entry.loads >= entry.load_goal ? `Met (${entry.load_goal})` : `Missed (${entry.load_goal - entry.loads} short)`}
                  </summary>
                  <EntryForm key={JSON.stringify(entry)} date={date} entry={entry} weekly={weekly} customers={customers} />
                </details>
              ))}
              {((details.count ?? 0) > entriesPerPage || page > 1) && <nav className="flex gap-4 text-sm text-blue-700">
                {page > 1 && <Link href={`?${query}&day=${date}&page=${page - 1}#workday`}>Previous entries</Link>}
                {offset + entriesPerPage < (details.count ?? 0) && <Link href={`?${query}&day=${date}&page=${page + 1}#workday`}>Next entries</Link>}
              </nav>}
            </>}
          </section>
        </>}
      </div>
    </main>
  );
}

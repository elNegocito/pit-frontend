import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInPit, addDays } from "@/lib/timezone";
import { validDate, type ProductionCustomer, type ProductionDay, type ProductionEntry } from "@/lib/trucking-production/fields";
import { isSaturday, reportPeriod } from "@/lib/trucking-production/period";
import { PeriodFilter } from "./period-filter";
import { DayForm, EntryForm } from "./forms";
import { TruckingHeader } from "./TruckingHeader";
import { SummaryCards } from "@/components/backoffice/SummaryCards";
import { btn, card, input, label, tableCard, tableHead, tableRow, textLink } from "@/lib/backoffice/ui";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const percent = (gross: number, goal: number) => goal ? `${(gross / goal * 100).toFixed(1)}%` : "—";
const cell = "whitespace-nowrap px-3 py-2 tabular-nums";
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
  }), { gross: 0, goal: 0, loads: 0 });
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
    <main className="w-full flex-1 px-4 py-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <TruckingHeader active="production" title="Trucking production" description="Review revenue and loads by period, then open a workday to manage its truck entries." query={query} />
        {(summary.error || details.error || catalog.error) ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Production could not be loaded. Verify that the database migration is applied and try again.</p>
        ) : <>
          <PeriodFilter path="/trucking-production" period={period} />
          <SummaryCards label={weekly ? "Weekly summary" : "Monthly summary"} columns="six" items={[
            ["Actual gross", currency.format(totals.gross)],
            ["Revenue goal", currency.format(totals.goal)],
            ["Variance", currency.format(totals.gross - totals.goal)],
            ["Goal attainment", percent(totals.gross, totals.goal)],
            ["Worked days", days.length],
            ["Total loads", totals.loads],
          ]} />
          <div className={tableCard}>
            <table className="w-full text-left text-sm">
              <caption className="px-3 py-2 text-left font-semibold">Daily revenue</caption>
              <thead className={tableHead}><tr>{["Date", "Gross", "Goal", "Variance", "Cumulative gross", "Cumulative goal", "Cumulative variance", "Goal %", "Status"].map((label) => <th key={label} scope="col" className={cell}>{label}</th>)}</tr></thead>
              <tbody>
                {revenue.map(({ row, gross, goal, cumulativeGross, cumulativeGoal }) => (
                  <tr key={row.work_date} className={`${tableRow} ${date === row.work_date ? "bg-pine-50" : ""}`}>
                    <td className={cell}><Link aria-current={date === row.work_date ? "date" : undefined} className={textLink} href={`?${query}&day=${row.work_date}#workday`}>{row.work_date}</Link></td>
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
                {day && <p className="text-sm text-zinc-600">{day.loads} loads</p>}
              </div>
              <form action="/trucking-production#workday" className="flex flex-wrap items-end gap-2 text-sm">
                <input type="hidden" name={weekly ? "week" : "month"} value={weekly ? start : start.slice(0, 7)} />
                <label className={label}>Work date<input key={date} className={`${input} mt-1`} type="date" name="day" min={start} max={addDays(end, -1)} defaultValue={date} required /></label>
                <button className={btn}>Open day</button>
              </form>
            </div>
            <DayForm key={`${date}:${day?.revenue_goal}:${day?.ashgrove_rate}:${day?.gp_rate}:${day?.shale_rate}`} date={date} day={day} weekly={weekly} />
            {day && <>
              <details className={`${card} p-4`} key={`new-${date}`}>
                <summary className="cursor-pointer font-semibold text-pine-700">Add truck entry</summary>
                <EntryForm date={date} weekly={weekly} customers={customers} />
              </details>
              {!entries.length && <p className={`${card} p-4 text-sm text-zinc-600`}>No truck entries on this page.</p>}
              {entries.map((entry) => (
                <details key={entry.id} className={`${card} p-4`}>
                  <summary className="cursor-pointer">
                    <strong>{entry.truck}</strong> · {entry.driver || "No driver"} · {entry.loads} loads · {currency.format(entry.gross)}
                  </summary>
                  <EntryForm key={JSON.stringify(entry)} date={date} entry={entry} weekly={weekly} customers={customers} />
                </details>
              ))}
              {((details.count ?? 0) > entriesPerPage || page > 1) && <nav aria-label="Truck entry pages" className="flex flex-wrap gap-3">
                {page > 1 && <Link className={btn} href={`?${query}&day=${date}&page=${page - 1}#workday`}>Previous entries</Link>}
                {offset + entriesPerPage < (details.count ?? 0) && <Link className={btn} href={`?${query}&day=${date}&page=${page + 1}#workday`}>Next entries</Link>}
              </nav>}
            </>}
          </section>
        </>}
      </div>
    </main>
  );
}

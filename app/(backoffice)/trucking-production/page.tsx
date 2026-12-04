import { ReportActions } from "./ReportActions";
import { reportDates, type TruckingReport } from "@/lib/trucking-production/pdf";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInPit, addDays } from "@/lib/timezone";
import { validDate, type ProductionDay } from "@/lib/trucking-production/fields";
import { isSaturday, reportPeriod } from "@/lib/trucking-production/period";
import { PeriodFilter } from "./period-filter";
import { TruckingHeader } from "./TruckingHeader";
import { SummaryCards } from "@/components/backoffice/SummaryCards";
import { btnPrimary, card, input, label, tableCard, tableHead, tableRow, textLink } from "@/lib/backoffice/ui";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const percent = (gross: number, goal: number) => goal ? `${(gross / goal * 100).toFixed(1)}%` : "—";
const cell = "whitespace-nowrap px-3 py-2 tabular-nums";

export default async function TruckingProductionPage({ searchParams }: PageProps<"/trucking-production">) {
  await requireAdmin();
  const sp = await searchParams;
  const today = todayInPit();
  const period = reportPeriod(sp, today);
  const { start, end, weekly, query } = period;
  if (validDate(sp.day)) {
    const pagination = typeof sp.page === "string" ? "&page=" + encodeURIComponent(sp.page) : "";
    redirect(`/trucking-production/workdays/${sp.day}?${query}${pagination}`);
  }
  const db = await createClient();
  const summary = await db.from("trucking_production_daily").select("*")
    .gte("work_date", start).lt("work_date", end).order("work_date").returns<ProductionDay[]>();
  const days = summary.data ?? [];
  const totals = days.reduce((acc, row) => ({
    gross: acc.gross + Number(row.gross), goal: acc.goal + (isSaturday(row.work_date) ? 0 : Number(row.revenue_goal)),
    loads: acc.loads + Number(row.loads),
  }), { gross: 0, goal: 0, loads: 0 });
  let runningGross = 0;
  let runningGoal = 0;
  const revenue: { row: ProductionDay; gross: number; goal: number; cumulativeGross: number; cumulativeGoal: number }[] = [];
  for (const row of days) {
    const gross = Number(row.gross);
    const goal = isSaturday(row.work_date) ? 0 : Number(row.revenue_goal);
    runningGross += gross;
    runningGoal += goal;
    revenue.push({ row, gross, goal, cumulativeGross: runningGross, cumulativeGoal: runningGoal });
  }

  const columns = ["Date", "Gross", "Goal", "Variance", "Cumulative gross", "Cumulative goal", "Cumulative variance", "Goal %", "Status"];
  const revenueCells = ({ row, gross, goal, cumulativeGross, cumulativeGoal }: (typeof revenue)[number]) =>
    [currency.format(gross), currency.format(goal), currency.format(gross - goal), currency.format(cumulativeGross), currency.format(cumulativeGoal), currency.format(cumulativeGross - cumulativeGoal), percent(gross, goal), isSaturday(row.work_date) ? "Saturday · no goal" : !goal ? "No goal" : gross >= goal ? "Met" : "Below goal"];
  const report: TruckingReport = {
    title: weekly ? "Weekly production" : "Monthly production",
    period: reportDates(start, end),
    filename: `trucking-production-${start}.pdf`,
    summary: [
      ["Actual gross", currency.format(totals.gross)],
      ["Revenue goal", currency.format(totals.goal)],
      ["Variance", currency.format(totals.gross - totals.goal)],
      ["Goal attainment", percent(totals.gross, totals.goal)],
      ["Worked days", days.length],
      ["Total loads", totals.loads],
    ],
    tables: [{ title: "Daily revenue", columns, rows: revenue.map((entry) => [entry.row.work_date, ...revenueCells(entry)]) }],
  };

  return (
    <main className="w-full flex-1 px-4 py-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <TruckingHeader active="production" title="Trucking production" description="Review revenue and loads by period, then open a workday to manage its truck entries." query={query} />
        {(summary.error) ? (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Production could not be loaded. Verify that the database migration is applied and try again.</p>
        ) : <>
          <PeriodFilter path="/trucking-production" period={period} />
          <ReportActions report={report} />
          <SummaryCards label={weekly ? "Weekly summary" : "Monthly summary"} columns="six" items={report.summary ?? []} />
          <form action="/trucking-production" className={`${card} flex flex-wrap items-end gap-3 p-4`}>
            <input type="hidden" name={weekly ? "week" : "month"} value={weekly ? start : start.slice(0, 7)} />
            <label className={label}>Work date<input className={`${input} mt-1`} type="date" name="day" defaultValue={today >= start && today < end ? today : start} min={start} max={addDays(end, -1)} required /></label>
            <button className={btnPrimary}>Open workday</button>
          </form>
          <div className={tableCard}>
            <table className="w-full text-left text-sm">
              <caption className="px-3 py-2 text-left font-semibold">Daily revenue</caption>
              <thead className={tableHead}><tr>{columns.map((label) => <th key={label} scope="col" className={cell}>{label}</th>)}</tr></thead>
              <tbody>
                {revenue.map(({ row, gross, goal, cumulativeGross, cumulativeGoal }) => (
                  <tr key={row.work_date} className={tableRow}>
                    <td className={cell}><Link className={textLink} href={`/trucking-production/workdays/${row.work_date}?${query}`}>{row.work_date}</Link></td>
                    {revenueCells({ row, gross, goal, cumulativeGross, cumulativeGoal }).map((value, i) => <td key={i} className={cell}>{value}</td>)}
                  </tr>
                ))}
                {!days.length && <tr><td className={cell} colSpan={9}>No production days recorded for this period.</td></tr>}
              </tbody>
            </table>
          </div>
        </>}
      </div>
    </main>
  );
}

import { ReportActions } from "../ReportActions";
import { reportDates, type TruckingReport } from "@/lib/trucking-production/pdf";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { redirect } from "next/navigation";
import { loadDriverDays } from "@/lib/trucking-production/queries";
import { todayInPit } from "@/lib/timezone";
import { reportPeriod } from "@/lib/trucking-production/period";
import { summarizeProductivity, type ProductivityTotals } from "@/lib/trucking-production/productivity";
import { PeriodFilter } from "../period-filter";
import { TruckingHeader } from "../TruckingHeader";
import { SummaryCards } from "@/components/backoffice/SummaryCards";
import { btn, card, input, label, sectionTab, sectionTabs, tableCard, tableHead, tableRow, textLink } from "@/lib/backoffice/ui";

const productionPath = "/trucking-production";
const path = productionPath + "/productivity";
const cell = "whitespace-nowrap px-3 py-2 tabular-nums";
const percent = (value: number, target: number) => target ? (value / target * 100).toFixed(1) + "%" : "—";
const totalsHeaders = ["Evaluated days", "Days met", "Dispatches met", "Dispatch loads", "Load goal", "Difference", "Loads vs goal"];

function Headers({ labels }: { labels: string[] }) {
  return (
    <thead className={tableHead}>
      <tr>{labels.map((label) => <th key={label} scope="col" className={cell}>{label}</th>)}</tr>
    </thead>
  );
}

function totalValues(totals: ProductivityTotals) {
  return [totals.evaluated, totals.met, `${totals.dispatchesMet}/${totals.dispatchesEvaluated}`,
    totals.loads, totals.goal, totals.loads - totals.goal,
    percent(totals.loads, totals.goal)];
}

function TotalsCells({ totals }: { totals: ProductivityTotals }) {
  return totalValues(totals).map((value, i) => <td className={cell} key={i}>{value}</td>);
}

export default async function DriverProductivityPage({ searchParams }: PageProps<"/trucking-production/productivity">) {
  await requireAdmin();
  const search = await searchParams;
  const period = reportPeriod(search, todayInPit());
  const { start, end, query, weekly } = period;
  if (typeof search.driver === "string" && search.driver.trim()) {
    const order = search.order === "lowest" ? "&order=lowest" : "";
    redirect(path + "/driver?" + query + order + "&driver=" + encodeURIComponent(search.driver));
  }
  const days = await loadDriverDays(start, end);
  const { team, drivers, weeks } = summarizeProductivity(days ?? []);
  const worstFirst = search.order === "lowest";
  const ranked = drivers.filter((row) => row.evaluated > 0).sort((a, b) => {
    const comparison = a.dispatchesMet * b.dispatchesEvaluated - b.dispatchesMet * a.dispatchesEvaluated;
    return (worstFirst ? comparison : -comparison) || a.name.localeCompare(b.name);
  });
  const orderQuery = worstFirst ? "&order=lowest" : "";

  const report: TruckingReport = {
    title: "Driver productivity",
    period: reportDates(start, end),
    filename: `trucking-productivity-${start}.pdf`,
    summary: [
      ["Dispatch loads", team.loads],
      ["Load goal", team.goal],
      ["Loads vs goal", percent(team.loads, team.goal)],
      ["Dispatches met", `${team.dispatchesMet}/${team.dispatchesEvaluated}`],
      ["Driver-days met", team.met + "/" + team.evaluated],
      ["Days needing review", team.review],
    ],
    tables: [
      ...(!weekly && weeks.length ? [{ title: "Team by week", columns: ["Week of", ...totalsHeaders], rows: weeks.map(([date, totals]) => [date, ...totalValues(totals)]) }] : []),
      { title: worstFirst ? "Driver ranking - lowest first" : "Driver ranking - highest first", columns: ["Driver", ...totalsHeaders], rows: ranked.map((row) => [row.name, ...totalValues(row)]) },
    ],
  };

  return (
    <main className="w-full flex-1 px-4 py-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <TruckingHeader active="productivity" title="Driver productivity" query={query}
          description="Each dispatch goal is evaluated separately for every driver-day. Saturday loads count toward production only." />
        <PeriodFilter path={path} period={period} />
        {days === null ? <p role="alert" className={`${card} p-4 text-red-700`}>Could not load driver productivity.</p> : (
          <>
            <ReportActions report={report} />
            <SummaryCards label="Team totals" columns="four" items={report.summary ?? []} />
            {!weekly && weeks.length > 0 && (
              <div className={tableCard}>
                <table className="w-full text-left text-sm">
                  <caption className="px-3 py-2 text-left font-semibold">Team by week</caption>
                  <Headers labels={["Week", ...totalsHeaders]} />
                  <tbody>
                    {weeks.map(([date, totals]) => (
                      <tr key={date} className={tableRow}>
                        <th scope="row" className={cell}><Link className={textLink} href={"?week=" + date + orderQuery}>Week of {date}</Link></th>
                        <TotalsCells totals={totals} />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <section aria-labelledby="ranking-title" className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="ranking-title" className="text-lg font-semibold">Driver ranking</h2>
                <nav aria-label="Ranking order" className={sectionTabs}>
                  <Link aria-current={!worstFirst ? "true" : undefined} className={sectionTab(!worstFirst)} href={"?" + query}>Highest first</Link>
                  <Link aria-current={worstFirst ? "true" : undefined} className={sectionTab(worstFirst)} href={"?" + query + "&order=lowest"}>Lowest first</Link>
                </nav>
              </div>
              {!ranked.length ? <p className={`${card} p-4 text-sm`}>No evaluated dispatches in this period.</p> : (
                <div className={tableCard}>
                  <table className="w-full text-left text-sm">
                    <Headers labels={["Driver", ...totalsHeaders]} />
                    <tbody>
                      {ranked.map((row) => (
                        <tr key={row.key} className={tableRow}>
                          <th scope="row" className={cell}><Link className={textLink} href={path + "/driver?" + query + orderQuery + "&driver=" + encodeURIComponent(row.key)}>{row.name}</Link></th>
                          <TotalsCells totals={row} />
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            {team.review > 0 && <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{team.review} driver-days need review because historical entries mix routes or other work. Open the workday to record the dispatch route and eligible loads.</p>}
            {drivers.length > 0 && (
              <form action={path + "/driver"} className={`${card} flex flex-wrap items-end gap-2 p-4`}>
                <input type="hidden" name={weekly ? "week" : "month"} value={weekly ? start : start.slice(0, 7)} />
                {worstFirst && <input type="hidden" name="order" value="lowest" />}
                <label className={label}>Find a driver
                  <select name="driver" defaultValue="" required className={`${input} mt-1`}>
                    <option value="">Choose a driver</option>
                    {[...drivers].sort((a, b) => a.name.localeCompare(b.name)).map((row) => <option key={row.key} value={row.key}>{row.name}</option>)}
                  </select>
                </label>
                <button className={btn}>Open driver report</button>
              </form>
            )}
          </>
        )}
      </div>
    </main>
  );
}

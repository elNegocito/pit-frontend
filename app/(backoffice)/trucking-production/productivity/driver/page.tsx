import { ReportActions } from "../../ReportActions";
import { reportDates, type TruckingReport } from "@/lib/trucking-production/pdf";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { formatTicketDate, todayInPit } from "@/lib/timezone";
import { reportPeriod } from "@/lib/trucking-production/period";
import { summarizeProductivity } from "@/lib/trucking-production/productivity";
import { loadDriverDays } from "@/lib/trucking-production/queries";
import { SummaryCards } from "@/components/backoffice/SummaryCards";
import { btn, card, tableCard, tableHead, tableRow, textLink } from "@/lib/backoffice/ui";
import { PeriodFilter } from "../../period-filter";
import { TruckingHeader } from "../../TruckingHeader";

const path = "/trucking-production/productivity";
const cell = "whitespace-nowrap px-4 py-2.5 tabular-nums";

export default async function DriverReportPage({ searchParams }: PageProps<"/trucking-production/productivity/driver">) {
  await requireAdmin();
  const sp = await searchParams;
  const period = reportPeriod(sp, todayInPit());
  const driver = sp.driver;
  if (typeof driver !== "string" || !driver.trim() || driver.length > 120) redirect(`${path}?${period.query}`);
  const days = await loadDriverDays(period.start, period.end, driver);
  const { team } = summarizeProductivity(days ?? []);
  const order = sp.order === "lowest" ? "&order=lowest" : "";

  const name = days?.[0]?.driver ?? driver;
  const columns = ["Date", "Routes", "Loads", "Load goal", "Dispatches met", "Difference", "Status"];
  const report: TruckingReport = {
    title: `Driver report: ${name}`,
    period: reportDates(period.start, period.end),
    filename: `trucking-driver-${name.replace(/[^a-z0-9_-]+/gi, "-")}-${period.start}.pdf`,
    summary: [
      ["Dispatch loads", team.loads],
      ["Load goal", team.goal],
      ["Loads vs goal", team.goal ? (100 * team.loads / team.goal).toFixed(1) + "%" : "—"],
      ["Dispatches met", `${team.dispatchesMet}/${team.dispatchesEvaluated}`],
      ["Days met", team.met + "/" + team.evaluated],
      ["Days needing review", team.review],
    ],
    tables: [{
      title: "Daily dispatches", columns,
      rows: (days ?? []).map((row) => [row.work_date, row.routes.join(", "),
        ...(row.needs_review ? ["-", "-", "-", "-", "Needs review"] : [row.loads, row.goal,
          `${row.dispatches_met}/${row.dispatches_evaluated}`, row.loads - row.goal,
          row.dispatches_met === row.dispatches_evaluated ? "Met" : row.dispatches_met > 0 ? "Partially met" : "Below goal"])]),
    }],
  };

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <TruckingHeader active="productivity" title={name} description="Driver productivity · daily dispatch report" query={period.query} />
      <Link className={btn} href={`${path}?${period.query}${order}`}>← Driver ranking</Link>
      <PeriodFilter path={path + "/driver"} period={period} driver={driver} order={sp.order === "lowest" ? "lowest" : undefined} />
      {days === null ? <p role="alert" className={`${card} p-4 text-red-700`}>Could not load this driver’s report.</p> : (
        <>
          <ReportActions report={report} />
          <SummaryCards label="Driver totals" columns="four" items={report.summary ?? []} />
          <div className={tableCard}>
            <table className="w-full text-left text-sm">
              <caption className="px-4 py-3 text-left font-semibold">Daily dispatches</caption>
              <thead className={tableHead}><tr>{columns.map((name) => <th key={name} scope="col" className={cell}>{name}</th>)}</tr></thead>
              <tbody>
                {days.map((row) => (
                  <tr key={row.work_date} className={tableRow}>
                    <th scope="row" className={cell}><Link className={textLink} href={`/trucking-production/workdays/${row.work_date}?${period.query}`}>{formatTicketDate(row.work_date)}</Link></th>
                    <td className={cell}>{row.routes.join(", ")}</td>
                    {row.needs_review ? <td colSpan={5} className={cell + " text-amber-800"}>Needs review</td> : (
                      <>
                        <td className={cell}>{row.loads}</td>
                        <td className={cell}>{row.goal}</td>
                        <td className={cell}>{row.dispatches_met}/{row.dispatches_evaluated}</td>
                        <td className={cell}>{row.loads - row.goal}</td>
                        <td className={cell}>{row.dispatches_met === row.dispatches_evaluated ? "Met" : row.dispatches_met > 0 ? "Partially met" : "Below goal"}</td>
                      </>
                    )}
                  </tr>
                ))}
                {!days.length && <tr><td className={cell} colSpan={columns.length}>No eligible dispatches for this driver in the selected period.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}

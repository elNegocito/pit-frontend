import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { formatTicketDate, todayInPit } from "@/lib/timezone";
import { dispatchRoutes } from "@/lib/trucking-production/fields";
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

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <TruckingHeader active="productivity" title={days?.[0]?.driver ?? driver} description="Driver productivity · daily dispatch report" query={period.query} />
      <Link className={btn} href={`${path}?${period.query}${order}`}>← Driver ranking</Link>
      <PeriodFilter path={path + "/driver"} period={period} driver={driver} order={sp.order === "lowest" ? "lowest" : undefined} />
      {days === null ? <p role="alert" className={`${card} p-4 text-red-700`}>Could not load this driver’s report.</p> : (
        <>
          <SummaryCards label="Driver totals" columns="four" items={[
            ["Dispatch loads", team.loads],
            ["Load goal", team.goal],
            ["Loads vs goal", team.goal ? (100 * team.loads / team.goal).toFixed(1) + "%" : "—"],
            ["Days met", team.met + "/" + team.evaluated],
          ]} />
          <div className={tableCard}>
            <table className="w-full text-left text-sm">
              <caption className="px-4 py-3 text-left font-semibold">Daily dispatches</caption>
              <thead className={tableHead}><tr>{["Date", "Route", "Loads", "Goal", "Difference", "Status"].map((name) => <th key={name} scope="col" className={cell}>{name}</th>)}</tr></thead>
              <tbody>
                {days.map((row) => (
                  <tr key={row.work_date} className={tableRow}>
                    <th scope="row" className={cell}><Link className={textLink} href={`/trucking-production/workdays/${row.work_date}?${period.query}`}>{formatTicketDate(row.work_date)}</Link></th>
                    <td className={cell}>{row.routes.map((route) => dispatchRoutes[route]).join(", ")}</td>
                    {row.needs_review ? <td colSpan={4} className={cell + " text-amber-800"}>Needs review</td> : (
                      <>
                        <td className={cell}>{row.loads}</td>
                        <td className={cell}>{row.goal}</td>
                        <td className={cell}>{row.loads - row.goal}</td>
                        <td className={cell}>{row.loads >= row.goal ? "Met" : "Below goal"}</td>
                      </>
                    )}
                  </tr>
                ))}
                {!days.length && <tr><td className={cell} colSpan={6}>No eligible dispatches for this driver in the selected period.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </main>
  );
}

import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayInPit } from "@/lib/timezone";
import { dispatchRoutes } from "@/lib/trucking-production/fields";
import { reportPeriod } from "@/lib/trucking-production/period";
import { summarizeProductivity, type DriverDay, type ProductivityTotals } from "@/lib/trucking-production/productivity";
import { PeriodFilter } from "../period-filter";

const productionPath = "/trucking-production";
const path = productionPath + "/productivity";
const cell = "whitespace-nowrap px-3 py-2";
const pageSize = 400;
const percent = (value: number, target: number) => target ? (value / target * 100).toFixed(1) + "%" : "—";
const totalsHeaders = ["Evaluated days", "Days met", "Dispatch loads", "Load goal", "Difference", "Loads vs goal"];

async function loadDriverDays(start: string, end: string) {
  const db = await createClient();
  const rows: DriverDay[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db.from("trucking_driver_productivity").select("*")
      .gte("work_date", start).lt("work_date", end).order("work_date").order("driver_key")
      .range(offset, offset + pageSize - 1).returns<DriverDay[]>();
    if (error) return null;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

function Headers({ labels }: { labels: string[] }) {
  return (
    <thead className="bg-zinc-100">
      <tr>{labels.map((label) => <th key={label} scope="col" className={cell}>{label}</th>)}</tr>
    </thead>
  );
}

function TotalsCells({ totals }: { totals: ProductivityTotals }) {
  return [totals.evaluated, totals.met, totals.loads, totals.goal, totals.loads - totals.goal,
    percent(totals.loads, totals.goal)].map((value, i) => <td className={cell} key={i}>{value}</td>);
}

export default async function DriverProductivityPage({ searchParams }: PageProps<"/trucking-production/productivity">) {
  await requireAdmin();
  const search = await searchParams;
  const period = reportPeriod(search, todayInPit());
  const { start, end, query, weekly } = period;
  const days = await loadDriverDays(start, end);
  const { team, drivers, weeks } = summarizeProductivity(days ?? []);
  const driver = drivers.find((row) => row.key === search.driver);
  const worstFirst = search.order === "lowest";
  const ranked = drivers.filter((row) => row.evaluated > 0).sort((a, b) => {
    const comparison = a.loads * b.goal - b.loads * a.goal;
    return (worstFirst ? comparison : -comparison) || a.name.localeCompare(b.name);
  });
  const driverDays = driver ? (days ?? []).filter((row) => row.driver_key === driver.key) : [];
  const orderQuery = worstFirst ? "&order=lowest" : "";
  const driverQuery = driver ? "&driver=" + encodeURIComponent(driver.key) : "";

  return (
    <main className="min-h-full bg-zinc-100 px-4 py-6">
      <div className="mx-auto max-w-6xl space-y-5">
        <header>
          <Link href={productionPath + "?" + query} className="text-sm text-blue-700">← Trucking production</Link>
          <h1 className="text-2xl font-semibold">Driver productivity</h1>
          <p className="mt-1 text-sm text-zinc-600">Daily goals are 5 loads for GP Ashgrove, ASG R.M. and Amrize US Lime, and 8 for Amrize Alumina / Silica. Saturday loads count toward production only.</p>
        </header>
        <PeriodFilter path={path} period={period} driver={driver?.key} />
        {days === null ? <p role="alert" className="rounded-xl border bg-white p-4 text-red-700">Could not load driver productivity.</p> : (
          <>
            <section aria-label="Team totals" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Dispatch loads", team.loads],
                ["Load goal", team.goal],
                ["Loads vs goal", percent(team.loads, team.goal)],
                ["Driver-days met", team.met + "/" + team.evaluated],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border bg-white p-3">
                  <p className="text-sm text-zinc-600">{label}</p><strong>{value}</strong>
                </div>
              ))}
            </section>
            {!weekly && weeks.length > 0 && (
              <div className="overflow-x-auto rounded-xl border bg-white">
                <table className="w-full text-left text-sm">
                  <caption className="px-3 py-2 text-left font-semibold">Team by week</caption>
                  <Headers labels={["Week", ...totalsHeaders]} />
                  <tbody>
                    {weeks.map(([date, totals]) => (
                      <tr key={date} className="border-t">
                        <th scope="row" className={cell}><Link className="text-blue-700 underline" href={"?week=" + date + orderQuery + driverQuery}>Week of {date}</Link></th>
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
                <nav aria-label="Ranking order" className="flex gap-3 text-sm">
                  <Link aria-current={!worstFirst ? "true" : undefined} className={!worstFirst ? "font-semibold" : "text-blue-700 underline"} href={"?" + query + driverQuery}>Highest first</Link>
                  <Link aria-current={worstFirst ? "true" : undefined} className={worstFirst ? "font-semibold" : "text-blue-700 underline"} href={"?" + query + "&order=lowest" + driverQuery}>Lowest first</Link>
                </nav>
              </div>
              {!ranked.length ? <p className="rounded-xl border bg-white p-4 text-sm">No evaluated dispatches in this period.</p> : (
                <div className="overflow-x-auto rounded-xl border bg-white">
                  <table className="w-full text-left text-sm">
                    <Headers labels={["Driver", ...totalsHeaders]} />
                    <tbody>
                      {ranked.map((row) => (
                        <tr key={row.key} className="border-t">
                          <th scope="row" className={cell}><Link className="text-blue-700 underline" href={"?" + query + orderQuery + "&driver=" + encodeURIComponent(row.key) + "#driver-detail"}>{row.name}</Link></th>
                          <TotalsCells totals={row} />
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            {team.review > 0 && <p className="text-sm text-amber-800">{team.review} driver-days need review because historical entries mix routes or other work. Open the workday to record the dispatch route and eligible loads.</p>}
            {drivers.length > 0 && (
              <section id="driver-detail" className="space-y-3" aria-labelledby="driver-title">
                <h2 id="driver-title" className="text-lg font-semibold">Driver detail</h2>
                <form action={path + "#driver-detail"} className="flex flex-wrap items-end gap-2 text-sm">
                  <input type="hidden" name={weekly ? "week" : "month"} value={weekly ? start : start.slice(0, 7)} />
                  {worstFirst && <input type="hidden" name="order" value="lowest" />}
                  <label>Driver
                    <select name="driver" key={driver?.key ?? ""} defaultValue={driver?.key ?? ""} required className="block rounded border bg-white px-3 py-2">
                      <option value="">Choose a driver</option>
                      {[...drivers].sort((a, b) => a.name.localeCompare(b.name)).map((row) => <option key={row.key} value={row.key}>{row.name}</option>)}
                    </select>
                  </label>
                  <button className="rounded-lg border bg-white px-3 py-2">View driver</button>
                </form>
                {driver && (
                  <div className="overflow-x-auto rounded-xl border bg-white">
                    <table className="w-full text-left text-sm">
                      <caption className="px-3 py-2 text-left font-semibold">{driver.name} · Daily dispatches</caption>
                      <Headers labels={["Date", "Dispatch route", "Loads", "Goal", "Difference", "Status"]} />
                      <tbody>
                        {driverDays.map((row) => (
                          <tr key={row.work_date} className="border-t">
                            <th scope="row" className={cell}><Link className="text-blue-700 underline" href={productionPath + "?" + query + "&day=" + row.work_date + "#workday"}>{row.work_date}</Link></th>
                            <td className={cell}>{row.routes.map((route) => dispatchRoutes[route]).join(", ")}</td>
                            {row.needs_review ? <td className={cell + " text-amber-800"} colSpan={4}>Needs review</td> : (
                              <>
                                <td className={cell}>{row.loads}</td>
                                <td className={cell}>{row.goal}</td>
                                <td className={cell}>{row.loads - row.goal}</td>
                                <td className={cell}>{row.loads >= row.goal ? "Met" : "Below goal"}</td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatTicketDate } from "@/lib/timezone";
import { validDate, type ProductionDay, type ProductionEntry } from "@/lib/trucking-production/fields";
import { isSaturday, reportPeriod } from "@/lib/trucking-production/period";
import { SummaryCards } from "@/components/backoffice/SummaryCards";
import { btn, btnPrimary, card, tableCard, tableHead, tableRow, textLink } from "@/lib/backoffice/ui";
import { TruckingHeader } from "../../TruckingHeader";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const cell = "px-4 py-2.5";
const pageSize = 50;

export default async function WorkdayPage({ params, searchParams }: PageProps<"/trucking-production/workdays/[date]">) {
  await requireAdmin();
  const [{ date }, sp] = await Promise.all([params, searchParams]);
  if (!validDate(date)) notFound();
  const { query } = reportPeriod(sp, date);
  const path = `/trucking-production/workdays/${date}`;
  const page = typeof sp.page === "string" && /^[1-9]\d{0,5}$/.test(sp.page) ? Number(sp.page) : 1;
  const offset = (page - 1) * pageSize;
  const db = await createClient();
  const [summary, entries] = await Promise.all([
    db.from("trucking_production_daily").select("*").eq("work_date", date).maybeSingle<ProductionDay>(),
    db.from("trucking_production_results").select("id, truck, driver, loads, gross", { count: "exact" })
      .eq("work_date", date).order("truck").order("id").range(offset, offset + pageSize - 1)
      .returns<Pick<ProductionEntry, "id" | "truck" | "driver" | "loads" | "gross">[]>(),
  ]);
  const day = summary.data;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <TruckingHeader active="production" title={`Workday · ${formatTicketDate(date)}`} description="Review the day’s production and manage truck entries." query={query} />
      <div className="flex flex-wrap gap-2">
        <Link className={btn} href={`/trucking-production?${query}`}>← Production report</Link>
        {day && <Link className={btn} href={`${path}/settings?${query}`}>Edit rates and goal</Link>}
        {day && !summary.error && (
          <div className="flex flex-wrap gap-2 print:hidden" role="group" aria-label="Workday report actions">
            <a className={btn} href={`${path}/report`} download>Download PDF</a>
            <a className={btn} href={`${path}/report?print=1`} target="_blank" rel="noopener noreferrer">Print</a>
          </div>
        )}
        {day && <Link className={btnPrimary} href={`${path}/entries/new?${query}`}>Add truck entry</Link>}
      </div>
      {summary.error || entries.error ? <p role="alert" className={`${card} p-4 text-red-700`}>Could not load this workday.</p> : day ? (
        <>
          <SummaryCards label="Workday totals" columns="four" items={[
            ["Gross revenue", money.format(day.gross)],
            ["Revenue goal", isSaturday(date) ? "Saturday · no goal" : money.format(day.revenue_goal)],
            ["Loads", day.loads],
          ]} />
          <div className={tableCard}>
            <table className="w-full text-left text-sm">
              <caption className="px-4 py-3 text-left font-semibold">Truck entries</caption>
              <thead className={tableHead}><tr>{["Truck", "Driver", "Loads", "Gross", "Actions"].map((name) => <th key={name} scope="col" className={cell}>{name}</th>)}</tr></thead>
              <tbody>
                {entries.data?.map((entry) => (
                  <tr key={entry.id} className={tableRow}>
                    <th scope="row" className={cell}>{entry.truck}</th>
                    <td className={cell}>{entry.driver || "—"}</td>
                    <td className={cell}>{entry.loads}</td>
                    <td className={cell}>{money.format(entry.gross)}</td>
                    <td className={cell}><Link className={textLink} href={`${path}/entries/${entry.id}?${query}`} aria-label={`Edit truck ${entry.truck}`}>Edit entry</Link></td>
                  </tr>
                ))}
                {!entries.data?.length && <tr><td className={cell} colSpan={5}>No truck entries on this page.</td></tr>}
              </tbody>
            </table>
          </div>
          <nav aria-label="Truck entry pages" className="flex gap-2">
            {page > 1 && <Link className={btn} href={`?${query}&page=${page - 1}`}>Previous entries</Link>}
            {offset + pageSize < (entries.count ?? 0) && <Link className={btn} href={`?${query}&page=${page + 1}`}>Next entries</Link>}
          </nav>
        </>
      ) : (
        <section className={`${card} space-y-3 p-5`}>
          <h2 className="font-semibold">No production recorded for this date</h2>
          <Link className={btnPrimary} href={`${path}/settings?${query}`}>Set up workday</Link>
        </section>
      )}
    </main>
  );
}

import { addDays } from "@/lib/timezone";
import type { reportPeriod } from "@/lib/trucking-production/period";

export function PeriodFilter({ path, period, driver }: {
  path: string;
  period: ReturnType<typeof reportPeriod>;
  driver?: string;
}) {
  return (
    <div className="flex flex-wrap items-end gap-4 rounded-xl border bg-white p-4 text-sm">
      <form action={path} className="flex items-end gap-2">
        {driver && <input type="hidden" name="driver" value={driver} />}
        <label>Report month<input key={period.start} className="block rounded border px-3 py-2" type="month" name="month" defaultValue={period.start.slice(0, 7)} required /></label>
        <button className="rounded-lg border px-3 py-2">View month</button>
      </form>
      <form action={path} className="flex items-end gap-2">
        {driver && <input type="hidden" name="driver" value={driver} />}
        <label>Date in report week<input key={period.start} className="block rounded border px-3 py-2" type="date" name="week" defaultValue={period.start} required /></label>
        <button className="rounded-lg border px-3 py-2">View week</button>
      </form>
      {period.weekly && <p className="w-full text-zinc-600">{period.start} to {addDays(period.end, -1)}</p>}
    </div>
  );
}

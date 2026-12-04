import { addDays } from "@/lib/timezone";
import type { reportPeriod } from "@/lib/trucking-production/period";
import { btn, card, input, label } from "@/lib/backoffice/ui";

export function PeriodFilter({ path, period, driver, order }: {
  path: string;
  period: ReturnType<typeof reportPeriod>;
  driver?: string;
  order?: "lowest";
}) {
  return (
    <div className={`${card} flex flex-wrap items-end gap-4 p-4 text-sm`}>
      <form action={path} className="flex flex-wrap items-end gap-2">
        {order && <input type="hidden" name="order" value={order} />}
        {driver && <input type="hidden" name="driver" value={driver} />}
        <label className={label}>Report month<input key={period.start} className={`${input} mt-1`} type="month" name="month" defaultValue={period.start.slice(0, 7)} required /></label>
        <button className={btn}>View month</button>
      </form>
      <form action={path} className="flex flex-wrap items-end gap-2">
        {order && <input type="hidden" name="order" value={order} />}
        {driver && <input type="hidden" name="driver" value={driver} />}
        <label className={label}>Date in report week<input key={period.start} className={`${input} mt-1`} type="date" name="week" defaultValue={period.start} required /></label>
        <button className={btn}>View week</button>
      </form>
      {period.weekly && <p className="w-full text-zinc-600">{period.start} to {addDays(period.end, -1)}</p>}
    </div>
  );
}

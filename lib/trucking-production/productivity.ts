import { mondayOf } from "./period";

export type DriverDay = {
  work_date: string;
  driver_key: string;
  driver: string;
  routes: string[];
  loads: number;
  goal: number;
  dispatches_met: number;
  dispatches_evaluated: number;
  needs_review: boolean;
};

export type ProductivityTotals = {
  loads: number;
  goal: number;
  dispatchesMet: number;
  dispatchesEvaluated: number;
  evaluated: number;
  met: number;
  review: number;
};

function accumulate(totals: ProductivityTotals, row: DriverDay) {
  if (row.needs_review) {
    totals.review += 1;
    return;
  }
  const loads = Number(row.loads);
  const goal = Number(row.goal);
  totals.loads += loads;
  totals.goal += goal;
  totals.dispatchesMet += Number(row.dispatches_met);
  totals.dispatchesEvaluated += Number(row.dispatches_evaluated);
  totals.evaluated += 1;
  totals.met += row.dispatches_evaluated > 0 && row.dispatches_met === row.dispatches_evaluated ? 1 : 0;
}

const emptyTotals = (): ProductivityTotals => ({
  loads: 0, goal: 0, dispatchesMet: 0, dispatchesEvaluated: 0, evaluated: 0, met: 0, review: 0,
});

export function summarizeProductivity(days: DriverDay[]) {
  const team = emptyTotals();
  const drivers = new Map<string, ProductivityTotals & { key: string; name: string }>();
  const weeks = new Map<string, ProductivityTotals>();

  for (const row of days) {
    const driver = drivers.get(row.driver_key) ?? { key: row.driver_key, name: row.driver, ...emptyTotals() };
    const weekStart = mondayOf(row.work_date);
    const week = weeks.get(weekStart) ?? emptyTotals();
    accumulate(team, row);
    accumulate(driver, row);
    accumulate(week, row);
    drivers.set(row.driver_key, driver);
    weeks.set(weekStart, week);
  }

  return { team, drivers: [...drivers.values()], weeks: [...weeks.entries()] };
}

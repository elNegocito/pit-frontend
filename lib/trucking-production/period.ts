import { addDays } from "@/lib/timezone";
import { validDate } from "./fields";

export function isSaturday(date: string) {
  return new Date(`${date}T00:00:00Z`).getUTCDay() === 6;
}

export function mondayOf(date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

export function reportPeriod(search: Record<string, string | string[] | undefined>, today: string) {
  if (validDate(search.week)) {
    const start = mondayOf(search.week);
    return { start, end: addDays(start, 7), weekly: true, query: `week=${start}` };
  }

  const month = typeof search.month === "string" && validDate(`${search.month}-01`) ? search.month : today.slice(0, 7);
  const start = `${month}-01`;
  return { start, end: `${addDays(start, 32).slice(0, 7)}-01`, weekly: false, query: `month=${month}` };
}

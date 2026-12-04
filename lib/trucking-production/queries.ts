import { createClient } from "@/lib/supabase/server";
import type { DriverDay } from "./productivity";

const pageSize = 400;

export async function loadDriverDays(start: string, end: string, driver?: string) {
  const db = await createClient();
  const rows: DriverDay[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const query = db.from("trucking_driver_productivity").select("*")
      .gte("work_date", start).lt("work_date", end).order("work_date").order("driver_key")
      .range(offset, offset + pageSize - 1);
    if (driver) query.eq("driver_key", driver);
    const { data, error } = await query.returns<DriverDay[]>();
    if (error) return null;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

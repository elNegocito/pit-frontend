"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { descriptions, dispatchRoutes, quantities, validDate } from "./fields";

import { todayInPit } from "@/lib/timezone";
import { isSaturday, mondayOf, reportPeriod } from "./period";

type Result = { error: string };
const path = "/trucking-production";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function number(form: FormData, key: string, places: number, max: number, fallback: number | null, signed = false) {
  const value = text(form, key);
  if (!value) return fallback;
  const pattern = places ? `^${signed ? "-?" : ""}\\d+(?:\\.\\d{1,${places}})?$` : "^\\d+$";
  if (!new RegExp(pattern).test(value) || Math.abs(Number(value)) > max) {
    throw new Error(`Invalid value for ${key.replaceAll("_", " ")}.`);
  }
  return Number(value);
}

function workdayUrl(form: FormData, date: string) {
  const period = form.get("period") === "week" ? `week=${mondayOf(date)}` : `month=${date.slice(0, 7)}`;
  return `${path}/workdays/${date}?${period}`;
}

export async function saveProductionCustomer(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = text(form, "id");
  const name = text(form, "name");
  if (!name || name.length > 120 || (id && !uuid.test(id))) return { error: "Enter a valid customer name." };
  try {
    const rate_per_ton = number(form, "rate_per_ton", 4, 99999, null);
    if (rate_per_ton === null) return { error: "Enter a price per ton." };
    const supabase = await createClient();
    const table = supabase.from("trucking_production_customers");
    const write = id ? table.update({ name, rate_per_ton }).eq("id", id) : table.insert({ name, rate_per_ton });
    const { data, error } = await write.select("id").single();
    if (error?.code === "23505") return { error: "A customer with that name already exists." };
    if (error || !data) return { error: "Could not save this customer." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save this customer." };
  }
  revalidatePath(path);
  revalidatePath(`${path}/customers`);
  const { query } = reportPeriod({ week: text(form, "week"), month: text(form, "month") }, todayInPit());
  redirect(`${path}/customers?${query}`);
}

export async function saveProductionDay(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const work_date = text(form, "work_date");
  if (!validDate(work_date)) return { error: "Choose a valid work date." };
  try {
    const payload = {
      work_date,
      revenue_goal: isSaturday(work_date) ? 0 : number(form, "revenue_goal", 2, 9999999999, 0),
      ashgrove_rate: number(form, "ashgrove_rate", 4, 99999, 0),
      gp_rate: number(form, "gp_rate", 4, 99999, 0),
      shale_rate: number(form, "shale_rate", 4, 99999, 0),
    };
    const supabase = await createClient();
    const { error, data } = await supabase.from("trucking_production_days").upsert(payload).select("work_date").single();
    if (error || !data) return { error: "Could not save the production day." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save the production day." };
  }
  revalidatePath(path);
  redirect(workdayUrl(form, work_date));
}

export async function saveProductionEntry(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = text(form, "id");
  const work_date = text(form, "work_date");
  if (!validDate(work_date) || (id && !uuid.test(id))) return { error: "Invalid production entry." };
  try {
    const supabase = await createClient();
    const table = supabase.from("trucking_production_entries");
    if (form.get("intent") === "delete") {
      if (!id) return { error: "Invalid production entry." };
      const { data, error } = await table.delete().eq("id", id).eq("work_date", work_date).select("id").single();
      if (error || !data) return { error: "Could not remove this entry." };
    } else {
      const labels = Object.fromEntries(descriptions.map(([key, label, max]) => {
        const value = text(form, key);
        if (value.length > max || (key === "truck" && !value)) throw new Error(`Check the ${label} field.`);
        return [key, value];
      }));
      const counts = Object.fromEntries(quantities.map(([key, , step]) =>
        [key, number(form, key, step === "1" ? 0 : 4, 9999999, 0)],
      ));
      const customerId = text(form, "production_customer_id");
      if (customerId && !uuid.test(customerId)) return { error: "Choose a valid production customer." };
      const route = text(form, "dispatch_route");
      if ((!route && !id) || (route && !Object.hasOwn(dispatchRoutes, route))) {
        return { error: "Choose the truck entry’s dispatch route." };
      }
      const dispatchLoads = number(form, "dispatch_loads", 0, 9999999, null);
      const scoredRoute = route && route !== "other";
      if (scoredRoute && (dispatchLoads === null || dispatchLoads > Number(counts.loads))) {
        return { error: "Enter dispatch loads between zero and the total loads." };
      }
      if (scoredRoute && !labels.driver) return { error: "Enter the driver assigned to this dispatch." };
      const payload = {
        dispatch_route: route || null,
        dispatch_loads: scoredRoute ? dispatchLoads : null,
        production_customer_id: customerId || null,
        ...labels, ...counts, work_date,
        adjustment: number(form, "adjustment", 6, 9999999, 0, true),
        gross_override: number(form, "gross_override", 6, 9999999, null, true),
        driver_pay: number(form, "driver_pay", 2, 9999999, null),
      };
      const write = id ? table.update(payload).eq("id", id).eq("work_date", work_date) : table.insert(payload);
      const { data, error } = await write.select("id").single();
      if (error || !data) return { error: "Could not save this entry. Check that the production day exists." };
    }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save the entry." };
  }
  revalidatePath(path);
  revalidatePath(`${path}/productivity`);
  redirect(workdayUrl(form, work_date));
}

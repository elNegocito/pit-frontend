"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { validDate } from "./fields";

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
    const supabase = await createClient();
    const parseRows = (key: string) => {
      const raw = text(form, key);
      const data = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(data)) throw new Error("Invalid workday rates or goals.");
      return data;
    };
    const { error } = await supabase.rpc("save_trucking_production_day", {
      p_work_date: work_date,
      p_revenue_goal: isSaturday(work_date) ? 0 : number(form, "revenue_goal", 2, 9999999999, 0),
      p_material_rates: parseRows("material_rates"),
      p_dispatch_goals: parseRows("dispatch_goals"),
    });
    if (error) return { error: "Could not save the production day." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save the production day." };
  }
  revalidatePath(path);
  redirect(workdayUrl(form, work_date));
}

export async function addMissingWorkdayCatalogDefaults(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const work_date = text(form, "work_date");
  if (!validDate(work_date)) return { error: "Choose a valid work date." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_trucking_workday_catalog_defaults", { p_work_date: work_date });
  if (error) return { error: "Could not add the missing catalog items to this workday." };
  revalidatePath(path);
  redirect(`${path}/workdays/${work_date}/settings?${text(form, "period") === "week" ? `week=${mondayOf(work_date)}` : `month=${work_date.slice(0, 7)}`}`);
}

export async function saveProductionMaterial(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = text(form, "id");
  const name = text(form, "name");
  if (!name || name.length > 120 || (id && !uuid.test(id))) return { error: "Enter a valid material name." };
  try {
    const rate = number(form, "default_rate_per_ton", 4, 99999, null);
    if (rate === null) return { error: "Enter a default price per ton." };
    const supabase = await createClient();
    const table = supabase.from("trucking_production_materials");
    const write = id ? table.update({ name, default_rate_per_ton: rate }).eq("id", id)
      : table.insert({ name, default_rate_per_ton: rate });
    const { error } = await write.select("id").single();
    if (error?.code === "23505") return { error: "A material with that name already exists." };
    if (error) return { error: "Could not save this material." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save this material." };
  }
  revalidatePath(path);
  revalidatePath(`${path}/materials`);
  redirect(`${path}/materials`);
}

export async function saveProductionDispatch(_: Result, form: FormData): Promise<Result> {
  await requireAdmin();
  const id = text(form, "id");
  const name = text(form, "name");
  if (!name || name.length > 120 || (id && !uuid.test(id))) return { error: "Enter a valid dispatch name." };
  try {
    const goal = number(form, "default_load_goal", 0, 9999999, null);
    if (goal === null) return { error: "Enter a default daily load goal." };
    const supabase = await createClient();
    const table = supabase.from("trucking_production_dispatches");
    const write = id ? table.update({ name, default_load_goal: goal }).eq("id", id)
      : table.insert({ name, default_load_goal: goal });
    const { error } = await write.select("id").single();
    if (error?.code === "23505") return { error: "A dispatch with that name already exists." };
    if (error) return { error: "Could not save this dispatch." };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save this dispatch." };
  }
  revalidatePath(path);
  revalidatePath(`${path}/dispatches`);
  redirect(`${path}/dispatches`);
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
      const json = (key: string): unknown[] => {
        const raw = text(form, key);
        const value = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(value)) throw new Error(`Invalid ${key.replaceAll("_", " ")}.`);
        return value;
      };
      const loads = number(form, "loads", 0, 9999999, 0)!;
      const truck = text(form, "truck");
      if (!truck || truck.length > 80) throw new Error("Check the Truck # field.");
      const payload = {
        truck,
        equipment: text(form, "equipment").slice(0, 80),
        driver: text(form, "driver").slice(0, 120),
        excavation: text(form, "excavation").slice(0, 120),
        work_notes: text(form, "work_notes").slice(0, 250),
        loads,
        adjustment: number(form, "adjustment", 6, 9999999, 0, true),
        gross_override: number(form, "gross_override", 6, 9999999, null, true),
        driver_pay: number(form, "driver_pay", 2, 9999999, null),
      };
      const { data, error } = await supabase.rpc("save_trucking_production_entry", {
        p_work_date: work_date,
        p_id: id || null,
        p_entry: payload,
        p_materials: json("materials"),
        p_dispatches: json("dispatches"),
        p_customers: json("customers"),
      });
      if (error || !data) return { error: error?.message ?? "Could not save this entry. Check that the production day exists." };
    }
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not save the entry." };
  }
  revalidatePath(path);
  revalidatePath(`${path}/productivity`);
  redirect(workdayUrl(form, work_date));
}

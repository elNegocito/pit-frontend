export type ProductionCustomer = { id: string; name: string; rate_per_ton: number };

export type ProductionMaterial = {
  id: string;
  name: string;
  default_rate_per_ton: number;
  active: boolean;
};

export type ProductionDispatch = {
  id: string;
  name: string;
  default_load_goal: number;
  active: boolean;
};

export type WorkdayMaterial = ProductionMaterial & { material_id: string; rate_per_ton: number };
export type WorkdayDispatch = ProductionDispatch & { dispatch_id: string; load_goal: number };
export type EntryMaterial = { material_id: string; tons: number };
export type EntryDispatch = { dispatch_id: string; loads: number };
export type EntryCustomer = {
  customer_id: string;
  tons: number;
  loads: number;
  rate_per_ton: number;
};

export type ProductionEntry = {
  id: string;
  work_date: string;
  truck: string;
  equipment: string;
  driver: string;
  loads: number;
  work_notes: string;
  excavation: string;
  adjustment: number;
  gross_override: number | null;
  driver_pay: number | null;
  gross: number;
  load_goal: number;
  // Legacy columns remain available during the compatibility period.
  ashgrove_tons: number;
  alumina_tons: number;
  silica_tons: number;
  gp_tons: number;
  other_material: string;
  other_quantity: number;
  customer_tons: number;
  customer_loads: number;
  production_customer_id: string | null;
  customer_rate_per_ton: number | null;
  dispatch_route: string | null;
  dispatch_loads: number | null;
};

export type ProductionDay = {
  work_date: string;
  revenue_goal: number;
  ashgrove_rate: number;
  gp_rate: number;
  shale_rate: number;
  gross: number;
  loads: number;
  target_rows: number;
  met_rows: number;
  missing_loads: number;
};

export function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-8]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

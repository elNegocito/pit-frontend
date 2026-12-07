"use client";

import { startTransition, useActionState, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  addMissingWorkdayCatalogDefaults, saveProductionCustomer, saveProductionDay,
  saveProductionDispatch, saveProductionEntry, saveProductionMaterial,
} from "@/lib/trucking-production/actions";
import {
  type EntryCustomer, type EntryDispatch, type EntryMaterial, type ProductionCustomer,
  type ProductionDay, type ProductionDispatch, type ProductionEntry, type ProductionMaterial,
  type WorkdayDispatch, type WorkdayMaterial,
} from "@/lib/trucking-production/fields";
import { isSaturday } from "@/lib/trucking-production/period";
import { btn, btnDanger, btnPrimary, card, input as field } from "@/lib/backoffice/ui";

const input = `${field} mt-1`;

function submit(event: FormEvent<HTMLFormElement>, action: (data: FormData) => void) {
  event.preventDefault();
  const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
  startTransition(() => action(data));
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset className="grid gap-3 rounded-lg border border-rule px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3"><legend className="px-2 font-semibold text-pine-950">{title}</legend>{children}</fieldset>;
}

export function DayForm({ date, day, weekly, materials, dispatches, missingMaterials = 0, missingDispatches = 0 }: {
  date: string; day?: ProductionDay; weekly: boolean; materials: WorkdayMaterial[]; dispatches: WorkdayDispatch[];
  missingMaterials?: number; missingDispatches?: number;
}) {
  const [state, action, pending] = useActionState(saveProductionDay, { error: "" });
  const [rates, setRates] = useState(materials.map(({ material_id, rate_per_ton }) => ({ material_id, rate_per_ton: String(rate_per_ton) })));
  const [goals, setGoals] = useState(dispatches.map(({ dispatch_id, load_goal }) => ({ dispatch_id, load_goal: String(load_goal) })));
  const missingTotal = missingMaterials + missingDispatches;
  const defaultsAction = useActionState(addMissingWorkdayCatalogDefaults, { error: "" });
  return (
    <div className="space-y-3">
      {!!missingTotal && day && <form action={defaultsAction[1]} onSubmit={(event) => submit(event, defaultsAction[1])} className={`${card} flex flex-wrap items-center justify-between gap-3 p-4 text-sm`}>
        <input type="hidden" name="work_date" value={date} /><input type="hidden" name="period" value={weekly ? "week" : "month"} />
        <p>This workday is missing {missingMaterials} material(s) and {missingDispatches} dispatch(es) from the catalog. Add them using their default prices and goals?</p>
        <button className={btn} disabled={defaultsAction[2]}>{defaultsAction[2] ? "Adding…" : "Add missing defaults"}</button>
        {defaultsAction[0].error && <p role="alert" className="w-full text-red-700">{defaultsAction[0].error}</p>}
      </form>}
      <form action={action} onSubmit={(event) => submit(event, action)} className={`${card} space-y-4 p-4 text-sm`}>
        <input type="hidden" name="period" value={weekly ? "week" : "month"} />
        <input type="hidden" name="material_rates" value={JSON.stringify(rates.map((row) => ({ ...row, rate_per_ton: Number(row.rate_per_ton) })))} />
        <input type="hidden" name="dispatch_goals" value={JSON.stringify(goals.map((row) => ({ ...row, load_goal: Number(row.load_goal) })))} />
        <input type="hidden" name="work_date" value={date} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label>Work date<input className={input} type="date" name="work_date_display" value={date} readOnly /></label>
          <label>Revenue goal ($)<input className={input} type="number" name="revenue_goal" min="0" step=".01" defaultValue={isSaturday(date) ? 0 : day?.revenue_goal ?? 22702} readOnly={isSaturday(date)} required /></label>
        </div>
        <Section title="Materials and price per ton">
          {materials.map((material) => <label key={material.material_id}>{material.name} ($/ton)<input className={input} type="number" min="0" step=".0001" value={rates.find((row) => row.material_id === material.material_id)?.rate_per_ton ?? "0"} onChange={(event) => setRates((current) => current.map((row) => row.material_id === material.material_id ? { ...row, rate_per_ton: event.target.value } : row))} required /></label>)}
          {!materials.length && <p className="text-zinc-600">No active materials in the catalog.</p>}
        </Section>
        <Section title="Dispatch goals">
          {dispatches.map((dispatch) => <label key={dispatch.dispatch_id}>{dispatch.name} (loads/day)<input className={input} type="number" min="0" step="1" value={goals.find((row) => row.dispatch_id === dispatch.dispatch_id)?.load_goal ?? "0"} onChange={(event) => setGoals((current) => current.map((row) => row.dispatch_id === dispatch.dispatch_id ? { ...row, load_goal: event.target.value } : row))} required /></label>)}
          {!dispatches.length && <p className="text-zinc-600">No active dispatches in the catalog.</p>}
        </Section>
        <p className="text-zinc-600">Catalog defaults are copied to new workdays. Existing workdays keep their saved prices and goals. Saturday has no revenue goal.</p>
        {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
        <button className={btnPrimary} disabled={pending}>{day ? "Save rates and goals" : "Create production day"}</button>
      </form>
    </div>
  );
}

export function CustomerForm({ customer, period }: { customer?: ProductionCustomer; period: { weekly: boolean; start: string; query: string } }) {
  const [state, action, pending] = useActionState(saveProductionCustomer, { error: "" });
  return <form action={action} onSubmit={(event) => submit(event, action)} className="mt-3 flex flex-wrap items-end gap-3 text-sm">
    <input type="hidden" name={period.weekly ? "week" : "month"} value={period.weekly ? period.start : period.start.slice(0, 7)} />
    {customer && <input type="hidden" name="id" value={customer.id} />}
    <label>Customer name<input className={input} name="name" maxLength={120} defaultValue={customer?.name} required /></label>
    <label>Price per ton ($)<input className={input} name="rate_per_ton" type="number" min="0" max="99999" step=".0001" defaultValue={customer?.rate_per_ton} required /></label>
    <button className={btnPrimary} disabled={pending}>{customer ? "Save customer" : "Add customer"}</button>
    {state.error && <p role="alert" className="w-full text-red-700">{state.error}</p>}
  </form>;
}

export function MaterialForm({ material }: { material?: ProductionMaterial }) {
  const [state, action, pending] = useActionState(saveProductionMaterial, { error: "" });
  return <form action={action} onSubmit={(event) => submit(event, action)} className="mt-3 flex flex-wrap items-end gap-3 text-sm">
    {material && <input type="hidden" name="id" value={material.id} />}
    <label>Material name<input className={input} name="name" maxLength={120} defaultValue={material?.name} required /></label>
    <label>Default price per ton ($)<input className={input} name="default_rate_per_ton" type="number" min="0" max="99999" step=".0001" defaultValue={material?.default_rate_per_ton ?? 0} required /></label>
    <button className={btnPrimary} disabled={pending}>{material ? "Save material" : "Add material"}</button>
    {state.error && <p role="alert" className="w-full text-red-700">{state.error}</p>}
  </form>;
}

export function DispatchForm({ dispatch }: { dispatch?: ProductionDispatch }) {
  const [state, action, pending] = useActionState(saveProductionDispatch, { error: "" });
  return <form action={action} onSubmit={(event) => submit(event, action)} className="mt-3 flex flex-wrap items-end gap-3 text-sm">
    {dispatch && <input type="hidden" name="id" value={dispatch.id} />}
    <label>Dispatch name<input className={input} name="name" maxLength={120} defaultValue={dispatch?.name} required /></label>
    <label>Default daily load goal<input className={input} name="default_load_goal" type="number" min="0" step="1" defaultValue={dispatch?.default_load_goal ?? 0} required /></label>
    <button className={btnPrimary} disabled={pending}>{dispatch ? "Save dispatch" : "Add dispatch"}</button>
    {state.error && <p role="alert" className="w-full text-red-700">{state.error}</p>}
  </form>;
}

type MaterialRow = EntryMaterial & { key: number };
type DispatchRow = EntryDispatch & { key: number };
type CustomerRow = EntryCustomer & { key: number };

export function EntryForm({ date, entry, weekly, customers, materials, dispatches, suggestions, entryMaterials = [], entryDispatches = [], entryCustomers = [] }: {
  date: string; entry?: ProductionEntry; weekly: boolean; customers: ProductionCustomer[];
  materials: WorkdayMaterial[]; dispatches: WorkdayDispatch[]; suggestions: Record<string, string[]>;
  entryMaterials?: EntryMaterial[]; entryDispatches?: EntryDispatch[]; entryCustomers?: EntryCustomer[];
}) {
  const [state, action, pending] = useActionState(saveProductionEntry, { error: "" });
  const [materialRows, setMaterialRows] = useState<MaterialRow[]>(entryMaterials.map((row, key) => ({ ...row, key })));
  const [dispatchRows, setDispatchRows] = useState<DispatchRow[]>(entryDispatches.map((row, key) => ({ ...row, key })));
  const [customerRows, setCustomerRows] = useState<CustomerRow[]>(entryCustomers.map((row, key) => ({ ...row, key })));
  const [nextKey, setNextKey] = useState(Math.max(entryMaterials.length, entryDispatches.length, entryCustomers.length));
  const [totalLoads, setTotalLoads] = useState(String(entry?.loads ?? 0));
  const [adjustment, setAdjustment] = useState(String(entry?.adjustment ?? 0));
  const [override, setOverride] = useState(entry?.gross_override == null ? "" : String(entry.gross_override));
  const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  const calculatedGross = useMemo(() => {
    const materialRates = new Map(materials.map((row) => [row.material_id, Number(row.rate_per_ton)]));
    const customerRates = new Map(customers.map((row) => [row.id, Number(row.rate_per_ton)]));
    const materialsGross = materialRows.reduce((sum, row) => sum + (Number(row.tons) || 0) * (materialRates.get(row.material_id) ?? 0), 0);
    const customersGross = customerRows.reduce((sum, row) => sum + (Number(row.tons) || 0) * (row.customer_id ? (entryCustomers.find((saved) => saved.customer_id === row.customer_id)?.rate_per_ton ?? customerRates.get(row.customer_id) ?? 0) : 0), 0);
    return materialsGross + customersGross + (Number(adjustment) || 0);
  }, [materialRows, customerRows, adjustment, entryCustomers, customers, materials]);
  const displayedGross = override === "" ? calculatedGross : Number(override) || 0;
  const hasScoredDispatch = dispatchRows.some((row) => (dispatches.find((dispatch) => dispatch.dispatch_id === row.dispatch_id)?.load_goal ?? 0) > 0);
  const canAddMaterial = materials.some((item) => !materialRows.some((row) => row.material_id === item.material_id));
  const canAddDispatch = dispatches.some((item) => !dispatchRows.some((row) => row.dispatch_id === item.dispatch_id));
  const canAddCustomer = customers.some((item) => !customerRows.some((row) => row.customer_id === item.id));
  const addRow = (kind: "material" | "dispatch" | "customer") => {
    const key = nextKey;
    setNextKey((value) => value + 1);
    if (kind === "material") setMaterialRows((rows) => [...rows, { key, material_id: "", tons: 0 }]);
    if (kind === "dispatch") setDispatchRows((rows) => [...rows, { key, dispatch_id: "", loads: 0 }]);
    if (kind === "customer") setCustomerRows((rows) => [...rows, { key, customer_id: "", tons: 0, loads: 0, rate_per_ton: 0 }]);
  };
  const filteredMaterials = (current: MaterialRow) => materials.filter((item) => item.material_id === current.material_id || !materialRows.some((row) => row.key !== current.key && row.material_id === item.material_id));
  const filteredDispatches = (current: DispatchRow) => dispatches.filter((item) => item.dispatch_id === current.dispatch_id || !dispatchRows.some((row) => row.key !== current.key && row.dispatch_id === item.dispatch_id));
  const filteredCustomers = (current: CustomerRow) => customers.filter((item) => item.id === current.customer_id || !customerRows.some((row) => row.key !== current.key && row.customer_id === item.id));
  return (
    <form action={action} onSubmit={(event) => submit(event, action)} className="mt-3 space-y-3 text-sm">
      <input type="hidden" name="work_date" value={date} /><input type="hidden" name="period" value={weekly ? "week" : "month"} />
      {entry && <input type="hidden" name="id" value={entry.id} />}
      <input type="hidden" name="materials" value={JSON.stringify(materialRows.filter((row) => row.material_id).map(({ material_id, tons }) => ({ material_id, tons: Number(tons) || 0 })))} />
      <input type="hidden" name="dispatches" value={JSON.stringify(dispatchRows.filter((row) => row.dispatch_id).map(({ dispatch_id, loads }) => ({ dispatch_id, loads: Number(loads) || 0 })))} />
      <input type="hidden" name="customers" value={JSON.stringify(customerRows.filter((row) => row.customer_id).map(({ customer_id, tons, loads }) => ({ customer_id, tons: Number(tons) || 0, loads: Number(loads) || 0 })))} />
      <Section title="Truck and driver">
        <label>Truck #<input className={input} name="truck" list="trucking-trucks" maxLength={80} defaultValue={entry?.truck} required /></label>
        <label>Equipment<input className={input} name="equipment" list="trucking-equipment" maxLength={80} defaultValue={entry?.equipment} /></label>
        <label>Driver<input className={input} name="driver" list="trucking-drivers" maxLength={120} defaultValue={entry?.driver} required={hasScoredDispatch} /></label>
        <label>Excavation<input className={input} name="excavation" list="trucking-excavation" maxLength={120} defaultValue={entry?.excavation} /></label>
        <label className="sm:col-span-2">Work notes<input className={input} name="work_notes" maxLength={250} placeholder="e.g. 8HR" defaultValue={entry?.work_notes} /></label>
        <datalist id="trucking-trucks">{suggestions.truck?.map((value) => <option key={value} value={value} />)}</datalist>
        <datalist id="trucking-equipment">{suggestions.equipment?.map((value) => <option key={value} value={value} />)}</datalist>
        <datalist id="trucking-drivers">{suggestions.driver?.map((value) => <option key={value} value={value} />)}</datalist>
        <datalist id="trucking-excavation">{suggestions.excavation?.map((value) => <option key={value} value={value} />)}</datalist>
      </Section>
      <Section title="Loads">
        <label>Total loads<input className={input} name="loads" type="number" min="0" step="1" value={totalLoads} onChange={(event) => setTotalLoads(event.target.value)} required /></label>
        <p className="self-end pb-2 text-zinc-600">The sum of dispatch loads cannot exceed total loads.</p>
      </Section>
      <Section title="Materials">
        {materialRows.map((row) => <div key={row.key} className="flex items-end gap-2">
          <label className="min-w-0 flex-1">Material<select className={input} value={row.material_id} onChange={(event) => setMaterialRows((rows) => rows.map((item) => item.key === row.key ? { ...item, material_id: event.target.value } : item))} required>
            <option value="">Select material</option>{filteredMaterials(row).map((item) => <option key={item.material_id} value={item.material_id}>{item.name} · ${item.rate_per_ton}/ton</option>)}
          </select></label>
          <label>Tons<input className={input} type="number" min="0" step=".0001" value={row.tons} onChange={(event) => setMaterialRows((rows) => rows.map((item) => item.key === row.key ? { ...item, tons: Number(event.target.value) } : item))} /></label>
          <button className={btnDanger} type="button" onClick={() => setMaterialRows((rows) => rows.filter((item) => item.key !== row.key))} aria-label="Remove material">−</button>
        </div>)}
        <button className={btn} type="button" disabled={!canAddMaterial} onClick={() => addRow("material")}>+ Add material</button>
      </Section>
      <Section title="Dispatches">
        {dispatchRows.map((row) => <div key={row.key} className="flex items-end gap-2">
          <label className="min-w-0 flex-1">Dispatch<select className={input} value={row.dispatch_id} onChange={(event) => setDispatchRows((rows) => rows.map((item) => item.key === row.key ? { ...item, dispatch_id: event.target.value } : item))} required>
            <option value="">Select dispatch</option>{filteredDispatches(row).map((item) => <option key={item.dispatch_id} value={item.dispatch_id}>{item.name} · goal {item.load_goal}</option>)}
          </select></label>
          <label>Loads<input className={input} type="number" min="0" step="1" max={Number(totalLoads) || 0} value={row.loads} onChange={(event) => setDispatchRows((rows) => rows.map((item) => item.key === row.key ? { ...item, loads: Number(event.target.value) } : item))} /></label>
          <button className={btnDanger} type="button" onClick={() => setDispatchRows((rows) => rows.filter((item) => item.key !== row.key))} aria-label="Remove dispatch">−</button>
        </div>)}
        <button className={btn} type="button" disabled={!canAddDispatch} onClick={() => addRow("dispatch")}>+ Add dispatch</button>
      </Section>
      <Section title="Customers">
        {customerRows.map((row) => <div key={row.key} className="grid items-end gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
          <label>Customer<select className={input} value={row.customer_id} onChange={(event) => setCustomerRows((rows) => rows.map((item) => item.key === row.key ? { ...item, customer_id: event.target.value } : item))} required>
            <option value="">Select customer</option>{filteredCustomers(row).map((item) => <option key={item.id} value={item.id}>{item.name} · ${item.rate_per_ton}/ton</option>)}
          </select>{row.customer_id && <span className="mt-1 block text-xs text-zinc-600">Rate used: ${entryCustomers.find((saved) => saved.customer_id === row.customer_id)?.rate_per_ton ?? customers.find((customer) => customer.id === row.customer_id)?.rate_per_ton ?? 0}/ton</span>}</label>
          <label>Tons<input className={input} type="number" min="0" step=".0001" value={row.tons} onChange={(event) => setCustomerRows((rows) => rows.map((item) => item.key === row.key ? { ...item, tons: Number(event.target.value) } : item))} /></label>
          <label>Loads<input className={input} type="number" min="0" step="1" value={row.loads} onChange={(event) => setCustomerRows((rows) => rows.map((item) => item.key === row.key ? { ...item, loads: Number(event.target.value) } : item))} /></label>
          <button className={btnDanger} type="button" onClick={() => setCustomerRows((rows) => rows.filter((item) => item.key !== row.key))} aria-label="Remove customer">−</button>
        </div>)}
        <button className={btn} type="button" disabled={!canAddCustomer} onClick={() => addRow("customer")}>+ Add customer</button>
      </Section>
      <Section title="Billing and pay">
        <label>Gross adjustment ($)<input className={input} name="adjustment" type="number" step=".000001" value={adjustment} onChange={(event) => setAdjustment(event.target.value)} /></label>
        <label>Gross override ($)<input className={input} name="gross_override" type="number" step=".000001" value={override} onChange={(event) => setOverride(event.target.value)} placeholder="Use calculated gross" /></label>
        <label>Driver pay ($)<input className={input} name="driver_pay" type="number" min="0" step=".01" defaultValue={entry?.driver_pay ?? ""} /></label>
        <div className="sm:col-span-2 lg:col-span-3 rounded-md bg-pine-50 p-3"><span className="font-semibold">Live gross preview: {currency.format(displayedGross)}</span>{override !== "" && <span className="ml-2 text-zinc-600">Gross override replaces the calculated amount ({currency.format(calculatedGross)}).</span>}</div>
      </Section>
      {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
      <div className="flex gap-3"><button className={btnPrimary} disabled={pending}>{entry ? "Save entry" : "Add entry"}</button>
        {entry && <button className={btnDanger} name="intent" value="delete" formNoValidate disabled={pending} onClick={(event) => { if (!window.confirm(`Remove the entry for truck ${entry.truck}?`)) event.preventDefault(); }}>Remove</button>}
      </div>
    </form>
  );
}

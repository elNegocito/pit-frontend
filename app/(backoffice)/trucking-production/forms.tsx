"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import { saveProductionCustomer, saveProductionDay, saveProductionEntry } from "@/lib/trucking-production/actions";
import { descriptions, dispatchRoutes, quantities, type ProductionCustomer, type ProductionDay, type ProductionEntry } from "@/lib/trucking-production/fields";

import { isSaturday, type reportPeriod } from "@/lib/trucking-production/period";
import { btnDanger, btnPrimary, card, input as field } from "@/lib/backoffice/ui";

const input = `${field} mt-1`;

function submit(event: FormEvent<HTMLFormElement>, action: (data: FormData) => void) {
  event.preventDefault();
  const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
  startTransition(() => action(data));
}

export function DayForm({ date, day, weekly }: { date: string; day?: ProductionDay; weekly: boolean }) {
  const [state, action, pending] = useActionState(saveProductionDay, { error: "" });
  return (
    <form action={action} onSubmit={(event) => submit(event, action)} className={`${card} space-y-3 p-4 text-sm`}>
      <input type="hidden" name="period" value={weekly ? "week" : "month"} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label>Work date<input className={input} type="date" name="work_date" defaultValue={date} readOnly required /></label>
        <label>Revenue goal ($)<input className={input} type="number" name="revenue_goal" min="0" step=".01" defaultValue={isSaturday(date) ? 0 : day?.revenue_goal ?? 22702} readOnly={isSaturday(date)} required /></label>
        <label>Ashgrove ($/ton)<input className={input} type="number" name="ashgrove_rate" min="0" step=".0001" defaultValue={day?.ashgrove_rate ?? 10.5} required /></label>
        <label>GP/ASG R.M. ($/ton)<input className={input} type="number" name="gp_rate" min="0" step=".0001" defaultValue={day?.gp_rate ?? 12} required /></label>
        <label>Alumina / Silica ($/ton)<input className={input} type="number" name="shale_rate" min="0" step=".0001" defaultValue={day?.shale_rate ?? 5.95} required /></label>
      </div>
      <p className="text-zinc-600">Defaults follow the workbook. Changing rates does not change entries with a gross override.</p>
      {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
      <button className={btnPrimary} disabled={pending}>{day ? "Save rates and goal" : "Create production day"}</button>
    </form>
  );
}

export function CustomerForm({ customer, period }: { customer?: ProductionCustomer; period: ReturnType<typeof reportPeriod> }) {
  const [state, action, pending] = useActionState(saveProductionCustomer, { error: "" });
  return (
    <form action={action} onSubmit={(event) => submit(event, action)} className="mt-3 flex flex-wrap items-end gap-3 text-sm">
      <input type="hidden" name={period.weekly ? "week" : "month"} value={period.weekly ? period.start : period.start.slice(0, 7)} />
      {customer && <input type="hidden" name="id" value={customer.id} />}
      <label>Customer name<input className={input} name="name" maxLength={120} defaultValue={customer?.name} required /></label>
      <label>Price per ton ($)<input className={input} name="rate_per_ton" type="number" min="0" max="99999" step=".0001" defaultValue={customer?.rate_per_ton} required /></label>
      <button className={btnPrimary} disabled={pending}>{customer ? "Save customer" : "Add customer"}</button>
      {state.error && <p role="alert" className="w-full text-red-700">{state.error}</p>}
    </form>
  );
}

function EntrySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-3 rounded-lg border border-rule px-4 pb-4 sm:grid-cols-2 lg:grid-cols-3">
      <legend className="px-2 font-semibold text-pine-950">{title}</legend>
      {children}
    </fieldset>
  );
}

export function EntryForm({ date, entry, weekly, customers }: {
  date: string;
  entry?: ProductionEntry;
  weekly: boolean;
  customers: ProductionCustomer[];
}) {
  const [state, action, pending] = useActionState(saveProductionEntry, { error: "" });
  const [route, setRoute] = useState(entry?.dispatch_route ?? "");
  const scoredRoute = route !== "" && route !== "other";
  return (
    <form action={action} onSubmit={(event) => submit(event, action)} className="mt-3 space-y-3 text-sm">
      <input type="hidden" name="work_date" value={date} />
      <input type="hidden" name="period" value={weekly ? "week" : "month"} />
      {entry && <input type="hidden" name="id" value={entry.id} />}
      <EntrySection title="Truck and driver">
        {descriptions.slice(0, 4).map(([name, label, max]) => (
          <label key={name}>{label}<input className={input} name={name} maxLength={max} defaultValue={entry?.[name]} required={name === "truck" || (name === "driver" && scoredRoute)} /></label>
        ))}
      </EntrySection>
      <EntrySection title="Dispatch and loads">
        <label>Total loads<input className={input} name="loads" type="number" min="0" step="1" defaultValue={entry?.loads} placeholder="0" /></label>
        <label>Dispatch route
          <select className={input} name="dispatch_route" value={route} onChange={(event) => setRoute(event.target.value)} required={!entry}>
            <option value="">{entry ? "Infer from historical tonnage" : "Select dispatch route"}</option>
            {Object.entries(dispatchRoutes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {scoredRoute && (
          <label>Loads for this dispatch
            <input className={input} name="dispatch_loads" type="number" min="0" step="1" defaultValue={entry?.dispatch_loads ?? ""} required />
          </label>
        )}
      </EntrySection>
      <EntrySection title="Material tonnage">
        {quantities.slice(1, 6).map(([name, label, step]) => (
          <label key={name}>{label}<input className={input} name={name} type="number" min="0" step={step} defaultValue={entry?.[name]} placeholder="0" /></label>
        ))}
        {descriptions.slice(4).map(([name, label, max]) => (
          <label key={name}>{label}<input className={input} name={name} maxLength={max} defaultValue={entry?.[name]} /></label>
        ))}
      </EntrySection>
      <EntrySection title="Customer work">
        <label>Production customer
          <select className={input} name="production_customer_id" defaultValue={entry?.production_customer_id ?? ""}>
            <option value="">None</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>{customer.name} · ${customer.rate_per_ton}/ton</option>
            ))}
          </select>
          {entry?.customer_rate_per_ton != null && <span className="text-xs text-zinc-600">Saved rate: ${entry.customer_rate_per_ton}/ton</span>}
        </label>
        {quantities.slice(6).map(([name, label, step]) => (
          <label key={name}>{label}<input className={input} name={name} type="number" min="0" step={step} defaultValue={entry?.[name]} placeholder="0" /></label>
        ))}
      </EntrySection>
      <EntrySection title="Billing and pay">
        <label>Gross adjustment ($)<input className={input} name="adjustment" type="number" step=".000001" defaultValue={entry?.adjustment} placeholder="0" /></label>
        <label>Gross override ($)<input className={input} name="gross_override" type="number" step=".000001" defaultValue={entry?.gross_override ?? ""} placeholder="Use calculated gross" /></label>
        <label>Driver pay ($)<input className={input} name="driver_pay" type="number" min="0" step=".01" defaultValue={entry?.driver_pay ?? ""} /></label>
      </EntrySection>
      <p className="text-zinc-600">Use the adjustment for other charges or credits. A gross override replaces the full calculation.</p>
      {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
      <div className="flex gap-3">
        <button className={btnPrimary} disabled={pending}>{entry ? "Save entry" : "Add entry"}</button>
        {entry && (
          <button className={btnDanger} name="intent" value="delete" formNoValidate disabled={pending}
            onClick={(event) => { if (!window.confirm(`Remove the entry for truck ${entry.truck}?`)) event.preventDefault(); }}>
            Remove
          </button>
        )}
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import { qty } from "@/lib/ctal/compute";
import { LOG_COLUMNS } from "@/lib/ctal/log";
import type { Load } from "@/lib/ctal/types";
import { btn, input, td, th } from "@/lib/ctal/ui";
import { fold } from "./Combobox";

export function ReadOnlyLog({ loads, focusTicket }: { loads: Load[]; focusTicket?: string }) {
  const [query, setQuery] = useState(focusTicket ?? "");
  const [customer, setCustomer] = useState("");
  const customers = [...new Map(loads.map((load) => [load.customer_id, load.customer_name]))]
    .sort((a, b) => a[1].localeCompare(b[1]));
  const term = fold(query.trim());
  const rows = loads.map((load, index) => ({ load, index })).filter(({ load }) =>
    (!customer || load.customer_id === customer) && (!term || fold(`${load.carrier_name} ${load.customer_name} ${load.ticket} ${load.truck} ${load.driver}`).includes(term)),
  );

  const tons = rows.reduce((sum, { load }) => sum + (load.unit === "TON" ? load.quantity : 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Find in this week"
          placeholder="Find a carrier, ticket, driver…"
          className={`${input} max-w-xs`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <label className="flex items-center gap-2 text-sm font-medium text-zinc-700">
          Customer
          <select className={input} value={customer} onChange={(e) => setCustomer(e.target.value)}>
            <option value="">All customers</option>
            {customers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        {(query || customer) && <button type="button" className={btn} onClick={() => { setQuery(""); setCustomer(""); }}>Show all rows</button>}
        <p role="status" className="text-sm text-zinc-600">{rows.length} of {loads.length} loads · {qty(tons)} tons</p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-rule bg-white">
        <table className="w-full border-collapse">
          <thead className="bg-pine-50">
            <tr>
              {LOG_COLUMNS.map((col) => <th key={col.label} scope="col" className={`${th} ${col.numeric ? "text-right" : ""}`}>{col.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ load, index }) => (
              <tr key={load.id} className="border-t border-rule">
                {LOG_COLUMNS.map((col) => <td key={col.label} className={`${td} ${col.numeric ? "text-right tabular-nums" : ""}`}>{col.value(load, index)}</td>)}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={LOG_COLUMNS.length} className="px-4 py-10 text-center text-sm text-zinc-600">
                {loads.length ? "No rows match your search." : "No loads logged for this week."}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { btn, btnPrimary, input, label } from "@/lib/backoffice/ui";
import { createClient } from "@/lib/supabase/client";

export const categories = {
  delivery: "Material + Delivery Contractor",
  haul: "Haul Only",
  general: "General",
};
export type Category = keyof typeof categories;
export type Kind = Category | "direct";
export type Job = {
  id: string;
  revision: number;
  kind: Kind;
  work_date: string;
  quote_date: string | null;
  customer: string;
  status: string;
  details: Record<string, string>;
};
export type Draft = { job?: Job; source?: Job; kind: Kind };

export function JobForm({
  draft,
  day,
  today,
  editable,
  close,
  saved,
}: {
  draft: Draft;
  day: string;
  today: string;
  editable: boolean;
  close: () => void;
  saved: (day: string) => void;
}) {
  const { job, kind } = draft;
  const quote = kind !== "direct",
    haul = kind === "haul";
  const initial = job ?? draft.source;
  const [recent, setRecent] = useState<Job[]>([]);
  useEffect(() => {
    if (!editable) return;
    void createClient()
      .from("dispatch_jobs")
      .select("customer,details")
      .order("created_at", { ascending: false })
      .limit(300)
      .then(({ data }) => setRecent((data ?? []) as Job[]));
  }, [editable]);
  function options(key: string) {
    const defaults =
      key === "unit" ? ["Ton", "CY/Load", "Load", "CY", "Hour"] : [];
    const values = recent.map((r) =>
      key === "customer" ? r.customer : r.details[key],
    );
    return (
      <datalist id={"list-" + key}>
        {[...new Set([...values, ...defaults])].filter(Boolean).map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
    );
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const groups: Record<string, Record<string, string>> = {
    Order: {
      po: quote ? "PO #" : "ASG/CTAL PO #",
      customerPo: "Customer PO #",
      orderedBy: "Ordered by",
      project: "Project name",
      contact: "Site contact",
      ...(quote ? { quotedBy: "Quote by" } : {}),
    } as Record<string, string>,
    "Route & loads": {
      material: "Material",
      unit: "Unit",
      pickup: haul
        ? "Project address (pickup)"
        : quote
          ? "Plant / pit (pickup)"
          : "Pick up location",
      delivery: haul
        ? "Dump site"
        : quote
          ? "Project address (delivery)"
          : "Delivery location",
      quantity: haul ? "Est CY" : "Est qty",
      loads: "Loads ordered",
      carrier: "Carrier / driver",
      trucks: "Truck numbers",
    },
    "Rates ($)": {
      broker: haul ? "Broker bill" : "Broker budget",
      pay: "Carrier pay",
      ...(haul
        ? { fee: "Dump fee" }
        : { cost: "Material cost", bill: "Material bill" }),
      fsc: "FSC",
      total: "Customer bill",
    } as Record<string, string>,
    Instructions: { notes: "Notes" },
  };
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editable || busy) return;
    const data = new FormData(e.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const details = Object.fromEntries(
      Object.values(groups).flatMap((group) =>
        Object.keys(group).map((key) => [key, value(key)]),
      ),
    );
    const row = {
      kind,
      customer: value("customer"),
      status: value("status"),
      work_date: value("work_date"),
      quote_date: quote ? value("quote_date") : null,
      details,
    };
    if (!row.customer) {
      setError("Enter a customer.");
      return;
    }
    setBusy(true);
    const table = createClient().from("dispatch_jobs");
    const request = job
      ? table
          .update({ ...row, revision: job.revision + 1 })
          .eq("id", job.id)
          .eq("revision", job.revision)
      : table.insert(row);
    const result = await request.select("id").maybeSingle();
    setBusy(false);
    if (result.error)
      setError("Could not save. Check your connection and permissions.");
    else if (!result.data)
      setError(
        "This job has changed. Close and reopen it for the latest version.",
      );
    else saved(row.work_date);
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="job-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      className="m-auto w-[min(95vw,780px)] rounded-xl backdrop:bg-black/50"
    >
      <form onSubmit={submit}>
        <header className="sticky top-0 flex items-center justify-between bg-pine-900 px-5 py-4 text-white">
          <h2 id="job-title" className="font-semibold">
            {job ? (editable ? "Edit" : "View") : "New"}{" "}
            {kind === "direct" ? "job" : categories[kind] + " quote"}
          </h2>
          <button
            type="button"
            disabled={busy}
            onClick={close}
            aria-label="Close"
            className="px-2 text-xl"
          >
            ×
          </button>
        </header>
        <fieldset
          disabled={!editable || busy}
          className="space-y-4 p-5 disabled:*:opacity-100"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>
              Billing customer
              <input
                className={input}
                name="customer"
                required
                maxLength={250}
                list="list-customer"
                defaultValue={initial?.customer}
              />
              {options("customer")}
            </label>
            <label className={label}>
              Job status
              <select
                className={input}
                name="status"
                defaultValue={job?.status}
              >
                {["Scheduled", "Dispatched", "Completed", "Cancelled"].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            </label>
            {quote && (
              <label className={label}>
                Quote date
                <input
                  className={input}
                  type="date"
                  required
                  name="quote_date"
                  defaultValue={job?.quote_date ?? today}
                />
              </label>
            )}
            <label className={label}>
              Dispatch date
              <input
                className={input}
                type="date"
                required
                name="work_date"
                defaultValue={job?.work_date ?? day}
              />
            </label>
          </div>
          {Object.entries(groups).map(([title, fields]) => (
            <section key={title}>
              <h3 className="mb-2 border-t border-rule pt-3 text-xs font-bold uppercase tracking-widest text-pine-700">
                {title}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {Object.entries(fields).map(([key, name]) => {
                  const props = {
                    className: input,
                    name: key,
                    defaultValue:
                      !job &&
                      ["po", "customerPo", "trucks", "notes"].includes(key)
                        ? ""
                        : initial?.details[key],
                  };
                  return (
                    <label
                      key={key}
                      className={
                        label + (key === "notes" ? " sm:col-span-2" : "")
                      }
                    >
                      {name}
                      {["notes", "trucks"].includes(key) ? (
                        <textarea {...props} rows={2} />
                      ) : (
                        <input
                          {...props}
                          list={"list-" + key}
                          type={
                            title === "Rates ($)" || key === "quantity"
                              ? "number"
                              : "text"
                          }
                          step="any"
                        />
                      )}
                      {title !== "Rates ($)" && options(key)}
                    </label>
                  );
                })}
              </div>
            </section>
          ))}
        </fieldset>
        <footer className="sticky bottom-0 border-t border-rule bg-paper p-4">
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              disabled={busy}
              className={btn}
              onClick={close}
            >
              {editable ? "Cancel" : "Close"}
            </button>
            {editable && (
              <button disabled={busy} className={btnPrimary}>
                {busy
                  ? "Saving…"
                  : job
                    ? "Save changes"
                    : quote
                      ? "Create quote & job"
                      : "Create job"}
              </button>
            )}
          </div>
        </footer>
      </form>
    </dialog>
  );
}

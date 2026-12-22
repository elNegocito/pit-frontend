"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { BackofficeNav } from "@/components/backoffice/BackofficeNav";
import { SignOutButton } from "@/components/SignOutButton";
import {
  btn,
  btnPrimary,
  card,
  field,
  navAction,
  navBar,
  sectionTabs,
  sectionTab,
  tableCard,
  tableHead,
  tableRow,
  textLink,
} from "@/lib/backoffice/ui";
import { formatTicketDate, todayInPit } from "@/lib/timezone";
import {
  JobForm,
  categories,
  type Draft,
  type Job,
  type Category,
} from "./JobForm";

const states = {
  Scheduled: "bg-amber-100 text-amber-900",
  Dispatched: "bg-blue-100 text-blue-900",
  Completed: "bg-green-100 text-green-900",
  Cancelled: "bg-zinc-100 text-zinc-600",
};
const limit = 40;
export function Dispatch({
  admin,
  editable,
  today,
}: {
  admin: boolean;
  editable: boolean;
  today: string;
}) {
  const [quotes, setQuotes] = useState(false);
  const [category, setCategory] = useState<Category>("delivery");
  const [day, setDay] = useState(today);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState<Draft>();
  const [page, setPage] = useState(0);
  const [version, refresh] = useState(0);
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState<{
    key: string;
    rows: Job[];
    count: number;
    error: boolean;
  }>();
  const kind = quotes ? category : "direct";
  const key = JSON.stringify([kind, day, search, status, page, version]);
  useEffect(() => {
    let active = true;
    async function load() {
      let query = createClient()
        .from("dispatch_jobs")
        .select("*", { count: "exact" });
      query =
        kind === "direct"
          ? query.eq("work_date", day)
          : query.eq("kind", kind).order("quote_date", { ascending: false });
      if (status) query = query.eq("status", status);
      const term = search.trim().replace(/[^\p{L}\p{N} #@.-]/gu, "");
      if (term)
        query = query.or(
          [
            "customer",
            ...[
              "po",
              "customerPo",
              "material",
              "project",
              "trucks",
              "carrier",
              "pickup",
              "delivery",
            ].map((k) => "details->>" + k),
          ]
            .map((k) => k + ".ilike.%" + term + "%")
            .join(","),
        );
      const { data, count, error } = await query
        .order("created_at", { ascending: false })
        .order("id")
        .range(page * limit, (page + 1) * limit - 1);
      if (active)
        setResult({ key, rows: data ?? [], count: count ?? 0, error: !!error });
    }
    const start = setTimeout(load, search ? 250 : 0);
    const timer = setInterval(load, 20000);
    return () => {
      active = false;
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [kind, day, search, status, page, version, key]);
  function reset() {
    setSearch("");
    setStatus("");
    setPage(0);
    setNotice("");
  }
  function changeDay(date: string) {
    setDay(date);
    reset();
  }
  function move(n: number) {
    const d = new Date(day + "T12:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    changeDay(d.toISOString().slice(0, 10));
  }
  const current = result?.key === key ? result : null;
  return (
    <div className="flex min-h-full flex-1 flex-col bg-paper font-sans text-zinc-900">
      {admin ? (
        <BackofficeNav />
      ) : (
        <header className={navBar}>
          <div className="mx-auto flex max-w-[1760px] items-center gap-4 px-4 py-3">
            <strong className="text-ctal-orange">ASG Operations</strong>
            <span className="ml-auto text-sm">
              {editable ? "Editor" : "Read only"}
            </span>
            <SignOutButton className={navAction} />
          </div>
        </header>
      )}
      <main className="mx-auto w-full min-w-0 max-w-[1760px] space-y-4 px-4 py-6">
        <div className={sectionTabs}>
          {["Dispatch", "Quotes"].map((name, i) => (
            <button
              key={name}
              className={sectionTab(quotes === !!i)}
              onClick={() => {
                setQuotes(!!i);
                reset();
              }}
            >
              {name}
            </button>
          ))}
          <button disabled className="px-3 text-sm text-zinc-400">
            Calculator · Coming soon
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {quotes ? "Quotes" : "Daily dispatch"}
          </h1>
          {editable && (
            <button className={btnPrimary} onClick={() => setDraft({ kind })}>
              + New {quotes ? "quote" : "job"}
            </button>
          )}
        </div>
        {quotes && (
          <div className="flex flex-wrap gap-2">
            {(Object.keys(categories) as Category[]).map((k) => (
              <button
                key={k}
                aria-pressed={category === k}
                className={category === k ? btnPrimary : btn}
                onClick={() => {
                  setCategory(k);
                  reset();
                }}
              >
                {categories[k]}
              </button>
            ))}
          </div>
        )}
        <div className={card + " flex flex-wrap items-center gap-2 p-3"}>
          {!quotes && (
            <>
              <button
                aria-label="Previous day"
                className={btn}
                onClick={() => move(-1)}
              >
                ←
              </button>
              <input
                aria-label="Dispatch day"
                className={field}
                type="date"
                value={day}
                onChange={(e) => {
                  if (e.target.value) changeDay(e.target.value);
                }}
              />
              <button
                aria-label="Next day"
                className={btn}
                onClick={() => move(1)}
              >
                →
              </button>
              <button className={btn} onClick={() => changeDay(todayInPit())}>
                Today
              </button>
            </>
          )}
          <input
            type="search"
            className={field + " min-w-44 flex-1"}
            aria-label="Search"
            placeholder="Customer, PO, material, truck, location…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
          <select
            aria-label="Filter by status"
            className={field}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All statuses</option>
            {Object.keys(states).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button className={btn} onClick={() => refresh((n) => n + 1)}>
            Refresh
          </button>
        </div>
        {notice && (
          <p role="status" className="text-sm text-green-800">
            {notice}
          </p>
        )}
        {!current ? (
          <p>Loading…</p>
        ) : current.error ? (
          <p role="alert">Could not load records. Please refresh.</p>
        ) : (
          <>
            <div className="flex items-center gap-3 text-sm text-zinc-600">
              <span>
                {current.count} {quotes ? "quotes" : "jobs"} · Updates every 20s
              </span>
              {page > 0 && (
                <button className={btn} onClick={() => setPage(page - 1)}>
                  Previous
                </button>
              )}
              {(page + 1) * limit < current.count && (
                <button className={btn} onClick={() => setPage(page + 1)}>
                  Next
                </button>
              )}
            </div>
            {!current.rows.length ? (
              <div className={card + " p-10 text-center text-zinc-600"}>
                {search || status
                  ? "No matching records."
                  : quotes
                    ? "No quotes in this category."
                    : "No jobs scheduled for this date."}
              </div>
            ) : (
              <div className={tableCard}>
                <table className="w-full text-left text-sm max-md:block">
                  <thead className={tableHead + " max-md:hidden"}>
                    <tr>
                      {[
                        "Customer / PO",
                        quotes ? "Project / material" : "Material / loads",
                        "Pickup → Delivery",
                        quotes ? "Quote / dispatch" : "Carrier / trucks",
                        "Customer bill",
                        "Status",
                        "Actions",
                      ].map((h) => (
                        <th className="px-3 py-3" key={h}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="max-md:block">
                    {current.rows.map((job) => {
                      const d = job.details;
                      const open = () => setDraft({ job, kind: job.kind });
                      return (
                        <tr
                          key={job.id}
                          className={
                            tableRow +
                            " align-top [&>td]:px-3 [&>td]:py-3 max-md:grid max-md:grid-cols-2 max-md:[&>td]:py-2 [overflow-wrap:anywhere]"
                          }
                        >
                          <td>
                            <button
                              className={textLink + " text-left"}
                              onClick={open}
                            >
                              {job.customer}
                            </button>
                            <div>{d.po && "PO " + d.po}</div>
                            <div>{d.contact}</div>
                          </td>
                          <td>
                            {quotes && <div>{d.project}</div>}
                            <strong>{d.material}</strong>
                            <div>
                              {quotes ? d.quantity : d.loads} {d.unit}
                            </div>
                          </td>
                          <td className="col-span-2 md:max-w-xs">
                            {d.pickup}
                            <div className="font-medium">
                              {d.delivery && "→ " + d.delivery}
                            </div>
                            <div className="whitespace-pre-wrap text-pine-700">
                              {d.notes}
                            </div>
                          </td>
                          <td>
                            {quotes && job.quote_date ? (
                              <>
                                {formatTicketDate(job.quote_date)}
                                <div>Job {formatTicketDate(job.work_date)}</div>
                              </>
                            ) : (
                              <>
                                {d.carrier}
                                <div>{d.trucks}</div>
                              </>
                            )}
                          </td>
                          <td className="tabular-nums">
                            {d.total ? "$" + d.total : "—"}
                          </td>
                          <td>
                            <span
                              className={
                                "inline-block rounded px-2 py-1 text-xs font-medium " +
                                states[job.status as keyof typeof states]
                              }
                            >
                              {job.status}
                            </span>
                          </td>
                          <td>
                            <div className="flex flex-wrap gap-2">
                              <button className={btn} onClick={open}>
                                {editable ? "Edit" : "View"}
                              </button>
                              {editable && (
                                <button
                                  className={btn}
                                  onClick={() =>
                                    setDraft({ kind, source: job })
                                  }
                                >
                                  Copy
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        {draft && (
          <JobForm
            draft={draft}
            day={day}
            today={todayInPit()}
            editable={editable}
            close={() => {
              setDraft(undefined);
              refresh((n) => n + 1);
            }}
            saved={(date) => {
              setDraft(undefined);
              changeDay(date);
              refresh((n) => n + 1);
              setNotice("Saved · Dispatch date " + formatTicketDate(date));
            }}
          />
        )}
      </main>
    </div>
  );
}

import Link from "next/link";
import { SectionTabs } from "@/components/backoffice/SectionTabs";
import { formatTicketDate } from "@/lib/timezone";
import { weekLabel } from "@/lib/ctal/compute";
import type { Week } from "@/lib/ctal/types";
import { CtalLogo } from "./CtalLogo";

const TABS = [
  { key: "log", label: "Log", path: "" },
  { key: "statements", label: "Statements", path: "/statements" },
  { key: "billing", label: "Billing", path: "/billing" },
  { key: "profit", label: "Broker profit", path: "/profit" },
] as const;

export function WeekHeader({ week, active, readOnly, children }: { week: Week; active: (typeof TABS)[number]["key"]; readOnly?: boolean; children?: React.ReactNode }) {
  return (
    <div className="mb-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-60 flex-wrap items-end justify-between gap-3">
          <div>
            <Link href="/ctal/weeks" className="text-sm text-pine-700 hover:underline">
              All weeks
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight tabular-nums">Week {weekLabel(week.week_start)}</h1>
            <p className="text-sm text-zinc-600">Sunday to Saturday. Paid on Friday {formatTicketDate(week.pay_date)}.</p>
          </div>
          {children}
        </div>
        {readOnly && <CtalLogo />}
      </div>
      <div className="mt-4">
        <SectionTabs label="Week sections" items={TABS.map((tab) => ({
          href: `/ctal/weeks/${week.id}${tab.path}`, label: tab.label, active: tab.key === active,
        }))} />
      </div>
    </div>
  );
}

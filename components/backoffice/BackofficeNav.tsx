"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";
import { navAction, navBar, navItem, navState } from "@/lib/backoffice/ui";

const adminTabs = [
  ["/dashboard", "PIT #2 ledger"],
  ["/trucking-production", "Trucking"],
  ["/ctal", "CTAL"],
  ["/dispatch", "Dispatch"],
  ["/roll-off", "Roll-off dispatch"],
  ["/payroll", "Payroll"],
] as const;

const payrollTabs = [
  ["/payroll", "Pay sheets"],
  ["/payroll/new", "New pay sheet"],
  ["/payroll/drivers", "Drivers"],
] as const;

const pitRoutes = ["/materials", "/customers", "/trucks", "/job-orders"];

export function BackofficeNav({ payrollOnly = false }: { payrollOnly?: boolean }) {
  const path = usePathname();
  const tabs = payrollOnly ? payrollTabs : adminTabs;
  const active = [...tabs].reverse().find(([href]) => path === href || path.startsWith(`${href}/`))?.[0]
    ?? (pitRoutes.includes(path) ? "/dashboard" : undefined);

  return (
    <header className={navBar}>
      <div className="mx-auto flex w-full max-w-[1760px] flex-wrap items-center gap-x-4 px-4">
        <Link href={payrollOnly ? "/payroll" : "/dashboard"} className="py-3 font-semibold tracking-tight text-ctal-orange">
          {payrollOnly ? "Payroll" : "ASG Operations"}
        </Link>
        <nav aria-label={payrollOnly ? "Payroll sections" : "Backoffice sections"} className="order-last flex min-w-0 flex-1 basis-full gap-1 overflow-x-auto lg:order-none lg:basis-0">
          {tabs.map(([href, label]) => (
            <Link key={href} href={href} aria-current={active === href ? (path === href ? "page" : "location") : undefined}
              className={`${navItem} ${navState(active === href)} ${active === href ? "bg-pine-700" : ""}`}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 py-2">
          {!payrollOnly && <Link href="/entry" className={navAction}>Entry form</Link>}
          <SignOutButton className={navAction} />
        </div>
      </div>
    </header>
  );
}

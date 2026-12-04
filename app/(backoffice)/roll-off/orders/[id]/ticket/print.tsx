"use client";

import { btnPrimary } from "@/lib/backoffice/ui";

export function PrintButton() {
  return <button type="button" onClick={() => window.print()} className={`${btnPrimary} print:hidden`}>Print / save PDF</button>;
}

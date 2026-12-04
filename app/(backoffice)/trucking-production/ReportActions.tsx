"use client";

import { downloadPdf, printPdf } from "@/lib/ctal/pdf";
import { buildTruckingPdf, type TruckingReport } from "@/lib/trucking-production/pdf";
import { btn } from "@/lib/backoffice/ui";

export function ReportActions({ report }: { report: TruckingReport }) {
  return (
    <div className="flex flex-wrap gap-2 print:hidden" aria-label="Report actions" role="group">
      <button className={btn} type="button" onClick={() => downloadPdf(buildTruckingPdf(report), report.filename)}>Download PDF</button>
      <button className={btn} type="button" onClick={() => printPdf(buildTruckingPdf(report))}>Print</button>
    </div>
  );
}

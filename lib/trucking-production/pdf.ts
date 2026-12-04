import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { ASG_LOGO } from "@/lib/backoffice/asg-brand";
import { addDays } from "@/lib/timezone";

type ReportCell = string | number;

export type TruckingReport = {
  title: string;
  period: string;
  filename: string;
  summary?: (readonly [string, ReportCell])[];
  tables: {
    title: string;
    columns: readonly string[];
    rows: ReportCell[][];
  }[];
};

export function reportDates(start: string, end: string) {
  return `${start} to ${addDays(end, -1)}`;
}

export function buildTruckingPdf(report: TruckingReport) {
  const doc = new jsPDF({ unit: "pt", format: "letter", orientation: "landscape" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const margin = 32;

  const logoWidth = 102;
  const logoHeight = logoWidth * ASG_LOGO.height / ASG_LOGO.width;
  const titleX = margin + logoWidth + 16;
  doc.setFont("helvetica", "bold").setFontSize(16);
  const titleLines = doc.splitTextToSize(report.title, width - margin - titleX - 165) as string[];
  const headerHeight = Math.max(logoHeight + 24, 65 + 18 * (titleLines.length - 1));
  const top = headerHeight + 20;

  doc.setProperties({ title: report.title, subject: report.period });
  function header() {
    doc.setFillColor(32, 29, 27).rect(0, 0, width, headerHeight, "F");
    doc.setFillColor(232, 116, 39).rect(0, headerHeight, width, 3, "F");
    doc.addImage(ASG_LOGO.src, "JPEG", margin, 12, logoWidth, logoHeight, "asg-logo");
    doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(255, 166, 95);
    doc.text("TRUCKING PRODUCTION", titleX, 21);
    doc.setTextColor(255, 255, 255).setFontSize(16);
    doc.text(titleLines, titleX, 46);
    doc.setFont("helvetica", "normal").setFontSize(9);
    doc.text(report.period, width - margin, 46, { align: "right" });
  }

  const lastY = () => (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  let y = top;
  if (report.summary?.length) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [report.summary.map(([label]) => label)],
      body: [report.summary.map(([, value]) => value)],
      styles: { fontSize: 9, cellPadding: 5 },
      headStyles: { fillColor: [59, 52, 47] },
      didDrawPage: header,
    });
    y = lastY() + 16;
  }

  for (const table of report.tables) {
    if (y + 80 > height) {
      doc.addPage();
      y = top;
    }
    autoTable(doc, {
      startY: y,
      margin: { top, right: margin, bottom: 33, left: margin },
      head: [[{ content: table.title, colSpan: table.columns.length }], [...table.columns]],
      body: table.rows.length ? table.rows : [[{ content: "No records for this report.", colSpan: table.columns.length }]],
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [59, 52, 47] },
      didDrawPage: header,
    });
    y = lastY() + 16;
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page).setFont("helvetica", "normal").setFontSize(8).setTextColor(90);
    doc.text(`Page ${page} of ${pages}`, width - margin, height - 15, { align: "right" });
  }
  return doc;
}

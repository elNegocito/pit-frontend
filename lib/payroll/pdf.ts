import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { ASG_LOGO } from "@/lib/backoffice/asg-brand";
import { formatTicketDate } from "@/lib/timezone";
import { DAY_LABELS, PAY_MODELS, PAYROLL_HEADER } from "./models";
import { money, num } from "./compute";
import { loadColumns, summaryLines } from "./layout";
import type { PaySheet } from "./types";

const d = (iso: string | null | undefined) => (iso ? formatTicketDate(iso) : "");

export function sheetFileName(s: PaySheet): string {
  const name = s.driver_name.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return `PaySheet_${name}_${s.pay_date}.pdf`;
}

/** Short text used as the WhatsApp / email message body. */
export function sheetSummary(s: PaySheet): string {
  const period = s.period_start ? ` (loads ${d(s.period_start)} - ${d(s.period_end)})` : "";
  return [
    `ASG Driver Pay Sheet #${s.sheet_number}`,
    `Driver: ${s.driver_name}${s.truck_number ? ` - Truck #${s.truck_number}` : ""}`,
    `Pay date: ${d(s.pay_date)}${period}`,
    PAY_MODELS[s.pay_model].byRevenue
      ? `Loads: ${s.loads_count} - Pay for loads: ${money(s.loads_pay)}`
      : s.pay_model === "tandem"
        ? `Loads: ${s.loads_count}`
        : `Loads: ${s.loads_count} - Yards: ${num(s.total_yards)} - Extra per yard: ${money(s.yards_pay)}`,
    `Hours: ${num(s.total_hours)} - Pay for hours: ${money(s.regular_pay + s.ot_pay)}`,
    `TOTAL PAY: ${money(s.total_pay)}`,
  ].join("\n");
}

/** Letter-size PDF laid out like the client's Excel pay sheet (totals as stored by the DB). */
export function buildSheetPdf(s: PaySheet): jsPDF {
  const model = PAY_MODELS[s.pay_model];
  const cols = loadColumns(s);
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const W = doc.internal.pageSize.getWidth();
  const M = 40;

  const logoWidth = 108;
  const logoHeight = logoWidth * ASG_LOGO.height / ASG_LOGO.width;
  const contentTop = 94;

  function header() {
    doc.addImage(ASG_LOGO.src, "JPEG", M, 24, logoWidth, logoHeight, "asg-logo");
    const textLeft = M + logoWidth + 20;
    doc.setTextColor(0, 0, 0).setFont("helvetica", "bold").setFontSize(14);
    doc.text(PAYROLL_HEADER.title, textLeft, 39);
    doc.setFont("helvetica", "normal").setFontSize(9);
    doc.text(`${PAYROLL_HEADER.phone}  •  ${PAYROLL_HEADER.email}`, textLeft, 53);
    doc.text(`Sheet #${s.sheet_number}  •  ${model.label}`, textLeft, 67);
    if (s.status === "void") {
      doc.setTextColor(220, 38, 38).setFont("helvetica", "bold").setFontSize(16);
      doc.text("VOID", W - M, 39, { align: "right" });
    }
  }

  autoTable(doc, {
    startY: contentTop,
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 2 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 70 }, 2: { fontStyle: "bold", cellWidth: 60 } },
    body: [
      ["DRIVER:", s.driver_name, "NOTES:", s.notes ?? ""],
      ["PAY DATE:", d(s.pay_date), "", ""],
    ],
    margin: { top: contentTop, left: M, right: M },
  });

  autoTable(doc, {
    startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8,
    head: [cols.map((c) => c.header.toUpperCase())],
    body: s.loads.map((l, i) => cols.map((c) => c.cell(l, i))),
    // columnStyles do not reach the footer: align each total like its column.
    foot: [cols.map((c) => ({ content: c.total, styles: { halign: c.right ? ("right" as const) : ("left" as const) } }))],
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: [39, 39, 42] },
    footStyles: { fillColor: [244, 244, 245], textColor: 20 },
    columnStyles: Object.fromEntries(cols.flatMap((c, i) => (c.right ? [[i, { halign: "right" as const }]] : []))),
    margin: { top: contentTop, left: M, right: M },
  });

  const afterLoads = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  const summaryStartPage = doc.getCurrentPageInfo().pageNumber;
  const half = (W - 2 * M - 12) / 2;

  autoTable(doc, {
    startY: afterLoads,
    head: [[`DRIVER HOURS @ ${money(s.hourly_rate)}/HR`, "HOURS", ""]],
    body: s.hours.map((h) => [DAY_LABELS[h.day].toUpperCase(), num(h.hours), h.note]),
    foot: [["TOTAL HOURS", num(s.total_hours), ""]],
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: [39, 39, 42] },
    footStyles: { fillColor: [244, 244, 245], textColor: 20 },
    columnStyles: { 1: { halign: "right" } },
    margin: { top: contentTop, bottom: 45, left: M, right: W - M - half },
  });
  const hoursEnd = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const hoursPage = doc.getCurrentPageInfo().pageNumber;
  doc.setPage(summaryStartPage);

  autoTable(doc, {
    startY: afterLoads,
    body: summaryLines(s).map((l) => [l.label, l.deduction ? `-${money(l.amount)}` : money(l.amount)]),
    foot: [["TOTAL PAY", money(s.total_pay)]],
    styles: { fontSize: 8, cellPadding: 3 },
    footStyles: { fillColor: [39, 39, 42], fontSize: 10 },
    columnStyles: { 1: { halign: "right", cellWidth: 80 } },
    margin: { top: contentTop, bottom: 45, left: M + half + 12, right: M },
  });
  const summaryEnd = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(113, 113, 122);
  const audit = [
    `Prepared by ${s.created_by_name ?? "—"} on ${new Date(s.created_at).toLocaleString("en-US", { timeZone: "America/Chicago" })}`,
    s.edit_count > 0
      ? `Last edited by ${s.updated_by_name ?? "—"} on ${new Date(s.updated_at).toLocaleString("en-US", { timeZone: "America/Chicago" })} (${s.edit_count} edit${s.edit_count === 1 ? "" : "s"})`
      : "",
  ].filter(Boolean);
  const summaryPage = doc.getCurrentPageInfo().pageNumber;
  doc.setPage(Math.max(hoursPage, summaryPage));
  const lastY = Math.max(hoursPage >= summaryPage ? hoursEnd : 0, summaryPage >= hoursPage ? summaryEnd : 0);
  doc.text(audit, M, lastY + 18);
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    header();
  }
  return doc;
}

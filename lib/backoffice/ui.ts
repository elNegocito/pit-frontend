// Shared presentation for CTAL and the operations backoffice.
const focus = "outline-none focus-visible:ring-2 focus-visible:ring-pine-500 focus-visible:ring-offset-1";

export const btn = `inline-flex items-center justify-center gap-1.5 rounded-md border border-rule bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 hover:bg-pine-50 disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;
export const btnPrimary = `inline-flex items-center justify-center gap-1.5 rounded-md bg-ctal-orange px-3.5 py-1.5 text-sm font-semibold text-pine-950 hover:bg-pine-200 disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;
export const btnDanger = `inline-flex items-center justify-center gap-1.5 rounded-md border border-rule bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 ${focus}`;
export const field = "rounded-md border border-rule bg-white px-3 py-2 text-sm outline-none focus:border-pine-500 focus:ring-2 focus:ring-pine-200";
export const input = `w-full ${field}`;
export const label = "block text-sm font-medium text-zinc-700";
export const card = "rounded-xl border border-rule bg-white";

export const tableCard = "overflow-x-auto rounded-xl border border-rule bg-white";
export const tableHead = "border-b border-rule bg-pine-50 text-xs font-semibold text-zinc-700";
export const tableRow = "border-b border-rule last:border-0 hover:bg-pine-50/50";
export const textLink = "font-medium text-pine-700 underline underline-offset-2 hover:text-pine-950";
export const navBar = "border-b border-pine-950 bg-pine-900 text-white print:hidden";
export const navItem = "border-b-2 px-3 py-3 text-sm whitespace-nowrap outline-none focus-visible:bg-pine-700";
export const navState = (active: boolean) => active
  ? "border-ctal-orange font-medium text-white"
  : "border-transparent text-pine-200 hover:text-white";
export const navAction = "rounded-md border border-pine-700 px-2.5 py-1.5 text-sm whitespace-nowrap text-pine-200 hover:bg-pine-700 hover:text-white";
export const sectionTabs = "flex gap-1 overflow-x-auto border-b border-rule";
export const sectionTab = (active: boolean) => `border-b-2 px-3 py-2 text-sm whitespace-nowrap ${
  active ? "border-pine-500 font-semibold text-pine-700" : "border-transparent text-zinc-600 hover:text-zinc-900"
}`;

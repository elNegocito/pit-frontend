import type { Role } from "@/lib/types";

/** Landing page of each role after sign-in (shared by server and client code). */
export function homeFor(role: Role | null | undefined): string {
  if (role === "dispatch_editor" || role === "dispatch_viewer") return "/dispatch";
  if (role === "operator") return "/entry";
  if (role === "payroll") return "/payroll";
  if (role === "ctal_viewer") return "/ctal/weeks";
  return "/dashboard";
}

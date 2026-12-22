import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { homeFor } from "@/lib/roles";
import { todayInPit } from "@/lib/timezone";
import { Dispatch } from "./Dispatch";

export const metadata = { title: "Dispatch — ASG Operations" };

export default async function DispatchPage() {
  const { role } = await requireUser();
  if (
    role !== "admin" &&
    role !== "dispatch_editor" &&
    role !== "dispatch_viewer"
  ) {
    redirect(homeFor(role));
  }
  return (
    <Dispatch
      admin={role === "admin"}
      editable={role !== "dispatch_viewer"}
      today={todayInPit()}
    />
  );
}

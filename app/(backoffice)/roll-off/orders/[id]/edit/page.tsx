import { notFound } from "next/navigation";
import { uuid } from "@/lib/roll-off/types";
import { OrderEditor } from "../../OrderEditor";

export default async function EditRollOffOrder({ params }: PageProps<"/roll-off/orders/[id]/edit">) {
  const { id } = await params;
  if (!uuid.test(id)) notFound();
  return <OrderEditor id={id} />;
}

import { notFound } from "next/navigation";
import { isOwner } from "../grind/lib/auth";
import Lab from "./Lab";

export const metadata = {
  title: "Lab",
  robots: { index: false, follow: false },
};

export default async function LabPage() {
  if (!(await isOwner())) notFound();
  return <Lab />;
}

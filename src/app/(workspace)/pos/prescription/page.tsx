import { redirect } from "next/navigation";

export default function PosPrescriptionRedirect() {
  redirect("/pos?step=2");
}

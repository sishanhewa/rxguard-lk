import { redirect } from "next/navigation";

export default function PosCheckoutRedirect() {
  redirect("/pos?step=3");
}

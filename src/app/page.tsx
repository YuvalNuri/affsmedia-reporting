import { redirect } from "next/navigation";
import { getSession } from "@/lib/dal";

export default async function Home() {
  const s = await getSession();
  redirect(s?.role === "admin" ? "/admin" : s?.role === "brand" ? "/brand" : "/login");
}

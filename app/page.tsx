import { redirect } from "next/navigation";
import { isSignedIn } from "@/lib/auth";
import Toolkit from "@/components/Toolkit";

export default async function Home() {
  if (!(await isSignedIn())) redirect("/login");
  return <Toolkit />;
}

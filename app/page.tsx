import { redirect } from "next/navigation";
import { isSignedIn } from "@/lib/auth";
import Footer from "@/components/Footer";
import Logo from "@/components/Logo";

export default async function Home() {
  if (!(await isSignedIn())) redirect("/login");
  return <main className="policy"><Logo height={40} /><p>You are signed in. The tools are coming next.</p><Footer /></main>;
}

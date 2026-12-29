import { redirect } from "next/navigation";
import { isSignedIn } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";

export default async function Login() {
  if (await isSignedIn()) redirect("/");
  return <LoginForm hint={process.env.PASSWORD_HINT?.trim()} />;
}

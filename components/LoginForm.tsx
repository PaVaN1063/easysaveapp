"use client";
import { useState } from "react";
import Footer from "./Footer";
import Icon from "./Icon";
import Logo from "./Logo";
import Wall from "./Wall";

export default function LoginForm({ hint }: { hint?: string }) {
  const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [visible, setVisible] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state !== "idle") return;
    const password = new FormData(event.currentTarget).get("password");
    setState("busy");
    setError("");
    try {
      const res = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (res.ok) {
        setState("done");
        window.location.assign("/");
        return;
      }
      setError((await res.json()).error);
    } catch {
      setError("Can't connect. Check your internet and try again.");
    }
    setState("idle");
  }

  return (
    <main className="login">
      <Wall />
      <div className="login-side">
        <form className="login-form" onSubmit={submit}>
          <Logo height={52} />
          <div><h1>Welcome back</h1><p className="muted">Enter your password to continue.</p></div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <div className={`password ${error ? "wrong" : ""}`}>
              <input id="password" name="password" type={visible ? "text" : "password"} autoComplete="current-password" required
                aria-invalid={!!error} aria-describedby={[error && "login-error", hint && "login-hint"].filter(Boolean).join(" ") || undefined} onChange={() => error && setError("")} />
              <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}><Icon name={visible ? "eyeOff" : "eye"} size={22} /></button>
            </div>
            {hint && <p id="login-hint" className="field-hint">Hint: {hint}</p>}
            {error && <p id="login-error" className="field-error" role="alert">{error}</p>}
          </div>
          <button className={`btn login-btn ${state}`} disabled={state !== "idle"}>
            {state === "idle" && <>Sign in <Icon name="arrow" /></>}
            {state === "busy" && <><span className="spinner" aria-hidden="true" /> Signing in</>}
            {state === "done" && <><Icon name="check" /> Signed in</>}
          </button>
        </form>
        <Footer />
      </div>
    </main>
  );
}

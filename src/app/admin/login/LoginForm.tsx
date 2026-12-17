"use client";

import { useActionState } from "react";
import { adminLoginAction } from "../_actions/session";

export function AdminLoginForm() {
  const [s, action, pending] = useActionState(adminLoginAction, {});
  return (
    <form action={action} className="grid gap-5">
      {s.error && <p role="alert" className="notice-error">{s.error}</p>}
      <label><span className="label">Email</span><input name="email" type="email" autoComplete="username" required className="input" /></label>
      <label><span className="label">Password</span><input name="password" type="password" autoComplete="current-password" required className="input" /></label>
      <button className="btn-primary" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

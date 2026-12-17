import { redirect } from "next/navigation";
import { getCurrentUser, isStaff } from "@/lib/auth/session";
import { getSetting } from "@/lib/services/settings";
import { AdminLoginForm } from "./LoginForm";

export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function AdminLogin() {
  if (isStaff(await getCurrentUser())) redirect("/admin");
  const brand = await getSetting("brand");
  return (
    <main className="flex min-h-screen items-center justify-center bg-primary px-5 py-16">
      <div className="w-full max-w-sm rounded-sm bg-ivory p-8 shadow-lg">
        <p className="brandmark text-center text-lg">{brand.name}</p>
        <h1 className="mt-2 mb-8 text-center text-xs uppercase tracking-[0.2em] text-muted">Control center</h1>
        <AdminLoginForm />
        <p className="mt-6 text-center text-xs text-muted">Staff accounts are created with <code>npm run admin:create</code>.</p>
      </div>
    </main>
  );
}

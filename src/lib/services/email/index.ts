import { env } from "@/lib/env";
import { getSetting } from "@/lib/services/settings";
import type { Locale } from "@/lib/i18n/config";
import { renderTemplate, type TemplateName, type TemplateData } from "./templates";

export type SendResult = { sent: boolean; provider: string; id?: string; error?: string };

/**
 * Transactional email. Providers: "resend" (HTTP API) or "log" (development: writes to the
 * server log, sends nothing). Marketing emails must only be sent to CONFIRMED subscribers.
 */
async function deliver(to: string, subject: string, html: string, text: string): Promise<SendResult> {
  const brand = await getSetting("brand");
  const from = env.emailFrom ?? `${brand.name} <no-reply@example.invalid>`;
  if (env.emailProvider === "resend") {
    if (!env.emailApiKey || !env.emailFrom) return { sent: false, provider: "resend", error: "EMAIL_API_KEY / EMAIL_FROM not configured" };
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.emailApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });
    const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    return res.ok ? { sent: true, provider: "resend", id: json.id } : { sent: false, provider: "resend", error: json.message ?? `HTTP ${res.status}` };
  }
  console.info(`[email:log] to=${to.replace(/(.{2}).*(@.*)/, "$1***$2")} subject="${subject}"\n${text}`);
  return { sent: false, provider: "log" };
}

export async function sendEmail<T extends TemplateName>(to: string, template: T, locale: Locale, data: TemplateData[T]): Promise<SendResult> {
  try {
    const brand = await getSetting("brand");
    const { subject, html, text } = renderTemplate(template, locale, data, { brandName: brand.name, siteUrl: env.siteUrl });
    return await deliver(to, subject, html, text);
  } catch (e) {
    console.error(`[email] ${template} failed`, e);
    return { sent: false, provider: env.emailProvider, error: String(e) };
  }
}

export const emailStatus = () => ({
  provider: env.emailProvider,
  configured: env.emailProvider === "resend" ? !!(env.emailApiKey && env.emailFrom) : false,
});

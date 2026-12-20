import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "../globals.css";
import { translateSafeScript } from "@/lib/translate-safe";

// Names differ from the shop layout: next/font/local uses them as the font-family, and both style sheets can be on one page.
const adminDisplay = localFont({ src: "../../fonts/inter-tight.woff2", weight: "500 700", variable: "--font-display", display: "swap" });
const adminBody = localFont({ src: "../../fonts/inter.woff2", weight: "400 600", variable: "--font-body", display: "swap" });

export const metadata: Metadata = { title: { default: "Admin", template: "%s — Admin" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#161616", width: "device-width", initialScale: 1 };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={`${adminDisplay.variable} ${adminBody.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: translateSafeScript }} /></head>
      <body className="min-h-screen bg-ivory font-sans text-ink antialiased">{children}</body>
    </html>
  );
}

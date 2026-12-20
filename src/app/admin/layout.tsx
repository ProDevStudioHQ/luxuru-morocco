import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight } from "next/font/google";
import "../globals.css";
import { translateSafeScript } from "@/lib/translate-safe";

const display = Inter_Tight({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display", display: "swap" });
const body = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = { title: { default: "Admin", template: "%s — Admin" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#161616", width: "device-width", initialScale: 1 };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={`${display.variable} ${body.variable}`}>
      <head><script dangerouslySetInnerHTML={{ __html: translateSafeScript }} /></head>
      <body className="min-h-screen bg-ivory font-sans text-ink antialiased">{children}</body>
    </html>
  );
}

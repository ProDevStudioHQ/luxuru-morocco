"use client";

import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "./ShopProvider";
import { fmt } from "@/lib/i18n/config";

export const whatsappHref = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

/** Floating WhatsApp link, above the chat button when `raised`. On product pages the message names the product. */
export function WhatsAppButton({ number, raised = false }: { number: string; raised?: boolean }) {
  const { dict } = useShop();
  const pathname = usePathname();
  if (pathname.includes("/checkout")) return null;
  const text = dict.whatsapp.greeting;
  return (
    <a
      href={whatsappHref(number, text)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={dict.whatsapp.label}
      className={`fixed end-4 z-40 flex size-12 sm:size-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lift transition-transform duration-300 animate-pulse-ring hover:scale-105 hover:bg-primary-deep sm:end-7 ${raised ? "bottom-[4.25rem] sm:bottom-24" : "bottom-4 sm:bottom-7"}`}
      onClick={(e) => {
        // Rebuild the message at click time so product-specific text is accurate.
        const t = document.title.split(" — ")[0];
        const msg = window.location.pathname.includes("/product/") ? fmt(dict.whatsapp.product, { name: t, url: window.location.href }) : dict.whatsapp.greeting;
        e.currentTarget.href = whatsappHref(number, msg);
      }}
    >
      <Icon name="whatsapp" size={26} />
    </a>
  );
}

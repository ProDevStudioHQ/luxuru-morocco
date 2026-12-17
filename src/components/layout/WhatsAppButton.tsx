"use client";

import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { useShop } from "./ShopProvider";
import { fmt } from "@/lib/i18n/config";

/** Floating WhatsApp link. On product pages the message names the product. */
export function WhatsAppButton({ number }: { number: string }) {
  const { dict } = useShop();
  const pathname = usePathname();
  if (pathname.includes("/checkout")) return null;
  const text = dict.whatsapp.greeting;
  return (
    <a
      href={`https://wa.me/${number}?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={dict.whatsapp.label}
      className="fixed end-5 bottom-5 z-40 flex size-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lift transition-transform duration-300 animate-pulse-ring hover:scale-105 hover:bg-primary-deep sm:end-7 sm:bottom-7"
      onClick={(e) => {
        // Rebuild the message at click time so product-specific text is accurate.
        const t = document.title.split(" — ")[0];
        const msg = window.location.pathname.includes("/product/") ? fmt(dict.whatsapp.product, { name: t, url: window.location.href }) : dict.whatsapp.greeting;
        e.currentTarget.href = `https://wa.me/${number}?text=${encodeURIComponent(msg)}`;
      }}
    >
      <Icon name="whatsapp" size={26} />
    </a>
  );
}

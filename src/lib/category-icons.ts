import type { IconName } from "@/components/ui/Icon";

/** Icon per top-level category slug (decorative). Unknown or new categories fall back to "grid". */
const ICONS: Record<string, IconName> = {
  "moroccan-tables": "grid",
  "moroccan-art": "sparkle",
  "living-room": "sofa",
  "dining-room": "dining",
  bedroom: "bed",
  office: "desk",
  "home-decoration": "lamp",
  outdoor: "sun",
};
export const categoryIcon = (slug: string): IconName => ICONS[slug] ?? "grid";

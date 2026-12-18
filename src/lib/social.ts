import type { IconName } from "@/components/ui/Icon";
import type { SocialSettings } from "@/lib/services/settings";

/** Configured social profiles, in display order. Empty ones are left out. */
export function socialLinks(s: SocialSettings): { name: IconName; href: string; label: string }[] {
  const all: [IconName, string, string][] = [
    ["instagram", s.instagram, "Instagram"], ["facebook", s.facebook, "Facebook"], ["tiktok", s.tiktok, "TikTok"], ["youtube", s.youtube, "YouTube"], ["pinterest", s.pinterest, "Pinterest"],
  ];
  return all.filter(([, href]) => /^https:\/\//.test(href)).map(([name, href, label]) => ({ name, href, label }));
}

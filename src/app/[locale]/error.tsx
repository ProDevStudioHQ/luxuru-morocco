"use client";

import Link from "next/link";
import { unstable_isUnrecognizedActionError as isOldPage } from "next/navigation";
import { useEffect } from "react";
import { useShop } from "@/components/layout/ShopProvider";
import { lp } from "@/lib/i18n/config";

/** Keeps the menu and the bag on screen when one page fails. A page older than the server just loads again. */
export default function PageError({ error }: { error: Error & { digest?: string } }) {
  const { dict, locale } = useShop();
  const old: boolean = isOldPage(error);
  useEffect(() => {
    console.error("[shop]", error);
    if (old) location.reload();
  }, [error, old]);
  if (old) return <p role="status" className="container-narrow py-32 text-center text-muted">{dict.common.loading}</p>;
  return (
    <div role="alert" className="container-narrow flex flex-col items-center py-32 text-center">
      <h1 className="h2">{dict.common.errorGeneric}</h1>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <button type="button" className="btn-primary" onClick={() => location.reload()}>{dict.common.tryAgain}</button>
        <Link href={lp(locale, "")} className="btn-outline">{dict.common.backHome}</Link>
      </div>
    </div>
  );
}

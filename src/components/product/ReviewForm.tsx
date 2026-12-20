"use client";

import { useState } from "react";
import { useFormAction } from "@/components/ui/useFormAction";
import { submitReviewAction } from "@/app/actions/product";
import type { FormState } from "@/app/actions/forms";
import { useShop } from "@/components/layout/ShopProvider";
import { Icon } from "@/components/ui/Icon";

export function ReviewForm({ productId }: { productId: string }) {
  const { dict, locale } = useShop();
  const [state, action, pending] = useFormAction<FormState>("submitReviewAction", submitReviewAction, {});
  const [rating, setRating] = useState(5);
  if (state.ok) return <p role="status" className="notice-ok">{state.message}</p>;
  return (
    <details className="mt-8">
      <summary className="btn-outline btn-sm">{dict.product.writeReview}</summary>
      <form {...action} className="mt-6 grid max-w-xl gap-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="productId" value={productId} />
        <input type="hidden" name="rating" value={rating} />
        <div aria-hidden className="sr-only"><input name="website" tabIndex={-1} autoComplete="off" /></div>
        <fieldset>
          <legend className="label">{dict.product.rating}</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" aria-label={`${n}/5`} aria-pressed={rating === n} onClick={() => setRating(n)} className="p-1 text-gold">
                <Icon name="star" size={22} className={n <= rating ? "fill-gold" : ""} />
              </button>
            ))}
          </div>
        </fieldset>
        <label><span className="label">{dict.common.name}</span><input name="authorName" required minLength={2} className="input" /></label>
        <label><span className="label">{dict.product.reviewTitle}</span><input name="title" className="input" /></label>
        <label><span className="label">{dict.product.reviewBody}</span><textarea name="body" required minLength={10} className="input" /></label>
        {(state.message || state.errors) && <p className="field-error">{state.message ?? dict.common.required}</p>}
        <div><button className="btn-primary" disabled={pending}>{pending ? dict.common.loading : dict.common.submit}</button></div>
      </form>
    </details>
  );
}

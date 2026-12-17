import type { Locale } from "@/lib/i18n/config";

type OrderLine = { name: string; quantity: number; total: string };
type OrderSummary = { number: string; lines: OrderLine[]; total: string; url: string };

export type TemplateData = {
  welcome: { name: string; url: string };
  orderReceived: OrderSummary & { instructions?: string };
  paymentConfirmed: OrderSummary;
  paymentFailed: { number: string; url: string };
  shipped: { number: string; carrier: string; tracking: string; trackingUrl: string | null; url: string };
  trackingUpdate: { number: string; status: string; trackingUrl: string | null; url: string };
  delivered: { number: string; url: string };
  passwordReset: { url: string };
  refund: { number: string; amount: string; url: string };
  newsletterConfirm: { url: string };
  orderLookupCode: { number: string; code: string };
  abandonedCart: { url: string; unsubscribeNote: string };
  adminNewOrder: { number: string; total: string; country: string; url: string };
  adminMessage: { kind: string; from: string; body: string; url: string };
};
export type TemplateName = keyof TemplateData;

type Copy = { subject: string; heading: string; body: string[]; cta?: string };
type Ctx = { brandName: string; siteUrl: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const f = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

const COPY: Record<Locale, { [K in TemplateName]: (d: TemplateData[K]) => Copy }> = {
  en: {
    welcome: (d) => ({ subject: "Welcome", heading: `Welcome, ${d.name}`, body: ["Your account has been created. You can follow your orders and save pieces to your wishlist."], cta: "Visit your account" }),
    orderReceived: (d) => ({ subject: `Order ${d.number} received`, heading: "We have received your order", body: [`Order ${d.number} has been created. It will be confirmed as soon as your payment is verified by the payment provider.`, ...(d.instructions ? [d.instructions] : [])], cta: "View your order" }),
    paymentConfirmed: (d) => ({ subject: `Payment confirmed — order ${d.number}`, heading: "Your payment is confirmed", body: [`Thank you. Payment for order ${d.number} has been confirmed. We will let you know as soon as it ships.`], cta: "View your order" }),
    paymentFailed: (d) => ({ subject: `Payment not completed — order ${d.number}`, heading: "Your payment was not completed", body: [`The payment for order ${d.number} did not go through and no charge was confirmed. You can try again from your order page.`], cta: "Try again" }),
    shipped: (d) => ({ subject: `Order ${d.number} has shipped`, heading: "Your order is on its way", body: [`Carrier: ${d.carrier}`, `Tracking number: ${d.tracking}`], cta: d.trackingUrl ? "Track your parcel" : "View your order" }),
    trackingUpdate: (d) => ({ subject: `Update on order ${d.number}`, heading: "Delivery update", body: [`New status: ${d.status}`], cta: "Track your parcel" }),
    delivered: (d) => ({ subject: `Order ${d.number} delivered`, heading: "Your order has been delivered", body: ["We hope your piece brings the soul of Morocco into your home."], cta: "View your order" }),
    passwordReset: () => ({ subject: "Reset your password", heading: "Reset your password", body: ["Use the button below to choose a new password. The link expires in 1 hour. If you did not ask for this, ignore this email."], cta: "Choose a new password" }),
    refund: (d) => ({ subject: `Refund for order ${d.number}`, heading: "Your refund has been issued", body: [`A refund of ${d.amount} for order ${d.number} has been issued. Depending on your bank it can take several business days to appear.`], cta: "View your order" }),
    newsletterConfirm: () => ({ subject: "Confirm your subscription", heading: "Please confirm your subscription", body: ["Confirm that you would like to receive our letters. If you did not request this, ignore this email — you will not be subscribed."], cta: "Confirm subscription" }),
    orderLookupCode: (d) => ({ subject: `Your verification code`, heading: "Your verification code", body: [`Use this code to view order ${d.number}: ${d.code}`, "The code expires in 15 minutes."] }),
    abandonedCart: (d) => ({ subject: "Your bag is waiting", heading: "You left something behind", body: ["The pieces you selected are still in your bag.", d.unsubscribeNote], cta: "Return to your bag" }),
    adminNewOrder: (d) => ({ subject: `New order ${d.number}`, heading: `New order ${d.number}`, body: [`Total: ${d.total}`, `Destination: ${d.country}`], cta: "Open in admin" }),
    adminMessage: (d) => ({ subject: `New ${d.kind}`, heading: `New ${d.kind} from ${d.from}`, body: [d.body], cta: "Open in admin" }),
  },
  fr: {
    welcome: (d) => ({ subject: "Bienvenue", heading: `Bienvenue, ${d.name}`, body: ["Votre compte a été créé. Vous pouvez suivre vos commandes et enregistrer vos pièces favorites."], cta: "Accéder à mon compte" }),
    orderReceived: (d) => ({ subject: `Commande ${d.number} reçue`, heading: "Nous avons bien reçu votre commande", body: [`La commande ${d.number} a été créée. Elle sera confirmée dès que votre paiement aura été vérifié par le prestataire.`, ...(d.instructions ? [d.instructions] : [])], cta: "Voir ma commande" }),
    paymentConfirmed: (d) => ({ subject: `Paiement confirmé — commande ${d.number}`, heading: "Votre paiement est confirmé", body: [`Merci. Le paiement de la commande ${d.number} est confirmé. Nous vous préviendrons dès l'expédition.`], cta: "Voir ma commande" }),
    paymentFailed: (d) => ({ subject: `Paiement non abouti — commande ${d.number}`, heading: "Votre paiement n'a pas abouti", body: [`Le paiement de la commande ${d.number} n'a pas abouti et aucun débit n'a été confirmé. Vous pouvez réessayer depuis votre commande.`], cta: "Réessayer" }),
    shipped: (d) => ({ subject: `Commande ${d.number} expédiée`, heading: "Votre commande est en route", body: [`Transporteur : ${d.carrier}`, `Numéro de suivi : ${d.tracking}`], cta: d.trackingUrl ? "Suivre mon colis" : "Voir ma commande" }),
    trackingUpdate: (d) => ({ subject: `Mise à jour — commande ${d.number}`, heading: "Suivi de livraison", body: [`Nouveau statut : ${d.status}`], cta: "Suivre mon colis" }),
    delivered: (d) => ({ subject: `Commande ${d.number} livrée`, heading: "Votre commande a été livrée", body: ["Nous espérons que votre pièce fera entrer l'âme du Maroc chez vous."], cta: "Voir ma commande" }),
    passwordReset: () => ({ subject: "Réinitialisation du mot de passe", heading: "Réinitialisez votre mot de passe", body: ["Utilisez le bouton ci-dessous pour choisir un nouveau mot de passe. Le lien expire dans 1 heure. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail."], cta: "Choisir un mot de passe" }),
    refund: (d) => ({ subject: `Remboursement — commande ${d.number}`, heading: "Votre remboursement a été émis", body: [`Un remboursement de ${d.amount} pour la commande ${d.number} a été émis. Selon votre banque, il peut apparaître sous quelques jours ouvrés.`], cta: "Voir ma commande" }),
    newsletterConfirm: () => ({ subject: "Confirmez votre inscription", heading: "Confirmez votre inscription", body: ["Confirmez que vous souhaitez recevoir nos lettres. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail."], cta: "Confirmer" }),
    orderLookupCode: (d) => ({ subject: "Votre code de vérification", heading: "Votre code de vérification", body: [`Utilisez ce code pour consulter la commande ${d.number} : ${d.code}`, "Le code expire dans 15 minutes."] }),
    abandonedCart: (d) => ({ subject: "Votre panier vous attend", heading: "Vous avez oublié quelque chose", body: ["Les pièces sélectionnées sont toujours dans votre panier.", d.unsubscribeNote], cta: "Retourner au panier" }),
    adminNewOrder: (d) => ({ subject: `Nouvelle commande ${d.number}`, heading: `Nouvelle commande ${d.number}`, body: [`Total : ${d.total}`, `Destination : ${d.country}`], cta: "Ouvrir dans l'admin" }),
    adminMessage: (d) => ({ subject: `Nouveau ${d.kind}`, heading: `Nouveau ${d.kind} de ${d.from}`, body: [d.body], cta: "Ouvrir dans l'admin" }),
  },
  ar: {
    welcome: (d) => ({ subject: "أهلًا بك", heading: `أهلًا بك، ${d.name}`, body: ["تم إنشاء حسابك. يمكنك متابعة طلباتك وحفظ القطع في المفضلة."], cta: "زيارة حسابك" }),
    orderReceived: (d) => ({ subject: `تم استلام الطلب ${d.number}`, heading: "لقد استلمنا طلبك", body: [`تم إنشاء الطلب ${d.number}، وسيتم تأكيده بمجرد تحقق مزوّد الدفع من عملية الدفع.`, ...(d.instructions ? [d.instructions] : [])], cta: "عرض طلبك" }),
    paymentConfirmed: (d) => ({ subject: `تأكيد الدفع — الطلب ${d.number}`, heading: "تم تأكيد الدفع", body: [`شكرًا لك. تم تأكيد دفع الطلب ${d.number}، وسنعلمك فور شحنه.`], cta: "عرض طلبك" }),
    paymentFailed: (d) => ({ subject: `لم يكتمل الدفع — الطلب ${d.number}`, heading: "لم تكتمل عملية الدفع", body: [`لم تتم عملية دفع الطلب ${d.number} ولم يتم تأكيد أي خصم. يمكنك المحاولة مجددًا من صفحة الطلب.`], cta: "أعد المحاولة" }),
    shipped: (d) => ({ subject: `تم شحن الطلب ${d.number}`, heading: "طلبك في الطريق", body: [`الناقل: ${d.carrier}`, `رقم التتبع: ${d.tracking}`], cta: d.trackingUrl ? "تتبع الشحنة" : "عرض طلبك" }),
    trackingUpdate: (d) => ({ subject: `تحديث حول الطلب ${d.number}`, heading: "تحديث التوصيل", body: [`الحالة الجديدة: ${d.status}`], cta: "تتبع الشحنة" }),
    delivered: (d) => ({ subject: `تم تسليم الطلب ${d.number}`, heading: "تم تسليم طلبك", body: ["نتمنى أن تُدخل قطعتك روح المغرب إلى منزلك."], cta: "عرض طلبك" }),
    passwordReset: () => ({ subject: "إعادة تعيين كلمة المرور", heading: "أعد تعيين كلمة المرور", body: ["استخدم الزر أدناه لاختيار كلمة مرور جديدة. تنتهي صلاحية الرابط خلال ساعة. إذا لم تطلب ذلك فتجاهل هذه الرسالة."], cta: "اختيار كلمة مرور جديدة" }),
    refund: (d) => ({ subject: `استرداد للطلب ${d.number}`, heading: "تم إصدار الاسترداد", body: [`تم إصدار استرداد بقيمة ${d.amount} للطلب ${d.number}. قد يستغرق ظهوره عدة أيام عمل حسب بنكك.`], cta: "عرض طلبك" }),
    newsletterConfirm: () => ({ subject: "أكّد اشتراكك", heading: "يرجى تأكيد اشتراكك", body: ["أكّد رغبتك في تلقي رسائلنا. إذا لم تطلب ذلك فتجاهل هذه الرسالة ولن يتم اشتراكك."], cta: "تأكيد الاشتراك" }),
    orderLookupCode: (d) => ({ subject: "رمز التحقق الخاص بك", heading: "رمز التحقق الخاص بك", body: [`استخدم هذا الرمز لعرض الطلب ${d.number}: ${d.code}`, "تنتهي صلاحية الرمز خلال 15 دقيقة."] }),
    abandonedCart: (d) => ({ subject: "حقيبتك بانتظارك", heading: "نسيت شيئًا", body: ["القطع التي اخترتها ما زالت في حقيبتك.", d.unsubscribeNote], cta: "العودة إلى الحقيبة" }),
    adminNewOrder: (d) => ({ subject: `طلب جديد ${d.number}`, heading: `طلب جديد ${d.number}`, body: [`الإجمالي: ${d.total}`, `الوجهة: ${d.country}`], cta: "فتح في لوحة الإدارة" }),
    adminMessage: (d) => ({ subject: `${d.kind} جديد`, heading: `${d.kind} جديد من ${d.from}`, body: [d.body], cta: "فتح في لوحة الإدارة" }),
  },
};

function ctaUrl(name: TemplateName, d: Record<string, unknown>): string | undefined {
  if (name === "shipped" || name === "trackingUpdate") return (d.trackingUrl as string) || (d.url as string);
  return d.url as string | undefined;
}

export function renderTemplate<T extends TemplateName>(name: T, locale: Locale, data: TemplateData[T], ctx: Ctx) {
  const c = COPY[locale][name](data);
  const url = ctaUrl(name, data as Record<string, unknown>);
  const lines = "lines" in (data as object) ? (data as unknown as OrderSummary).lines : null;
  const total = "lines" in (data as object) ? (data as unknown as OrderSummary).total : null;
  const dir = locale === "ar" ? "rtl" : "ltr";
  const align = locale === "ar" ? "right" : "left";
  const table = lines
    ? `<table role="presentation" width="100%" style="border-collapse:collapse;margin:24px 0;font-size:14px">${lines
        .map((l) => `<tr><td style="padding:10px 0;border-bottom:1px solid #E8DDCE">${esc(l.name)} × ${l.quantity}</td><td style="padding:10px 0;border-bottom:1px solid #E8DDCE;text-align:${locale === "ar" ? "left" : "right"}">${esc(l.total)}</td></tr>`)
        .join("")}<tr><td style="padding:12px 0;font-weight:600">Total</td><td style="padding:12px 0;font-weight:600;text-align:${locale === "ar" ? "left" : "right"}">${esc(total ?? "")}</td></tr></table>`
    : "";
  const html = `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(c.subject)}</title></head>
<body style="margin:0;background:#F8F5EF;color:#242321;font-family:Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" style="background:#F8F5EF"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="560" style="max-width:560px;width:100%;background:#FFFFFF;border:1px solid #E8DDCE;text-align:${align}">
<tr><td style="padding:32px 40px;border-bottom:1px solid #E8DDCE;text-align:center;font-family:Georgia,serif;letter-spacing:.32em;font-size:15px;color:#242321">${esc(ctx.brandName)}</td></tr>
<tr><td style="padding:40px">
<h1 style="margin:0 0 20px;font-family:Georgia,serif;font-weight:400;font-size:26px;line-height:1.25;color:#242321">${esc(c.heading)}</h1>
${c.body.filter(Boolean).map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#4a4744;white-space:pre-line">${esc(p)}</p>`).join("")}
${table}
${c.cta && url ? `<p style="margin:28px 0 0"><a href="${esc(url)}" style="display:inline-block;background:#263D32;color:#FFFFFF;text-decoration:none;padding:14px 28px;font-size:13px;letter-spacing:.12em;text-transform:uppercase">${esc(c.cta)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:24px 40px;border-top:1px solid #E8DDCE;font-size:12px;color:#7a746c;text-align:center"><a href="${esc(ctx.siteUrl)}" style="color:#A65D42">${esc(ctx.siteUrl.replace(/^https?:\/\//, ""))}</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [c.heading, "", ...c.body, ...(lines ? ["", ...lines.map((l) => `${l.name} × ${l.quantity} — ${l.total}`), `Total: ${total}`] : []), ...(c.cta && url ? ["", `${c.cta}: ${url}`] : [])].join("\n");
  return { subject: `${c.subject} — ${ctx.brandName}`, html, text };
}

export { f as formatCopy };

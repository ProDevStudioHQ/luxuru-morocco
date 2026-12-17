import Link from "next/link";
export default function NotFound() {
  return (
    <div className="container-narrow flex flex-col items-center py-32 text-center">
      <p className="eyebrow">404</p>
      <h1 className="h1 mt-4">Page not found · Page introuvable · الصفحة غير موجودة</h1>
      <Link href="/" className="btn-primary mt-10">Home</Link>
    </div>
  );
}

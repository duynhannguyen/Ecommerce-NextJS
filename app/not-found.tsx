import Link from "next/link";

// Next.js builds this once and renders it with every page, so it holds no data:
// a list of categories would stay as it was at build time.
export default function NotFound() {
  return (
    <main className="flex min-h-56 flex-col items-center justify-center gap-4 py-12 text-center">
      <h1 className="text-xl font-semibold">Không tìm thấy trang này</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Địa chỉ có thể sai, hoặc món này không còn bán nữa.
      </p>
      <Link href="/" className="font-medium underline">
        Về trang chủ
      </Link>
      <Link href="/tim-kiem" className="font-medium underline">
        Tìm sản phẩm
      </Link>
    </main>
  );
}

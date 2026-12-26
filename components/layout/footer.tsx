import Link from "next/link";
import { SHOP_PAGES } from "@/lib/shop-pages";
import { SITE } from "@/lib/site";
import { getNavCategories } from "@/server/catalog/nav";

const ACCOUNT_LINKS = [
  { label: "Đăng nhập", href: "/auth/login" },
  { label: "Đơn của tôi", href: "/dashboard/orders" },
  { label: "Cài đặt", href: "/dashboard/settings" },
];

function LinkColumn({
  title,
  links,
}: {
  title: string;
  links: { label: string; href: string }[];
}) {
  if (links.length === 0) return null;
  return (
    <nav aria-label={`${title}, cuối trang`}>
      <h2 className="text-lg font-bold">{title}</h2>
      <ul>
        {links.map(({ label, href }) => (
          <li key={href}>
            <Link
              href={href}
              prefetch={false}
              className="inline-flex min-h-11 min-w-11 items-center break-words rounded-sm text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-9"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default async function Footer() {
  const categories = await getNavCategories();
  return (
    <footer className="mt-12 border-t bg-muted">
      <div className="mx-auto grid max-w-8xl gap-8 px-4 py-10 sm:grid-cols-2 md:grid-cols-4 md:px-12">
        <div>
          <p className="font-display text-xl font-bold">{SITE.name}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            {SITE.description}
          </p>
        </div>
        <LinkColumn
          title="Danh mục"
          links={categories.map(({ name, slug }) => ({
            label: name,
            href: `/categories/${slug}`,
          }))}
        />
        <LinkColumn title="Tài khoản" links={ACCOUNT_LINKS} />
        <LinkColumn
          title="Hỗ trợ"
          links={SHOP_PAGES.filter((page) => page.ready)}
        />
      </div>
    </footer>
  );
}

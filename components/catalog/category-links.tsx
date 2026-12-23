import Link from "next/link";

export default function CategoryLinks({
  categories,
}: {
  categories: { name: string; slug: string }[];
}) {
  return (
    <nav
      aria-label="Danh mục"
      className="my-4 flex flex-wrap items-center justify-center gap-3"
    >
      {categories.map(({ name, slug }) => (
        <Link
          key={slug}
          href={`/danh-muc/${slug}`}
          className="rounded-full bg-secondary px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}

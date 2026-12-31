import Image from "next/image";
import Link from "next/link";

/** The way into the 3D town: a picture and a link, nothing of three.js. */
export default function TownCard() {
  return (
    <Link
      href="/town"
      prefetch={false}
      className="relative mt-6 block h-44 overflow-hidden sm:h-56 rounded-tile bg-tile-sky text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <Image
        src="/town-card.webp"
        alt=""
        fill
        sizes="(max-width: 1280px) 100vw, 1280px"
        className="object-cover"
      />
      <span className="absolute bottom-3 left-3 max-w-[calc(100%-1.5rem)] rounded-tile bg-white px-4 py-3 shadow-sm">
        <span className="block font-display text-xl font-bold leading-tight">
          Dạo phố 3D
        </span>
        <span className="block text-sm">
          Chọn nhân vật, vào từng tiệm xem hàng.
        </span>
      </span>
    </Link>
  );
}

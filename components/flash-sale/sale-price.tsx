"use client";

import Price from "@/components/product/price";
import { activeOffer, percentOff, type SaleOffer } from "@/lib/flash-sale";
import { useServerNow } from "@/lib/server-clock";
import Countdown from "./countdown";
import SlotBar from "./slot-bar";

const DAY_MS = 24 * 60 * 60 * 1000;

type Props = {
  price: number;
  offers?: SaleOffer[];
  /** The time of the cached page. */
  asOf?: string;
  size?: "md" | "lg";
  /** On the page of a product: the clock and the slots too. */
  detail?: boolean;
};

/**
 * The price of a product. A flash sale changes it by the clock of the server,
 * so the cached page stays the same all day.
 */
export default function SalePrice({ price, offers, asOf, size, detail }: Props) {
  if (!offers || offers.length === 0 || !asOf) {
    return <Price value={price} size={size} />;
  }
  return (
    <LiveSalePrice
      price={price}
      offers={offers}
      asOf={asOf}
      size={size}
      detail={detail}
    />
  );
}

function LiveSalePrice({
  price,
  offers,
  asOf,
  size,
  detail,
}: Props & { offers: SaleOffer[]; asOf: string }) {
  const now = useServerNow(new Date(asOf));
  const time = now.getTime();
  const offer = activeOffer(offers, price, now);
  const soon = offers.find(
    (item) =>
      item.salePrice < price &&
      Date.parse(item.startsAt) > time &&
      Date.parse(item.startsAt) - time <= DAY_MS
  );
  // A sale that runs but has no slots left.
  const gone =
    !offer &&
    offers.find(
      (item) =>
        item.salePrice < price &&
        item.remaining === 0 &&
        Date.parse(item.startsAt) <= time &&
        time < Date.parse(item.endsAt)
    );

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <Price
          value={offer ? offer.salePrice : price}
          listPrice={offer ? price : undefined}
          size={size}
        />
        {offer && (
          <span className="rounded-full bg-sale px-2 py-0.5 text-xs font-bold text-white">
            <span className="sr-only">Giảm </span>
            −{percentOff(price, offer.salePrice)}%
          </span>
        )}
      </div>
      {!offer && soon && !detail && (
        <p className="text-xs font-semibold text-sale">Sắp giảm giá</p>
      )}
      {detail && offer && (
        <div className="flex flex-col gap-2 rounded-tile bg-ink p-3 text-ink-foreground">
          <p className="text-sm font-bold">Flash sale</p>
          <Countdown target={offer.endsAt} asOf={asOf} prefix="Kết thúc" />
          {offer.slots !== null && offer.remaining !== null && (
            <SlotBar slots={offer.slots} remaining={offer.remaining} />
          )}
        </div>
      )}
      {detail && !offer && soon && (
        <div className="flex flex-col gap-2 rounded-tile bg-ink p-3 text-ink-foreground">
          <p className="text-sm font-bold">Sắp giảm giá</p>
          <Countdown target={soon.startsAt} asOf={asOf} prefix="Bắt đầu" />
        </div>
      )}
      {detail && gone && (
        <p role="status" className="text-sm font-semibold text-sale">
          Đã hết suất
        </p>
      )}
    </div>
  );
}

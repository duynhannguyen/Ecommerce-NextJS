import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { parseId } from "@/lib/parse-id";
import { saleStatus } from "@/lib/flash-sale";
import { toVnInput } from "@/lib/vn-time";
import { db } from "@/server";
import { requireAdmin } from "@/server/require-admin";
import { flashSale, flashSaleItem } from "@/server/schema";
import { listProductChoices } from "../data";
import SaleForm from "../sale-form";

export const metadata: Metadata = { title: "Sửa đợt flash sale" };

const EditFlashSale = async ({
  params,
}: {
  params: { id: string };
}) => {
  await requireAdmin();
  const id = parseId(params.id);
  if (id === null) notFound();
  const [sale] = await db.select().from(flashSale).where(eq(flashSale.id, id));
  if (!sale) notFound();
  const items = await db
    .select()
    .from(flashSaleItem)
    .where(eq(flashSaleItem.saleId, id))
    .orderBy(flashSaleItem.id);

  return (
    <SaleForm
      products={await listProductChoices(db)}
      sale={{
        id: sale.id,
        name: sale.name,
        startsAt: toVnInput(sale.startsAt),
        endsAt: toVnInput(sale.endsAt),
        // Worked out here: the browser would use its own clock.
        status: saleStatus(sale, new Date()),
        items: items.map((item) => ({
          productId: item.productId,
          salePrice: item.salePrice,
          slots: item.slots,
          taken: item.taken,
        })),
      }}
    />
  );
};

export default EditFlashSale;

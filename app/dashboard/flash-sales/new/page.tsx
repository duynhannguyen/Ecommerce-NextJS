import type { Metadata } from "next";
import { db } from "@/server";
import { requireAdmin } from "@/server/require-admin";
import { listProductChoices } from "../data";
import SaleForm from "../sale-form";

export const metadata: Metadata = { title: "Tạo đợt flash sale" };

const NewFlashSale = async () => {
  await requireAdmin();
  return <SaleForm products={await listProductChoices(db)} />;
};

export default NewFlashSale;

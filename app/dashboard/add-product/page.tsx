import { requireAdmin } from "@/server/require-admin";
import ProductForm from "./product-form";

const AddProduct = async () => {
  await requireAdmin();

  return <ProductForm />;
};

export default AddProduct;

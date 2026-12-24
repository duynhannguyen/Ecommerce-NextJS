"use client";
import * as z from "zod";
import { useForm } from "react-hook-form";
import { ProductSchema } from "@/types/product-shema";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Tiptap from "./tiptap";
import { useAction } from "next-safe-action/hooks";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { createProduct } from "@/server/actions/create-product";
import { toast } from "sonner";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { withoutUnchangedSlug } from "@/lib/unchanged-slug";
import { getProduct } from "./get-product";

const FACTS = [
  { name: "author", label: "Tác giả" },
  { name: "publisher", label: "Nhà xuất bản" },
  { name: "brand", label: "Thương hiệu" },
] as const;

export default function ProductForm({
  categories,
}: {
  categories: { id: number; name: string }[];
}) {
  const form = useForm<z.infer<typeof ProductSchema>>({
    resolver: zodResolver(ProductSchema),
    defaultValues: {
      title: "",
      descriptions: "",
      price: "",
      categoryId: undefined,
      slug: "",
      author: "",
      publisher: "",
      brand: "",
      gtin: "",
    },
  });
  const router = useRouter();
  const searchParam = useSearchParams();
  const editMode = searchParam.get("id");
  const checkProduct = async (id: number) => {
    if (editMode) {
      const data = await getProduct(id);
      if (data.error) {
        toast.error(data.error);
        router.push("/dashboard/products");
        return;
      }
      if (data.success) {
        const product = data.success;
        form.reset({
          id,
          title: product.title,
          descriptions: product.description,
          price: new Intl.NumberFormat("vi").format(product.price),
          categoryId: product.categoryId ?? undefined,
          slug: product.slug ?? "",
          author: product.author ?? "",
          publisher: product.publisher ?? "",
          brand: product.brand ?? "",
          gtin: product.gtin ?? "",
        });
      }
    }
  };

  useEffect(() => {
    if (editMode) {
      checkProduct(parseInt(editMode));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editMode]);
  const { execute, status } = useAction(createProduct, {
    onError: ({ error }) => {
      toast.dismiss();
      toast.error(error.serverError ?? GENERIC_ERROR);
    },
    onSuccess(data) {
      if (data.data?.success) {
        router.push("/dashboard/products");
        toast.dismiss();
        toast.success(data.data.success);
      }
      if (data.data?.error) {
        toast.dismiss();
        toast.error(data.data.error);
      }
    },
    onExecute() {
      toast.dismiss();
      if (editMode) {
        toast.loading("Đang lưu sản phẩm...");
      } else {
        toast.loading("Đang tạo sản phẩm...");
      }
    },
  });
  // Read during render: react-hook-form tracks only what a render reads.
  const { dirtyFields } = form.formState;
  const onSubmit = (value: z.infer<typeof ProductSchema>) => {
    execute(withoutUnchangedSlug(value, dirtyFields.slug));
  };
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1">{editMode ? "Sửa sản phẩm" : "Thêm sản phẩm"}</CardTitle>
        <CardDescription>
          {editMode
            ? "Sửa thông tin sản phẩm."
            : "Tạo sản phẩm mới. Phân loại và ảnh thêm ở trang Sản phẩm."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem className="p-2">
                  <FormLabel>Tên sản phẩm</FormLabel>
                  <FormControl>
                    <Input placeholder="Nhập tên sản phẩm" {...field} />
                  </FormControl>

                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="slug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Đường dẫn</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Để trống để tự tạo từ tên"
                      {...field}
                      value={field.value ?? ""}
                    />
                  </FormControl>
                  <FormDescription>
                    Đổi đường dẫn sẽ làm link cũ ngừng hoạt động.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="categoryId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Danh mục</FormLabel>
                  <FormControl>
                    <select
                      className="block h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      {...field}
                      value={field.value ?? ""}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                    >
                      <option value="" disabled>
                        Chọn danh mục
                      </option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  {categories.length === 0 ? (
                    <FormDescription>
                      Chưa có danh mục.{" "}
                      <Link className="underline" href="/dashboard/categories">
                        Tạo danh mục trước.
                      </Link>
                    </FormDescription>
                  ) : (
                    editMode &&
                    !field.value && (
                      <FormDescription>
                        Sản phẩm này chưa có danh mục. Bạn chọn một danh mục để
                        lưu.
                      </FormDescription>
                    )
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="descriptions"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mô tả</FormLabel>
                  <FormControl>
                    <Tiptap val={field.value} />
                  </FormControl>

                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Giá</FormLabel>
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="p-2 bg-muted rounded-md text-lg"
                    >
                      &#8363;
                    </span>
                    <FormControl>
                      <Input
                        type="text"
                        placeholder="Giá bán (đồng)"
                        step={5000}
                        {...field}
                        onBlur={(e) => {
                          if (e.target.value === "") {
                            return;
                          }
                          const price = parseInt(
                            e.target.value.replace(/\./g, "")
                          );

                          if (isNaN(price)) {
                            toast.error("Giá phải là số.");
                            form.resetField("price");
                            return;
                          }
                          if (price < 0) {
                            form.resetField("price");
                            toast.error("Giá không được âm.");
                            return;
                          }
                          const newPrice = new Intl.NumberFormat(
                            "vi",
                            {}
                          ).format(price);

                          form.setValue("price", newPrice, {
                            shouldDirty: true,
                            shouldValidate: true,
                          });
                        }}
                        min={0}
                      />
                    </FormControl>
                  </div>

                  <FormMessage />
                </FormItem>
              )}
            />
            {FACTS.map(({ name, label }) => (
              <FormField
                key={name}
                control={form.control}
                name={name}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{label} (không bắt buộc)</FormLabel>
                    <FormControl>
                      <Input {...field} value={field.value ?? ""} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
            <FormField
              control={form.control}
              name="gtin"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mã GTIN / ISBN (không bắt buộc)</FormLabel>
                  <FormControl>
                    <Input
                      inputMode="numeric"
                      {...field}
                      value={field.value ?? ""}
                    />
                  </FormControl>
                  <FormDescription>
                    Số dưới mã vạch: 8, 12, 13 hoặc 14 chữ số.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            {/* Not disabled on invalid input: a click shows what is missing. */}
            <Button
              disabled={status === "executing" || !form.formState.isDirty}
              className="w-full"
              type="submit"
            >
              {editMode ? "Lưu thay đổi" : "Tạo sản phẩm"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

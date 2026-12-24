"use client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { useForm } from "react-hook-form";
import { useAction } from "next-safe-action/hooks";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { addDiscountCode } from "@/server/actions/add-discount-code";
import * as z from "zod";
import { discountCodeSchema } from "@/types/discount-code-schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useState } from "react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import Link from "next/link";
export default function DiscountCodeForm({
  products,
}: {
  products: { title: string; id: number }[];
}) {
  const [allProduct, setAllProduct] = useState(true);
  const [productId, setProductId] = useState<number[]>([]);
  const form = useForm<z.infer<typeof discountCodeSchema>>({
    resolver: zodResolver(discountCodeSchema),
    defaultValues: {
      couponCode: "",
      discountType: "Percented",
      discountAmount: 0,
      products: [],
      allProduct: true,
    },
  });
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());

  const { execute, status } = useAction(addDiscountCode, {
    onError: ({ error }) => {
      toast.dismiss();
      toast.error(error.serverError ?? GENERIC_ERROR);
    },
    onExecute: () => {
      toast.loading("Đang tạo mã...", { duration: 500 });
    },
    onSuccess: ({ data }) => {
      if (data?.success) {
        form.reset();
        toast.dismiss();
        toast.success(data.success, { duration: 500 });
      }
      if (data?.error) {
        toast.dismiss();
        toast.error(data.error, { duration: 500 });
      }
    },
  });
  const selectedProduct = useCallback(
    (id: number) => {
      const allSelectedProduct = [...productId, id];
      const existingId = productId.includes(id);
      if (existingId) {
        const filterId = allSelectedProduct.filter(
          (productId) => productId !== id
        );
        setProductId(filterId);
        form.setValue("products", filterId);
        return;
      }
      setProductId(allSelectedProduct);
      form.setValue("products", allSelectedProduct);
    },
    [productId]
  );
  const onSubmit = (values: z.infer<typeof discountCodeSchema>) => {
    execute(values);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle as="h1">Tạo mã giảm giá</CardTitle>
          <Button asChild variant="outline">
            <Link href={"/dashboard/coupon"}>Danh sách mã</Link>
          </Button>
        </div>
        <CardDescription>
          {" "}
          Tạo mã mới cho sản phẩm của shop{" "}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="couponCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mã giảm giá</FormLabel>
                  <FormControl>
                    <Input placeholder="Nhập mã, ví dụ: SACHHAY10" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex flex-col gap-4 sm:flex-row sm:gap-8">
              <FormField
                control={form.control}
                name="discountType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Kiểu giảm </FormLabel>
                    <FormControl>
                      <RadioGroup
                        id="discountType"
                        defaultValue="Percented"
                        {...field}
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem
                            value="Percented"
                            onClick={() =>
                              form.setValue("discountType", "Percented")
                            }
                            id="Percented"
                          />
                          <Label htmlFor="Percented">Theo phần trăm</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem
                            value="Fixed"
                            onClick={() =>
                              form.setValue("discountType", "Fixed")
                            }
                            id="Fixed"
                          />
                          <Label htmlFor="Fixed">Số tiền cố định</Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="discountAmount"
                render={({ field }) => (
                  <FormItem className="flex-grow">
                    <FormLabel>Mức giảm</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="limit"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Số lượt dùng</FormLabel>
                  <FormControl>
                    <Input type="number" {...field} />
                  </FormControl>
                  <FormDescription>
                    {" "}
                    Để trống nếu không giới hạn{" "}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="expiresAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Ngày hết hạn</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="datetime-local"
                      min={today.toJSON().split(":").slice(0, -1).join(":")}
                      className="w-max"
                      value={undefined}
                    />
                  </FormControl>
                  <FormDescription>
                    Để trống nếu không hết hạn
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="allProduct"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start space-x-2 space-y-0">
                  <FormLabel className="cursor-pointer" htmlFor={field.name}>
                    Tất cả sản phẩm
                  </FormLabel>
                  <FormControl>
                    <Checkbox
                      id={field.name}
                      checked={allProduct}
                      onCheckedChange={(e) => {
                        setAllProduct(e === true);
                        form.setValue("allProduct", e === true);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              name="products"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <div
                      className="grid grid-cols-1 gap-2 lg:grid-cols-3 md:grid-cols-2 mb-3 "
                      {...field}
                    >
                      {products.map((item) => (
                        <div
                          className="flex min-h-11 min-w-0 items-center justify-between gap-2 [overflow-wrap:anywhere]"
                          key={item.id}
                        >
                          <Label
                            className={cn(
                              allProduct
                                ? "text-muted-foreground cursor-not-allowed "
                                : null,
                              "cursor-pointer"
                            )}
                            htmlFor={String(item.id)}
                          >
                            {" "}
                            {item.title}
                          </Label>
                          <Checkbox
                            id={String(item.id)}
                            value={item.id}
                            disabled={allProduct}
                            onCheckedChange={() => selectedProduct(item.id)}
                          />
                        </div>
                      ))}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              className="w-full transition-all duration-300 ease-in-out "
              disabled={
                status === "executing" ||
                !form.formState.isValid ||
                !form.formState.isDirty
              }
              type="submit"
            >
              Tạo mã
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

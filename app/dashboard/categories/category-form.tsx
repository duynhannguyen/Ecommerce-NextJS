"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useAction } from "next-safe-action/hooks";
import Image from "next/image";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { UploadButton } from "@/app/api/uploadthing/upload";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORY_COLORS } from "@/lib/category-colors";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { withoutUnchangedSlug } from "@/lib/unchanged-slug";
import { saveCategory } from "@/server/actions/save-category";
import { CategorySchema } from "@/types/category-schema";

export type CategoryRow = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  color: (typeof CATEGORY_COLORS)[number];
  image: string | null;
};

const COLOR_NAMES: Record<CategoryRow["color"], string> = {
  butter: "Vàng bơ",
  pink: "Hồng",
  mint: "Xanh bạc hà",
  sky: "Xanh da trời",
  yellow: "Vàng",
};

export default function CategoryForm({
  category,
  onSaved,
  onCancel,
}: {
  category?: CategoryRow;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const form = useForm<z.infer<typeof CategorySchema>>({
    resolver: zodResolver(CategorySchema),
    defaultValues: {
      id: category?.id,
      name: category?.name ?? "",
      slug: category?.slug ?? "",
      description: category?.description ?? "",
      color: category?.color ?? CATEGORY_COLORS[0],
      image: category?.image ?? "",
    },
  });
  const image = form.watch("image");
  // A save during an upload would store the category without the new image.
  const [uploading, setUploading] = useState(false);
  // Read during render: react-hook-form tracks only what a render reads.
  const { dirtyFields } = form.formState;

  const { execute, status } = useAction(saveCategory, {
    onSuccess({ data }) {
      if (data?.error) toast.error(data.error);
      if (data?.success) {
        toast.success(data.success);
        onSaved();
      }
    },
    onError: ({ error }) => {
      toast.error(error.serverError ?? GENERIC_ERROR);
    },
  });

  const setImage = (url: string) =>
    form.setValue("image", url, { shouldDirty: true, shouldValidate: true });

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {category ? `Sửa danh mục ${category.name}` : "Thêm danh mục"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((values) =>
              execute(withoutUnchangedSlug(values, dirtyFields.slug))
            )}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tên danh mục</FormLabel>
                  <FormControl>
                    <Input {...field} />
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
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mô tả</FormLabel>
                  <FormControl>
                    <Textarea {...field} value={field.value ?? ""} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Màu nền</FormLabel>
                  <FormControl>
                    <select
                      className="block h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      {...field}
                    >
                      {CATEGORY_COLORS.map((color) => (
                        <option key={color} value={color}>
                          {COLOR_NAMES[color]}
                        </option>
                      ))}
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="image"
              render={() => (
                <FormItem>
                  <FormLabel>Ảnh danh mục</FormLabel>
                  {image && (
                    <div className="flex items-center gap-3">
                      <Image
                        src={image}
                        alt="Ảnh danh mục hiện tại"
                        width={80}
                        height={80}
                        className="h-20 w-20 rounded-md object-cover"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setImage("")}
                      >
                        Bỏ ảnh
                      </Button>
                    </div>
                  )}
                  <UploadButton
                    endpoint="categoryUploader"
                    className="items-start ut-button:bg-primary ut-button:text-primary-foreground"
                    content={{
                      button: ({ ready, isUploading }) =>
                        isUploading
                          ? "Đang tải ảnh..."
                          : ready
                          ? "Chọn ảnh"
                          : "Đang chuẩn bị...",
                      allowedContent: "Một ảnh, tối đa 2MB",
                    }}
                    onUploadBegin={() => setUploading(true)}
                    onClientUploadComplete={(files) => {
                      setUploading(false);
                      setImage(files[0].url);
                    }}
                    onUploadError={() => {
                      setUploading(false);
                      toast.error(
                        "Chưa tải được ảnh. Bạn chọn ảnh tối đa 2MB rồi thử lại nhé."
                      );
                    }}
                  />
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex gap-3">
              <Button
                type="submit"
                disabled={uploading || status === "executing"}
              >
                {uploading
                  ? "Đang tải ảnh…"
                  : category
                  ? "Lưu thay đổi"
                  : "Thêm danh mục"}
              </Button>
              {category && (
                <Button type="button" variant="outline" onClick={onCancel}>
                  Thôi
                </Button>
              )}
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

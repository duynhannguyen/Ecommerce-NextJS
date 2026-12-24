"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useAction } from "next-safe-action/hooks";
import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { useForm, type Control } from "react-hook-form";
import { toast } from "sonner";
import * as z from "zod";
import { UploadButton } from "@/app/api/uploadthing/upload";
import BannerSlide from "@/components/home/banner-slide";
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
import {
  BANNER_COLOR_NAMES,
  BANNER_COLORS,
  BANNER_KINDS,
  BANNER_STYLES,
  BannerSchema,
  BUTTON_MAX,
  TITLE_MAX,
  type BannerColor,
  type BannerKind,
  type BannerView,
} from "@/lib/banner";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { cn } from "@/lib/utils";
import { saveBanner } from "@/server/actions/save-banner";

export type BannerRow = {
  id: number;
  kind: BannerKind;
  title: string | null;
  buttonLabel: string | null;
  href: string;
  imageUrl: string;
  mobileImageUrl: string | null;
  alt: string | null;
  color: BannerColor;
  /** datetime-local text in Vietnam time, or "". */
  startsAt: string;
  endsAt: string;
};

type Values = z.input<typeof BannerSchema>;
type PictureName = "imageUrl" | "mobileImageUrl";

const KIND_LABELS: Record<BannerKind, string> = {
  text: "Chữ và ảnh sản phẩm",
  image: "Ảnh thiết kế sẵn",
};

const UPLOAD_ERROR =
  "Chưa tải được ảnh. Bạn chọn ảnh tối đa 4MB rồi thử lại nhé.";

function TextField({
  control,
  name,
  label,
  hint,
  ...input
}: {
  control: Control<Values>;
  name: "title" | "buttonLabel" | "href" | "alt" | "startsAt" | "endsAt";
  label: string;
  hint?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input {...input} {...field} value={field.value ?? ""} />
          </FormControl>
          {hint && <FormDescription>{hint}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function PictureField({
  control,
  name,
  label,
  onChange,
  onBusy,
}: {
  control: Control<Values>;
  name: PictureName;
  label: string;
  onChange: (url: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem role="group" aria-label={label} data-picture={name}>
          <p className="text-sm font-medium leading-none">{label}</p>
          {field.value && (
            <div className="flex items-center gap-3">
              <Image
                src={field.value}
                alt={`${label} hiện tại`}
                width={80}
                height={80}
                className="h-20 w-20 rounded-md object-cover"
              />
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => onChange("")}
              >
                Bỏ ảnh
              </Button>
            </div>
          )}
          <UploadButton
            endpoint="bannerUploader"
            className="items-start ut-button:h-11 ut-button:bg-primary ut-button:text-primary-foreground ut-allowed-content:text-muted-foreground"
            content={{
              button: ({ ready, isUploading }) =>
                isUploading
                  ? "Đang tải ảnh..."
                  : ready
                  ? "Chọn ảnh"
                  : "Đang chuẩn bị...",
              allowedContent: "Một ảnh, tối đa 4MB",
            }}
            onUploadBegin={() => onBusy(true)}
            onClientUploadComplete={(files) => {
              onBusy(false);
              onChange(files[0].url);
            }}
            onUploadError={() => {
              onBusy(false);
              toast.error(UPLOAD_ERROR);
            }}
          />
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export default function BannerForm({
  banner,
  onSaved,
  onCancel,
}: {
  banner?: BannerRow;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const form = useForm<Values>({
    resolver: zodResolver(BannerSchema),
    defaultValues: {
      id: banner?.id,
      kind: banner?.kind ?? "text",
      title: banner?.title ?? "",
      buttonLabel: banner?.buttonLabel ?? "",
      href: banner?.href ?? "",
      imageUrl: banner?.imageUrl ?? "",
      mobileImageUrl: banner?.mobileImageUrl ?? "",
      alt: banner?.alt ?? "",
      color: banner?.color ?? "blue",
      startsAt: banner?.startsAt ?? "",
      endsAt: banner?.endsAt ?? "",
    },
  });
  const values = form.watch();
  const isImage = values.kind === "image";
  // A save during an upload would store the banner without the new picture.
  // One flag for each picture: a refused file reports an error without a begin.
  const [busy, setBusy] = useState<Partial<Record<PictureName, boolean>>>({});
  const uploading = Boolean(busy.imageUrl || busy.mobileImageUrl);
  const onBusy = (name: PictureName) => (value: boolean) =>
    setBusy((current) => ({ ...current, [name]: value }));

  // The form is below the list: the focus shows where the edit happens.
  const { setFocus } = form;
  useEffect(() => {
    if (banner) setFocus("href");
    // Once, when the edit starts. A refresh of the list must not move the focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { execute, status } = useAction(saveBanner, {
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

  const submit = form.handleSubmit(
    (data) => execute(data),
    (errors) => {
      // The upload button is not a field that the form can focus.
      const first = Object.keys(errors)[0];
      if (first === "imageUrl" || first === "mobileImageUrl") {
        document
          .querySelector<HTMLInputElement>(`[data-picture="${first}"] input`)
          ?.focus();
      }
    }
  );
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    // A half-filled date box has the value "", which would mean "now".
    const halfFilled = Array.from(
      event.currentTarget.querySelectorAll<HTMLInputElement>(
        "input[type=datetime-local]"
      )
    ).filter((input) => input.validity.badInput);
    if (halfFilled.length === 0) return submit(event);
    event.preventDefault();
    for (const { name } of halfFilled) {
      form.setError(name as "startsAt" | "endsAt", {
        message: "Bạn điền đủ ngày và giờ, hoặc xóa trắng ô này.",
      });
    }
    halfFilled[0].focus();
  };

  const setPicture = (name: PictureName) => (url: string) =>
    form.setValue(name, url, { shouldDirty: true, shouldValidate: true });

  const preview: BannerView = {
    id: 0,
    kind: values.kind,
    title: values.title ?? "",
    buttonLabel: values.buttonLabel ?? "",
    href: values.href,
    imageUrl: values.imageUrl,
    mobileImageUrl: values.mobileImageUrl || null,
    alt: values.alt ?? "",
    color: values.color,
    startsAt: null,
    endsAt: null,
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{banner ? "Sửa banner" : "Thêm banner"}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <Form {...form}>
          <form
            noValidate
            onSubmit={onSubmit}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="kind"
              render={({ field }) => (
                <FormItem>
                  <fieldset className="flex flex-wrap gap-x-6">
                    <legend className="text-sm font-medium">Kiểu</legend>
                    {BANNER_KINDS.map((kind) => (
                      <label
                        key={kind}
                        className="flex min-h-11 items-center gap-2 text-sm"
                      >
                        <input
                          type="radio"
                          className="h-4 w-4 accent-primary"
                          name={field.name}
                          value={kind}
                          checked={field.value === kind}
                          onChange={() => field.onChange(kind)}
                        />
                        {KIND_LABELS[kind]}
                      </label>
                    ))}
                  </fieldset>
                  <FormMessage />
                </FormItem>
              )}
            />

            {!isImage && (
              <>
                <TextField
                  control={form.control}
                  name="title"
                  label="Tiêu đề"
                  hint={`Tối đa ${TITLE_MAX} ký tự.`}
                  maxLength={TITLE_MAX}
                />
                <TextField
                  control={form.control}
                  name="buttonLabel"
                  label="Chữ trên nút"
                  maxLength={BUTTON_MAX}
                />
              </>
            )}
            <TextField
              control={form.control}
              name="href"
              label="Link"
              hint="Đường dẫn trong shop, ví dụ /san-pham/so-tay, hoặc https://."
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />

            {isImage && (
              <p className="text-sm text-muted-foreground">
                Desktop 1120×1040, mobile 1280×800. Chữ trong ảnh Google không
                đọc được, nên hãy viết mô tả.
              </p>
            )}
            <PictureField
              control={form.control}
              name="imageUrl"
              label={isImage ? "Ảnh desktop" : "Ảnh sản phẩm"}
              onChange={setPicture("imageUrl")}
              onBusy={onBusy("imageUrl")}
            />
            {isImage && (
              <PictureField
                control={form.control}
                name="mobileImageUrl"
                label="Ảnh mobile (không bắt buộc)"
                onChange={setPicture("mobileImageUrl")}
                onBusy={onBusy("mobileImageUrl")}
              />
            )}
            <TextField
              control={form.control}
              name="alt"
              label={isImage ? "Mô tả ảnh" : "Mô tả ảnh (không bắt buộc)"}
              maxLength={200}
            />

            <FormField
              control={form.control}
              name="color"
              render={({ field }) => (
                <FormItem>
                  <fieldset className="flex flex-wrap gap-x-5">
                    <legend className="text-sm font-medium">Màu nền</legend>
                    {BANNER_COLORS.map((color) => (
                      <label
                        key={color}
                        className="flex min-h-11 items-center gap-2 text-sm"
                      >
                        <input
                          type="radio"
                          className="h-4 w-4 accent-primary"
                          name={field.name}
                          value={color}
                          checked={field.value === color}
                          onChange={() => field.onChange(color)}
                        />
                        <span
                          aria-hidden="true"
                          className={cn(
                            "h-5 w-5 rounded-full border border-input",
                            BANNER_STYLES[color].surface
                          )}
                        />
                        {BANNER_COLOR_NAMES[color]}
                      </label>
                    ))}
                  </fieldset>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                control={form.control}
                name="startsAt"
                type="datetime-local"
                label="Chạy từ"
                hint="Để trống là chạy ngay."
              />
              <TextField
                control={form.control}
                name="endsAt"
                type="datetime-local"
                label="Đến"
                hint="Để trống là không hết hạn."
              />
            </div>

            <div className="flex gap-3">
              <Button
                type="submit"
                className="h-11"
                disabled={uploading || status === "executing"}
              >
                {uploading ? "Đang tải ảnh…" : "Lưu"}
              </Button>
              {banner && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={onCancel}
                >
                  Thôi
                </Button>
              )}
            </div>
          </form>
        </Form>

        <div className="flex flex-wrap items-start gap-4">
          <figure className="w-full max-w-[560px]">
            <figcaption className="mb-1 text-sm font-semibold">
              Xem trước desktop
            </figcaption>
            <div className="aspect-[560/520]">
              <BannerSlide banner={preview} view="desktop" heading="p" />
            </div>
          </figure>
          <figure className="w-full max-w-[640px]">
            <figcaption className="mb-1 text-sm font-semibold">
              Xem trước mobile
            </figcaption>
            <div className="aspect-[640/400]">
              <BannerSlide banner={preview} view="mobile" heading="p" />
            </div>
          </figure>
        </div>
      </CardContent>
    </Card>
  );
}

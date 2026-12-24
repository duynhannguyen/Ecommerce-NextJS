"use client";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";

import * as z from "zod";
import { useForm } from "react-hook-form";
import { ReviewSchema } from "@/types/reviews-schema";
import { zodResolver } from "@hookform/resolvers/zod";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAction } from "next-safe-action/hooks";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { addReviews } from "@/server/actions/add-review";
import { toast } from "sonner";
import { useId } from "react";
export default function ReviewForm({ productId }: { productId: number }) {
  const { execute, status } = useAction(addReviews, {
    onError: ({ error }) => {
      toast.error(error.serverError ?? GENERIC_ERROR);
    },
    onSuccess: (data) => {
      if (data.data?.error) {
        toast.error(data.data?.error);
      }
      if (data.data?.success) {
        toast.success(data.data.success);
        form.reset();
      }
    },
  });
  const form = useForm<z.infer<typeof ReviewSchema>>({
    resolver: zodResolver(ReviewSchema),
    defaultValues: {
      rating: 0,
      comments: "",
      productId,
    },
  });
  const group = useId();
  const ratingStars = [1, 2, 3, 4, 5];
  const onSubmit = (values: z.infer<typeof ReviewSchema>) => {
    execute({ rating: values.rating, comments: values.comments, productId });
  };
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" className="w-full sm:w-auto" variant="secondary">
          Viết đánh giá
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <Form {...form}>
          <form className=" space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              control={form.control}
              name="comments"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nhận xét của bạn</FormLabel>
                  <FormControl>
                    <Textarea {...field} placeholder="Ít nhất 10 ký tự" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="rating"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Số sao</FormLabel>
                  <FormControl>
                    {/* Real radios: the arrow keys move between the stars. */}
                    <div
                      role="radiogroup"
                      aria-label="Số sao"
                      className="flex"
                    >
                      {ratingStars.map((star) => (
                        <label
                          key={star}
                          className="relative flex h-11 w-11 cursor-pointer items-center justify-center"
                        >
                          <input
                            ref={star === 1 ? field.ref : undefined}
                            type="radio"
                            name={group}
                            aria-label={`${star} sao`}
                            checked={field.value === star}
                            onChange={() => field.onChange(star)}
                            className="peer absolute inset-0 cursor-pointer opacity-0"
                          />
                          <Star
                            aria-hidden="true"
                            size={28}
                            className={cn(
                              "pointer-events-none rounded-sm text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring motion-safe:transition-transform motion-safe:peer-hover:scale-110",
                              field.value >= star
                                ? "fill-primary"
                                : "fill-muted",
                            )}
                          />
                        </label>
                      ))}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              disabled={status === "executing"}
              type="submit"
              className="w-full "
            >
              {status === "executing" ? "Đang gửi..." : "Gửi đánh giá"}
            </Button>
          </form>
        </Form>
      </PopoverContent>
    </Popover>
  );
}

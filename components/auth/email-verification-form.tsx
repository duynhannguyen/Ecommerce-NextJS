"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { cn } from "@/lib/utils";
import { verifyEmail } from "@/server/actions/verify-email";
import { VerifyEmailSchema } from "@/types/verify-email-schema";
import { Button } from "../ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../ui/form";
import { Input } from "../ui/input";
import AuthCard from "./auth-card";
import FormError from "./form-error";
import FormSuccess from "./form-success";

const EmailVerificationForm = () => {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const form = useForm<z.infer<typeof VerifyEmailSchema>>({
    resolver: zodResolver(VerifyEmailSchema),
    defaultValues: { token: token ?? "", password: "" },
  });

  // When the action signs the user in it redirects, and onSuccess is for the
  // other cases.
  const { execute, status } = useAction(verifyEmail, {
    onSuccess: ({ data }) => {
      if (data?.error) setError(data.error);
      if (data?.success) {
        setSuccess(data.success);
        router.push("/auth/login");
      }
    },
    onError: ({ error }) => setError(error.serverError ?? GENERIC_ERROR),
  });

  const onSubmit = (values: z.infer<typeof VerifyEmailSchema>) => {
    setError("");
    execute(values);
  };

  return (
    <AuthCard
      cardTitle="Xác nhận email"
      BackButtonLabel="Quay lại đăng nhập"
      BackButtonHref="/auth/login"
      showSocials={false}
    >
      {!token ? (
        <FormError message="Link xác nhận không đúng." />
      ) : (
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <p className="text-sm">
              Nhập mật khẩu bạn đã đặt khi đăng ký để xác nhận email.
            </p>
            <FormField
              name="password"
              control={form.control}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mật khẩu</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="current-password"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormSuccess message={success} />
            <FormError message={error} />
            <Button size="sm" variant="link" asChild>
              <Link href="/auth/reset">Quên mật khẩu</Link>
            </Button>
            <Button
              type="submit"
              disabled={status === "executing"}
              className={cn("w-full", status === "executing" && "animate-pulse")}
            >
              Xác nhận email
            </Button>
          </form>
        </Form>
      )}
    </AuthCard>
  );
};

export default EmailVerificationForm;

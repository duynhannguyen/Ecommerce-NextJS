"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect } from "react";
import { Button, buttonVariants } from "@/components/ui/button";

const ErrorPage = ({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) => {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
  }, [error]);

  // reset() alone renders the same failed answer of the server again.
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <div className="flex min-h-56 w-full flex-col items-center justify-center gap-4 py-16 text-center">
      <h1 className="max-w-xl text-2xl font-extrabold leading-tight">
        Trang chưa tải được. Bạn thử lại nhé.
      </h1>
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={retry}>
          Thử lại
        </Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Về trang chủ
        </Link>
      </div>
    </div>
  );
};

export default ErrorPage;

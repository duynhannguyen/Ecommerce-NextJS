"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

const ErrorPage = ({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) => {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-56 w-full flex-col items-center justify-center gap-4 px-4 py-12 text-center">
      <h2 className="text-xl font-semibold">Đã có lỗi xảy ra</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        Chưa tải được trang này. Bạn đợi một chút rồi thử lại nhé.
      </p>
      <Button type="button" onClick={() => reset()}>
        Thử lại
      </Button>
    </div>
  );
};

export default ErrorPage;

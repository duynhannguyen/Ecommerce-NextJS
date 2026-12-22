"use client";

import { verifyEmail } from "@/server/actions/verify-email";
import { GENERIC_ERROR } from "@/lib/generic-error";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import AuthCard from "./auth-card";
import FormSuccess from "./form-success";
import FormError from "./form-error";

const EmailVerificationForm = () => {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  // The token works once, and React can run an effect twice.
  const called = useRef(false);

  useEffect(() => {
    if (called.current) return;
    called.current = true;
    if (!token) {
      setError("Link xác nhận không đúng.");
      return;
    }
    verifyEmail({ token })
      .then((result) => {
        if (result?.data?.success) {
          setSuccess(result.data.success);
          router.push("/auth/login");
          return;
        }
        setError(result?.data?.error ?? result?.serverError ?? GENERIC_ERROR);
      })
      .catch(() => setError(GENERIC_ERROR));
  }, [token, router]);

  return (
    <AuthCard
      cardTitle="Verify your account"
      BackButtonLabel="Back to login"
      BackButtonHref="/auth/login"
      showSocials={false}
    >
      <div className="flex items-center flex-col w-full justify-center ">
        <p> {!success && !error ? "Đang xác nhận email…" : null} </p>
      </div>
      <FormSuccess message={success} />
      <FormError message={error} />
    </AuthCard>
  );
};

export default EmailVerificationForm;

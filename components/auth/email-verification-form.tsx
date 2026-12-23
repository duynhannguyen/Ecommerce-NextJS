"use client";

import { verifyEmail } from "@/server/actions/verify-email";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import AuthCard from "./auth-card";
import FormSuccess from "./form-success";
import FormError from "./form-error";

const EmailVerificationForm = () => {
  const token = useSearchParams().get("token");
  const router = useRouter();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const handleVerification = useCallback(() => {
    if (success || error) return;
    if (!token) {
      setError("Token not found");
      return;
    }
    verifyEmail({ token }).then((result) => {
      const data = result?.data;
      if (!data || data.error) {
        setError(data?.error ?? "Something went wrong");
        return;
      }
      if (data.success) {
        setSuccess(data.success);
        router.push("/auth/login");
      }
    });
  }, []);

  useEffect(() => {
    handleVerification();
  }, []);

  return (
    <AuthCard
      cardTitle="Verify your account"
      BackButtonLabel="Back to login"
      BackButtonHref="/auth/login"
      showSocials={false}
    >
      <div className="flex items-center flex-col w-full justify-center ">
        <p> {!success && !error ? "Verifying email" : null} </p>
      </div>
      <FormSuccess message={success} />
      <FormError message={error} />
    </AuthCard>
  );
};

export default EmailVerificationForm;

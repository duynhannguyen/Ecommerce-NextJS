import type { Metadata } from "next";
import { Suspense } from "react";
import EmailVerificationForm from "@/components/auth/email-verification-form";

export const metadata: Metadata = { title: "Xác nhận email" };

// The form reads the token from the URL, so the static HTML stops here.
const newVerification = () => (
  <Suspense>
    <EmailVerificationForm />
  </Suspense>
);

export default newVerification;

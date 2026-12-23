import type { Metadata } from "next";
import EmailVerificationForm from "@/components/auth/email-verification-form";

export const metadata: Metadata = { title: "Xác nhận email" };

const newVerification = () => <EmailVerificationForm />;

export default newVerification;

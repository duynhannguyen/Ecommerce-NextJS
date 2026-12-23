import type { Metadata } from "next";
import RegisterForm from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Đăng ký" };

const Register = () => {
  return <RegisterForm />;
};

export default Register;

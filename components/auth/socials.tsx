"use client";

import { signIn } from "next-auth/react";
import { Button } from "../ui/button";
import { FcGoogle } from "react-icons/fc";
import { FaGithub } from "react-icons/fa6";
const Socials = ({ callbackUrl = "/" }: { callbackUrl?: string }) => {
  return (
    <div className="flex flex-col items-center w-full gap-4 ">
      <Button
        variant={"outline"}
        className="flex w-full gap-2 px-3 sm:gap-4"
        onClick={() =>
          signIn("google", {
            redirect: false,
            callbackUrl,
          })
        }
      >
        <p>Đăng nhập bằng Google</p>
        <FcGoogle className="w-5 h-5" />
      </Button>
      <Button
        variant={"outline"}
        className="flex w-full gap-2 px-3 sm:gap-4"
        onClick={() =>
          signIn("github", {
            redirect: false,
            callbackUrl,
          })
        }
      >
        <p>Đăng nhập bằng GitHub</p>
        <FaGithub className="w-5 h-5" />
      </Button>
    </div>
  );
};

export default Socials;

"use client";

import { signOut } from "next-auth/react";
import type { Account } from "./account-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Image from "next/image";
import { LogOut, SettingsIcon, TruckIcon } from "lucide-react";
import { useRouter } from "next/navigation";

const UserButton = ({ user }: { user: Account }) => {
  const router = useRouter();
  return (
    <div>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label="Tài khoản của bạn"
          className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Avatar className="bg-primary/25 w-7 h-7 ">
            {user.image && (
              <Image
                src={user.image}
                alt={user.name ?? "Ảnh đại diện"}
                fill={true}
                sizes="(max-width: 40px) 100vw, (max-width: 40) 50vw, 33vw"
                priority={true}
              />
            )}
            {!user.image && (
              <AvatarFallback>
                <div className="font-bold ">
                  {user.name?.charAt(0).toLocaleUpperCase()}
                </div>
              </AvatarFallback>
            )}
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64 p-6 " align="end">
          <div className="mb-4 p-4 flex flex-col gap-1 items-center rounded-lg  bg-primary/10">
            {user.image && (
              <Image
                className="rounded-full"
                src={user.image}
                alt={user.name ?? "Ảnh đại diện"}
                width={36}
                height={36}
                sizes="36px"
              />
            )}
            <p className=" font-bold text-xs"> {user.name} </p>
            <span className="text-xs font-medium text-secondary-foreground ">
              {" "}
              {user.email}{" "}
            </span>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => router.push("/dashboard/orders")}
            className=" group min-h-11 py-2 font-medium cursor-pointer transition-all  ease-in-out "
          >
            {" "}
            <TruckIcon
              size={15}
              className="mr-3 motion-safe:group-hover:translate-x-1 transition-all duration-300 "
            />{" "}
            Đơn của tôi
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => router.push("/dashboard/settings")}
            className=" group min-h-11 py-2 font-medium cursor-pointer transition-all  ease-in-out "
          >
            {" "}
            <SettingsIcon
              size={15}
              className="mr-3 motion-safe:group-hover:rotate-180 transition-all duration-300 ease-in-out"
            />{" "}
            Cài đặt
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => signOut()}
            className=" group min-h-11 py-2 focus:bg-destructive/30 font-medium cursor-pointer transition-all ease-in-out "
          >
            <LogOut
              size={15}
              className="mr-3 motion-safe:group-hover:scale-75 transition-all duration-300 ease-in-out"
            />{" "}
            Đăng xuất
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

export default UserButton;

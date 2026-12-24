"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/**
 * The picture of an account, or the first letter of the name when there is no
 * picture or it does not load. Not next/image: that one stays broken.
 */
export const UserAvatar = ({
  src,
  name,
  className,
}: {
  src?: string | null;
  name?: string | null;
  className?: string;
}) => (
  <Avatar className={cn("bg-primary/25", className)}>
    {src && (
      <AvatarImage
        src={src}
        alt={name ?? "Ảnh đại diện"}
        className="object-cover"
      />
    )}
    <AvatarFallback className="bg-transparent font-bold">
      {name?.charAt(0).toLocaleUpperCase()}
    </AvatarFallback>
  </Avatar>
);

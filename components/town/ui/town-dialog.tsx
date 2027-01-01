"use client";

import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { focusTown } from "./focus-town";

/** A dialog over the town. On a phone it is at the bottom of the screen. */
export default function TownDialog({
  title,
  description,
  onClose,
  onEscapeKeyDown,
  className,
  children,
}: {
  title: string;
  description: string;
  onClose(): void;
  /** Runs before Escape closes the dialog. preventDefault keeps it open. */
  onEscapeKeyDown?(event: KeyboardEvent): void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          "max-h-[85dvh] max-w-md grid-cols-[minmax(0,1fr)] overflow-y-auto overscroll-contain max-sm:bottom-0 max-sm:top-auto max-sm:max-w-none max-sm:translate-y-0 max-sm:rounded-t-tile max-sm:px-4 max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))]",
          className,
        )}
        onEscapeKeyDown={onEscapeKeyDown}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          focusTown();
        }}
      >
        <DialogHeader className="px-0 pr-10 text-left">
          <DialogTitle className="break-words text-xl leading-tight">
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

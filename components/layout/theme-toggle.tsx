"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const THEMES = [
  { value: "light", label: "Sáng" },
  { value: "dark", label: "Tối" },
  { value: "system", label: "Theo máy" },
];

export default function ThemeToggle() {
  // `theme` is unknown on the server. Only the open menu shows it, and the
  // class of <html> picks the icon, so the HTML of the server stays correct.
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Giao diện sáng tối">
          <Sun aria-hidden="true" size={20} className="dark:hidden" />
          <Moon aria-hidden="true" size={20} className="hidden dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup
          aria-label="Giao diện"
          value={theme}
          onValueChange={setTheme}
        >
          {THEMES.map(({ value, label }) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              className="min-h-11 cursor-pointer"
            >
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

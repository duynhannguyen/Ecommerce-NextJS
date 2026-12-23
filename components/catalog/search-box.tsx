"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/format-price";
import { cn } from "@/lib/utils";

type Item = { slug: string; title: string; price: number; image: string };

const DELAY_MS = 200;
const FAILED = "Chưa tìm được. Bạn thử lại nhé.";

/**
 * A combobox with suggestions. It is a plain GET form too, so it works before
 * the JavaScript loads.
 */
export default function SearchBox({
  defaultValue = "",
}: {
  defaultValue?: string;
}) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // A Vietnamese keyboard builds a word in steps: do not search half of it.
  const [composing, setComposing] = useState(false);
  // The answer of one term. An answer for an older term is not shown.
  const [answer, setAnswer] = useState<{ term: string; items: Item[] | null }>({
    term: "",
    items: [],
  });
  const term = value.trim();

  // Back and forward change the query of the page, not this component.
  useEffect(() => setValue(defaultValue), [defaultValue]);

  useEffect(() => {
    if (!open || composing || !term) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let items: Item[] | null = null;
      try {
        const response = await fetch(
          `/api/tim-kiem?q=${encodeURIComponent(term)}`,
          { signal: controller.signal },
        );
        if (response.ok) items = (await response.json()).items;
      } catch {
        // A network error shows the same message as a server error.
      }
      if (controller.signal.aborted) return;
      setAnswer({ term, items });
      setActive(-1);
    }, DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, open, composing]);

  const current = open && term !== "" && answer.term === term;
  const items = (current && answer.items) || [];
  const expanded = items.length > 0;
  let status = "";
  if (current) {
    if (!answer.items) status = FAILED;
    else if (expanded) status = `Có ${items.length} gợi ý.`;
    else status = "Không có gợi ý nào.";
  }

  function close() {
    setOpen(false);
    setActive(-1);
  }

  function go(url: string) {
    close();
    router.push(url);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter and the arrows belong to the keyboard while it builds a word.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (!expanded) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) =>
        index < 0 && step < 0
          ? items.length - 1
          : (index + step + items.length) % items.length,
      );
    } else if (event.key === "Enter" && items[active]) {
      event.preventDefault();
      go(`/san-pham/${items[active].slug}`);
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (open) close();
      else setValue("");
    } else if (event.key === "Home" || event.key === "End") {
      setActive(-1);
    }
  }

  return (
    <form
      action="/tim-kiem"
      role="search"
      className="relative mb-4"
      onSubmit={(event) => {
        event.preventDefault();
        go(`/tim-kiem?q=${encodeURIComponent(term)}`);
      }}
    >
      <Input
        type="search"
        name="q"
        value={value}
        placeholder="Tìm sách, sổ, bút…"
        aria-label="Tìm sách, sổ, bút"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={
          items[active] ? `${listId}-${active}` : undefined
        }
        autoComplete="off"
        maxLength={80}
        enterKeyHint="search"
        onChange={(event) => {
          setValue(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        onKeyDown={onKeyDown}
        onBlur={close}
      />
      <p role="status" className="sr-only">
        {status}
      </p>
      {current && !expanded && (
        <p
          aria-hidden="true"
          className="absolute z-50 mt-1 w-full rounded-md border bg-popover p-3 text-sm text-muted-foreground shadow-md"
        >
          {status}
        </p>
      )}
      <ul
        id={listId}
        role="listbox"
        aria-label="Gợi ý"
        hidden={!expanded}
        className="absolute z-50 mt-1 max-h-96 w-full overflow-y-auto rounded-md border bg-popover p-1 shadow-md"
      >
        {items.map((item, index) => (
          <li
            key={item.slug}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-sm p-2 text-sm",
              index === active && "bg-accent text-accent-foreground",
            )}
            // The input keeps the focus, so a click does not close the list first.
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => setActive(index)}
            onClick={() => go(`/san-pham/${item.slug}`)}
          >
            <Image
              src={item.image}
              alt=""
              width={40}
              height={50}
              className="h-[50px] w-10 shrink-0 rounded object-cover"
            />
            <span className="min-w-0 flex-1 truncate">{item.title}</span>
            <span className="shrink-0 font-medium tabular-nums">
              {formatPrice(item.price)}
            </span>
          </li>
        ))}
      </ul>
    </form>
  );
}

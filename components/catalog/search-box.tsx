"use client";

import { Search } from "lucide-react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/format-price";
import { cn } from "@/lib/utils";
import { nextActive, showSuggestions, type Answer } from "./suggestions";

type Item = { slug: string; title: string; price: number; image: string };

const DELAY_MS = 200;

/**
 * A combobox with suggestions. It is a plain GET form too, so it works before
 * the JavaScript loads.
 */
export default function SearchBox({
  defaultValue = "",
  label,
  onPick,
}: {
  defaultValue?: string;
  /** Names the landmark of a page that has a second search box. */
  label?: string;
  /**
   * Takes the chosen product instead of a page. Enter takes the first one, and
   * waits for the answer if it is not here yet.
   */
  onPick?(slug: string): void;
}) {
  const router = useRouter();
  // The header keeps this box between pages, except to or from the search page.
  const pathname = usePathname();
  const listId = useId();
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [answer, setAnswer] = useState<Answer<Item> | null>(null);
  /** Counts Enter while the box waits for the answer. 0: nobody waits. */
  const [entered, setEntered] = useState(0);
  const pickLatest = useRef(pick);
  const term = value.trim();
  const answered = answer?.term === term && answer.items !== null;

  useEffect(() => {
    pickLatest.current = pick;
  });

  // A new page, or back and forward, start again with the query of the page.
  useEffect(() => {
    setValue(defaultValue);
    setOpen(false);
    setActive(-1);
  }, [defaultValue, pathname]);

  useEffect(() => {
    if (!open || !term || answered) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let items: Item[] | null = null;
      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(term)}`,
          { signal: controller.signal },
        );
        if (response.ok) items = (await response.json()).items;
      } catch {
        // A network error shows the same message as a server error.
      }
      if (controller.signal.aborted) return;
      setAnswer({ term, items });
      setActive(-1);
      if (entered && items?.[0]) pickLatest.current(items[0].slug);
    }, entered ? 0 : DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, open, answered, entered]);

  const { items, fresh, status } = showSuggestions(open, term, answer);
  const expanded = items.length > 0;
  // An item of an older list is never the active one.
  const shown = fresh && items[active] ? active : -1;

  function close() {
    setOpen(false);
    setActive(-1);
    setEntered(0);
  }

  function go(url: string) {
    close();
    router.push(url);
  }

  function pick(slug: string) {
    if (!onPick) return go(`/product/${slug}`);
    close();
    onPick(slug);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Enter and the arrows belong to the keyboard while it builds a word.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      if (!expanded || !fresh) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = nextActive(shown, step, items.length);
      setActive(next);
      document
        .getElementById(`${listId}-${next}`)
        ?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && shown >= 0) {
      event.preventDefault();
      pick(items[shown].slug);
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
      action="/search"
      role="search"
      aria-label={label}
      className="relative"
      onSubmit={(event) => {
        event.preventDefault();
        if (onPick) {
          const first = answered && answer.items?.[0];
          if (first) pick(first.slug);
          else {
            setOpen(true);
            setEntered(entered + 1);
          }
          return;
        }
        go(`/search?q=${encodeURIComponent(term)}`);
      }}
    >
      <Input
        className="rounded-full bg-secondary pl-4 pr-12 text-secondary-foreground sm:h-11"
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
          shown >= 0 ? `${listId}-${shown}` : undefined
        }
        autoComplete="off"
        maxLength={80}
        enterKeyHint="search"
        onChange={(event) => {
          const next = event.target.value;
          setValue(next);
          setOpen(true);
          setEntered(0);
          if (next.trim() !== term) setActive(-1);
          // An empty box starts again, without the old list.
          if (!next.trim()) setAnswer(null);
        }}
        onKeyDown={onKeyDown}
        onBlur={close}
      />
      <button
        type="submit"
        aria-label="Tìm"
        className="group absolute right-0 top-0 flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2">
          <Search aria-hidden="true" size={16} />
        </span>
      </button>
      <p role="status" className="sr-only">
        {status}
      </p>
      {status !== "" && !expanded && (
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
        // The input keeps the focus, so a click or a drag on the scroll bar
        // does not close the list.
        onMouseDown={(event) => event.preventDefault()}
        className="absolute z-50 mt-1 max-h-96 w-full overflow-y-auto rounded-md border bg-popover p-1 shadow-md"
      >
        {items.map((item, index) => (
          <li
            key={item.slug}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === shown}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-sm p-2 text-sm",
              index === shown && "bg-accent text-accent-foreground",
            )}
            onMouseMove={() => setActive(index)}
            onClick={() => pick(item.slug)}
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

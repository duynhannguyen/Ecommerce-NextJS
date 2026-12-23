"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import SearchBox from "@/components/catalog/search-box";

const SEARCH_PATH = "/tim-kiem";

function QuerySearchBox() {
  const query = useSearchParams().get("q") ?? "";
  return <SearchBox defaultValue={query.trim().slice(0, 80)} />;
}

/**
 * The one search box of each page. Only the search page reads the query: on a
 * static page useSearchParams would leave the box out of the HTML of the server.
 */
export default function HeaderSearch() {
  if (usePathname() !== SEARCH_PATH) return <SearchBox />;
  return (
    <Suspense fallback={<SearchBox />}>
      <QuerySearchBox />
    </Suspense>
  );
}

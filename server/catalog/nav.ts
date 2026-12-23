import "server-only";
import { cache } from "react";
import { headerDb } from "..";
import { errorKind } from "../orders/log-failure";
import { listNavCategories } from "./queries";

/**
 * For the header and the footer, read once per request. It never throws: the
 * 404 page and the dashboard must still show without the categories.
 */
export const getNavCategories = cache(async () => {
  try {
    return await listNavCategories(headerDb);
  } catch (error) {
    console.error("Could not read the categories of the header", errorKind(error));
    return [];
  }
});

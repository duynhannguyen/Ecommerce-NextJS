import "server-only";
import { cache } from "react";
import { headerDb } from "..";
import { errorKind } from "../orders/log-failure";
import { loadSaleWindows } from "../flash-sale/windows";
import { listNavCategories, listProducts } from "./queries";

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

/**
 * For the 404 page, which Next.js renders with every page of the shop, so it
 * reads through the 60 second cache too. It never throws.
 */
export const getNewestProducts = cache(async () => {
  try {
    return await listProducts(headerDb, {}, 4);
  } catch (error) {
    console.error("Could not read the newest products", errorKind(error));
    return [];
  }
});

/**
 * When the sales run, for the link "Flash sale" in the header. The browser
 * shows the link only in the time that fits. It never throws.
 */
export const getSaleWindows = cache(async () => {
  try {
    return await loadSaleWindows(headerDb, new Date());
  } catch (error) {
    console.error("Could not read the flash sales of the header", errorKind(error));
    return { windows: [], asOf: new Date(0).toISOString() };
  }
});

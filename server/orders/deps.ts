import "server-only";
import { db } from "..";
import type { Db, RunTx } from "../db-types";
import { runTx } from "../tx";
import { stripePort, type StripePort } from "./stripe-port";

export type OrderDeps = {
  db: Db;
  tx: RunTx;
  stripe: StripePort;
  now: () => Date;
};

export const orderDeps: OrderDeps = {
  db,
  tx: runTx,
  stripe: stripePort,
  now: () => new Date(),
};

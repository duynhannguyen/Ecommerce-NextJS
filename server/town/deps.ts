import "server-only";
import { db } from "..";
import { runTx } from "../tx";
import type { TownDeps } from "./profile";

export const townDeps: TownDeps = { db, tx: runTx, now: () => new Date() };

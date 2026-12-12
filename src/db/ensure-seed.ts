import { count } from "drizzle-orm";
import { db } from "./index";
import { constituencies } from "./schema";
import { runSeed } from "./seed";

let seedPromise: Promise<void> | null = null;
let verifiedSeeded = false;

export async function ensureSeeded(): Promise<void> {
  if (verifiedSeeded) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      const [{ value }] = await db.select({ value: count() }).from(constituencies);
      if (value === 0) {
        await runSeed();
      }
      verifiedSeeded = true;
    } catch (err) {
      console.error("ensureSeeded check skipped or failed:", err);
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}

import "server-only";
/**
 * Where the hide log is kept.
 *  - Online (Vercel): Upstash Redis, set up from the Vercel Marketplace. Vercel
 *    adds KV_REST_API_URL / KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL /
 *    UPSTASH_REDIS_REST_TOKEN) to the project's settings.
 *  - On this computer and in tests: kept in memory (HIDES_STORE=memory, or any
 *    non-production run). Lost when the app restarts, which is fine there.
 *  - Production with neither: hiding is refused with a clear message, rather
 *    than pretending to hide something that another server copy can't see.
 */
import { randomUUID } from "node:crypto";
import { findBrand } from "../data";
import { SECTION_KEYS, activeSections, endHide, newHide, type HideError, type HideRecord, type SectionKey } from "./rules";

type Store = { all(): Promise<HideRecord[]>; put(h: HideRecord): Promise<void> };

const KEY = "hides";

function memoryStore(): Store {
  const g = globalThis as unknown as { __hides?: Map<string, HideRecord> };
  g.__hides ??= new Map();
  const m = g.__hides;
  return {
    all: async () => [...m.values()],
    put: async (h) => void m.set(h.id, h),
  };
}

function redisStore(url: string, token: string): Store {
  const call = async (cmd: string[]) => {
    const r = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(cmd),
      cache: "no-store",
    });
    if (!r.ok) throw new Error(`Redis ${cmd[0]} failed: ${r.status}`);
    return ((await r.json()) as { result: unknown }).result;
  };
  return {
    all: async () => {
      const flat = ((await call(["HGETALL", KEY])) ?? []) as string[];
      const out: HideRecord[] = [];
      for (let i = 1; i < flat.length; i += 2) out.push(JSON.parse(flat[i]));
      return out;
    },
    put: async (h) => void (await call(["HSET", KEY, h.id, JSON.stringify(h)])),
  };
}

/**
 * Finds the Upstash REST address and token. Vercel may add a custom prefix
 * to their names (e.g. STORAGE_KV_REST_API_URL), so any "…REST_API_URL" /
 * "…REST_URL" setting with a matching "…TOKEN" is accepted. Read-only tokens
 * are skipped, since hiding needs to write.
 */
export function findRedisConfig(env: Record<string, string | undefined> = process.env): { url: string; token: string } | null {
  for (const name of Object.keys(env).sort()) {
    const m = name.match(/^(.*)(REST_API_URL|REDIS_REST_URL)$/);
    if (!m || !env[name]?.startsWith("https://")) continue;
    const tokenName = name.replace(/URL$/, "TOKEN");
    const token = env[tokenName];
    if (token) return { url: env[name]!, token };
  }
  return null;
}

function store(): Store | null {
  const redis = findRedisConfig();
  if (redis) return redisStore(redis.url, redis.token);
  if (process.env.HIDES_STORE === "memory" || process.env.NODE_ENV !== "production") return memoryStore();
  return null;
}

const byNewest = (a: HideRecord, b: HideRecord) => b.createdAt.localeCompare(a.createdAt);

/** The full log, newest first (optionally for one brand). */
export async function hideLog(brandId?: string): Promise<HideRecord[]> {
  const s = store();
  if (!s) return [];
  const all = await s.all();
  return all.filter((h) => !brandId || h.brandId === brandId).sort(byNewest);
}

/**
 * Sections to remove from a brand's report right now.
 * If the log can't be read, hide every hideable section: it is safer to show
 * the brand less for a moment than to show something the admin hid.
 */
export async function hiddenSectionsFor(brandId: string, now = new Date()): Promise<SectionKey[]> {
  try {
    return activeSections(await hideLog(brandId), brandId, now);
  } catch (e) {
    console.error("Could not read the hide log; hiding all hideable sections.", e);
    return [...SECTION_KEYS];
  }
}

export async function createHide(input: Record<string, unknown>, now = new Date()): Promise<HideRecord | HideError | "no-storage"> {
  const s = store();
  if (!s) return "no-storage";
  const h = newHide(
    { brandId: input.brandId, section: input.section, reason: input.reason, hiddenBy: input.hiddenBy },
    { brandExists: (id) => !!findBrand(id), log: await s.all(), now, id: randomUUID() },
  );
  if (typeof h !== "string") await s.put(h);
  return h;
}

export async function removeHide(id: unknown, removedBy: unknown, now = new Date()): Promise<HideRecord | HideError | "no-storage"> {
  const s = store();
  if (!s) return "no-storage";
  const h = endHide(await s.all(), id, removedBy, now);
  if (typeof h !== "string") await s.put(h);
  return h;
}

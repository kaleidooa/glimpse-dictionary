import { openDB, type IDBPDatabase } from "idb";
import catalog from "../../packs/v1/index.json";
import {
  PACK_FORMAT,
  PACK_SHARDS,
  packShard,
  type PackEntry,
  type PackFile,
  type PackShard,
} from "./pack-format";

/**
 * Where language packs are downloaded from: plain files in the project's public repository.
 * A development build can point elsewhere with VITE_PACK_BASE.
 */
export const PACK_BASE: string =
  (import.meta.env?.VITE_PACK_BASE as string | undefined) ||
  "https://raw.githubusercontent.com/kaleidooa/glimpse-dictionary/main/packs/v1/";
export type PackInfo = {
  file: string;
  bytes: number;
  raw: number;
  words: number;
  senses: number;
  forms: number;
  sha256: string;
};
/** The packs known when this build was made: enough to list them and their sizes without a request. */
export const packCatalog = catalog.packs as Record<string, PackInfo>;
export type InstalledPack = {
  pair: string;
  words: number;
  senses: number;
  shards: number;
  bytes: number;
  sha256: string;
  installed: number;
  license: string;
  attribution: string;
};
export type PackHit = {
  entries?: PackEntry[];
  forms?: string[];
  reading?: string;
};
const MAX_PACK_BYTES = 64 * 1024 * 1024;
const CHANNEL = "glimpse-packs";
let database: Promise<IDBPDatabase> | undefined;
const db = () =>
  (database ??= openDB("glimpse-packs", 1, {
    upgrade(upgrade) {
      upgrade.createObjectStore("meta", { keyPath: "pair" });
      upgrade.createObjectStore("shards");
    },
  }));
const shardKey = (pair: string, index: number) =>
  `${pair}/${String(index).padStart(4, "0")}`;
const shardRange = (pair: string) => IDBKeyRange.bound(`${pair}/`, `${pair}/￿`);

function announce() {
  try {
    const channel = new BroadcastChannel(CHANNEL);
    channel.postMessage("changed");
    channel.close();
  } catch {
    /* Other open pages pick the change up when they next read. */
  }
  listeners.forEach((listener) => listener());
}
const listeners = new Set<() => void>();
/** Calls back when a pack is installed or removed, here or in another page of this origin. */
export function subscribePacks(listener: () => void) {
  listeners.add(listener);
  let channel: BroadcastChannel | undefined;
  try {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = () => listener();
    // Under Node an open channel would keep the process alive.
    (channel as { unref?: () => void }).unref?.();
  } catch {
    /* No cross-page notice in this environment. */
  }
  return () => {
    listeners.delete(listener);
    channel?.close();
  };
}
export async function installedPacks(): Promise<InstalledPack[]> {
  return (await db()).getAll("meta");
}
export async function installedPack(
  pair: string,
): Promise<InstalledPack | undefined> {
  return (await db()).get("meta", pair);
}
export async function removePack(pair: string) {
  const tx = (await db()).transaction(["meta", "shards"], "readwrite");
  await tx.objectStore("shards").delete(shardRange(pair));
  await tx.objectStore("meta").delete(pair);
  await tx.done;
  announce();
}
const hex = (buffer: ArrayBuffer) =>
  [...new Uint8Array(buffer)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
async function unpack(bytes: Uint8Array): Promise<unknown> {
  const stream = new Response(bytes as BodyInit).body!.pipeThrough(
    new DecompressionStream("gzip"),
  );
  return JSON.parse(await new Response(stream).text());
}
function validPack(value: unknown, pair: string): value is PackFile {
  const file = value as Partial<PackFile> | null;
  return (
    !!file &&
    file.format === PACK_FORMAT &&
    file.pair === pair &&
    Array.isArray(file.shards) &&
    file.shards.length > 0 &&
    file.shards.length <= 4096 &&
    file.shards.every(
      (shard) =>
        shard && typeof shard === "object" && typeof shard.e === "object",
    )
  );
}
export type InstallOptions = {
  signal?: AbortSignal;
  /** Bytes received so far and the size of the download. */
  progress?: (loaded: number, total: number) => void;
  request?: typeof fetch;
  base?: string;
};
/** Downloads one pack, checks it against the published checksum and stores it on this device. */
export async function installPack(
  pair: string,
  { signal, progress, request = fetch, base = PACK_BASE }: InstallOptions = {},
): Promise<InstalledPack> {
  const options: RequestInit = {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  };
  const listing = await request(base + "index.json", options);
  if (!listing.ok) throw new Error("Pack list unavailable");
  const info = ((await listing.json()) as { packs?: Record<string, PackInfo> })
    .packs?.[pair];
  if (
    !info ||
    typeof info.file !== "string" ||
    !/^[a-z]{2}-[a-z]{2}\.bin$/.test(info.file) ||
    !(info.bytes > 0 && info.bytes <= MAX_PACK_BYTES)
  )
    throw new Error("Pack not published");
  const response = await request(base + info.file, options);
  if (!response.ok || !response.body) throw new Error("Pack unavailable");
  const reader = response.body.getReader();
  const bytes = new Uint8Array(info.bytes);
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (loaded + value.length > info.bytes) {
      await reader.cancel().catch(() => {});
      throw new Error("Pack is larger than published");
    }
    bytes.set(value, loaded);
    loaded += value.length;
    progress?.(loaded, info.bytes);
  }
  if (
    loaded !== info.bytes ||
    hex(await crypto.subtle.digest("SHA-256", bytes)) !== info.sha256
  )
    throw new Error("Pack failed its checksum");
  const file = await unpack(bytes);
  if (!validPack(file, pair)) throw new Error("Pack has an unknown format");
  signal?.throwIfAborted();
  const meta: InstalledPack = {
    pair,
    words: Number(file.words) || 0,
    senses: Number(file.senses) || 0,
    shards: file.shards.length,
    bytes: info.bytes,
    sha256: info.sha256,
    installed: Date.now(),
    license: String(file.license ?? "").slice(0, 80),
    attribution: String(file.attribution ?? "").slice(0, 400),
  };
  const tx = (await db()).transaction(["meta", "shards"], "readwrite");
  const shards = tx.objectStore("shards");
  await shards.delete(shardRange(pair));
  file.shards.forEach((shard, index) => {
    void shards.put(shard, shardKey(pair, index));
  });
  await tx.objectStore("meta").put(meta);
  await tx.done;
  announce();
  return meta;
}

/** Reads installed packs one shard at a time and keeps the recent shards in memory. */
export class PackReader {
  private shards = new Map<string, Promise<PackShard | undefined>>();
  private metas = new Map<string, Promise<InstalledPack | undefined>>();
  private stop: () => void;
  constructor() {
    this.stop = subscribePacks(() => this.clear());
  }
  clear() {
    this.shards.clear();
    this.metas.clear();
  }
  dispose() {
    this.stop();
    this.clear();
  }
  meta(pair: string) {
    let meta = this.metas.get(pair);
    if (!meta) {
      meta = installedPack(pair).catch(() => undefined);
      this.metas.set(pair, meta);
    }
    return meta;
  }
  private shard(pair: string, index: number) {
    const key = shardKey(pair, index);
    const cached = this.shards.get(key);
    if (cached) {
      this.shards.delete(key);
      this.shards.set(key, cached);
      return cached;
    }
    const pending = db()
      .then((open) => open.get("shards", key) as Promise<PackShard | undefined>)
      .catch(() => {
        this.shards.delete(key);
        return undefined;
      });
    this.remember(key, pending);
    return pending;
  }
  // Room for one whole pack, 20 MB of text at most: finding a word in unspaced text asks widely.
  private remember(key: string, pending: Promise<PackShard | undefined>) {
    this.shards.set(key, pending);
    if (this.shards.size > PACK_SHARDS)
      this.shards.delete(this.shards.keys().next().value!);
  }
  /** Reads the parts of a pack that a set of spellings falls in together, ahead of asking one by one. */
  async warm(pair: string, keys: Iterable<string>) {
    const meta = await this.meta(pair);
    if (!meta) return;
    const missing = new Set<string>();
    for (const key of keys) {
      const shard = shardKey(pair, packShard(key, meta.shards));
      if (!this.shards.has(shard)) missing.add(shard);
    }
    if (missing.size < 2) return;
    try {
      const tx = (await db()).transaction("shards");
      for (const key of missing)
        this.remember(
          key,
          (tx.store.get(key) as Promise<PackShard | undefined>).catch(() => {
            this.shards.delete(key);
            return undefined;
          }),
        );
      await tx.done;
    } catch {
      // Each part is read again on its own when it is asked for.
    }
  }
  /** What the pack holds under one spelling, or null when the pack is not installed. */
  async get(pair: string, key: string): Promise<PackHit | null> {
    const meta = await this.meta(pair);
    if (!meta) return null;
    const shard = await this.shard(pair, packShard(key, meta.shards));
    if (!shard) return {};
    const own = <T>(map: Record<string, T> | undefined) =>
      map && Object.hasOwn(map, key) ? map[key] : undefined;
    return {
      entries: own(shard.e)?.filter(
        (entry) => typeof entry?.g === "string" && entry.g.trim(),
      ),
      forms: own(shard.f)?.filter((form) => typeof form === "string"),
      reading: own(shard.r),
    };
  }
}

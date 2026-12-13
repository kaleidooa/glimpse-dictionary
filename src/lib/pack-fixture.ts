// Test helper: builds a small language pack and the two responses a download asks for.
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import {
  PACK_FORMAT,
  packShard,
  type PackEntry,
  type PackShard,
} from "./pack-format";

export function packFixture(
  pair: string,
  entries: Record<string, PackEntry[]>,
  forms: Record<string, string[]> = {},
  readings: Record<string, string> = {},
  shardCount = 4,
) {
  const shards: PackShard[] = Array.from({ length: shardCount }, () => ({
    e: {},
  }));
  for (const [word, list] of Object.entries(entries))
    shards[packShard(word, shardCount)].e[word] = list;
  for (const [form, lemmas] of Object.entries(forms))
    (shards[packShard(form, shardCount)].f ??= {})[form] = lemmas;
  for (const [word, reading] of Object.entries(readings))
    (shards[packShard(word, shardCount)].r ??= {})[word] = reading;
  const [source, target] = pair.split("-");
  const file = {
    format: PACK_FORMAT,
    pair,
    source,
    target,
    words: Object.keys(entries).length,
    senses: Object.values(entries).reduce((sum, list) => sum + list.length, 0),
    forms: Object.keys(forms).length,
    license: "CC BY-SA 4.0",
    attribution: "Test pack",
    shards,
  };
  const bytes = new Uint8Array(gzipSync(Buffer.from(JSON.stringify(file))));
  const info = {
    file: `${pair}.bin`,
    bytes: bytes.length,
    raw: JSON.stringify(file).length,
    words: file.words,
    senses: file.senses,
    forms: file.forms,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
  const request = (async (input: RequestInfo | URL) =>
    String(input).endsWith("index.json")
      ? new Response(
          JSON.stringify({ format: PACK_FORMAT, packs: { [pair]: info } }),
        )
      : new Response(bytes)) as typeof fetch;
  return { bytes, info, request, file };
}

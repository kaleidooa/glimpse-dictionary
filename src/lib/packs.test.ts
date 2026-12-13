import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, it, vi } from "vitest";
import { packFixture } from "./pack-fixture";

let packs: typeof import("./packs");
beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("indexedDB", new IDBFactory());
  packs = await import("./packs");
});
const spanish = () =>
  packFixture(
    "es-ko",
    {
      libro: [{ g: "책", p: "noun" }],
      poder: [{ g: "할 수 있다", p: "verb" }],
    },
    { puedo: ["poder"] },
  );
it("downloads a pack, checks it and reads it back one spelling at a time", async () => {
  const { request, info } = spanish();
  const progress = vi.fn();
  const fetcher = vi.fn(request);
  const meta = await packs.installPack("es-ko", {
    request: fetcher,
    base: "https://packs.test/v1/",
    progress,
  });
  expect(fetcher.mock.calls.map((call) => String(call[0]))).toEqual([
    "https://packs.test/v1/index.json",
    "https://packs.test/v1/es-ko.bin",
  ]);
  // Nothing about the reader goes with the request.
  for (const call of fetcher.mock.calls)
    expect(call[1]).toMatchObject({
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
  expect(progress).toHaveBeenLastCalledWith(info.bytes, info.bytes);
  expect(meta).toMatchObject({ pair: "es-ko", words: 2, sha256: info.sha256 });
  expect(await packs.installedPacks()).toHaveLength(1);
  const reader = new packs.PackReader();
  expect((await reader.get("es-ko", "libro"))?.entries).toEqual([
    { g: "책", p: "noun" },
  ]);
  expect((await reader.get("es-ko", "puedo"))?.forms).toEqual(["poder"]);
  expect(await reader.get("es-ko", "constructor")).toEqual({});
  // A pair that was never downloaded is told apart from a word that is missing.
  expect(await reader.get("ja-ko", "本")).toBeNull();
  reader.dispose();
});
it("stores nothing when the download does not match the published checksum", async () => {
  const { request, bytes } = spanish();
  const tampered = bytes.slice();
  tampered[tampered.length - 9] ^= 0xff;
  await expect(
    packs.installPack("es-ko", {
      request: (async (input: RequestInfo | URL) =>
        String(input).endsWith("index.json")
          ? request(input)
          : new Response(tampered)) as typeof fetch,
    }),
  ).rejects.toThrow("checksum");
  expect(await packs.installedPacks()).toEqual([]);
});
it("refuses a pair that is not published or a file name that could leave the pack folder", async () => {
  const { request, info } = spanish();
  await expect(packs.installPack("es-ja", { request })).rejects.toThrow(
    "not published",
  );
  await expect(
    packs.installPack("es-ko", {
      request: (async () =>
        new Response(
          JSON.stringify({
            packs: { "es-ko": { ...info, file: "../../secret.bin" } },
          }),
        )) as typeof fetch,
    }),
  ).rejects.toThrow("not published");
  await expect(
    packs.installPack("es-ko", {
      request: (async () => new Response("", { status: 404 })) as typeof fetch,
    }),
  ).rejects.toThrow();
});
it("replaces a pack on a second download and forgets it when removed", async () => {
  await packs.installPack("es-ko", { request: spanish().request });
  const reader = new packs.PackReader();
  expect((await reader.get("es-ko", "libro"))?.entries?.[0].g).toBe("책");
  const next = packFixture("es-ko", { libro: [{ g: "책, 서적" }] });
  await packs.installPack("es-ko", { request: next.request });
  // The reader drops what it had cached when a pack changes.
  expect((await reader.get("es-ko", "libro"))?.entries?.[0].g).toBe("책, 서적");
  expect((await reader.get("es-ko", "poder"))?.entries).toBeUndefined();
  await packs.removePack("es-ko");
  expect(await reader.get("es-ko", "libro")).toBeNull();
  expect(await packs.installedPacks()).toEqual([]);
  reader.dispose();
});
it("lists every published pack with its size", () => {
  const pairs = Object.keys(packs.packCatalog);
  expect(pairs).toHaveLength(19);
  expect(pairs).not.toContain("en-ko");
  for (const info of Object.values(packs.packCatalog)) {
    expect(info.bytes).toBeGreaterThan(100_000);
    expect(info.sha256).toMatch(/^[0-9a-f]{64}$/);
  }
});

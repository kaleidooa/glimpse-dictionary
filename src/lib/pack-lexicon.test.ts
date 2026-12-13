import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, expect, it, vi } from "vitest";
import { packFixture } from "./pack-fixture";
import type { PackEntry } from "./pack-format";
import type { Pair } from "./languages";

let lexicon: import("./pack-lexicon").PackLexicon;
let install: (
  pair: string,
  entries: Record<string, PackEntry[]>,
  forms?: Record<string, string[]>,
  readings?: Record<string, string>,
) => Promise<unknown>;
beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("indexedDB", new IDBFactory());
  const packs = await import("./packs");
  lexicon = new (await import("./pack-lexicon")).PackLexicon();
  install = (pair, entries, forms, readings) =>
    packs.installPack(pair, {
      request: packFixture(pair, entries, forms, readings).request,
    });
});
const pair = (source: Pair["source"], target: Pair["target"]): Pair => ({
  source,
  target,
});
it("says when a pair has no pack on the device", async () => {
  expect(await lexicon.ready(pair("es", "ko"))).toBe(false);
  expect(await lexicon.lookup("libro", pair("es", "ko"))).toBeNull();
  await install("es-ko", { libro: [{ g: "책" }] });
  expect(await lexicon.ready(pair("es", "ko"))).toBe(true);
});
it("explains a Spanish word through its dictionary form, regular or listed", async () => {
  await install(
    "es-ko",
    {
      libro: [{ g: "책", p: "noun" }],
      poder: [
        { g: "할 수 있다", p: "verb" },
        { g: "힘", p: "noun", t: "power", w: "en" },
      ],
      hablar: [{ g: "말하다", p: "verb" }],
    },
    { puedo: ["poder"] },
  );
  const book = await lexicon.lookup("Libros", pair("es", "ko"));
  expect(book).toMatchObject({
    word: "Libros",
    lemma: "libro",
    language: "ko",
    matchedBy: "inflection",
    status: "found",
    license: "CC BY-SA 4.0",
  });
  expect(book!.senses).toEqual([
    { meaning: "책", partOfSpeech: "명사", headword: "libro" },
  ]);
  expect(book!.sourceLinks).toEqual([
    { label: "libro", url: "https://ko.wiktionary.org/wiki/libro" },
  ]);
  const can = await lexicon.lookup("puedo", pair("es", "ko"));
  expect(can!.lemma).toBe("poder");
  expect(can!.meaning).toBe("할 수 있다; 힘");
  // Each entry is credited to the Wiktionary page it came from.
  expect(can!.sourceLinks!.map((link) => link.url)).toEqual([
    "https://ko.wiktionary.org/wiki/poder",
    "https://en.wiktionary.org/wiki/power",
  ]);
  expect((await lexicon.lookup("hablaron", pair("es", "ko")))!.lemma).toBe(
    "hablar",
  );
  expect(await lexicon.lookup("xyzzy", pair("es", "ko"))).toBeNull();
});
it("finds the stem of a Korean word under its particles and endings", async () => {
  await install(
    "ko-en",
    {
      학교: [{ g: "school", p: "noun" }],
      먹다: [{ g: "to eat", p: "verb" }],
      돕다: [{ g: "to help", p: "verb" }],
      학: [{ g: "crane", p: "noun" }],
      도: [{ g: "degree", p: "noun" }],
      돌다: [{ g: "to turn", p: "verb" }],
      나: [{ g: "I", p: "pron" }],
      나다: [{ g: "to come out", p: "verb" }],
    },
    { 도와: ["돕다"] },
  );
  const school = await lexicon.lookup("학교에서", pair("ko", "en"));
  expect(school).toMatchObject({ lemma: "학교", matchedBy: "inflection" });
  expect(school!.senses![0]).toEqual({
    meaning: "school",
    partOfSpeech: "noun",
    headword: "학교",
  });
  expect((await lexicon.lookup("먹었습니다", pair("ko", "en")))!.lemma).toBe(
    "먹다",
  );
  const help = await lexicon.lookup("도와서", pair("ko", "en"));
  expect(help!.lemma).toBe("돕다");
  // A long stem that explains the word is not followed by its first syllable alone.
  expect(help!.lemmas).toEqual(["돕다"]);
  expect(school!.lemmas).toEqual(["학교"]);
  // A word of one stem syllable keeps every reading of that syllable.
  expect((await lexicon.lookup("나는", pair("ko", "en")))!.lemmas).toEqual([
    "나",
    "나다",
  ]);
});
it("reads Japanese through inflection, kana spellings and readings", async () => {
  await install(
    "ja-ko",
    {
      食べる: [{ g: "먹다", p: "verb" }],
      本: [{ g: "책", p: "noun" }],
      図書館: [{ g: "도서관", p: "noun" }],
      読む: [{ g: "읽다", p: "verb" }],
    },
    { たべる: ["食べる"] },
    { 食べる: "たべる", 図書館: "としょかん" },
  );
  const ate = await lexicon.lookup("食べました", pair("ja", "ko"));
  expect(ate).toMatchObject({
    lemma: "食べる",
    phonetic: "たべる",
    matchedBy: "inflection",
  });
  expect((await lexicon.lookup("たべる", pair("ja", "ko")))!.lemma).toBe(
    "食べる",
  );
  // Handed more than one word, the lookup falls back to the leading part.
  expect((await lexicon.lookup("図書館で", pair("ja", "ko")))!.lemma).toBe(
    "図書館",
  );
});
it("settles where a word starts and ends in text without spaces", async () => {
  await install("ja-ko", {
    食べる: [{ g: "먹다" }],
    本: [{ g: "책" }],
    日本: [{ g: "일본" }],
    日本語: [{ g: "일본어" }],
    読む: [{ g: "읽다" }],
  });
  const ja = pair("ja", "ko");
  // 日本語の本を読みました: pointing at 本 inside 日本語 gives the long word, not the short one.
  expect(await lexicon.scan("日本語の本を読みました", 1, [0], ja)).toEqual({
    start: 0,
    length: 3,
  });
  expect(await lexicon.scan("本を読みました", 0, [0], ja)).toEqual({
    start: 0,
    length: 1,
  });
  // The whole inflected verb is one word.
  expect(await lexicon.scan("読みました。", 1, [0], ja)).toEqual({
    start: 0,
    length: 5,
  });
  // A word that starts at the earlier candidate wins only if it reaches the pointer.
  expect(await lexicon.scan("本を食べられなかった", 3, [0, 2], ja)).toEqual({
    start: 2,
    length: 8,
  });
  // Pointing deep inside a verb that the browser cut into pieces: 食|べら|れ|なか|っ|た.
  expect(await lexicon.scan("食べられなかった", 4, [0, 1, 3, 4], ja)).toEqual({
    start: 0,
    length: 8,
  });
  expect(await lexicon.scan("のをは", 1, [0, 1], ja)).toBeNull();
  expect(await lexicon.scan("日本語", 0, [0], pair("es", "ko"))).toBeNull();
});
it("accepts Traditional spellings of Chinese words kept in Simplified", async () => {
  await install(
    "zh-en",
    {
      图书馆: [{ g: "library", p: "noun" }],
      学习: [{ g: "to study", p: "verb" }],
      书: [{ g: "book", p: "character" }],
      图书馆学: [{ g: "library science", p: "noun" }],
      在: [{ g: "at", p: "prep" }],
    },
    { 圖書館: ["图书馆"], 學習: ["学习"], 書: ["书"] },
    { 图书馆: "túshūguǎn" },
  );
  const zh = pair("zh", "en");
  expect(await lexicon.lookup("圖書館", zh)).toMatchObject({
    lemma: "图书馆",
    phonetic: "túshūguǎn",
  });
  expect((await lexicon.lookup("书", zh))!.senses![0].partOfSpeech).toBe(
    "character",
  );
  expect(
    await lexicon.scan("我在图书馆学习", 3, [2], zh, [2, 4, 5, 7]),
  ).toEqual({
    start: 2,
    length: 3,
  });
  expect(await lexicon.scan("我在圖書館學習", 5, [2, 5], zh)).toEqual({
    start: 5,
    length: 2,
  });
  // 图书馆学 (library science) is a word too, but the browser sees a word end after 图书馆
  // and none after 学: the word that ends on such a boundary is preferred.
  const pieces = [2, 4, 5, 7];
  expect(await lexicon.scan("我在图书馆学习", 3, [0, 2, 3], zh)).toEqual({
    start: 2,
    length: 4,
  });
  expect(
    await lexicon.scan("我在图书馆学习", 3, [0, 2, 3], zh, pieces),
  ).toEqual({ start: 2, length: 3 });
  // The pointed character can start a word inside a piece the browser left whole (我在).
  expect(await lexicon.scan("我在图书馆学习", 1, [0, 1], zh, pieces)).toEqual({
    start: 1,
    length: 1,
  });
  // Without a word on a boundary, any dictionary word that reaches the pointer still counts.
  expect(await lexicon.scan("图书馆学", 3, [0], zh, [2, 3])).toEqual({
    start: 0,
    length: 4,
  });
});
it("uses English word forms with a pack for English text", async () => {
  await install("en-ja", {
    run: [
      { g: "走る", p: "verb" },
      { g: "走ること", p: "noun" },
    ],
    book: [{ g: "本", p: "noun" }],
  });
  const running = await lexicon.lookup("running", pair("en", "ja"));
  expect(running).toMatchObject({ lemma: "run", language: "ja" });
  // The rule that undoes -ing names a verb, so the noun sense is left out.
  expect(running!.senses).toEqual([
    { meaning: "走る", partOfSpeech: "動詞", headword: "run" },
  ]);
  expect((await lexicon.lookup("Books", pair("en", "ja")))!.meaning).toBe("本");
});

import "fake-indexeddb/auto";
import { openDB } from "idb";
import { expect, it, vi } from "vitest";
import {
  VocabularyStore,
  isDictionarySource,
  parseVocabularyBackup,
  vocabularyJSON,
  vocabularyCSV,
  type SavedWord,
} from "./vocabulary";
import type { Definition } from "./definition-types";
const definition: Definition = {
  word: "Serendipity",
  meaning: "우연한 발견",
  language: "ko",
  source: "위키낱말사전",
  sourceLinks: [
    { label: "serendipity", url: "https://ko.wiktionary.org/wiki/serendipity" },
  ],
  license: "CC BY-SA 4.0",
  status: "found",
};
function fixture(legacy?: unknown, name = crypto.randomUUID()) {
  const clear = vi.fn(async () => {});
  const store = new VocabularyStore(async () => legacy, clear, name);
  async function look(entry = definition) {
    const id = crypto.randomUUID();
    await store.begin(entry.word, id);
    await store.finish(entry, id);
  }
  return { store, look, clear };
}
it("records unresolved words, deduplicates case and preserves the last meaning and learning status", async () => {
  const { store, look } = fixture();
  await store.begin("serendipity", "a");
  expect(await store.list()).toMatchObject([{ unresolved: true, meaning: "" }]);
  await look();
  await store.mark("Serendipity", true);
  await look({ ...definition, status: "timeout" });
  expect(await store.list()).toMatchObject([
    { word: "serendipity", meaning: definition.meaning, known: true },
  ]);
});
it("ignores stale completions after a later lookup or deletion", async () => {
  const { store } = fixture();
  await Promise.all([
    store.begin(definition.word, "a"),
    store.begin(definition.word, "b"),
  ]);
  await store.finish(definition, "b");
  await store.finish({ ...definition, meaning: "stale" }, "a");
  expect(await store.list()).toMatchObject([{ meaning: definition.meaning }]);
  await store.remove(definition.word);
  await store.finish(definition, "b");
  expect(await store.list()).toEqual([]);
});
it("saves an AI gloss as one wordbook line and keeps its part of speech in Korean", async () => {
  const { store } = fixture();
  const gloss = {
    word: "squiggles",
    meaning: "irregular wavy lines",
    partOfSpeech: "noun",
    senses: [{ meaning: "irregular wavy lines", partOfSpeech: "noun" }],
    language: "en" as const,
    source: "Chrome AI",
    status: "found" as const,
    generated: true,
  };
  await store.begin("squiggles", "a");
  await store.finish(gloss, "a");
  await store.translate("squiggles", "a", gloss.meaning, "불규칙한 물결선");
  expect(await store.list()).toMatchObject([
    {
      meaning: "불규칙한 물결선",
      language: "ko",
      senses: [{ meaning: "불규칙한 물결선", partOfSpeech: "noun" }],
    },
  ]);
  // Asking the AI again replaces the saved line under the same lookup.
  await store.finish({ ...gloss, meaning: "random marks", senses: [] }, "a");
  expect(await store.list()).toMatchObject([{ meaning: "random marks" }]);
});
it("migrates old entries once and keeps a corrupt legacy backup intact", async () => {
  const original = fixture();
  await original.look();
  const legacy = { version: 1, entries: await original.store.list() };
  const name = crypto.randomUUID();
  const { store, clear } = fixture(legacy, name);
  expect(await store.list()).toEqual(legacy.entries);
  expect(clear).toHaveBeenCalledOnce();
  await store.remove(definition.word);
  expect(await fixture(legacy, name).store.list()).toEqual([]);
  const bad = fixture({ version: 2, entries: [] });
  await expect(bad.store.list()).rejects.toThrow();
  expect(bad.clear).not.toHaveBeenCalled();
});
it("only persists wordbook fields and retains source attribution through backup", async () => {
  const { store, look } = fixture();
  await look({
    ...definition,
    sentence: "private sentence",
    pageUrl: "private url",
    fileName: "private file",
  } as Definition);
  const backup = vocabularyJSON(await store.list());
  expect(backup).not.toMatch(/private|requestId/);
  expect(parseVocabularyBackup(backup)).toEqual(await store.list());
  await store.mark(definition.word, true);
  expect(await store.import(backup)).toEqual({ added: 0 });
  expect((await store.list())[0].known).toBe(true);
  await store.remove(definition.word);
  expect(await store.import(backup)).toEqual({ added: 1 });
  const before = await store.list();
  for (const invalid of [
    "{}",
    "bad json",
    vocabularyJSON([before[0], { ...before[0], word: "invalid!" }]),
  ]) {
    await expect(store.import(invalid)).rejects.toThrow();
    expect(await store.list()).toEqual(before);
  }
});
it("keeps more than one thousand words across connections", async () => {
  const name = crypto.randomUUID();
  const { store, look } = fixture(undefined, name);
  await look();
  const [entry] = await store.list();
  const entries = Array.from({ length: 1005 }, (_, i) => ({
    ...entry,
    word: "word" + i.toString(2).replaceAll("0", "a").replaceAll("1", "b"),
  }));
  expect(await store.import(vocabularyJSON(entries))).toEqual({ added: 1005 });
  expect(await fixture(undefined, name).store.list()).toHaveLength(1006);
});
it("neutralizes spreadsheet formulas and preserves Korean text and source attribution", async () => {
  const { store, look } = fixture();
  await look();
  const entries = await store.list();
  const dangerous: SavedWord = {
    ...entries[0],
    meaning: '=HYPERLINK("https://example.com")\n뜻,쉼표',
  };
  const csv = vocabularyCSV([dangerous]);
  expect(csv.startsWith("\ufeff")).toBe(true);
  expect(csv).toContain('"\'=HYPERLINK(""');
  expect(csv).toContain("CC BY-SA 4.0");
  expect(csv).toContain("https://ko.wiktionary.org/wiki/serendipity");
});
it("strips active links outside the dictionary source allowlist when importing", async () => {
  const { store, look } = fixture();
  await look();
  const [entry] = await store.list();
  const clean = parseVocabularyBackup(
    vocabularyJSON([
      {
        ...entry,
        sourceLinks: [{ label: "attack", url: "javascript:alert(1)" }],
      },
    ]),
  );
  expect(clean[0].sourceLinks).toEqual([]);
});
it("removes Hanja from meanings saved earlier, once, and from an older backup on import", async () => {
  const name = crypto.randomUUID();
  const old = await openDB(name, 1, {
    upgrade(db) {
      db.createObjectStore("words", { keyPath: "word" });
      db.createObjectStore("meta");
    },
  });
  const saved = {
    word: "book",
    meaning: "(특히 英) 예약(豫約)하다; 책(冊)",
    language: "ko",
    senses: [
      { meaning: "(특히 英) 예약(豫約)하다", partOfSpeech: "동사" },
      { meaning: "책(冊)", partOfSpeech: "명사" },
    ],
    source: "위키낱말사전",
    sourceLinks: [],
    savedAt: 5,
    known: true,
    requestId: "a",
    generated: false,
  };
  await old.put("words", saved);
  await old.put("words", {
    ...saved,
    word: "kanji",
    language: "en",
    meaning: "A Chinese character (漢字) used in Japanese.",
    senses: [],
  });
  // An entry from an early version, saved without a list of senses.
  const { senses: _senses, ...early } = saved;
  await old.put("words", {
    ...early,
    word: "abolishment",
    meaning: "폐지(廢止).",
    savedAt: 1,
  });
  await old.put("meta", true, "migrated");
  old.close();
  const { store } = fixture(undefined, name);
  expect(await store.list()).toMatchObject([
    {
      word: "book",
      meaning: "(특히 영국) 예약하다; 책",
      senses: [{ meaning: "(특히 영국) 예약하다" }, { meaning: "책" }],
      known: true,
    },
    { word: "kanji", meaning: "A Chinese character (漢字) used in Japanese." },
    { word: "abolishment", meaning: "폐지." },
  ]);
  const raw = await openDB(name, 1);
  expect((await raw.get("words", "abolishment")).meaning).toBe("폐지.");
  expect(await raw.get("words", "book")).toMatchObject({
    meaning: "(특히 영국) 예약하다; 책",
    requestId: "a",
    savedAt: 5,
  });
  expect(await raw.get("meta", "hanjaRemoved")).toBe(true);
  raw.close();
  const { store: other } = fixture();
  await other.import(
    vocabularyJSON([
      {
        ...definition,
        word: "abolishment",
        meaning: "폐지(廢止).",
        senses: [{ meaning: "폐지(廢止)." }],
        sourceLinks: [],
        savedAt: 1,
        known: false,
      } as SavedWord,
    ]),
  );
  expect(await other.list()).toMatchObject([
    { word: "abolishment", meaning: "폐지.", senses: [{ meaning: "폐지." }] },
  ]);
});
it("keeps the source link of a word from any downloaded dictionary", async () => {
  // Meanings come from the Wiktionary written in the language of the meanings.
  for (const host of ["en", "ko", "es", "ja", "zh"])
    expect(
      isDictionarySource(`https://${host}.wiktionary.org/wiki/libro`),
    ).toBe(true);
  expect(isDictionarySource("https://fr.wiktionary.org/wiki/libro")).toBe(
    false,
  );
  expect(isDictionarySource("https://es.wiktionary.org.example.com/x")).toBe(
    false,
  );
  const { store, look } = fixture();
  await look({
    word: "libro",
    meaning: "本、書物。",
    language: "ja",
    source: "Wiktionary dictionary, Español → 日本語, offline",
    sourceLinks: [
      { label: "libro", url: "https://ja.wiktionary.org/wiki/libro" },
    ],
    license: "CC BY-SA 4.0",
    status: "found",
  });
  expect((await store.list())[0].sourceLinks).toEqual([
    { label: "libro", url: "https://ja.wiktionary.org/wiki/libro" },
  ]);
});

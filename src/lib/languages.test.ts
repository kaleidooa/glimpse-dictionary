import { afterEach, expect, it, vi } from "vitest";
import {
  applyPair,
  asPair,
  builtIn,
  getPair,
  pairId,
  subscribePair,
  typedWord,
  wholeWord,
  wordKey,
  wordPattern,
} from "./languages";

afterEach(() => applyPair("en", "ko"));
it("falls back to English and Korean for anything that is not a supported pair", () => {
  expect(asPair(undefined, undefined)).toEqual({ source: "en", target: "ko" });
  expect(asPair("fr", "de")).toEqual({ source: "en", target: "ko" });
  expect(asPair("es", "ja")).toEqual({ source: "es", target: "ja" });
  // A language is never explained in itself.
  expect(asPair("ja", "ja")).toEqual({ source: "ja", target: "ko" });
  expect(asPair("ko", "ko")).toEqual({ source: "ko", target: "en" });
  expect(pairId(asPair("zh", "es"))).toBe("zh-es");
  expect(builtIn(asPair("en", "ko"))).toBe(true);
  expect(builtIn(asPair("en", "ja"))).toBe(false);
});
it("tells listeners only when the pair really changes", () => {
  const listener = vi.fn();
  const stop = subscribePair(listener);
  applyPair("en", "ko");
  expect(listener).not.toHaveBeenCalled();
  applyPair("es", "ko");
  applyPair("es", "ko");
  expect(listener).toHaveBeenCalledOnce();
  expect(getPair()).toEqual({ source: "es", target: "ko" });
  stop();
  applyPair("ja", "en");
  expect(listener).toHaveBeenCalledOnce();
});
it("finds runs of word characters in each language's own script", () => {
  const runs = (lang: Parameters<typeof wordPattern>[0], text: string) =>
    [...text.matchAll(wordPattern(lang))].map((match) => match[0]);
  expect(runs("en", "The reader's well-read café.")).toEqual([
    "The",
    "reader's",
    "well-read",
    "caf",
  ]);
  expect(runs("es", "¿Dónde está la canción?")).toEqual([
    "Dónde",
    "está",
    "la",
    "canción",
  ]);
  expect(runs("ko", "학교에서 책을 읽었다.")).toEqual([
    "학교에서",
    "책을",
    "읽었다",
  ]);
  expect(runs("ja", "私は本を読みました。OK")).toEqual(["私は本を読みました"]);
  expect(runs("zh", "我喜欢学习，因为 fun。")).toEqual(["我喜欢学习", "因为"]);
});
it("separates a selected word from text to translate", () => {
  expect(wholeWord("canción", "es")).toBe(true);
  expect(wholeWord("la canción", "es")).toBe(false);
  expect(wholeWord("canción", "en")).toBe(false);
  expect(wholeWord("읽었습니다", "ko")).toBe(true);
  expect(wholeWord("図書館", "ja")).toBe(true);
  expect(wholeWord("私は図書館で本を読みました", "ja")).toBe(false);
  expect(wholeWord("图书馆", "zh")).toBe(true);
  expect(typedWord("私は図書館で本を読みました", "ja")).toBe(true);
  expect(typedWord("book", "ja")).toBe(false);
});
it("normalizes a word to the spelling it is stored under", () => {
  expect(wordKey("Canción", "es")).toBe("canción");
  expect(wordKey("Reader’s", "en")).toBe("reader's");
  expect(wordKey("ﾀﾍﾞﾙ", "ja")).toBe("タベル");
  expect(wordKey("학교", "ko")).toBe("학교");
});

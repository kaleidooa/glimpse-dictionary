import { expect, it } from "vitest";
import { candidates } from "./candidates";
import { japaneseCandidates } from "./japanese";
import { koreanCandidates } from "./korean";
import { spanishCandidates } from "./spanish";

it("offers the dictionary forms a Spanish word may come from", () => {
  for (const [word, lemma] of [
    ["libros", "libro"],
    ["canciones", "canción"],
    ["luces", "luz"],
    ["bonitas", "bonito"],
    ["hablo", "hablar"],
    ["comieron", "comer"],
    ["vivimos", "vivir"],
    ["busqué", "buscar"],
    ["empecé", "empezar"],
    ["conozco", "conocer"],
    ["hablaré", "hablar"],
    ["dárselo", "dar"],
    ["rápidamente", "rápido"],
    ["ingleses", "inglés"],
  ])
    expect(spanishCandidates(word), word).toContain(lemma);
  // The word itself is tried first by the caller, not listed again.
  expect(spanishCandidates("libro")).not.toContain("libro");
});
it("peels particles and endings off a Korean word, longest part first", () => {
  for (const [word, lemma] of [
    ["학교에서", "학교"],
    ["먹었습니다", "먹다"],
    ["갔다", "가다"],
    ["공부합니다", "공부하다"],
    ["봐요", "보다"],
    ["했어요", "하다"],
    ["써요", "쓰다"],
    ["마셔요", "마시다"],
    ["줬다", "주다"],
  ])
    expect(koreanCandidates(word), word).toContain(lemma);
  // 도와서 keeps 도와 for the pack's list of irregular stems (돕다).
  expect(koreanCandidates("도와서")).toContain("도와");
  const order = koreanCandidates("학교에서");
  expect(order.indexOf("학교")).toBeLessThan(order.indexOf("학"));
  expect(order[0]).toBe("학교에서");
});
it("undoes Japanese inflection step by step", () => {
  for (const [word, lemma] of [
    ["食べました", "食べる"],
    ["食べられなかった", "食べる"],
    ["読みました", "読む"],
    ["読んで", "読む"],
    ["書いている", "書く"],
    ["泳いだ", "泳ぐ"],
    ["買った", "買う"],
    ["行って", "行く"],
    ["高くない", "高い"],
    ["高かった", "高い"],
    ["勉強します", "勉強"],
    ["来ました", "来る"],
    ["見", "見る"],
    ["話せば", "話す"],
  ])
    expect(japaneseCandidates(word), word).toContain(lemma);
  expect(japaneseCandidates("本")).toEqual(["本る"]);
  expect(japaneseCandidates("食べられなかった").length).toBeLessThan(90);
});
it("puts the word itself first in every language", () => {
  expect(candidates("Running", "en")[0]).toEqual({ key: "running" });
  expect(candidates("Running", "en").map((c) => c.key)).toContain("run");
  expect(
    candidates("Libros", "es")
      .slice(0, 2)
      .map((c) => c.key),
  ).toEqual(["libros", "libro"]);
  expect(candidates("图书馆", "zh")).toEqual([{ key: "图书馆" }]);
  // A Korean candidate also says how many syllables of the word it accounts for.
  expect(candidates("먹었다", "ko")[0]).toEqual({ key: "먹었다", span: 3 });
  expect(candidates("먹었다", "ko")).toContainEqual({ key: "먹다", span: 1 });
  expect(candidates("학교에서", "ko")).toContainEqual({ key: "학교", span: 2 });
});

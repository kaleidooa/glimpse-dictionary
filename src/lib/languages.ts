import { t } from "./i18n";

/** The languages Glimpse can read and explain. */
export const LANGUAGES = ["en", "ko", "es", "ja", "zh"] as const;
export type Lang = (typeof LANGUAGES)[number];
/** `source` is the language of the text being read, `target` the language of the meanings. */
export type Pair = { source: Lang; target: Lang };
export const DEFAULT_PAIR: Pair = { source: "en", target: "ko" };
export const READING_KEY = "glimpse.reading";
export const MEANING_KEY = "glimpse.meaning";
export const isLang = (value: unknown): value is Lang =>
  LANGUAGES.includes(value as Lang);
export function asPair(source: unknown, target: unknown): Pair {
  const pair = {
    source: isLang(source) ? source : DEFAULT_PAIR.source,
    target: isLang(target) ? target : DEFAULT_PAIR.target,
  };
  // A language is never explained in itself: keep the text language and fall back for the meanings.
  if (pair.source === pair.target)
    pair.target = pair.source === "ko" ? "en" : "ko";
  return pair;
}
export const pairId = (pair: Pair) => `${pair.source}-${pair.target}`;
/** English to Korean ships with Glimpse; every other pair is a downloaded pack. */
export const builtIn = (pair: Pair) =>
  pair.source === "en" && pair.target === "ko";
export const NATIVE_NAMES: Record<Lang, string> = {
  en: "English",
  ko: "한국어",
  es: "Español",
  ja: "日本語",
  zh: "中文",
};
export function languageName(lang: Lang): string {
  return {
    en: () => t("English", "영어"),
    ko: () => t("Korean", "한국어"),
    es: () => t("Spanish", "스페인어"),
    ja: () => t("Japanese", "일본어"),
    zh: () => t("Chinese", "중국어"),
  }[lang]();
}
export const pairName = (pair: Pair) =>
  `${languageName(pair.source)} → ${languageName(pair.target)}`;
/** The pair written with each language's own name, as the language menus show them. */
export const nativePairName = (pair: Pair) =>
  `${NATIVE_NAMES[pair.source]} → ${NATIVE_NAMES[pair.target]}`;
/** Language tags Chrome's Translator and Google Translate expect. */
export const translatorTag = (lang: Lang) => lang;
export const googleTag = (lang: Lang) => (lang === "zh" ? "zh-CN" : lang);

let pair: Pair = DEFAULT_PAIR;
const listeners = new Set<() => void>();
export const getPair = () => pair;
export function applyPair(source: unknown, target: unknown) {
  const next = asPair(source, target);
  if (next.source === pair.source && next.target === pair.target) return;
  pair = next;
  listeners.forEach((listener) => listener());
}
export function subscribePair(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const LATIN = "\\p{Script=Latin}";
const JAPANESE =
  "[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー々]";
const shapes: Record<Lang, string> = {
  en: "[A-Za-z]+(?:['’\\-][A-Za-z]+)*",
  es: `${LATIN}+(?:['’\\-]${LATIN}+)*`,
  ko: "[가-힣]+",
  ja: `${JAPANESE}+`,
  zh: "\\p{Script=Han}+",
};
/** A fresh global pattern for one run of word characters. In Japanese and Chinese a run holds several words. */
export const wordPattern = (lang: Lang) => new RegExp(shapes[lang], "gu");
/** Languages written without spaces: the word under the pointer is found with the dictionary's help. */
export const unspaced = (lang: Lang) => lang === "ja" || lang === "zh";
/** True for text a reader may type to look up in this language's dictionary. */
export const typedWord = (text: string, lang: Lang) =>
  text.length <= 80 && new RegExp(`^${shapes[lang]}$`, "u").test(text);
/** True when a selection is one word to look up rather than text to translate. */
export function wholeWord(text: string, lang: Lang) {
  const limit = unspaced(lang) ? 6 : lang === "ko" ? 15 : 80;
  return (
    [...text].length <= limit && new RegExp(`^${shapes[lang]}$`, "u").test(text)
  );
}
/** The spelling a word of this language is looked up under. */
export function wordKey(word: string, lang: Lang) {
  const text = word.normalize(lang === "ko" ? "NFC" : "NFKC").trim();
  return lang === "en" || lang === "es"
    ? text.replace(/’/g, "'").toLowerCase()
    : text;
}

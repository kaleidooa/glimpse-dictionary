import { getLocale } from "./i18n";
const pairs = [
  ["noun", "명사"],
  ["verb", "동사"],
  ["adjective", "형용사"],
  ["adverb", "부사"],
  ["preposition", "전치사"],
  ["pronoun", "대명사"],
  ["conjunction", "접속사"],
  ["determiner", "한정사"],
  ["interjection", "감탄사"],
  ["article", "관사"],
  ["numeral", "수사"],
  ["proper noun", "고유명사"],
  ["particle", "조사"],
  ["classifier", "분류사"],
  ["character", "한자"],
  ["Glimpse dictionary, offline", "Glimpse 기본 사전, 오프라인"],
  ["Korean Wiktionary, offline", "위키낱말사전, 오프라인"],
  ["Kengdic, offline", "Kengdic 보조 사전, 오프라인"],
  ["Free Dictionary API, English", "Free Dictionary API, 영영"],
  ["Chrome AI, generated English definition", "Chrome AI, 생성된 영어 뜻"],
  [
    "Chrome AI, generated, machine translated",
    "Chrome AI, 생성된 뜻, 기계 번역",
  ],
];
const english = new Map(pairs.map(([en, ko]) => [ko, en]));
const korean = new Map(pairs.map(([en, ko]) => [en, ko]));
export function dictionaryText(value: string) {
  return value.replace(/ *\u00b7 */g, ", ");
}
export function definitionLabel(value?: string) {
  if (!value) return "";
  const text = dictionaryText(value);
  return (getLocale() === "ko" ? korean : english).get(text) ?? text;
}

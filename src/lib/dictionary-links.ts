import { t } from "./i18n";
import { builtIn, getPair, NATIVE_NAMES } from "./languages";
/** Where to search a word the dictionary on this device does not have. */
export function dictionaryLinks(word: string, pair = getPair()) {
  if (builtIn(pair))
    return [
      {
        label: t("Search Naver Dictionary ↗", "네이버 사전 검색 ↗"),
        url: `https://en.dict.naver.com/#/search?query=${encodeURIComponent(word)}`,
      },
    ];
  return [
    {
      label: t(
        "Search Wiktionary ({0}) ↗",
        "위키낱말사전({0}) 검색 ↗",
        NATIVE_NAMES[pair.target],
      ),
      url: `https://${pair.target}.wiktionary.org/wiki/Special:Search?search=${encodeURIComponent(word)}`,
    },
  ];
}

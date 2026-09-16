import { t } from "./i18n";
export function dictionaryLinks(word: string) {
  return [
    {
      label: t("Search Naver Dictionary ↗", "네이버 사전 검색 ↗"),
      url: `https://en.dict.naver.com/#/search?query=${encodeURIComponent(word)}`,
    },
  ];
}

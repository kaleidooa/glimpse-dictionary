import { VocabularyStore, VOCABULARY_KEY } from "./vocabulary";
export const vocabularyClient = new VocabularyStore(
  async () => {
    if (location.protocol === "chrome-extension:")
      return (await chrome.storage.local.get(VOCABULARY_KEY))[VOCABULARY_KEY];
    const raw = localStorage.getItem(VOCABULARY_KEY);
    return raw ? JSON.parse(raw) : undefined;
  },
  async () => {
    if (location.protocol === "chrome-extension:")
      await chrome.storage.local.remove(VOCABULARY_KEY);
    else localStorage.removeItem(VOCABULARY_KEY);
  },
);

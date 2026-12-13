import {
  applyPair,
  asPair,
  MEANING_KEY,
  READING_KEY,
  type Pair,
} from "./languages";

const packaged = () => location.protocol === "chrome-extension:";
/** Saves the language of the text and the language of the meanings, for this page and every other one. */
export async function setPair(pair: Pair) {
  const next = asPair(pair.source, pair.target);
  if (packaged())
    await chrome.storage.local.set({
      [READING_KEY]: next.source,
      [MEANING_KEY]: next.target,
    });
  else {
    localStorage.setItem(READING_KEY, next.source);
    localStorage.setItem(MEANING_KEY, next.target);
  }
  applyPair(next.source, next.target);
}
/** Loads the saved languages and follows later changes. Returns a function that stops following. */
export async function initializePair() {
  if (packaged()) {
    const read = async () => {
      const data = await chrome.storage.local.get([READING_KEY, MEANING_KEY]);
      applyPair(data[READING_KEY], data[MEANING_KEY]);
    };
    await read();
    const change = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string,
    ) => {
      if (
        area === "local" &&
        (READING_KEY in changes || MEANING_KEY in changes)
      )
        void read();
    };
    chrome.storage.onChanged.addListener(change);
    return () => chrome.storage.onChanged.removeListener(change);
  }
  const read = () =>
    applyPair(
      localStorage.getItem(READING_KEY),
      localStorage.getItem(MEANING_KEY),
    );
  read();
  const change = (event: StorageEvent) => {
    if (event.key === READING_KEY || event.key === MEANING_KEY) read();
  };
  window.addEventListener("storage", change);
  return () => window.removeEventListener("storage", change);
}

import { installReader } from "./reader";
import { lookupPageWord } from "./page-lookup";
import { applyLocale } from "../src/lib/i18n";
import { applyPair } from "../src/lib/languages";
import type { ScanMatch } from "../src/lib/pack-lexicon";
const scope = globalThis as typeof globalThis & { __glimpseReaderV2?: boolean };
if (!scope.__glimpseReaderV2) {
  scope.__glimpseReaderV2 = true;
  let active = true;
  const localeReady = chrome.runtime
    .sendMessage({ type: "GLIMPSE_GET_LOCALE" })
    .then(applyLocale)
    .catch(() => {});
  const languagesReady = chrome.runtime
    .sendMessage({ type: "GLIMPSE_GET_LANGUAGES" })
    .then((pair) => applyPair(pair?.source, pair?.target))
    .catch(() => {});
  const ready = Promise.all([localeReady, languagesReady]);
  const reader = installReader(
    lookupPageWord,
    undefined,
    undefined,
    () => {
      void chrome.runtime.sendMessage({ type: "GLIMPSE_OPEN_SETTINGS" });
    },
    (text, caret, starts, ends): Promise<ScanMatch | null> =>
      chrome.runtime
        .sendMessage({ type: "GLIMPSE_SCAN", text, caret, starts, ends })
        .catch(() => null),
  );
  const listener = (
    message: {
      type?: string;
      locale?: unknown;
      languages?: { source?: unknown; target?: unknown };
    },
    sender: chrome.runtime.MessageSender,
    reply: (value: unknown) => void,
  ) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message?.type === "GLIMPSE_PING") reply({ ready: true });
    if (message?.type === "GLIMPSE_LOCALE") applyLocale(message.locale);
    if (message?.type === "GLIMPSE_LANGUAGES")
      applyPair(message.languages?.source, message.languages?.target);
    if (message?.type === "GLIMPSE_TRIGGER")
      void ready.then(() => {
        if (active) void reader.trigger();
      });
    if (message?.type === "GLIMPSE_READY" && window === window.top)
      void ready.then(() => {
        if (active) reader.ready();
      });
    if (message?.type === "GLIMPSE_DISABLE") {
      active = false;
      reader.dispose();
      scope.__glimpseReaderV2 = false;
      chrome.runtime.onMessage.removeListener(listener);
    }
  };
  chrome.runtime.onMessage.addListener(listener);
}

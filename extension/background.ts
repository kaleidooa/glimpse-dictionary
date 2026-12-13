import { t as tr } from "../src/lib/i18n";
import {
  API_ORIGIN,
  definePackWord,
  defineWord,
  onlineDefinition,
  validWord,
  unavailable,
} from "./dictionary";
import {
  applyPair,
  builtIn,
  getPair,
  MEANING_KEY,
  READING_KEY,
} from "../src/lib/languages";
import { packLexicon } from "../src/lib/pack-lexicon";
import { getSettings, WEB_ORIGINS, sitePattern } from "./settings";
import { VocabularyStore, VOCABULARY_KEY } from "../src/lib/vocabulary";
import { applyLocale, asLocale, getLocale, LOCALE_KEY } from "../src/lib/i18n";
import {
  ChromeAIDictionary,
  validRetry,
  type AIRetry,
} from "../src/lib/chrome-ai";
import type { Definition } from "../src/lib/definition-types";
import { localLexicon } from "../src/lib/local-lexicon";
import { validContext, type WordContext } from "../src/lib/word-context";
import { isPdfTab, openPdfReader, PDF_READER_PATH } from "./pdf-navigation";
const localAI = new ChromeAIDictionary();
async function lookup(
  word: string,
  inSentence: true,
): Promise<
  Definition | { tryContext: true; entry: Definition | null; ask: boolean }
>;
async function lookup(word: string): Promise<Definition>;
async function lookup(word: string, inSentence = false) {
  await localeReady;
  await pairReady;
  // Every pair but English to Korean is answered by its downloaded pack alone.
  if (!builtIn(getPair())) return definePackWord(word, getPair(), packLexicon);
  const settings = await getSettings();
  if (inSentence && settings.localAI) {
    const entry = await localLexicon.lookup(word).catch(() => null);
    // The sentence can settle a word only among senses the model can read. A
    // listed word without any is final as it is; a missing word is explained.
    const ask =
      !entry ||
      (await localLexicon.contextSenses(word).catch(() => [])).length > 0;
    return { tryContext: true, entry, ask };
  }
  return defineWord(
    word,
    settings.online &&
      (await chrome.permissions.contains({ origins: [API_ORIGIN] })),
    fetch,
    undefined,
    settings.localAI ? (value) => localAI.lookup(value) : undefined,
  );
}
const contextSlot = (sender: chrome.runtime.MessageSender) =>
  `glimpse.context.${sender.tab?.id ?? "extension"}.${sender.frameId ?? 0}`;
const pendingContext = new Map<
  string,
  { requestId: string; controller: AbortController }
>();
async function resolveContext(
  word: string,
  context: WordContext,
  slot: string,
  requestId: string,
  again?: AIRetry,
) {
  pendingContext.get(slot)?.controller.abort();
  const controller = new AbortController();
  pendingContext.set(slot, { requestId, controller });
  try {
    await pairReady;
    if (
      !builtIn(getPair()) ||
      !(await getSettings()).localAI ||
      controller.signal.aborted
    )
      return null;
    const senses = await localLexicon.contextSenses(word).catch(() => []);
    const result = await localAI.inContext(
      word,
      context,
      senses,
      controller.signal,
      again,
    );
    if (!result || controller.signal.aborted) return null;
    try {
      await vocabulary.finish(result, requestId);
      return { ...result, reviewId: requestId };
    } catch {
      return { ...result, reviewId: requestId, reviewError: true };
    }
  } finally {
    if (pendingContext.get(slot)?.controller === controller)
      pendingContext.delete(slot);
  }
}
function forgetContext(prefix: string) {
  for (const [key, request] of pendingContext)
    if (key.startsWith(prefix)) request.controller.abort();
}
chrome.tabs.onRemoved?.addListener((tabId) => {
  void forgetContext(`glimpse.context.${tabId}.`);
});

const localeReady = chrome.storage.local
  .get(LOCALE_KEY)
  .then((data) => applyLocale(data[LOCALE_KEY]))
  .catch(() => {});
const pairReady = chrome.storage.local
  .get([READING_KEY, MEANING_KEY])
  .then((data) => applyPair(data[READING_KEY], data[MEANING_KEY]))
  .catch(() => {});
const vocabulary = new VocabularyStore(
  async () => (await chrome.storage.local.get(VOCABULARY_KEY))[VOCABULARY_KEY],
  () => chrome.storage.local.remove(VOCABULARY_KEY),
);

async function reviewLookup(
  word: string,
  inSentence: boolean,
  requestId: string,
  continuation: boolean,
) {
  let failed = false;
  if (!continuation) {
    try {
      await vocabulary.begin(word, requestId);
    } catch {
      failed = true;
    }
  }
  const result = inSentence ? await lookup(word, true) : await lookup(word);
  const definition = "tryContext" in result ? result.entry : result;
  if (definition && !failed) {
    try {
      await vocabulary.finish(definition, requestId);
    } catch {
      failed = true;
    }
  }
  return {
    ...result,
    reviewId: requestId,
    ...(failed ? { reviewError: true } : {}),
  };
}
// Keep saved words and site preferences outside content-script storage access.
void chrome.storage.local
  .setAccessLevel?.({ accessLevel: "TRUSTED_CONTEXTS" })
  ?.catch(() =>
    console.warn("Glimpse storage access protection could not be applied."),
  );

let syncQueue = Promise.resolve();
function syncScripts(refreshTabs = false) {
  syncQueue = syncQueue
    .catch(() => {})
    .then(async () => {
      if (refreshTabs) await stopReaders();
      const settings = await getSettings();
      const matches: string[] = [];
      if (
        settings.allSites &&
        (await chrome.permissions.contains({ origins: WEB_ORIGINS }))
      )
        matches.push(...WEB_ORIGINS);
      else
        for (const origin of settings.siteOrigins)
          if (await chrome.permissions.contains({ origins: [origin] }))
            matches.push(origin);
      const scripts = await chrome.scripting.getRegisteredContentScripts({
        ids: ["glimpse-reader"],
      });
      if (matches.length) {
        const spec: chrome.scripting.RegisteredContentScript = {
          id: "glimpse-reader",
          matches,
          js: ["content.js"],
          runAt: "document_start",
          allFrames: true,
          persistAcrossSessions: true,
        };
        if (scripts.length) await chrome.scripting.updateContentScripts([spec]);
        else await chrome.scripting.registerContentScripts([spec]);
      } else if (scripts.length)
        await chrome.scripting.unregisterContentScripts({
          ids: ["glimpse-reader"],
        });
      if (refreshTabs && matches.length) {
        const tabs = await chrome.tabs.query({ url: WEB_ORIGINS });
        await Promise.allSettled(
          tabs
            .filter((tab) => {
              const origin = sitePattern(tab.url);
              return (
                tab.id !== undefined &&
                origin &&
                (matches.includes(origin) ||
                  matches.includes(
                    origin.startsWith("https:") ? "https://*/*" : "http://*/*",
                  ))
              );
            })
            .map((tab) => inject(tab.id!)),
        );
      }
    });
  return syncQueue;
}
function scheduleSync(refreshTabs = false) {
  void syncScripts(refreshTabs).catch(() =>
    console.warn(
      "Glimpse could not update automatic site access. Check Chrome's extension settings.",
    ),
  );
}
async function inject(tabId: number) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: ["content.js"],
    });
  } catch {
    // Chrome can reject the whole request if a third-party frame lacks permission.
    // Always allow the authorized top document to work independently.
    await chrome.scripting.executeScript({
      target: { tabId, frameIds: [0] },
      files: ["content.js"],
    });
  }
}
async function command(tab?: chrome.tabs.Tab) {
  const active =
    tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  if (active?.id === undefined) return;
  try {
    if (
      active.url?.split(/[?#]/)[0] === chrome.runtime.getURL(PDF_READER_PATH)
    ) {
      await chrome.runtime.sendMessage({
        type: "GLIMPSE_PDF_TRIGGER",
        tabId: active.id,
      });
      return;
    }
    if (await isPdfTab(active)) {
      await openPdfReader(active.url);
      return;
    }
    let ready = false;
    try {
      ready = !!(
        await chrome.tabs.sendMessage(
          active.id,
          { type: "GLIMPSE_PING" },
          { frameId: 0 },
        )
      )?.ready;
    } catch {
      /* first activation */
    }
    if (!ready) {
      await inject(active.id);
      await chrome.tabs.sendMessage(
        active.id,
        { type: "GLIMPSE_READY" },
        { frameId: 0 },
      );
    } else
      await chrome.tabs.sendMessage(active.id, { type: "GLIMPSE_TRIGGER" });
    await chrome.action.setBadgeText({ tabId: active.id, text: "" });
  } catch {
    await chrome.action
      .setBadgeText({ tabId: active.id, text: "!" })
      .catch(() => {});
    await chrome.action
      .setTitle({
        tabId: active.id,
        title: tr(
          "Cannot access this page. Open the extension on a regular webpage.",
          "이 페이지에는 접근할 수 없습니다. 일반 웹페이지에서 확장을 열어 주세요.",
        ),
      })
      .catch(() => {});
  }
}
chrome.commands.onCommand.addListener((name, tab) => {
  if (name === "lookup-word") void command(tab);
});
chrome.runtime.onInstalled.addListener((details) => {
  scheduleSync(true);
  if (details.reason === "install")
    void chrome.tabs.create({
      url: chrome.runtime.getURL("lab/dashboard.html#start"),
    });
});
chrome.runtime.onStartup.addListener(() => {
  scheduleSync();
});
chrome.permissions.onAdded.addListener(() => {
  scheduleSync(true);
});
chrome.permissions.onRemoved.addListener((permissions) => {
  const onlyDictionary =
    permissions.origins?.length &&
    permissions.origins.every((origin) => origin === API_ORIGIN);
  scheduleSync(!onlyDictionary);
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && "localAI" in changes) {
    localAI.clear();
    if (!changes.localAI.newValue) void forgetContext("glimpse.context.");
  }
  if (area === "local" && LOCALE_KEY in changes) {
    applyLocale(changes[LOCALE_KEY].newValue);
    void chrome.tabs.query({}).then((tabs) =>
      Promise.allSettled(
        tabs
          .filter((tab) => tab.id !== undefined)
          .map((tab) =>
            chrome.tabs.sendMessage(tab.id!, {
              type: "GLIMPSE_LOCALE",
              locale: asLocale(changes[LOCALE_KEY].newValue),
            }),
          ),
      ),
    );
  }
  if (
    area === "local" &&
    [READING_KEY, MEANING_KEY].some((key) => key in changes)
  )
    void chrome.storage.local
      .get([READING_KEY, MEANING_KEY])
      .then((data) => {
        applyPair(data[READING_KEY], data[MEANING_KEY]);
        void forgetContext("glimpse.context.");
        return chrome.tabs.query({});
      })
      .then((tabs) =>
        Promise.allSettled(
          tabs
            .filter((tab) => tab.id !== undefined)
            .map((tab) =>
              chrome.tabs.sendMessage(tab.id!, {
                type: "GLIMPSE_LANGUAGES",
                languages: getPair(),
              }),
            ),
        ),
      )
      .catch(() => {});
  if (
    area === "local" &&
    ["allSites", "siteOrigins"].some((key) => key in changes)
  )
    scheduleSync(true);
});
async function stopReaders() {
  const tabs = await chrome.tabs.query({});
  await Promise.allSettled(
    tabs
      .filter((t) => t.id !== undefined)
      .map((t) => chrome.tabs.sendMessage(t.id!, { type: "GLIMPSE_DISABLE" })),
  );
}
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (
    sender.id !== chrome.runtime.id ||
    !message ||
    typeof message !== "object"
  )
    return;
  const extensionPage = !!sender.url?.startsWith(chrome.runtime.getURL(""));
  const labPage = sender.url?.startsWith(chrome.runtime.getURL("lab/"));
  if (message.type === "GLIMPSE_CANCEL_CONTEXT" && (sender.tab || labPage)) {
    const request = pendingContext.get(contextSlot(sender));
    if (request && request.requestId === message.requestId)
      request.controller.abort();
    return;
  }
  if (
    message.type === "GLIMPSE_CONTEXT" &&
    (sender.tab || labPage) &&
    typeof message.requestId === "string" &&
    message.requestId.length <= 64 &&
    validWord(message.word) &&
    validContext(message.word, message.context) &&
    (message.again === undefined || validRetry(message.again))
  ) {
    void resolveContext(
      message.word,
      message.context,
      contextSlot(sender),
      message.requestId,
      message.again,
    )
      .then(reply)
      .catch(() => reply(null));
    return true;
  }
  if (
    message.type === "GLIMPSE_GET_LANGUAGES" &&
    (sender.tab || extensionPage)
  ) {
    void pairReady.then(() => reply(getPair()));
    return true;
  }
  // Japanese and Chinese are written without spaces: the page asks which dictionary word covers a character.
  if (
    message.type === "GLIMPSE_SCAN" &&
    (sender.tab || extensionPage) &&
    typeof message.text === "string" &&
    message.text.length <= 48 &&
    Number.isInteger(message.caret) &&
    message.caret >= 0 &&
    message.caret < message.text.length &&
    Array.isArray(message.starts) &&
    message.starts.length <= 6 &&
    message.starts.every((start: unknown) => Number.isInteger(start)) &&
    Array.isArray(message.ends) &&
    message.ends.length <= 48 &&
    message.ends.every((end: unknown) => Number.isInteger(end))
  ) {
    void pairReady
      .then(() =>
        builtIn(getPair())
          ? null
          : packLexicon.scan(
              message.text,
              message.caret,
              message.starts,
              getPair(),
              message.ends,
            ),
      )
      .then(reply)
      .catch(() => reply(null));
    return true;
  }
  if (message.type === "GLIMPSE_GET_LOCALE" && (sender.tab || extensionPage)) {
    void chrome.storage.local
      .get(LOCALE_KEY)
      .then((data) => reply(asLocale(data[LOCALE_KEY])))
      .catch(() => reply("en"));
    return true;
  }
  if (
    message.type === "GLIMPSE_DEFINE" &&
    (sender.tab || extensionPage || labPage) &&
    validWord(message.word)
  ) {
    const continuation =
      message.continuation === true &&
      typeof message.reviewId === "string" &&
      message.reviewId.length > 0 &&
      message.reviewId.length <= 64;
    const id = continuation ? message.reviewId : crypto.randomUUID();
    void reviewLookup(
      message.word,
      message.inSentence === true,
      id,
      continuation,
    )
      .then(reply)
      .catch(() =>
        reply({
          word: message.word,
          meaning: tr(
            "Check the dictionary settings.",
            "사전 설정을 확인해 주세요.",
          ),
          language: getLocale(),
          source: tr("Lookup unavailable", "조회 불가"),
        }),
      );
    return true;
  }
  const respond = (action: Promise<unknown>) => {
    void action
      .then((value) => reply({ ok: true, value }))
      .catch((error) =>
        reply({
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : tr(
                  "Could not save the wordbook.",
                  "단어장을 저장하지 못했습니다.",
                ),
        }),
      );
    return true;
  };
  if (
    message.type === "GLIMPSE_REVIEW_TRANSLATION" &&
    (sender.tab || extensionPage) &&
    validWord(message.word) &&
    typeof message.reviewId === "string" &&
    typeof message.originalMeaning === "string"
  ) {
    return respond(
      vocabulary.translate(
        message.word,
        message.reviewId,
        message.originalMeaning,
        message.meaning,
      ),
    );
  }
  if (
    message.type === "GLIMPSE_OPEN_SETTINGS" &&
    (sender.tab || extensionPage)
  ) {
    return respond(chrome.runtime.openOptionsPage());
  }
  if (!extensionPage) return;
  if (message.type === "GLIMPSE_WORDS_LIST") return respond(vocabulary.list());
  if (message.type === "GLIMPSE_WORD_REMOVE" && validWord(message.word))
    return respond(vocabulary.remove(message.word));
  if (
    message.type === "GLIMPSE_WORD_MARK" &&
    validWord(message.word) &&
    typeof message.known === "boolean"
  )
    return respond(vocabulary.mark(message.word, message.known));
  if (
    message.type === "GLIMPSE_WORDS_IMPORT" &&
    typeof message.text === "string" &&
    message.text.length > 0
  )
    return respond(vocabulary.import(message.text));
  if (message.type === "GLIMPSE_CHECK_ONLINE") {
    void getSettings()
      .then(async (settings) =>
        settings.online &&
        (await chrome.permissions.contains({ origins: [API_ORIGIN] }))
          ? onlineDefinition("serendipity")
          : {
              ...unavailable("serendipity", "online-disabled"),
              meaning: tr(
                "The online English dictionary is off. Enable it in Settings first.",
                "보조 영영 사전이 꺼져 있습니다. 먼저 설정에서 켜 주세요.",
              ),
            },
      )
      .then(reply)
      .catch(() => reply(unavailable("serendipity", "network-error")));
    return true;
  }
  if (message.type === "GLIMPSE_ACTIVATE" && Number.isInteger(message.tabId)) {
    void syncScripts()
      .then(() => inject(message.tabId))
      .then(() => reply({ ok: true }))
      .catch(() =>
        reply({
          ok: false,
          error: tr(
            "Cannot access this page. Try a regular HTTP/HTTPS webpage.",
            "이 페이지에는 접근할 수 없습니다. 일반 HTTP/HTTPS 웹페이지에서 다시 시도해 주세요.",
          ),
        }),
      );
    return true;
  }
  if (message.type === "GLIMPSE_STOP") {
    void syncScripts(true)
      .then(() => reply({ ok: true }))
      .catch(() => reply({ ok: false }));
    return true;
  }
});

import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("../src/lib/local-lexicon", () => ({
  localLexicon: {
    lookup: vi.fn(async () => null),
    contextSenses: vi.fn(async () => []),
  },
}));
type Callback = (...args: any[]) => any;
function event() {
  const listeners: Callback[] = [];
  return {
    addListener: (fn: Callback) => listeners.push(fn),
    fire: (...args: any[]) => listeners.forEach((fn) => fn(...args)),
    listeners,
  };
}
let api: any, settings: Record<string, any>, permissions: Set<string>;
beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("indexedDB", new IDBFactory());
  settings = {};
  const session: Record<string, unknown> = {};
  permissions = new Set(["http://*/*", "https://*/*"]);
  api = {
    runtime: {
      id: "test-id",
      getURL: (path: string) => "chrome-extension://test-id/" + path,
      openOptionsPage: vi.fn(async () => {}),
      onMessage: event(),
      onInstalled: event(),
      onStartup: event(),
    },
    commands: { onCommand: event() },
    storage: {
      session: {
        get: vi.fn(async () => session),
        set: vi.fn(async (value) => Object.assign(session, value)),
        remove: vi.fn(async (keys: string[]) =>
          keys.forEach((k) => delete session[k]),
        ),
      },
      local: {
        get: vi.fn(async () => settings),
        set: vi.fn(async (value: Record<string, unknown>) =>
          Object.assign(settings, value),
        ),
      },
      onChanged: event(),
    },
    permissions: {
      contains: vi.fn(async ({ origins }: { origins: string[] }) =>
        origins.every(
          (o) =>
            permissions.has(o) ||
            (o.startsWith("https:") && permissions.has("https://*/*")) ||
            (o.startsWith("http:") && permissions.has("http://*/*")),
        ),
      ),
      onAdded: event(),
      onRemoved: event(),
    },
    scripting: {
      getRegisteredContentScripts: vi.fn(async () => []),
      registerContentScripts: vi.fn(async () => {}),
      updateContentScripts: vi.fn(async () => {}),
      unregisterContentScripts: vi.fn(async () => {}),
      executeScript: vi.fn(async () => []),
    },
    tabs: {
      query: vi.fn(async () => [{ id: 7, url: "https://example.com/" }]),
      sendMessage: vi.fn(async () => ({ ready: true })),
      create: vi.fn(async () => {}),
    },
    action: {
      setBadgeText: vi.fn(async () => {}),
      setTitle: vi.fn(async () => {}),
    },
  };
  vi.stubGlobal("chrome", api);
  vi.stubGlobal("fetch", vi.fn());
  await import("./background");
});
afterEach(() => vi.unstubAllGlobals());
const sender = {
  id: "test-id",
  tab: { id: 7 },
  url: "https://example.com/private",
};
function message(payload: unknown, from: unknown = sender) {
  return new Promise<any>((resolve) => {
    const accepted = api.runtime.onMessage.listeners[0](payload, from, resolve);
    if (!accepted) resolve(undefined);
  });
}
async function words() {
  return (
    await message(
      { type: "GLIMPSE_WORDS_LIST" },
      { id: "test-id", url: "chrome-extension://test-id/lab/dashboard.html" },
    )
  ).value;
}
it("rejects other senders and malformed word messages before making requests", async () => {
  expect(
    await message(
      { type: "GLIMPSE_DEFINE", word: "curiosity" },
      { id: "other-id", tab: { id: 7 } },
    ),
  ).toBeUndefined();
  expect(
    await message({ type: "GLIMPSE_DEFINE", word: "private?token=123" }),
  ).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
});
it("ignores stray page fields during word-only lookup and saves the displayed Korean explanation", async () => {
  const meaning = "agent that suppresses the immune system";
  const prompt = vi.fn(async () =>
    JSON.stringify({ partOfSpeech: "noun", gloss: meaning, kind: "word" }),
  );
  const create = vi.fn(async () => ({ prompt, destroy: vi.fn() }));
  vi.stubGlobal("LanguageModel", {
    availability: vi.fn(async () => "available"),
    create,
  });
  await message({ type: "GLIMPSE_DEFINE", word: "immunosuppressant" });
  expect(create).not.toHaveBeenCalled();
  settings.localAI = true;
  const result = await message({
    type: "GLIMPSE_DEFINE",
    word: "immunosuppressant",
    sentence: "private sentence",
    url: "https://private.example",
  });
  expect(result).toMatchObject({
    generated: true,
    language: "en",
    status: "found",
  });
  expect(JSON.stringify(prompt.mock.calls)).not.toMatch(/private/);
  expect(fetch).not.toHaveBeenCalled();
  const saved = await message({
    type: "GLIMPSE_REVIEW_TRANSLATION",
    word: result.word,
    reviewId: result.reviewId,
    originalMeaning: meaning,
    meaning: "면역 체계를 억제하는 약물.",
    source: "Forged source",
    sourceLinks: [{ url: "https://evil.example" }],
  });
  expect(saved.ok).toBe(true);
  expect(await words()).toMatchObject([
    {
      meaning: "면역 체계를 억제하는 약물.",
      language: "ko",
      source: "Chrome AI, generated, machine translated",
      sourceLinks: [],
    },
  ]);
});
it("uses sentence context only on device and verifies a contextual save without retaining the sentence", async () => {
  const word = "bank",
    context = { sentence: "They sat by the river bank.", offset: 22 };
  const payload = { type: "GLIMPSE_CONTEXT", word, context, requestId: "test" };
  const prompt = vi.fn(async () =>
    JSON.stringify({
      partOfSpeech: "noun",
      gloss: "land beside a river",
      kind: "word",
    }),
  );
  vi.stubGlobal("LanguageModel", {
    availability: async () => "available",
    create: async () => ({ prompt, destroy() {} }),
  });
  expect(await message(payload)).toBeNull();
  expect(prompt).not.toHaveBeenCalled();
  settings.localAI = true;
  const preview = await message({
    type: "GLIMPSE_DEFINE",
    word,
    inSentence: true,
  });
  // A word the dictionary lacks is explained from the sentence.
  expect(preview).toMatchObject({ tryContext: true, entry: null, ask: true });
  payload.requestId = preview.reviewId;
  const result = await message(payload);
  expect(result).toMatchObject({
    contextual: true,
    generated: true,
    partOfSpeech: "noun",
    meaning: "land beside a river",
  });
  // The gloss names the river beside the word, so it is asked for once more with
  // that word ruled out; this model repeats itself and the first answer stands.
  expect(prompt).toHaveBeenCalledTimes(2);
  expect(JSON.parse((prompt.mock.calls[1] as unknown as [string])[0])).toEqual({
    before: "They sat by the river ",
    target: "bank",
    after: ".",
    avoid: ["river"],
  });
  expect(JSON.stringify(prompt.mock.calls)).toContain("They sat by the river");
  expect(fetch).not.toHaveBeenCalled();
  expect(JSON.stringify(api.storage.session.set.mock.calls)).not.toContain(
    "They sat",
  );
  const translation = {
    type: "GLIMPSE_REVIEW_TRANSLATION",
    word,
    reviewId: result.reviewId,
    originalMeaning: result.meaning,
    meaning: "강둑",
  };
  await message({ ...translation, reviewId: "wrong" });
  expect(await words()).toMatchObject([{ meaning: result.meaning }]);
  await message(translation);
  expect(await words()).toMatchObject([{ meaning: "강둑" }]);
  expect(JSON.stringify(await words())).not.toContain("They sat");
});
it("runs the model for a listed word only when there are senses to choose between, or on request", async () => {
  const { localLexicon } = await import("../src/lib/local-lexicon");
  const entry = {
    word: "squiggly",
    meaning: "구불구불한",
    language: "ko" as const,
    source: "StarDict",
    status: "found" as const,
  };
  vi.mocked(localLexicon.lookup).mockResolvedValueOnce(entry);
  const prompt = vi.fn(async () =>
    JSON.stringify({ partOfSpeech: "adjective", gloss: "wavy", kind: "word" }),
  );
  vi.stubGlobal("LanguageModel", {
    availability: async () => "available",
    create: async () => ({ prompt, destroy() {} }),
  });
  settings.localAI = true;
  const word = "squiggly",
    context = { sentence: "She drew a squiggly line.", offset: 11 };
  const preview = await message({
    type: "GLIMPSE_DEFINE",
    word,
    inSentence: true,
  });
  expect(preview).toMatchObject({ tryContext: true, ask: false });
  expect(preview.entry.meaning).toBe("구불구불한");
  expect(prompt).not.toHaveBeenCalled();
  const request = {
    type: "GLIMPSE_CONTEXT",
    word,
    context,
    requestId: preview.reviewId,
  };
  // A malformed list of earlier answers is refused before the model runs.
  expect(
    await message({ ...request, again: { exclude: [99], rejected: [] } }),
  ).toBeUndefined();
  expect(prompt).not.toHaveBeenCalled();
  const again = await message({
    ...request,
    again: { exclude: [], rejected: ["curvy"] },
  });
  expect(again).toMatchObject({ generated: true, meaning: "wavy" });
  expect(JSON.parse((prompt.mock.calls[0] as unknown as [string])[0])).toEqual({
    before: "She drew a ",
    target: "squiggly",
    after: " line.",
    rejected: ["curvy"],
  });
  expect(await words()).toMatchObject([{ word, meaning: "wavy" }]);
});
it("keeps missing words and ignores forged translations", async () => {
  const result = await message({ type: "GLIMPSE_DEFINE", word: "unknownword" });
  await message({
    type: "GLIMPSE_REVIEW_TRANSLATION",
    word: "unknownword",
    reviewId: result.reviewId,
    originalMeaning: "Unknown",
    meaning: "가짜 뜻",
  });
  expect(await words()).toMatchObject([
    { word: "unknownword", unresolved: true, meaning: "" },
  ]);
});
it("opens settings from a reader's explicit action", async () => {
  expect((await message({ type: "GLIMPSE_OPEN_SETTINGS" })).ok).toBe(true);
  expect(api.runtime.openOptionsPage).toHaveBeenCalledOnce();
});
it("shares only the interface language with content scripts and broadcasts language changes", async () => {
  expect(await message({ type: "GLIMPSE_GET_LOCALE" })).toBe("en");
  settings["glimpse.language"] = "ko";
  api.storage.onChanged.fire(
    { "glimpse.language": { newValue: "ko" } },
    "local",
  );
  await Promise.resolve();
  expect(api.tabs.sendMessage).toHaveBeenCalledWith(7, {
    type: "GLIMPSE_LOCALE",
    locale: "ko",
  });
  expect(await message({ type: "GLIMPSE_GET_LOCALE" })).toBe("ko");
  expect(await message({ type: "GLIMPSE_WORDS_LIST" })).toBeUndefined();
  expect(
    (await message({ type: "GLIMPSE_DEFINE", word: "missingword" })).meaning,
  ).toContain("기기 사전");
  expect(fetch).not.toHaveBeenCalled();
});
it("requires both the online setting and host permission for external dictionary traffic", async () => {
  permissions.clear();
  settings.online = true;
  expect(
    (await message({ type: "GLIMPSE_DEFINE", word: "serendipity" })).source,
  ).toBe("Online lookup off");
  permissions.add("https://api.dictionaryapi.dev/*");
  settings.online = false;
  expect(
    (await message({ type: "GLIMPSE_DEFINE", word: "serendipity" })).source,
  ).toBe("Online lookup off");
  expect(fetch).not.toHaveBeenCalled();
});
it("does not grant page messages the ability to activate other tabs or stop readers", async () => {
  expect(
    await message({ type: "GLIMPSE_ACTIVATE", tabId: 123 }),
  ).toBeUndefined();
  expect(await message({ type: "GLIMPSE_STOP" })).toBeUndefined();
  expect(await message({ type: "GLIMPSE_CHECK_ONLINE" })).toBeUndefined();
  expect(await message({ type: "GLIMPSE_WORDS_LIST" })).toBeUndefined();
  expect(
    await message({ type: "GLIMPSE_WORD_REMOVE", word: "test" }),
  ).toBeUndefined();
  expect(
    await message({ type: "GLIMPSE_WORDS_IMPORT", text: "{}" }),
  ).toBeUndefined();
  expect(api.scripting.executeScript).not.toHaveBeenCalled();
});
it("allows the wordbook only in trusted extension pages, including an options tab", async () => {
  const result = await message(
    { type: "GLIMPSE_WORDS_LIST" },
    {
      id: "test-id",
      tab: { id: 8 },
      url: "chrome-extension://test-id/lab/dashboard.html#words",
    },
  );
  expect(result).toEqual({ ok: true, value: [] });
});
it("opens first-use help only on install and does not register scripts when a word is saved", async () => {
  api.runtime.onInstalled.fire({ reason: "update" });
  expect(api.tabs.create).not.toHaveBeenCalled();
  api.runtime.onInstalled.fire({ reason: "install" });
  expect(api.tabs.create).toHaveBeenCalledWith({
    url: "chrome-extension://test-id/lab/dashboard.html#start",
  });
  await message(
    { type: "GLIMPSE_STOP" },
    { id: "test-id", url: "chrome-extension://test-id/popup.html" },
  );
  api.scripting.getRegisteredContentScripts.mockClear();
  api.storage.onChanged.fire({ "glimpse.vocabulary.v1": {} }, "local");
  expect(api.scripting.getRegisteredContentScripts).not.toHaveBeenCalled();
});
it("allows the explicit connection diagnostic only with consent and permission", async () => {
  const popup = { id: "test-id", url: "chrome-extension://test-id/popup.html" };
  expect((await message({ type: "GLIMPSE_CHECK_ONLINE" }, popup)).status).toBe(
    "online-disabled",
  );
  expect(fetch).not.toHaveBeenCalled();
  settings.online = true;
  permissions.add("https://api.dictionaryapi.dev/*");
  vi.mocked(fetch).mockResolvedValue(
    new Response(
      JSON.stringify([
        {
          meanings: [
            { definitions: [{ definition: "An unexpected discovery." }] },
          ],
        },
      ]),
    ),
  );
  expect((await message({ type: "GLIMPSE_CHECK_ONLINE" }, popup)).status).toBe(
    "found",
  );
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("falls back to the authorized top frame when a cross-origin frame rejects injection", async () => {
  api.scripting.executeScript.mockRejectedValueOnce(
    new Error("Cannot access frame"),
  );
  const result = await message(
    { type: "GLIMPSE_ACTIVATE", tabId: 7 },
    { id: "test-id", url: "chrome-extension://test-id/popup.html" },
  );
  expect(result.ok).toBe(true);
  expect(api.scripting.executeScript).toHaveBeenLastCalledWith({
    target: { tabId: 7, frameIds: [0] },
    files: ["content.js"],
  });
});
it("registers only explicitly chosen and actually granted site patterns", async () => {
  settings.allSites = false;
  permissions.clear();
  settings.siteOrigins = [
    "https://allowed.example/*",
    "https://denied.example/*",
  ];
  permissions.add("https://allowed.example/*");
  permissions.add("https://api.dictionaryapi.dev/*");
  await message(
    { type: "GLIMPSE_ACTIVATE", tabId: 7 },
    { id: "test-id", url: "chrome-extension://test-id/popup.html" },
  );
  expect(api.scripting.registerContentScripts).toHaveBeenCalledWith([
    expect.objectContaining({
      matches: ["https://allowed.example/*"],
      allFrames: true,
      persistAcrossSessions: true,
    }),
  ]);
});
it("does not auto-inject when Chrome withholds broad site access", async () => {
  permissions.clear();
  settings.online = true;
  permissions.add("https://api.dictionaryapi.dev/*");
  await message(
    { type: "GLIMPSE_ACTIVATE", tabId: 7 },
    { id: "test-id", url: "chrome-extension://test-id/popup.html" },
  );
  expect(api.scripting.registerContentScripts).not.toHaveBeenCalled();
});
it("prepares all normal sites at document_start by default without enabling online lookup", async () => {
  const popup = { id: "test-id", url: "chrome-extension://test-id/popup.html" };
  await message({ type: "GLIMPSE_STOP" }, popup);
  expect(api.scripting.registerContentScripts).toHaveBeenCalledWith([
    expect.objectContaining({
      matches: ["http://*/*", "https://*/*"],
      runAt: "document_start",
      allFrames: true,
      persistAcrossSessions: true,
    }),
  ]);
  expect(api.scripting.executeScript).toHaveBeenCalledWith({
    target: { tabId: 7, allFrames: true },
    files: ["content.js"],
  });
  expect(settings.online).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
});
it("preserves an explicit all-sites opt-out and unregisters automatic scripts", async () => {
  settings.allSites = false;
  settings.online = true;
  settings["glimpse.vocabulary.v1"] = { version: 1, entries: [] };
  api.scripting.getRegisteredContentScripts.mockResolvedValue([
    { id: "glimpse-reader" },
  ]);
  await message(
    { type: "GLIMPSE_STOP" },
    { id: "test-id", url: "chrome-extension://test-id/popup.html" },
  );
  expect(api.scripting.unregisterContentScripts).toHaveBeenCalledWith({
    ids: ["glimpse-reader"],
  });
  expect(api.scripting.registerContentScripts).not.toHaveBeenCalled();
  expect(api.scripting.executeScript).not.toHaveBeenCalled();
  expect(settings.allSites).toBe(false);
  expect(settings.online).toBe(true);
  expect(settings["glimpse.vocabulary.v1"]).toEqual({
    version: 1,
    entries: [],
  });
});
it("injects already open normal pages but skips Chrome and Web Store tabs", async () => {
  api.tabs.query.mockResolvedValue([
    { id: 1, url: "https://example.org/article" },
    { id: 2, url: "chrome://extensions/" },
    { id: 3, url: "https://chromewebstore.google.com/detail/extension" },
    { id: 4, url: "http://example.net/" },
  ]);
  await message(
    { type: "GLIMPSE_STOP" },
    { id: "test-id", url: "chrome-extension://test-id/popup.html" },
  );
  expect(
    api.scripting.executeScript.mock.calls
      .map(([call]: any[]) => call.target.tabId)
      .sort(),
  ).toEqual([1, 4]);
});
it("uses the first shortcut to look up a word when the automatic reader is ready", async () => {
  api.commands.onCommand.fire("lookup-word", { id: 7 });
  await vi.waitFor(() =>
    expect(api.tabs.sendMessage).toHaveBeenCalledWith(7, {
      type: "GLIMPSE_TRIGGER",
    }),
  );
  expect(api.scripting.executeScript).not.toHaveBeenCalled();
  expect(api.tabs.sendMessage).not.toHaveBeenCalledWith(
    7,
    { type: "GLIMPSE_READY" },
    expect.anything(),
  );
});

it("opens a native PDF and routes subsequent shortcuts to the active reader tab", async () => {
  api.runtime.sendMessage = vi.fn(async () => {});
  const pdf = "https://example.org/sample.pdf";
  api.commands.onCommand.fire("lookup-word", { id: 7, url: pdf });
  await vi.waitFor(() => expect(api.tabs.create).toHaveBeenCalledOnce());
  const readerURL = api.tabs.create.mock.calls[0][0].url;
  expect(new URLSearchParams(new URL(readerURL).hash.slice(1)).get("url")).toBe(
    pdf,
  );
  api.commands.onCommand.fire("lookup-word", { id: 9, url: readerURL });
  await vi.waitFor(() =>
    expect(api.runtime.sendMessage).toHaveBeenCalledWith({
      type: "GLIMPSE_PDF_TRIGGER",
      tabId: 9,
    }),
  );
  expect(api.scripting.executeScript).not.toHaveBeenCalled();
});
it("answers with the chosen languages and tells open pages when they change", async () => {
  expect(await message({ type: "GLIMPSE_GET_LANGUAGES" })).toEqual({
    source: "en",
    target: "ko",
  });
  expect(
    await message({ type: "GLIMPSE_GET_LANGUAGES" }, { id: "other-id" }),
  ).toBeUndefined();
  settings["glimpse.reading"] = "es";
  settings["glimpse.meaning"] = "ko";
  api.storage.onChanged.fire(
    { "glimpse.reading": { newValue: "es" } },
    "local",
  );
  await vi.waitFor(() =>
    expect(api.tabs.sendMessage).toHaveBeenCalledWith(7, {
      type: "GLIMPSE_LANGUAGES",
      languages: { source: "es", target: "ko" },
    }),
  );
  expect(await message({ type: "GLIMPSE_GET_LANGUAGES" })).toEqual({
    source: "es",
    target: "ko",
  });
});
it("answers every pair but English to Korean from its downloaded pack, and says when it is missing", async () => {
  settings["glimpse.reading"] = "es";
  settings["glimpse.meaning"] = "ko";
  settings.online = true;
  settings.localAI = true;
  api.storage.onChanged.fire(
    { "glimpse.reading": { newValue: "es" } },
    "local",
  );
  await vi.waitFor(async () =>
    expect(await message({ type: "GLIMPSE_GET_LANGUAGES" })).toEqual({
      source: "es",
      target: "ko",
    }),
  );
  const missing = await message({ type: "GLIMPSE_DEFINE", word: "libros" });
  expect(missing).toMatchObject({ word: "libros", status: "pack-missing" });
  expect(missing.meaning).toContain("Settings");
  const { installPack } = await import("../src/lib/packs");
  const { packFixture } = await import("../src/lib/pack-fixture");
  await installPack("es-ko", {
    request: packFixture("es-ko", { libro: [{ g: "책", p: "noun" }] }).request,
  });
  expect(
    await message({ type: "GLIMPSE_DEFINE", word: "libros" }),
  ).toMatchObject({
    word: "libros",
    lemma: "libro",
    meaning: "책",
    language: "ko",
    status: "found",
  });
  expect(
    await message({ type: "GLIMPSE_DEFINE", word: "desconocida" }),
  ).toMatchObject({ status: "not-found" });
  // The lookup lands in the wordbook like any other, with its meaning in the chosen language.
  expect(await words()).toMatchObject([
    { word: "desconocida", unresolved: true },
    { word: "libros", lemma: "libro", meaning: "책", language: "ko" },
  ]);
  // A sentence around the word changes nothing: no model and no network for these pairs.
  expect(
    await message({
      type: "GLIMPSE_DEFINE",
      word: "libros",
      context: { sentence: "Leo dos libros.", offset: 8 },
    }),
  ).toMatchObject({ meaning: "책" });
  expect(fetch).not.toHaveBeenCalled();
});
it("places a word in unspaced text only for well-formed questions from its own pages", async () => {
  const ask = (payload: object, from?: unknown) =>
    message({ type: "GLIMPSE_SCAN", ...payload }, from);
  const question = {
    text: "図書館で本を読む",
    caret: 1,
    starts: [0],
    ends: [3, 4, 5, 6, 8],
  };
  // English to Korean has no such question to answer.
  expect(await ask(question)).toBeNull();
  settings["glimpse.reading"] = "ja";
  settings["glimpse.meaning"] = "ko";
  api.storage.onChanged.fire(
    { "glimpse.reading": { newValue: "ja" } },
    "local",
  );
  await vi.waitFor(async () =>
    expect(await message({ type: "GLIMPSE_GET_LANGUAGES" })).toEqual({
      source: "ja",
      target: "ko",
    }),
  );
  expect(await ask(question)).toBeNull();
  const { installPack } = await import("../src/lib/packs");
  const { packFixture } = await import("../src/lib/pack-fixture");
  await installPack("ja-ko", {
    request: packFixture("ja-ko", {
      図書館: [{ g: "도서관" }],
      本: [{ g: "책" }],
    }).request,
  });
  expect(await ask(question)).toEqual({ start: 0, length: 3 });
  for (const bad of [
    { ...question, text: "字".repeat(49) },
    { ...question, caret: 8 },
    { ...question, caret: -1 },
    { ...question, caret: 1.5 },
    { ...question, starts: [0, 1, 2, 3, 4, 5, 6] },
    { ...question, ends: undefined },
    { ...question, ends: [1.5] },
    { ...question, ends: Array(49).fill(1) },
    { ...question, starts: ["0"] },
    { ...question, text: 5 },
  ])
    expect(await ask(bad)).toBeUndefined();
  expect(
    await ask(question, { id: "other-id", tab: { id: 7 } }),
  ).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
});

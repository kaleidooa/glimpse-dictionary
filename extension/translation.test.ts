import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  translateText,
  googleTranslationURL,
  TranslationModelNeeded,
} from "./translation";
import { applyLocale } from "../src/lib/i18n";
import { applyPair } from "../src/lib/languages";
beforeEach(() => {
  applyLocale("en");
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  applyPair("en", "ko");
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("creates an English-to-Korean translator only on request, reports download progress and releases it", async () => {
  const translate = vi.fn(async () => "  독서는 새로운 문을 엽니다.  "),
    destroy = vi.fn();
  const create = vi.fn(async (options) => {
    expect(options.sourceLanguage).toBe("en");
    expect(options.targetLanguage).toBe("ko");
    options.monitor({
      addEventListener: (
        _type: string,
        listener: (event: { loaded: number }) => void,
      ) => {
        listener({ loaded: 0.5 });
        listener({ loaded: 1 });
      },
    });
    return { translate, destroy };
  });
  vi.stubGlobal("Translator", { create });
  expect(create).not.toHaveBeenCalled();
  const progress = vi.fn();
  const result = await translateText("Reading opens new doors.", {
    signal: new AbortController().signal,
    progress,
  });
  expect(result).toBe("독서는 새로운 문을 엽니다.");
  // The flag tells a download under way from one that has finished.
  expect(progress).toHaveBeenCalledWith(expect.stringContaining("50%"), true);
  expect(progress).toHaveBeenCalledWith(expect.stringContaining("100%"), false);
  expect(translate).toHaveBeenCalledWith(
    "Reading opens new doors.",
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
  expect(destroy).toHaveBeenCalledOnce();
  expect(fetch).not.toHaveBeenCalled();
});
it("rejects unsupported browsers and oversized text without sending it anywhere", async () => {
  vi.stubGlobal("Translator", undefined);
  await expect(
    translateText("Read this sentence.", {
      signal: new AbortController().signal,
      progress: vi.fn(),
    }),
  ).rejects.toThrow("isn't available");
  const create = vi.fn();
  vi.stubGlobal("Translator", { create });
  await expect(
    translateText("a".repeat(2001), {
      signal: new AbortController().signal,
      progress: vi.fn(),
    }),
  ).rejects.toThrow("2,000");
  expect(create).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});
it("destroys a translator that finishes creating after its popup was closed", async () => {
  let resolve!: (translator: {
    translate: ReturnType<typeof vi.fn>;
    destroy: ReturnType<typeof vi.fn>;
  }) => void;
  const create = vi.fn(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  vi.stubGlobal("Translator", { create });
  const controller = new AbortController(),
    translate = vi.fn(),
    destroy = vi.fn();
  const pending = translateText("Read this sentence.", {
    signal: controller.signal,
    progress: vi.fn(),
  });
  const rejected = expect(pending).rejects.toThrow();
  controller.abort();
  resolve({ translate, destroy });
  await rejected;
  expect(destroy).toHaveBeenCalledOnce();
  expect(translate).not.toHaveBeenCalled();
});
it("aborts a stalled model download and provides a retryable message", async () => {
  vi.stubGlobal("Translator", {
    create: ({ signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener("abort", () => reject(new Error("aborted")), {
          once: true,
        }),
      ),
  });
  const pending = translateText("Read this sentence.", {
    signal: new AbortController().signal,
    progress: vi.fn(),
  });
  const rejected = expect(pending).rejects.toThrow("took too long");
  await vi.advanceTimersByTimeAsync(120000);
  await rejected;
});
it("encodes the selected text as data in the optional Google Translate link", () => {
  const text = "What about A&B? #reading / 문장";
  const url = new URL(googleTranslationURL(text));
  expect(url.origin).toBe("https://translate.google.com");
  expect(url.searchParams.get("text")).toBe(text);
  expect(url.searchParams.get("sl")).toBe("en");
  expect(url.searchParams.get("tl")).toBe("ko");
});
it("asks for a click only when the model download was refused for lack of a page gesture", async () => {
  const create = vi.fn(async () => {
    throw new DOMException("A user gesture is required.", "NotAllowedError");
  });
  vi.stubGlobal("Translator", { create });
  const attempt = () =>
    translateText("Read this sentence.", {
      signal: new AbortController().signal,
      progress: vi.fn(),
    });
  vi.stubGlobal("navigator", { userActivation: { isActive: false } });
  await expect(attempt()).rejects.toBeInstanceOf(TranslationModelNeeded);
  await expect(attempt()).rejects.toThrow("download the translation model");
  // With a gesture in hand the refusal has another cause, such as the page's own restrictions.
  vi.stubGlobal("navigator", { userActivation: { isActive: true } });
  const refused = await attempt().catch((error: unknown) => error);
  expect(refused).not.toBeInstanceOf(TranslationModelNeeded);
  expect(String(refused)).toContain("couldn't translate here");
  expect(fetch).not.toHaveBeenCalled();
});
it("translates between the two languages chosen in Settings", async () => {
  applyPair("ja", "es");
  const create = vi.fn(async (options) => {
    expect(options).toMatchObject({
      sourceLanguage: "ja",
      targetLanguage: "es",
    });
    return { translate: async () => "El gato duerme.", destroy: vi.fn() };
  });
  vi.stubGlobal("Translator", { create });
  expect(
    await translateText("猫が寝ている。", {
      signal: new AbortController().signal,
      progress: vi.fn(),
    }),
  ).toBe("El gato duerme.");
  expect(create).toHaveBeenCalledOnce();
  const japanese = new URL(googleTranslationURL("猫が寝ている。"));
  expect(japanese.searchParams.get("sl")).toBe("ja");
  expect(japanese.searchParams.get("tl")).toBe("es");
  // Google Translate names Simplified Chinese by its region.
  applyPair("en", "zh");
  expect(new URL(googleTranslationURL("Reading.")).searchParams.get("tl")).toBe(
    "zh-CN",
  );
  expect(fetch).not.toHaveBeenCalled();
});

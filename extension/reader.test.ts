// @vitest-environment jsdom
import { beforeEach as beforeLanguageTest } from "vitest";
import { applyLocale } from "../src/lib/i18n";
beforeLanguageTest(() => applyLocale("ko"));
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { installReader } from "./reader";
import type { Definition } from "../src/lib/definitions";
import type { LookupOptions } from "./page-lookup";
import { applyPair } from "../src/lib/languages";
const response: Definition = {
  word: "curiosity",
  meaning: "호기심",
  language: "ko",
  source: "내장 사전",
};
let reader: ReturnType<typeof installReader>;
let roots: ShadowRoot[];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["performance"] });
  document.body.innerHTML = "<p>curiosity</p>";
  const p = document.querySelector("p")!;
  Object.defineProperty(document, "hidden", {
    configurable: true,
    value: false,
  });
  Object.defineProperty(document, "elementFromPoint", {
    configurable: true,
    value: () => p,
  });
  Object.defineProperty(document, "caretPositionFromPoint", {
    configurable: true,
    value: () => ({ offsetNode: p.firstChild!, offset: 2 }),
  });
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => [
      { left: 20, right: 180, top: 20, bottom: 50, width: 160, height: 30 },
    ],
  });
  roots = [];
  const attach = Element.prototype.attachShadow;
  vi.spyOn(Element.prototype, "attachShadow").mockImplementation(function (
    this: Element,
    init,
  ) {
    const root = attach.call(this, init);
    roots.push(root);
    return root;
  });
});
afterEach(() => {
  reader?.dispose();
  applyPair("en", "ko");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
function point() {
  window.dispatchEvent(
    new MouseEvent("pointermove", { clientX: 70, clientY: 40 }),
  );
}
it("offers setup and a click-only dictionary search for a missing word", async () => {
  const settings = vi.fn();
  reader = installReader(
    async () => ({
      ...response,
      status: "online-disabled",
      sourceLinks: [
        {
          label: "네이버 사전 검색",
          url: "https://en.dict.naver.com/#/search?query=curiosity",
        },
      ],
    }),
    undefined,
    undefined,
    settings,
  );
  point();
  await reader.trigger();
  const root = roots.at(-1)!;
  expect(root.querySelector("a")?.href).toContain("en.dict.naver.com");
  const button = [...root.querySelectorAll("button")].find((button) =>
    button.textContent?.includes("설정 열기"),
  )!;
  expect(settings).not.toHaveBeenCalled();
  button.click();
  expect(settings).toHaveBeenCalledOnce();
});
it("shows one set of actions and saves the displayed Korean AI explanation", async () => {
  const destroy = vi.fn();
  vi.stubGlobal("Translator", {
    availability: vi.fn(async () => "available"),
    create: vi.fn(async () => ({
      translate: vi.fn(async () => "알고 싶어 하는 마음."),
      destroy,
    })),
  });
  const save = vi.fn(async () => ({ created: true }));
  reader = installReader(
    async () => ({
      ...response,
      generated: true,
      status: "found",
      language: "en",
      meaning: "A desire to know.",
    }),
    save,
  );
  point();
  await reader.trigger();
  const root = roots.at(-1)!;
  expect(root.textContent).toContain("알고 싶어 하는 마음");
  expect(root.textContent).not.toContain("마음.");
  expect(root.textContent).toContain("AI가 생성한 설명");
  expect(root.querySelectorAll(".save")).toHaveLength(0);

  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      generated: true,
      language: "ko",
      meaning: "알고 싶어 하는 마음",
      originalMeaning: "A desire to know.",
    }),
  );
  expect(destroy).toHaveBeenCalledOnce();
});
it("quietly replaces the first meaning after the on-device context check", async () => {
  const { createOverlay } = await import("./overlay");
  const overlay = createOverlay();
  try {
    const update = overlay.show(null);
    update({ ...response, status: "found", license: "CC BY-SA 4.0" });
    const card = roots.at(-1)!.querySelector(".card")!;
    expect(card.textContent).toContain("호기심");
    expect(card.querySelector("small")?.textContent).toBe("");
    expect(card.textContent).not.toMatch(/CC BY-SA|확인하고|기기에서/);
    update({ ...response, meaning: "탐구심", contextual: true });
    expect(card.textContent).toContain("탐구심");
    expect(card.textContent).not.toContain("호기심");
  } finally {
    overlay.dispose();
  }
});
function sentence() {
  document.body.innerHTML = "<p>Her curiosity grew.</p>";
  const p = document.querySelector("p")!;
  Object.defineProperty(document, "elementFromPoint", {
    configurable: true,
    value: () => p,
  });
  Object.defineProperty(document, "caretPositionFromPoint", {
    configurable: true,
    value: () => ({ offsetNode: p.firstChild!, offset: 6 }),
  });
}
it("shows a turning ring while the AI reads the sentence, then a small button to ask again", async () => {
  sentence();
  let finish!: (value: Definition) => void;
  const entry = { ...response, status: "found" as const, reviewId: "r1" };
  const lookup = vi.fn(
    async (_word: string, options?: LookupOptions): Promise<Definition> => {
      options!.preview({ ...entry, askAI: true });
      options!.thinking?.();
      return new Promise<Definition>((resolve) => {
        finish = resolve;
      });
    },
  );
  reader = installReader(lookup);
  point();
  const pending = reader.trigger();
  await vi.waitFor(() => expect(finish).toBeDefined());
  const root = roots.at(-1)!;
  // The dictionary meaning is already on screen while the model works.
  expect(root.textContent).toContain("호기심");
  expect(root.querySelector(".busy")!.getAttribute("role")).toBe("status");
  expect(root.querySelector(".busy .ring")).not.toBeNull();
  expect(root.querySelector(".again")).toBeNull();
  finish({
    ...entry,
    meaning: "탐구심",
    contextual: true,
    senseChoice: 2,
    askAI: true,
  });
  await pending;
  expect(root.textContent).toContain("탐구심");
  expect(root.querySelector(".busy")).toBeNull();
  const again = root.querySelector<HTMLButtonElement>(".again")!;
  expect(again.getAttribute("aria-label")).toBe("AI로 다시 풀이");

  // Asking again names the lookup and what was already shown.
  again.click();
  expect(root.querySelector(".busy .ring")).not.toBeNull();
  expect(lookup).toHaveBeenLastCalledWith(
    "curiosity",
    expect.objectContaining({
      again: { reviewId: "r1", exclude: [2], rejected: [] },
    }),
  );
  finish({
    ...entry,
    meaning: "eager wish to know",
    language: "en",
    generated: true,
    contextual: true,
    askAI: true,
  });
  await vi.waitFor(() =>
    expect(root.textContent).toContain("eager wish to know"),
  );
  expect(root.querySelector(".busy")).toBeNull();

  // When the model has nothing new, the meaning stays and a short note says so.
  root.querySelector<HTMLButtonElement>(".again")!.click();
  expect(lookup).toHaveBeenLastCalledWith(
    "curiosity",
    expect.objectContaining({
      again: { reviewId: "r1", exclude: [2], rejected: ["eager wish to know"] },
    }),
  );
  finish({ ...entry, meaning: "", status: "ai-unknown" });
  await vi.waitFor(() =>
    expect(root.textContent).toContain("AI가 다른 뜻을 찾지 못했습니다."),
  );
  expect(root.textContent).toContain("eager wish to know");
  expect(root.querySelector(".again")).not.toBeNull();
});
it("offers no AI button when the on-device model is off", async () => {
  sentence();
  reader = installReader(async () => ({
    ...response,
    status: "found",
    reviewId: "r1",
  }));
  point();
  await reader.trigger();
  const root = roots.at(-1)!;
  expect(root.textContent).toContain("호기심");
  expect(root.querySelector(".again")).toBeNull();
  expect(root.querySelector(".busy")).toBeNull();
});
it("cancels translation on close without resurrecting an AI result", async () => {
  let finish!: (text: string) => void;
  let signal!: AbortSignal;
  const destroy = vi.fn();
  vi.stubGlobal("Translator", {
    availability: vi.fn(async () => "available"),
    create: vi.fn(async () => ({
      translate: vi.fn((_text, options) => {
        signal = options.signal;
        return new Promise<string>((resolve) => {
          finish = resolve;
        });
      }),
      destroy,
    })),
  });
  reader = installReader(async () => ({
    ...response,
    generated: true,
    status: "found",
    language: "en",
    meaning: "A desire to know.",
  }));
  point();
  const pending = reader.trigger();
  await vi.waitFor(() => expect(finish).toBeDefined());
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  expect(signal.aborted).toBe(true);
  finish("알고 싶어 하는 마음.");
  await pending;
  expect(document.querySelector("[data-glimpse-ui]")).toBeNull();
  expect(destroy).toHaveBeenCalledOnce();
});
it("does nothing until a pointer position and explicit trigger are available", async () => {
  const lookup = vi.fn().mockResolvedValue(response);
  reader = installReader(lookup);
  await reader.trigger();
  expect(lookup).not.toHaveBeenCalled();
  point();
  expect(lookup).not.toHaveBeenCalled();
  await reader.trigger();
  expect(lookup).toHaveBeenCalledWith("curiosity");
});
it("closes on nested scroll, ignores moving geometry, then works at the unchanged pointer", async () => {
  const lookup = vi.fn().mockResolvedValue(response);
  reader = installReader(lookup);
  point();
  await reader.trigger();
  expect(document.querySelector("[data-glimpse-ui]")).not.toBeNull();
  document
    .querySelector("p")!
    .dispatchEvent(new Event("scroll", { bubbles: false }));
  expect(document.querySelector("[data-glimpse-ui]")).toBeNull();
  await reader.trigger();
  expect(lookup).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(181);
  await reader.trigger();
  expect(lookup).toHaveBeenCalledTimes(2);
});
it("does not reopen or overwrite with a late network response", async () => {
  let resolve!: (d: Definition) => void;
  const lookup = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<Definition>((r) => {
          resolve = r;
        }),
    )
    .mockResolvedValue(response);
  reader = installReader(lookup);
  point();
  const old = reader.trigger();
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  await reader.trigger();
  const root = roots.at(-1)!;
  resolve({ ...response, meaning: "STALE RESULT" });
  await old;
  expect(root.textContent).toContain("호기심");
  expect(root.textContent).not.toContain("STALE RESULT");
});
it("uses text content for untrusted definitions and removes listeners on disposal", async () => {
  const lookup = vi.fn().mockResolvedValue({
    ...response,
    meaning: "<img src=x onerror=alert(1)>",
  });
  reader = installReader(lookup);
  point();
  await reader.trigger();
  expect(roots[0].querySelector("img")).toBeNull();
  expect(roots[0].textContent).toContain("<img");
  reader.dispose();
  expect(document.querySelector("[data-glimpse-ui]")).toBeNull();
});
it("does not query while typing in a focused text input and clears pointers on blur", async () => {
  const lookup = vi.fn().mockResolvedValue(response);
  reader = installReader(lookup);
  point();
  const input = document.createElement("input");
  document.body.append(input);
  input.focus();
  await reader.trigger();
  expect(lookup).not.toHaveBeenCalled();
  input.blur();
  window.dispatchEvent(new Event("blur"));
  await reader.trigger();
  expect(lookup).not.toHaveBeenCalled();
});
it("shows the first sense and base form, then expands other senses on request", async () => {
  const lookup = vi.fn().mockResolvedValue({
    ...response,
    matchedBy: "inflection",
    lemma: "go",
    lemmas: ["go"],
    senses: [1, 2, 3, 4].map((i) => ({
      meaning: "뜻 " + i,
      partOfSpeech: "동사",
    })),
    license: "CC BY-SA 4.0",
    sourceLinks: [
      { label: "go", url: "https://ko.wiktionary.org/wiki/go" },
      { label: "unsafe", url: "javascript:alert(1)" },
    ],
  });
  reader = installReader(lookup);
  point();
  await reader.trigger();
  const root = roots.at(-1)!;
  expect(root.textContent).toContain("원형: go");
  expect(root.querySelectorAll(".sense")).toHaveLength(1);
  expect(root.querySelectorAll("a")).toHaveLength(0);
  expect(root.querySelector(".card")?.textContent).not.toContain("CC BY-SA");
  root.querySelector<HTMLButtonElement>(".more")!.click();
  expect(root.querySelectorAll(".sense")).toHaveLength(4);
  root.querySelector<HTMLButtonElement>(".more")!.click();
  expect(root.querySelectorAll(".sense")).toHaveLength(1);
});
it("shows ordinary results without a save button and dismisses on scroll", async () => {
  const save = vi.fn().mockResolvedValue({ created: true });
  reader = installReader(async () => ({ ...response, status: "found" }), save);
  point();
  await reader.trigger();
  expect(save).not.toHaveBeenCalled();
  expect(roots.at(-1)!.querySelector(".save")).toBeNull();
  window.dispatchEvent(new Event("scroll"));
  await Promise.resolve();
  expect(save).not.toHaveBeenCalled();
  expect(document.querySelector("[data-glimpse-ui]")).toBeNull();
});
it("marks the queried word while loading without changing page text or native selection", async () => {
  const p = document.querySelector("p")!;
  const original = p.innerHTML;
  const range = document.createRange();
  range.setStart(p.firstChild!, 0);
  range.setEnd(p.firstChild!, 3);
  getSelection()!.removeAllRanges();
  getSelection()!.addRange(range);
  let resolve!: (definition: Definition) => void;
  reader = installReader(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  point();
  const pending = reader.trigger();
  const mark = roots.at(-1)!.querySelector<HTMLElement>(".word-marker")!;
  expect(mark.style.left).toBe("19px");
  expect(mark.style.width).toBe("162px");
  expect(mark.parentElement?.getAttribute("aria-hidden")).toBe("true");
  expect(p.innerHTML).toBe(original);
  expect(getSelection()?.toString()).toBe("cur");
  resolve(response);
  await pending;
  expect(mark.isConnected).toBe(true);
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  expect(mark.isConnected).toBe(false);
  expect(getSelection()?.toString()).toBe("cur");
  getSelection()!.removeAllRanges();
});
it.each(["text", "position"])(
  "removes a stale marker when the word's %s changes while lookup is pending",
  async (change) => {
    let resolve!: (definition: Definition) => void;
    reader = installReader(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    point();
    const pending = reader.trigger();
    if (change === "text")
      document.querySelector("p")!.textContent = "replaced";
    else
      Object.defineProperty(Range.prototype, "getClientRects", {
        configurable: true,
        value: () => [
          {
            left: 20,
            top: 120,
            width: 160,
            height: 30,
            right: 180,
            bottom: 150,
          },
        ],
      });
    resolve(response);
    await pending;
    expect(document.querySelector("[data-glimpse-ui]")).toBeNull();
  },
);
it("lets the dictionary settle a Japanese word before looking it up", async () => {
  applyPair("ja", "ko");
  const p = document.querySelector("p")!;
  p.textContent = "私は図書館で本を読みました。";
  Object.defineProperty(document, "caretPositionFromPoint", {
    configurable: true,
    value: () => ({ offsetNode: p.firstChild!, offset: 4 }),
  });
  const lookup = vi.fn(async (word: string) => ({
    ...response,
    word,
    meaning: "도서관",
    status: "found" as const,
  }));
  const scan = vi.fn(async (text: string) => ({
    start: text.indexOf("図書館"),
    length: 3,
  }));
  reader = installReader(lookup, undefined, undefined, undefined, scan);
  point();
  await reader.trigger();
  // Only the short stretch of text around the pointer is asked about.
  expect(scan).toHaveBeenCalledOnce();
  const [text, caret, starts, ends] = scan.mock.calls[0] as unknown as [
    string,
    number,
    number[],
    number[],
  ];
  expect(ends.at(-1)).toBe(text.length);
  expect(text[caret]).toBe("書");
  expect(text.length).toBeLessThanOrEqual(40);
  expect(starts.length).toBeLessThanOrEqual(5);
  expect(lookup).toHaveBeenCalledOnce();
  expect(lookup.mock.calls[0][0]).toBe("図書館");
  expect(roots.at(-1)!.textContent).toContain("도서관");
  // The word is marked as Japanese and its meaning as Korean, so each is drawn in its own fonts.
  const shown = roots.at(-1)!;
  expect(shown.querySelector<HTMLElement>(".word")!.lang).toBe("ja");
  expect(shown.querySelector<HTMLElement>(".lemma")!.lang).toBe("ja");
  expect(shown.querySelector<HTMLElement>("p")!.lang).toBe(response.language);
  expect(shown.querySelector<HTMLElement>(".senses")!.lang).toBe(
    response.language,
  );
  const rules = shown.adoptedStyleSheets
    .flatMap((sheet) => [...sheet.cssRules])
    .map((rule) => rule.cssText)
    .join("\n");
  expect(rules + (shown.querySelector("style")?.textContent ?? "")).toContain(
    ".senses:lang(ja)",
  );
});
it("falls back to the browser's own word when the dictionary cannot place it", async () => {
  applyPair("zh", "en");
  const p = document.querySelector("p")!;
  p.textContent = "我在图书馆学习。";
  Object.defineProperty(document, "caretPositionFromPoint", {
    configurable: true,
    value: () => ({ offsetNode: p.firstChild!, offset: 4 }),
  });
  const lookup = vi.fn(async (word: string) => ({ ...response, word }));
  reader = installReader(lookup, undefined, undefined, undefined, async () => {
    throw new Error("no answer");
  });
  point();
  await reader.trigger();
  expect(lookup).toHaveBeenCalledOnce();
  expect(lookup.mock.calls[0][0]).toContain("书");
  // English text asks nothing of the dictionary beforehand.
  applyPair("en", "ko");
  p.textContent = "curiosity";
  const scan = vi.fn();
  reader.dispose();
  reader = installReader(lookup, undefined, undefined, undefined, scan);
  point();
  await reader.trigger();
  expect(scan).not.toHaveBeenCalled();
  expect(lookup.mock.calls.at(-1)![0]).toBe("curiosity");
});
it("offers the way to Settings when the dictionary for the chosen languages is not on the device", async () => {
  applyLocale("en");
  applyPair("es", "en");
  document.querySelector("p")!.textContent = "libros";
  const settings = vi.fn();
  reader = installReader(
    async (word) => ({
      word,
      meaning:
        "The Spanish → English dictionary is not on this device yet. Download it in Settings.",
      language: "en",
      source: "Dictionary not downloaded",
      status: "pack-missing",
      sourceLinks: [],
    }),
    undefined,
    undefined,
    settings,
  );
  point();
  await reader.trigger();
  const button = [...roots.at(-1)!.querySelectorAll("button")].find(
    (item) => item.textContent === "Download it in Settings",
  )!;
  expect(roots.at(-1)!.textContent).toContain("not on this device yet");
  button.click();
  expect(settings).toHaveBeenCalledOnce();
});
it("links a missing word to the Wiktionary of the language its meanings are in", async () => {
  applyLocale("en");
  for (const target of ["es", "ja", "zh"] as const) {
    applyPair("en", target);
    document.querySelector("p")!.textContent = "curiosity";
    reader = installReader(async (word) => ({
      word,
      meaning: "This word is not in the dictionary. Search below.",
      language: "en",
      source: "No result",
      status: "not-found",
      sourceLinks: [
        {
          label: "Search Wiktionary",
          url: `https://${target}.wiktionary.org/wiki/Special:Search?search=curiosity`,
        },
        { label: "Elsewhere", url: "https://example.com/curiosity" },
      ],
    }));
    point();
    await reader.trigger();
    const links = [...roots.at(-1)!.querySelectorAll("a")];
    expect(links.map((link) => link.hostname)).toEqual([
      `${target}.wiktionary.org`,
    ]);
    reader.dispose();
  }
});
it("counts the remaining senses in the singular when there is one", async () => {
  applyLocale("en");
  const senses = [
    { partOfSpeech: "noun", meaning: "train" },
    { partOfSpeech: "noun", meaning: "extravagance" },
    { partOfSpeech: "verb", meaning: "to practise" },
  ];
  const lookup = async (word: string) => ({
    ...response,
    word,
    status: "found" as const,
    senses: [...senses],
  });
  reader = installReader(lookup);
  point();
  await reader.trigger();
  expect(roots.at(-1)!.querySelector(".more")!.textContent).toBe(
    "Show 2 more senses",
  );
  reader.dispose();
  senses.pop();
  reader = installReader(lookup);
  point();
  await reader.trigger();
  expect(roots.at(-1)!.querySelector(".more")!.textContent).toBe(
    "Show 1 more sense",
  );
});

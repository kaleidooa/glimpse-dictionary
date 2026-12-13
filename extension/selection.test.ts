// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { installReader } from "./reader";
import { selectedText } from "./selection";
import { applyLocale } from "../src/lib/i18n";
import { applyPair } from "../src/lib/languages";
import { TranslationModelNeeded, type Translate } from "./translation";
let reader: ReturnType<typeof installReader> | undefined;
let roots: ShadowRoot[];
const meaning = {
  word: "curiosity",
  meaning: "호기심",
  language: "ko" as const,
  source: "Local dictionary",
  status: "found" as const,
};
beforeEach(() => {
  vi.useFakeTimers();
  applyLocale("en");
  document.body.innerHTML = "<p>curiosity</p>";
  document.getSelection()!.removeAllRanges();
  Object.defineProperty(document, "hidden", {
    configurable: true,
    value: false,
  });
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value: () => [
      { left: 20, right: 180, top: 20, bottom: 50, width: 160, height: 30 },
    ],
  });
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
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
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  applyPair("en", "ko");
  reader?.dispose();
  reader = undefined;
  document.getSelection()!.removeAllRanges();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
function select(element: Element = document.querySelector("p")!) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const selection = document.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  document.dispatchEvent(new Event("selectionchange"));
}
async function settle() {
  await vi.advanceTimersByTimeAsync(100);
}
const drawing = (root: ShadowRoot) =>
  [...root.querySelectorAll("button svg path")].map((path) =>
    path.getAttribute("d"),
  );
const bookIcon = [
  "M12 7v14",
  "M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",
];
const overlay = () => document.querySelector("div[data-glimpse-ui]");

it("offers a small word button after selection, looks up only on click, and preserves native selection", async () => {
  document.querySelector("p")!.textContent = "curiosity,";
  const lookup = vi.fn(async () => meaning),
    translate = vi.fn<Translate>();
  reader = installReader(lookup, undefined, translate);
  select();
  await settle();
  const button = roots.at(-1)!.querySelector("button")!;
  expect(button.getAttribute("aria-label")).toBe("Look up");
  expect(drawing(roots.at(-1)!)).toEqual(bookIcon);
  expect(button.textContent).toBe("");
  expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  expect(lookup).not.toHaveBeenCalled();
  expect(translate).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
  button.click();
  await settle();
  expect(lookup).toHaveBeenCalledWith("curiosity");
  expect(translate).not.toHaveBeenCalled();
  expect(document.getSelection()!.toString()).toBe("curiosity,");
  expect(roots.at(-1)!.textContent).toContain("호기심");
});
it("translates only the selected sentence, renders it as text, and does not offer wordbook saving", async () => {
  document.querySelector("p")!.textContent = "Reading opens new doors.";
  const lookup = vi.fn(),
    save = vi.fn(),
    translate = vi
      .fn<Translate>()
      .mockResolvedValue("독서는 <img src=x> 새로운 문을 엽니다.");
  reader = installReader(lookup, save, translate);
  select();
  await settle();
  expect(
    roots.at(-1)!.querySelector("button")!.getAttribute("aria-label"),
  ).toBe("Translate");
  // The same open-book icon as for a selected word.
  expect(drawing(roots.at(-1)!)).toEqual(bookIcon);
  expect(translate).not.toHaveBeenCalled();
  roots.at(-1)!.querySelector("button")!.click();
  await settle();
  expect(translate).toHaveBeenCalledWith(
    "Reading opens new doors.",
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
  expect(lookup).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  const popup = roots.at(-1)!;
  expect(popup.textContent).toContain("독서는 <img src=x> 새로운 문을 엽니다.");
  expect(popup.querySelector("img")).toBeNull();
  expect(popup.querySelector(".save")).toBeNull();
  popup
    .querySelector(".card")!
    .dispatchEvent(new Event("scroll", { composed: true }));
  expect(popup.host.isConnected).toBe(true);
  window.dispatchEvent(new Event("scroll"));
  expect(popup.host.isConnected).toBe(false);
});
it("keeps the translation open while selecting its text for copying", async () => {
  document.querySelector("p")!.textContent = "Reading opens new doors.";
  reader = installReader(
    vi.fn(),
    undefined,
    vi.fn<Translate>().mockResolvedValue("독서는 새로운 문을 엽니다."),
  );
  select();
  await settle();
  roots.at(-1)!.querySelector("button")!.click();
  await settle();
  const popup = roots.at(-1)!;
  const result = popup.querySelector("p")!;
  result.dispatchEvent(new MouseEvent("pointerdown", { composed: true }));
  select(result);
  await settle();
  result.dispatchEvent(new MouseEvent("pointerup", { composed: true }));
  document.dispatchEvent(new Event("selectionchange"));
  await settle();
  expect(popup.host.isConnected).toBe(true);
  expect(popup.textContent).toContain("독서는 새로운 문을 엽니다.");
  document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
  expect(popup.host.isConnected).toBe(false);
});
it("cancels a pending translation on reselection and ignores its late result", async () => {
  document.querySelector("p")!.textContent = "Reading opens new doors.";
  let finish!: (text: string) => void;
  const translate = vi.fn<Translate>(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  reader = installReader(
    vi.fn(async () => meaning),
    undefined,
    translate,
  );
  select();
  await settle();
  roots.at(-1)!.querySelector("button")!.click();
  const signal = translate.mock.calls[0][1].signal;
  document.body.querySelector("p")!.textContent = "curiosity";
  select();
  await settle();
  expect(signal.aborted).toBe(true);
  finish("STALE TRANSLATION");
  await settle();
  expect(
    roots.at(-1)!.querySelector("button")!.getAttribute("aria-label"),
  ).toBe("Look up");
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  expect(document.querySelector("div[data-glimpse-ui]")).toBeNull();
});
it("clears a scheduled button on scrolling and removes selection listeners on disposal", async () => {
  reader = installReader(vi.fn());
  select();
  window.dispatchEvent(new Event("scroll"));
  await settle();
  expect(document.querySelector("div[data-glimpse-ui]")).toBeNull();
  reader.dispose();
  select();
  await settle();
  expect(document.querySelector("div[data-glimpse-ui]")).toBeNull();
});
it("waits until a scrolling drag ends before offering the action", async () => {
  reader = installReader(vi.fn());
  window.dispatchEvent(new MouseEvent("pointerdown", { button: 0 }));
  select();
  await settle();
  expect(document.querySelector("div[data-glimpse-ui]")).toBeNull();
  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new MouseEvent("pointerup", { button: 0 }));
  await settle();
  expect(document.querySelector("div[data-glimpse-ui]")).toBeNull();
  await settle();
  expect(
    roots.at(-1)!.querySelector("button")!.getAttribute("aria-label"),
  ).toBe("Look up");
});
it.each([
  "<p contenteditable>private text</p>",
  "<div><p>first</p><input value='secret'><p>last</p></div>",
  "<p data-glimpse-ui>extension text</p>",
  `<p>${"word ".repeat(500)}</p>`,
])("ignores private, extension-owned or oversized selections: %s", (html) => {
  document.body.innerHTML = html;
  select(document.body.firstElementChild!);
  expect(selectedText()).toBeNull();
});
it("handles formatting and multiline selections without changing page markup", () => {
  document.body.innerHTML = "<p>well-<em>known</em></p>";
  const original = document.body.innerHTML;
  select();
  expect(selectedText()?.word).toBe("well-known");
  expect(document.body.innerHTML).toBe(original);
});
it("offers a labeled external fallback only after local translation fails and allows a local retry", async () => {
  applyLocale("ko");
  document.querySelector("p")!.textContent = "Reading opens new doors.";
  const translate = vi
    .fn<Translate>()
    .mockRejectedValueOnce(new Error("Not supported"))
    .mockResolvedValue("독서는 새로운 문을 엽니다.");
  reader = installReader(vi.fn(), undefined, translate);
  select();
  await settle();
  expect(
    roots.at(-1)!.querySelector("button")!.getAttribute("aria-label"),
  ).toBe("번역");
  roots.at(-1)!.querySelector("button")!.click();
  await settle();
  const link = roots.at(-1)!.querySelector("a")!;
  expect(new URL(link.href).hostname).toBe("translate.google.com");
  expect(new URL(link.href).searchParams.get("text")).toBe(
    "Reading opens new doors.",
  );
  expect(link.rel).toContain("noreferrer");
  expect(roots.at(-1)!.textContent).toContain(
    "선택한 글을 Google 번역에 보내고",
  );
  expect(fetch).not.toHaveBeenCalled();
  roots.at(-1)!.querySelector<HTMLButtonElement>(".retry")!.click();
  await settle();
  expect(translate).toHaveBeenCalledTimes(2);
  expect(roots.at(-1)!.textContent).toContain("독서는 새로운 문을 엽니다.");
});
it("translates the selected sentence when the shortcut is pressed, without the small button", async () => {
  document.querySelector("p")!.textContent = "Reading opens new doors.";
  const lookup = vi.fn(),
    translate = vi
      .fn<Translate>()
      .mockResolvedValue("독서는 새로운 문을 엽니다.");
  reader = installReader(lookup, undefined, translate);
  select();
  await settle();
  await reader.trigger();
  await settle();
  expect(translate).toHaveBeenCalledExactlyOnceWith(
    "Reading opens new doors.",
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
  expect(lookup).not.toHaveBeenCalled();
  expect(roots.at(-1)!.textContent).toContain("독서는 새로운 문을 엽니다.");
  // The card holds the translation and nothing about where it came from.
  expect(roots.at(-1)!.querySelector("small")!.textContent).toBe("");
  expect(document.getSelection()!.toString()).toBe("Reading opens new doors.");
  // The selection has not changed, so the small button does not replace the result.
  document.dispatchEvent(new Event("selectionchange"));
  await settle();
  expect(roots.at(-1)!.querySelector(".card.translation")).not.toBeNull();
  expect(roots.at(-1)!.host.isConnected).toBe(true);
});
it("looks up a selected word when the shortcut is pressed", async () => {
  document.querySelector("p")!.textContent = "curiosity,";
  const lookup = vi.fn(async () => meaning),
    translate = vi.fn<Translate>();
  reader = installReader(lookup, undefined, translate);
  select();
  await reader.trigger();
  await settle();
  expect(lookup).toHaveBeenCalledExactlyOnceWith("curiosity");
  expect(translate).not.toHaveBeenCalled();
  expect(roots.at(-1)!.textContent).toContain("호기심");
});
it("ignores a selection left in a frame that no longer has focus", async () => {
  document.body.innerHTML = "<p>Reading opens new doors.</p><iframe></iframe>";
  const lookup = vi.fn(),
    translate = vi.fn<Translate>().mockResolvedValue("번역");
  reader = installReader(lookup, undefined, translate);
  select();
  vi.mocked(document.hasFocus).mockReturnValue(false);
  await reader.trigger();
  expect(translate).not.toHaveBeenCalled();
  // Focus inside an embedded frame leaves this document focused too, but the reader is working in the frame.
  vi.mocked(document.hasFocus).mockReturnValue(true);
  const active = vi
    .spyOn(document, "activeElement", "get")
    .mockReturnValue(document.querySelector("iframe"));
  await reader.trigger();
  expect(translate).not.toHaveBeenCalled();
  active.mockRestore();
  await reader.trigger();
  expect(translate).toHaveBeenCalledOnce();
  expect(lookup).not.toHaveBeenCalled();
});
it("does nothing on the shortcut when there is neither a pointer nor a selection", async () => {
  const lookup = vi.fn(),
    translate = vi.fn<Translate>();
  reader = installReader(lookup, undefined, translate);
  await reader.trigger();
  expect(lookup).not.toHaveBeenCalled();
  expect(translate).not.toHaveBeenCalled();
  expect(document.querySelector("div[data-glimpse-ui]")).toBeNull();
});
function twoParagraphs(first: string) {
  document.body.innerHTML = `<p>${first}</p><p id='other'>wonder</p>`;
  const other = document.querySelector("#other")!;
  Object.defineProperty(Range.prototype, "getClientRects", {
    configurable: true,
    value(this: Range) {
      const top = other.contains(this.startContainer) ? 120 : 20;
      return [
        { left: 20, right: 180, top, bottom: top + 30, width: 160, height: 30 },
      ];
    },
  });
  Object.defineProperty(document, "elementFromPoint", {
    configurable: true,
    value: () => other,
  });
  Object.defineProperty(document, "caretPositionFromPoint", {
    configurable: true,
    value: () => ({ offsetNode: other.firstChild!, offset: 2 }),
  });
  return () => {
    Reflect.deleteProperty(document, "elementFromPoint");
    Reflect.deleteProperty(document, "caretPositionFromPoint");
  };
}
// The pointer rests on the word in the second paragraph.
const onOtherWord = () =>
  window.dispatchEvent(
    new MouseEvent("pointermove", { clientX: 70, clientY: 135 }),
  );
it("translates the selected sentence even when the pointer has moved on to another word", async () => {
  const restore = twoParagraphs("Reading opens new doors.");
  try {
    const lookup = vi.fn(async (word: string) => ({ ...meaning, word })),
      translate = vi.fn<Translate>().mockResolvedValue("독서는 문을 엽니다.");
    reader = installReader(lookup, undefined, translate);
    select(document.querySelector("p")!);
    await settle();
    onOtherWord();
    await reader.trigger();
    await settle();
    expect(lookup).not.toHaveBeenCalled();
    expect(translate).toHaveBeenCalledExactlyOnceWith(
      "Reading opens new doors.",
      expect.anything(),
    );
    expect(roots.at(-1)!.textContent).toContain("독서는 문을 엽니다.");
    // Once the selection is gone, the shortcut is back to the word under the pointer.
    document.getSelection()!.removeAllRanges();
    await reader.trigger();
    await settle();
    expect(lookup.mock.calls.map((call) => call[0])).toEqual(["wonder"]);
    expect(translate).toHaveBeenCalledOnce();
  } finally {
    restore();
  }
});
it("looks up the word under the pointer when only a single word is selected elsewhere", async () => {
  const restore = twoParagraphs("curiosity,");
  try {
    const lookup = vi.fn(async (word: string) => ({ ...meaning, word })),
      translate = vi.fn<Translate>();
    reader = installReader(lookup, undefined, translate);
    select(document.querySelector("p")!);
    await settle();
    onOtherWord();
    await reader.trigger();
    await settle();
    expect(lookup.mock.calls.map((call) => call[0])).toEqual(["wonder"]);
    // Back on the selected word, also when a few pixels past its edge as after a drag.
    window.dispatchEvent(
      new MouseEvent("pointermove", { clientX: 186, clientY: 54 }),
    );
    await reader.trigger();
    await settle();
    expect(lookup.mock.calls.map((call) => call[0])).toEqual([
      "wonder",
      "curiosity",
    ]);
    expect(translate).not.toHaveBeenCalled();
  } finally {
    restore();
  }
});
it("shows nothing between the shortcut and the translation", async () => {
  document.querySelector("p")!.textContent = "Reading opens new doors.";
  let finish!: (text: string) => void;
  const translate = vi.fn<Translate>((_text, { progress }) => {
    // What Chrome reports for a model that is already on the device.
    progress("Preparing the translation model… 0%", true);
    progress("Preparing the translation model… 100%", false);
    progress("Translating on your device…");
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  reader = installReader(vi.fn(), undefined, translate);
  select();
  await settle();
  expect(overlay()).not.toBeNull();
  await reader.trigger();
  // The small button is gone and no card has taken its place, however long Chrome takes.
  expect(overlay()).toBeNull();
  await vi.advanceTimersByTimeAsync(5000);
  expect(overlay()).toBeNull();
  finish("독서는 새로운 문을 엽니다.");
  await settle();
  const card = roots.at(-1)!.querySelector(".card.translation")!;
  expect(card.querySelector("p")!.textContent).toBe(
    "독서는 새로운 문을 엽니다.",
  );
  expect(card.textContent).not.toMatch(/Preparing|Translating/);
});
it("drops a translation on its way when the reader clicks elsewhere", async () => {
  document.querySelector("p")!.textContent = "Reading opens new doors.";
  let finish!: (text: string) => void;
  const translate = vi.fn<Translate>(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const { createOverlay } = await import("./overlay");
  const view = createOverlay();
  try {
    select();
    const hit = selectedText()!.hit;
    view.translate(hit, "Reading opens new doors.", translate);
    const signal = translate.mock.calls[0][1].signal;
    document.body.dispatchEvent(
      new MouseEvent("pointerdown", { bubbles: true }),
    );
    expect(signal.aborted).toBe(true);
    finish("LATE TRANSLATION");
    await settle();
    expect(overlay()).toBeNull();
  } finally {
    view.dispose();
  }
});
it("reports a model download, the one wait that can take minutes", async () => {
  document.querySelector("p")!.textContent = "Reading opens new doors.";
  let report!: (message: string, download?: boolean) => void;
  let finish!: (text: string) => void;
  const translate = vi.fn<Translate>((_text, { progress }) => {
    report = progress;
    return new Promise((resolve) => {
      finish = resolve;
    });
  });
  reader = installReader(vi.fn(), undefined, translate);
  select();
  await reader.trigger();
  report("Preparing the translation model… 3%", true);
  await vi.advanceTimersByTimeAsync(600);
  expect(overlay()).toBeNull();
  report("Preparing the translation model… 12%", true);
  await vi.advanceTimersByTimeAsync(200);
  const text = () => roots.at(-1)!.querySelector(".card p")!.textContent;
  expect(text()).toBe("Preparing the translation model… 12%");
  report("Preparing the translation model… 100%", false);
  expect(text()).toBe("Preparing the translation model… 100%");
  finish("독서는 새로운 문을 엽니다.");
  await settle();
  expect(text()).toBe("독서는 새로운 문을 엽니다.");
});
it("offers the model download as a button when the shortcut could not start it", async () => {
  document.querySelector("p")!.textContent = "Reading opens new doors.";
  const translate = vi
    .fn<Translate>()
    .mockRejectedValueOnce(
      new TranslationModelNeeded("Chrome needs to download the model once."),
    )
    .mockResolvedValue("독서는 새로운 문을 엽니다.");
  reader = installReader(vi.fn(), undefined, translate);
  select();
  await reader.trigger();
  await settle();
  const retry = roots.at(-1)!.querySelector<HTMLButtonElement>(".retry")!;
  expect(retry.hidden).toBe(false);
  expect(retry.textContent).toBe("Download the model and translate");
  expect(roots.at(-1)!.textContent).toContain("download the model once");
  retry.click();
  await settle();
  expect(translate).toHaveBeenCalledTimes(2);
  expect(roots.at(-1)!.textContent).toContain("독서는 새로운 문을 엽니다.");
});
it("tells a selected word from a sentence in the language being read", () => {
  const p = document.querySelector("p")!;
  const chosen = (text: string) => {
    p.textContent = text;
    select();
    return selectedText();
  };
  applyPair("ko", "en");
  expect(chosen("읽었습니다.")).toMatchObject({
    text: "읽었습니다.",
    word: "읽었습니다",
  });
  expect(chosen("나는 책을 읽었습니다.")?.word).toBeNull();
  // An English word is text to translate, not a Korean word to look up.
  expect(chosen("curiosity")?.word).toBeNull();
  applyPair("es", "en");
  expect(chosen("¿canción?")).toMatchObject({
    text: "¿canción?",
    word: "canción",
  });
  applyPair("ja", "ko");
  expect(chosen("「図書館」")?.word).toBe("図書館");
  expect(chosen("私は図書館で本を読みました。")?.word).toBeNull();
  applyPair("zh", "ko");
  expect(chosen("图书馆")?.word).toBe("图书馆");
  expect(chosen("我在图书馆学习了很长时间。")?.word).toBeNull();
  // Nothing but punctuation or digits is not worth an offer.
  expect(chosen("…… 2026")).toBeNull();
});
it("titles the translation with the two chosen languages", async () => {
  applyPair("es", "en");
  document.querySelector("p")!.textContent = "El tren sale a las diez.";
  const translate = vi
    .fn<Translate>()
    .mockResolvedValue("The train leaves at ten.");
  reader = installReader(vi.fn(), undefined, translate);
  select();
  await reader.trigger();
  await settle();
  expect(translate).toHaveBeenCalledOnce();
  expect(roots.at(-1)!.textContent).toContain("Spanish → English");
  expect(roots.at(-1)!.textContent).toContain("The train leaves at ten.");
});

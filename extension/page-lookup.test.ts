import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { lookupPageWord, type LookupOptions } from "./page-lookup";

const context = { sentence: "She drew a squiggly line.", offset: 11 };
const entry = {
  word: "squiggly",
  meaning: "구불구불한",
  language: "ko",
  source: "StarDict",
  status: "found",
};
let send: ReturnType<typeof vi.fn>;
let replies: Record<string, unknown>;
beforeEach(() => {
  replies = {};
  send = vi.fn(async (message: { type: string; continuation?: boolean }) =>
    message.continuation ? replies.CONTINUE : replies[message.type],
  );
  vi.stubGlobal("chrome", { runtime: { sendMessage: send } });
});
afterEach(() => vi.unstubAllGlobals());
function options(extra: Partial<LookupOptions> = {}) {
  const preview = vi.fn(),
    thinking = vi.fn();
  return {
    preview,
    thinking,
    use: {
      context,
      preview,
      thinking,
      signal: new AbortController().signal,
      ...extra,
    },
  };
}
const sent = () => send.mock.calls.map(([message]) => message.type);

it("returns a listed word at once when the model has no senses to choose between", async () => {
  replies.GLIMPSE_DEFINE = {
    tryContext: true,
    entry,
    ask: false,
    reviewId: "r1",
  };
  const { use, preview, thinking } = options();
  const result = await lookupPageWord("squiggly", use);
  expect(result).toMatchObject({
    meaning: "구불구불한",
    reviewId: "r1",
    askAI: true,
  });
  expect(sent()).toEqual(["GLIMPSE_DEFINE"]);
  expect(preview).toHaveBeenCalledOnce();
  expect(thinking).not.toHaveBeenCalled();
});

it("says the model is working before it asks about the sentence", async () => {
  replies.GLIMPSE_DEFINE = {
    tryContext: true,
    entry,
    ask: true,
    reviewId: "r1",
  };
  replies.GLIMPSE_CONTEXT = {
    ...entry,
    meaning: "물결 모양의",
    contextual: true,
  };
  const { use, thinking } = options();
  thinking.mockImplementation(() => expect(sent()).toEqual(["GLIMPSE_DEFINE"]));
  expect(await lookupPageWord("squiggly", use)).toMatchObject({
    meaning: "물결 모양의",
    askAI: true,
  });
  expect(thinking).toHaveBeenCalledOnce();
  expect(sent()).toEqual(["GLIMPSE_DEFINE", "GLIMPSE_CONTEXT"]);
});

it("explains a missing word from the sentence and falls back only if that fails", async () => {
  replies.GLIMPSE_DEFINE = {
    tryContext: true,
    entry: null,
    ask: true,
    reviewId: "r1",
  };
  replies.GLIMPSE_CONTEXT = { ...entry, generated: true, contextual: true };
  expect(await lookupPageWord("squiggles", options().use)).toMatchObject({
    generated: true,
    askAI: true,
  });
  expect(sent()).toEqual(["GLIMPSE_DEFINE", "GLIMPSE_CONTEXT"]);
  send.mockClear();
  replies.GLIMPSE_CONTEXT = null;
  replies.CONTINUE = { word: "squiggles", meaning: "", status: "ai-unknown" };
  expect(await lookupPageWord("squiggles", options().use)).toMatchObject({
    status: "ai-unknown",
    askAI: true,
  });
  expect(send).toHaveBeenLastCalledWith(
    expect.objectContaining({ continuation: true, reviewId: "r1" }),
  );
});

it("asks again under the same lookup without looking the word up twice", async () => {
  replies.GLIMPSE_CONTEXT = {
    ...entry,
    meaning: "물결 모양의",
    contextual: true,
  };
  const again = { reviewId: "r1", exclude: [0], rejected: ["wavy"] };
  expect(
    await lookupPageWord("squiggly", options({ again }).use),
  ).toMatchObject({
    meaning: "물결 모양의",
    askAI: true,
  });
  expect(send).toHaveBeenCalledOnce();
  expect(send).toHaveBeenCalledWith({
    type: "GLIMPSE_CONTEXT",
    word: "squiggly",
    context,
    requestId: "r1",
    again: { exclude: [0], rejected: ["wavy"] },
  });
  replies.GLIMPSE_CONTEXT = null;
  expect(
    (await lookupPageWord("squiggly", options({ again }).use)).status,
  ).toBe("ai-unknown");
});

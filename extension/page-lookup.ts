import type { Definition } from "../src/lib/definition-types";
import type { WordContext } from "../src/lib/word-context";

export type LookupOptions = {
  context: WordContext;
  preview: (entry: Definition) => void;
  signal: AbortSignal;
};

export async function lookupPageWord(
  word: string,
  options?: LookupOptions,
): Promise<Definition> {
  const result = await chrome.runtime.sendMessage({
    type: "GLIMPSE_DEFINE",
    word,
    ...(options ? { inSentence: true } : {}),
  });
  if (!options || !result?.tryContext) return result;
  const ordinary: Definition | null = result.entry;
  if (ordinary)
    options.preview({ ...ordinary, reviewError: result.reviewError });
  options.signal.throwIfAborted();
  const requestId = result.reviewId;
  const cancel = () => {
    void chrome.runtime
      .sendMessage({ type: "GLIMPSE_CANCEL_CONTEXT", requestId })
      .catch(() => {});
  };
  options.signal.addEventListener("abort", cancel, { once: true });
  const contextual = await chrome.runtime
    .sendMessage({
      type: "GLIMPSE_CONTEXT",
      word,
      context: options.context,
      requestId,
    })
    .catch(() => null)
    .finally(() => options.signal.removeEventListener("abort", cancel));
  options.signal.throwIfAborted();
  return (
    (contextual
      ? {
          ...contextual,
          reviewError: contextual.reviewError || result.reviewError,
        }
      : null) ??
    (ordinary
      ? { ...ordinary, reviewId: requestId, reviewError: result.reviewError }
      : null) ??
    chrome.runtime.sendMessage({
      type: "GLIMPSE_DEFINE",
      word,
      reviewId: requestId,
      continuation: true,
    })
  );
}

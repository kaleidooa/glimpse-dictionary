import { aiFailure, type AIRetry } from "../src/lib/chrome-ai";
import type { Definition } from "../src/lib/definition-types";
import type { WordContext } from "../src/lib/word-context";

export type LookupOptions = {
  context: WordContext;
  preview: (entry: Definition) => void;
  signal: AbortSignal;
  /** The on-device model has started reading the sentence. */
  thinking?: () => void;
  /** Ask the model once more about the lookup saved under this id. */
  again?: AIRetry & { reviewId: string };
};

async function inContext(
  word: string,
  options: LookupOptions,
  requestId: string,
  again?: AIRetry,
): Promise<Definition | null> {
  options.thinking?.();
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
      ...(again ? { again } : {}),
    })
    .catch(() => null)
    .finally(() => options.signal.removeEventListener("abort", cancel));
  options.signal.throwIfAborted();
  return contextual ? { ...contextual, askAI: true } : null;
}

export async function lookupPageWord(
  word: string,
  options?: LookupOptions,
): Promise<Definition> {
  if (options?.again) {
    const { reviewId, ...again } = options.again;
    return (
      (await inContext(word, options, reviewId, again)) ??
      aiFailure(word, "ai-unknown")
    );
  }
  const result = await chrome.runtime.sendMessage({
    type: "GLIMPSE_DEFINE",
    word,
    ...(options ? { inSentence: true } : {}),
  });
  if (!options || !result?.tryContext) return result;
  const requestId = result.reviewId;
  const ordinary: Definition | null = result.entry
    ? {
        ...result.entry,
        reviewId: requestId,
        reviewError: result.reviewError,
        askAI: true,
      }
    : null;
  if (ordinary) options.preview(ordinary);
  options.signal.throwIfAborted();
  // Nothing for the model to choose between: the dictionary entry is the answer.
  if (ordinary && result.ask === false) return ordinary;
  const contextual = await inContext(word, options, requestId);
  if (contextual)
    return {
      ...contextual,
      reviewError: contextual.reviewError || result.reviewError,
    };
  if (ordinary) return ordinary;
  return {
    ...(await chrome.runtime.sendMessage({
      type: "GLIMPSE_DEFINE",
      word,
      reviewId: requestId,
      continuation: true,
    })),
    askAI: true,
  };
}

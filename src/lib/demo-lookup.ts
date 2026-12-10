import { vocabularyClient } from "./vocabulary-client";
import { defineWord } from "../../extension/dictionary";
import type { LookupOptions } from "../../extension/page-lookup";
import { ChromeAIDictionary } from "./chrome-ai";
import { localLexicon } from "./local-lexicon";

export const DEMO_AI_KEY = "glimpse.demo.localAI";
const model = new ChromeAIDictionary();
export function setDemoAI(enabled: boolean) {
  localStorage.setItem(DEMO_AI_KEY, String(enabled));
  model.clear();
}
async function resolveDemoWord(
  word: string,
  online: boolean,
  options?: LookupOptions,
) {
  if (localStorage.getItem(DEMO_AI_KEY) !== "true")
    return defineWord(word, online);
  if (options) {
    const entry = await localLexicon.lookup(word).catch(() => null);
    if (entry) options.preview(entry);
    options.signal.throwIfAborted();
    const senses = await localLexicon.contextSenses(word).catch(() => []);
    const contextual = await model.inContext(
      word,
      options.context,
      senses,
      options.signal,
    );
    options.signal.throwIfAborted();
    if (localStorage.getItem(DEMO_AI_KEY) === "true" && contextual)
      return contextual;
    if (entry) return entry;
  }
  return defineWord(
    word,
    online,
    fetch,
    undefined,
    localStorage.getItem(DEMO_AI_KEY) === "true"
      ? (w) => model.lookup(w)
      : undefined,
  );
}

export async function lookupDemoWord(
  word: string,
  online: boolean,
  options?: LookupOptions,
) {
  const reviewId = crypto.randomUUID();
  let reviewError = false;
  try {
    await vocabularyClient.begin(word, reviewId);
  } catch {
    reviewError = true;
  }
  const result = await resolveDemoWord(word, online, options);
  try {
    await vocabularyClient.finish(result, reviewId);
  } catch {
    reviewError = true;
  }
  return { ...result, reviewId, reviewError };
}

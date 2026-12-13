import { vocabularyClient } from "./vocabulary-client";
import { definePackWord, defineWord } from "../../extension/dictionary";
import { builtIn, getPair } from "./languages";
import { packLexicon } from "./pack-lexicon";
import type { LookupOptions } from "../../extension/page-lookup";
import { aiFailure, ChromeAIDictionary } from "./chrome-ai";
import type { Definition } from "./definition-types";
import { localLexicon } from "./local-lexicon";

export const DEMO_AI_KEY = "glimpse.demo.localAI";
const model = new ChromeAIDictionary();
export function setDemoAI(enabled: boolean) {
  localStorage.setItem(DEMO_AI_KEY, String(enabled));
  model.clear();
}
/** The web demo reads downloaded packs in the page itself; the extension does this in its background worker. */
export const scanDemoText = (
  text: string,
  caret: number,
  starts: number[],
  ends: number[],
) =>
  builtIn(getPair())
    ? Promise.resolve(null)
    : packLexicon.scan(text, caret, starts, getPair(), ends);
async function resolveDemoWord(
  word: string,
  online: boolean,
  options?: LookupOptions,
): Promise<Definition> {
  if (!builtIn(getPair())) return definePackWord(word, getPair(), packLexicon);
  if (localStorage.getItem(DEMO_AI_KEY) !== "true")
    return defineWord(word, online);
  if (options) {
    const entry = await localLexicon.lookup(word).catch(() => null);
    if (entry) options.preview({ ...entry, askAI: true });
    options.signal.throwIfAborted();
    const senses = await localLexicon.contextSenses(word).catch(() => []);
    // Same rule as the extension: no listed senses to choose from, no model run.
    if (entry && !senses.length) return { ...entry, askAI: true };
    options.thinking?.();
    const contextual = await model.inContext(
      word,
      options.context,
      senses,
      options.signal,
    );
    options.signal.throwIfAborted();
    if (localStorage.getItem(DEMO_AI_KEY) === "true" && contextual)
      return { ...contextual, askAI: true };
    if (entry) return { ...entry, askAI: true };
  }
  return {
    ...(await defineWord(
      word,
      online,
      fetch,
      undefined,
      localStorage.getItem(DEMO_AI_KEY) === "true"
        ? (w) => model.lookup(w)
        : undefined,
    )),
    ...(options ? { askAI: true } : {}),
  };
}
async function askDemoAgain(
  word: string,
  options: LookupOptions & { again: NonNullable<LookupOptions["again"]> },
): Promise<Definition> {
  const { reviewId, ...again } = options.again;
  options.thinking?.();
  const senses = await localLexicon.contextSenses(word).catch(() => []);
  const contextual = await model.inContext(
    word,
    options.context,
    senses,
    options.signal,
    again,
  );
  options.signal.throwIfAborted();
  if (!contextual) return aiFailure(word, "ai-unknown");
  let reviewError = false;
  try {
    await vocabularyClient.finish(contextual, reviewId);
  } catch {
    reviewError = true;
  }
  return { ...contextual, reviewId, reviewError, askAI: true };
}

export async function lookupDemoWord(
  word: string,
  online: boolean,
  options?: LookupOptions,
) {
  if (options?.again)
    return askDemoAgain(word, { ...options, again: options.again });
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

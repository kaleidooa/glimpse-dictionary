import type { Definition } from "./definition-types";
import { vocabularyClient } from "./vocabulary-client";

export async function recordTranslation(definition: Definition) {
  const { word, reviewId, originalMeaning, meaning } = definition;
  if (!reviewId || !originalMeaning || definition.language !== "ko") return;
  if (typeof chrome !== "undefined" && chrome.runtime?.id) {
    const result = await chrome.runtime.sendMessage({
      type: "GLIMPSE_REVIEW_TRANSLATION",
      word,
      reviewId,
      originalMeaning,
      meaning,
    });
    if (!result?.ok) throw new Error("Could not update the wordbook");
  } else {
    await vocabularyClient.translate(word, reviewId, originalMeaning, meaning);
  }
}

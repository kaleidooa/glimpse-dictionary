import { wordKey, type Lang } from "../languages";
import { lemmaCandidates } from "../morphology";
import { japaneseCandidates } from "./japanese";
import { koreanStems } from "./korean";
import { spanishCandidates } from "./spanish";

/**
 * A spelling to try in the dictionary. `pos` narrows the entries a rule-made candidate may match;
 * `span` says how many characters of the word a Korean stem accounts for.
 */
export type Candidate = { key: string; pos?: string; span?: number };
/** The word itself first, then every dictionary form it may be an inflection of. */
export function candidates(word: string, lang: Lang): Candidate[] {
  const key = wordKey(word, lang);
  if (lang === "ko") return koreanStems(key);
  const rest: Candidate[] =
    lang === "en"
      ? lemmaCandidates(key).map((c) => ({ key: c.lemma, pos: c.pos }))
      : (lang === "es"
          ? spanishCandidates(key)
          : lang === "ja"
            ? japaneseCandidates(key)
            : []
        ).map((item) => ({ key: item }));
  return [{ key }, ...rest.filter((item) => item.key !== key)];
}

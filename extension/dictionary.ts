import { dictionaryText } from "../src/lib/definition-labels";
import { getLocale, t as tr } from "../src/lib/i18n";
import type { Definition } from "../src/lib/definition-types";
import { localLexicon } from "../src/lib/local-lexicon";
import { dictionaryLinks } from "../src/lib/dictionary-links";
import { englishWord, validWord, normalizeWord } from "../src/lib/morphology";
import {
  builtIn,
  getPair,
  pairId,
  pairName,
  type Pair,
} from "../src/lib/languages";
import { packCatalog } from "../src/lib/packs";
import type { PackLexicon } from "../src/lib/pack-lexicon";
export { englishWord, validWord } from "../src/lib/morphology";
export const API_ORIGIN = "https://api.dictionaryapi.dev/*";
export type LocalLookup = (word: string) => Promise<Definition | null>;
const messages = {
  "pack-missing": () =>
    tr(
      "The {0} dictionary is not on this device yet. Download it in Settings.",
      "{0} 사전이 아직 이 기기에 없습니다. 설정에서 내려받아 주세요.",
      pairName(getPair()),
    ),
  "online-disabled": () =>
    tr(
      "This word is missing from the local dictionary. Prepare Chrome AI or enable the online dictionary in Settings, or search below.",
      "기기 사전에 없는 단어입니다. 설정에서 Chrome AI를 준비하거나 보조 영영 사전을 켜세요. 아래 사전에서 바로 검색할 수도 있습니다.",
    ),
  "not-found": () =>
    builtIn(getPair())
      ? tr(
          "No definition found. Check the spelling; specialist terms and names may be missing.",
          "뜻을 찾지 못했습니다. 철자를 확인해 주세요. 전문 용어나 고유명사는 사전에 없을 수 있습니다.",
        )
      : tr(
          "This word is not in the {0} dictionary. Select the sentence to translate it instead, or search below.",
          "{0} 사전에 없는 단어입니다. 문장을 드래그해 번역하거나 아래에서 검색해 보세요.",
          pairName(getPair()),
        ),
  timeout: () =>
    tr(
      "The online dictionary timed out. Retry later. The offline dictionary is still available.",
      "보조 영영 사전의 응답이 늦습니다. 잠시 후 다시 시도해 주세요. 기기 영한 사전은 계속 사용할 수 있습니다.",
    ),
  "network-error": () =>
    tr(
      "Could not connect to the online dictionary. The offline dictionary is still available.",
      "보조 영영 사전에 연결하지 못했습니다. 기기 영한 사전은 계속 사용할 수 있습니다.",
    ),
  "rate-limited": () =>
    tr(
      "The online dictionary request limit was reached. Please retry later.",
      "보조 영영 사전의 요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.",
    ),
  "service-error": () =>
    tr(
      "The online dictionary is temporarily unavailable. The offline dictionary is still available.",
      "보조 영영 사전이 일시적으로 응답하지 않습니다. 기기 영한 사전은 계속 사용할 수 있습니다.",
    ),
  "data-error": () =>
    tr(
      "Could not read the local dictionary files. Reload Glimpse and refresh the webpage.",
      "기기 사전 파일을 읽지 못했습니다. Glimpse 확장과 읽던 페이지를 새로고침해 주세요.",
    ),
};
export function unavailable(
  word: string,
  status: keyof typeof messages,
): Definition {
  return {
    word,
    meaning: messages[status](),
    language: getLocale(),
    source:
      status === "online-disabled"
        ? tr("Online lookup off", "온라인 조회 꺼짐")
        : status === "data-error"
          ? tr("Check dictionary files", "사전 파일 확인 필요")
          : status === "pack-missing"
            ? tr("Dictionary not downloaded", "사전 내려받기 필요")
            : status === "not-found" && !builtIn(getPair())
              ? tr("Not in the dictionary", "사전에 없음")
              : tr("Online dictionary, unavailable", "보조 사전, 조회 불가"),
    status,
    sourceLinks: status === "pack-missing" ? [] : dictionaryLinks(word),
  };
}
export async function onlineDefinition(
  word: string,
  request: typeof fetch = fetch,
): Promise<Definition> {
  if (!englishWord(word))
    throw new Error(
      tr("Invalid English word.", "올바른 영어 단어가 아닙니다."),
    );
  const started = performance.now();
  try {
    const response = await request(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(normalizeWord(word))}`,
      {
        signal: AbortSignal.timeout(2500),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        redirect: "error",
      },
    );
    if (!response.ok)
      return unavailable(
        word,
        response.status === 404
          ? "not-found"
          : response.status === 429
            ? "rate-limited"
            : "service-error",
      );
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      return unavailable(word, "service-error");
    }
    if (!Array.isArray(data)) return unavailable(word, "service-error");
    const senses: NonNullable<Definition["senses"]> = [];
    let phonetic: string | undefined;
    for (const entry of data) {
      if (!phonetic && typeof entry?.phonetic === "string")
        phonetic = entry.phonetic.slice(0, 120);
      for (const part of Array.isArray(entry?.meanings) ? entry.meanings : []) {
        if (!Array.isArray(part?.definitions)) continue;
        for (const result of part.definitions)
          if (
            typeof result?.definition === "string" &&
            result.definition.trim() &&
            senses.length < 8
          )
            senses.push({
              meaning: dictionaryText(result.definition.slice(0, 1500)),
              partOfSpeech:
                typeof part.partOfSpeech === "string"
                  ? part.partOfSpeech.slice(0, 60)
                  : undefined,
            });
      }
    }
    if (!senses.length) return unavailable(word, "not-found");
    return {
      word,
      meaning: senses.map((s) => s.meaning).join("; "),
      senses,
      language: "en",
      source: tr("Free Dictionary API, English", "Free Dictionary API, 영영"),
      sourceUrl: "https://dictionaryapi.dev/",
      phonetic,
      status: "found",
      elapsedMs: performance.now() - started,
    };
  } catch (error) {
    return unavailable(
      word,
      error instanceof Error &&
        ["TimeoutError", "AbortError"].includes(error.name)
        ? "timeout"
        : "network-error",
    );
  }
}
export async function defineWord(
  word: string,
  online: boolean,
  request: typeof fetch = fetch,
  local: LocalLookup = (w) => localLexicon.lookup(w),
  ai?: (word: string) => Promise<Definition>,
): Promise<Definition> {
  if (!englishWord(word))
    throw new Error(
      tr("Invalid English word.", "올바른 영어 단어가 아닙니다."),
    );
  try {
    const found = await local(word);
    if (found) return found;
  } catch {
    return unavailable(word, "data-error");
  }
  let aiResult: Definition | undefined;
  if (ai) {
    try {
      aiResult = await ai(word);
      if (aiResult.status === "found") return aiResult;
    } catch {
      /* An optional model must not prevent dictionary lookup. */
    }
  }
  const result = online
    ? await onlineDefinition(word, request)
    : unavailable(word, "online-disabled");
  if (result.status === "found" || !aiResult) return result;
  return { ...aiResult, sourceLinks: dictionaryLinks(word) };
}
/** A word of any pair other than the bundled English to Korean: the downloaded pack answers, or says why it cannot. */
export async function definePackWord(
  word: string,
  pair: Pair,
  lexicon: PackLexicon,
): Promise<Definition> {
  if (!validWord(word))
    throw new Error(tr("Not a single word.", "한 단어가 아닙니다."));
  try {
    if (!(await lexicon.ready(pair)))
      return unavailable(
        word,
        Object.hasOwn(packCatalog, pairId(pair)) ? "pack-missing" : "not-found",
      );
    return (await lexicon.lookup(word, pair)) ?? unavailable(word, "not-found");
  } catch {
    return unavailable(word, "data-error");
  }
}

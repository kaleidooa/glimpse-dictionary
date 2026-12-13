import { definitionLabel } from "../lib/definition-labels";
import { DICTIONARY_WORDS } from "../lib/local-lexicon";
import { t as tr } from "../lib/i18n";
import { useEffect, useState, type FormEvent } from "react";
import type { Definition } from "../lib/definition-types";
import { recordTranslation } from "../lib/record-translation";
import { translateAIDefinition } from "../lib/chrome-ai";
import {
  builtIn,
  getPair,
  languageName,
  nativePairName,
  pairId,
  typedWord,
  type Lang,
  type Pair,
} from "../lib/languages";
import { usePackReady, usePair } from "./usePair";

// Words each published dictionary explains well, whichever language the meanings are in.
const SAMPLES: Record<Lang, string[]> = {
  en: ["library", "took", "cities", "remember", "journey"],
  ko: ["학교", "도서관", "친구", "읽었어요", "새로운"],
  es: ["casa", "tiempo", "perdió", "amigos", "biblioteca"],
  ja: ["辞書", "図書館", "食べた", "友達", "新しい"],
  zh: ["图书馆", "朋友", "时间", "学习", "故事"],
};
const BUILT_IN_SAMPLES = [
  "serendipity",
  "resilient",
  "went",
  "children",
  "ambiguous",
];
const samplesFor = (pair: Pair) =>
  builtIn(pair) ? BUILT_IN_SAMPLES : SAMPLES[pair.source];

export function DictionaryCheck({
  lookup,
}: {
  lookup: (word: string) => Promise<Definition>;
}) {
  const pair = usePair();
  const ready = usePackReady(pair);
  const samples = samplesFor(pair);
  const name = nativePairName(pair);
  const [word, setWord] = useState(samples[0]);
  const [result, setResult] = useState<Definition | null>(null);
  const [busy, setBusy] = useState(false),
    [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const id = pairId(pair);
  // Another pair of languages: start again with a word of the language now being read.
  useEffect(() => {
    setWord(samplesFor(getPair())[0]);
    setResult(null);
    setError("");
  }, [id]);
  async function search(event?: FormEvent, sample?: string) {
    event?.preventDefault();
    const query = (sample ?? word).trim();
    if (busy) return;
    if (!typedWord(query, getPair().source)) {
      setError(
        tr(
          "Enter one {0} word.",
          "{0} 단어 하나를 입력해 주세요.",
          languageName(getPair().source),
        ),
      );
      return;
    }
    if (sample) setWord(sample);
    setBusy(true);
    setError("");
    setResult(null);

    const started = performance.now();
    try {
      const entry = await translateAIDefinition(
        await lookup(query),
        AbortSignal.timeout(8000),
      );
      if (entry.originalMeaning) {
        try {
          await recordTranslation(entry);
        } catch {
          entry.reviewError = true;
        }
      }
      setResult(entry);
      if (entry.reviewError)
        setError(
          tr(
            "Could not record this lookup.",
            "이번 조회를 기록하지 못했습니다.",
          ),
        );
      setElapsed(Math.round(performance.now() - started));
    } catch {
      setError(
        tr(
          "Could not read the dictionary. Refresh the page.",
          "사전을 읽지 못했습니다. 페이지를 새로고침해 주세요.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="product-panel dictionary-check"
      aria-label={tr("Dictionary lookup", "사전 직접 확인")}
    >
      <span className="eyebrow">
        {builtIn(pair)
          ? `${DICTIONARY_WORDS.toLocaleString("en-US")} ${tr("HEADWORDS, OFFLINE", "표제어, 오프라인")}`
          : name.toUpperCase() + (ready ? tr(", OFFLINE", ", 오프라인") : "")}
      </span>
      <h3>{tr("Try a word.", "궁금한 단어로 확인하기.")}</h3>
      <p>
        {builtIn(pair) ? (
          tr(
            "The offline English-to-Korean dictionary is ready. Results include parts of speech and multiple senses.",
            "영한 사전은 처음부터 켜져 있어요. 품사와 여러 뜻을 함께 확인하세요.",
          )
        ) : ready === false ? (
          <>
            {tr(
              "The {0} dictionary is not on this device yet.",
              "{0} 사전이 아직 이 기기에 없습니다.",
              name,
            )}{" "}
            <a href="./dashboard.html#settings">
              {tr("Download it in Settings", "설정에서 내려받기")}
            </a>
          </>
        ) : (
          tr(
            "The {0} dictionary works offline. Results include parts of speech and multiple senses.",
            "{0} 사전은 오프라인으로 씁니다. 품사와 여러 뜻을 함께 확인하세요.",
            name,
          )
        )}
      </p>
      <form onSubmit={search}>
        <input
          aria-label={tr(
            "{0} word to look up",
            "확인할 {0} 단어",
            languageName(pair.source),
          )}
          lang={pair.source}
          value={word}
          maxLength={80}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setWord(e.target.value)}
        />
        <button disabled={busy} type="submit">
          {busy ? tr("Looking up…", "조회 중…") : tr("Look up", "조회")}
        </button>
      </form>
      <div className="dictionary-examples">
        {samples.map((sample) => (
          <button
            disabled={busy}
            key={sample}
            lang={pair.source}
            onClick={() => void search(undefined, sample)}
          >
            {sample}
          </button>
        ))}
      </div>
      <div className="dictionary-answer" role="status" aria-live="polite">
        {error && <p>{error}</p>}
        {result && (
          <>
            <strong>{result.word}</strong>
            {result.matchedBy === "inflection" && (
              <small>
                {tr("Base form:", "원형:")}{" "}
                {(result.lemmas ?? [result.lemma])
                  .filter(
                    (item) => item?.toLowerCase() !== result.word.toLowerCase(),
                  )
                  .join(", ")}
              </small>
            )}
            {result.senses?.length ? (
              <ol>
                {result.senses.map((sense, i) => (
                  <li key={i}>
                    {definitionLabel(sense.partOfSpeech) && (
                      <small>{definitionLabel(sense.partOfSpeech)} </small>
                    )}
                    {sense.meaning}
                  </li>
                ))}
              </ol>
            ) : (
              <p>{result.meaning}</p>
            )}
            <small>
              {[definitionLabel(result.source), `${elapsed}ms`, result.license]
                .filter(Boolean)
                .join(", ")}
            </small>
            {result.generated && (
              <p>
                {tr(
                  "AI-generated explanation; it may be inaccurate.",
                  "AI가 생성한 설명으로, 실제 뜻과 다를 수 있습니다.",
                )}
              </p>
            )}
            {result.status !== "found" && (
              <p>
                <a href="./dashboard.html#settings">
                  {tr("Open dictionary settings", "사전 설정 열기")}
                </a>
              </p>
            )}
            {(
              result.sourceLinks ??
              (result.sourceUrl
                ? [
                    {
                      label: tr("Dictionary source", "사전 출처"),
                      url: result.sourceUrl,
                    },
                  ]
                : [])
            ).map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noreferrer noopener"
              >
                {link.label}
                {result.status === "found"
                  ? ` ${tr("source ↗", "출처 ↗")}`
                  : ""}{" "}
              </a>
            ))}
          </>
        )}
      </div>
    </section>
  );
}

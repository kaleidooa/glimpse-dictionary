import { useEffect, useRef, useState } from "react";
import { t as tr } from "../lib/i18n";
import { setPair } from "../lib/language-client";
import {
  builtIn,
  LANGUAGES,
  NATIVE_NAMES,
  pairId,
  type Lang,
  type Pair,
} from "../lib/languages";
import { DICTIONARY_WORDS } from "../lib/local-lexicon";
import {
  installedPacks,
  installPack,
  packCatalog,
  removePack,
  subscribePacks,
  type InstalledPack,
} from "../lib/packs";
import { usePair } from "./usePair";
import "./language-packs.css";

const megabytes = (bytes: number) =>
  (bytes / 1048576).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
const count = (value: number) => value.toLocaleString("en-US");
const label = (id: string) => {
  const [source, target] = id.split("-") as [Lang, Lang];
  return `${NATIVE_NAMES[source] ?? source} → ${NATIVE_NAMES[target] ?? target}`;
};

/** Settings: which language is read, which language explains it, and the dictionary for that pair. */
export function LanguagePacks() {
  const pair = usePair();
  const [packs, setPacks] = useState<InstalledPack[]>([]);
  const [progress, setProgress] = useState<{
    id: string;
    loaded: number;
    total: number;
  } | null>(null);
  const [error, setError] = useState("");
  const download = useRef<AbortController | null>(null);
  useEffect(() => {
    let live = true;
    const refresh = () =>
      void installedPacks()
        .then((list) => live && setPacks(list))
        .catch(() => live && setPacks([]));
    refresh();
    const stop = subscribePacks(refresh);
    return () => {
      live = false;
      stop();
      download.current?.abort();
    };
  }, []);
  const id = pairId(pair);
  const published = Object.hasOwn(packCatalog, id) ? packCatalog[id] : null;
  const installed = packs.find((pack) => pack.pair === id);
  const others = packs.filter((pack) => pack.pair !== id);
  const choose = async (next: Pair) => {
    setError("");
    try {
      await setPair(next);
    } catch {
      setError(
        tr(
          "Could not save the languages. Try again.",
          "언어를 저장하지 못했습니다. 다시 시도해 주세요.",
        ),
      );
    }
  };
  const start = async () => {
    if (!published || progress) return;
    const controller = new AbortController();
    download.current = controller;
    setError("");
    setProgress({ id, loaded: 0, total: published.bytes });
    try {
      await installPack(id, {
        signal: controller.signal,
        progress: (loaded, total) => setProgress({ id, loaded, total }),
      });
    } catch {
      if (!controller.signal.aborted)
        setError(
          tr(
            "Could not download this dictionary. Check your connection and try again.",
            "사전을 내려받지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.",
          ),
        );
    } finally {
      if (download.current === controller) download.current = null;
      setProgress(null);
    }
  };
  const remove = async (target: string) => {
    setError("");
    try {
      await removePack(target);
    } catch {
      setError(
        tr(
          "Could not remove this dictionary. Try again.",
          "사전을 지우지 못했습니다. 다시 시도해 주세요.",
        ),
      );
    }
  };
  const busy = progress?.id === id;
  return (
    <section className="setting-card language-packs">
      <h2>{tr("Languages", "언어")}</h2>
      <p>
        {tr(
          "Choose the language of what you read and the language you want it explained in. Glimpse then looks up words and translates selected sentences between the two.",
          "읽는 글의 언어와 뜻을 보여줄 언어를 고르세요. 고른 두 언어로 단어를 찾고, 드래그한 문장을 번역합니다.",
        )}
      </p>
      <div className="language-pair">
        <label>
          <span>{tr("I read", "읽는 글")}</span>
          <select
            value={pair.source}
            onChange={(event) => {
              const source = event.target.value as Lang;
              // Choosing to read the language the meanings are in swaps the two.
              void choose({
                source,
                target: source === pair.target ? pair.source : pair.target,
              });
            }}
          >
            {LANGUAGES.map((lang) => (
              <option key={lang} value={lang}>
                {NATIVE_NAMES[lang]}
              </option>
            ))}
          </select>
        </label>
        <span className="language-arrow" aria-hidden="true">
          →
        </span>
        <label>
          <span>{tr("Meanings in", "뜻을 보여줄 언어")}</span>
          <select
            value={pair.target}
            onChange={(event) =>
              void choose({
                source: pair.source,
                target: event.target.value as Lang,
              })
            }
          >
            {LANGUAGES.filter((lang) => lang !== pair.source).map((lang) => (
              <option key={lang} value={lang}>
                {NATIVE_NAMES[lang]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="setting-line pack-line" role="status">
        <div>
          <strong>{tr("{0} dictionary", "{0} 사전", label(id))}</strong>
          <p>
            {builtIn(pair)
              ? tr(
                  "Comes with Glimpse: {0} headwords, always on this device.",
                  "Glimpse에 들어 있습니다. 표제어 {0}개, 항상 기기에서 씁니다.",
                  count(DICTIONARY_WORDS),
                )
              : busy
                ? tr(
                    "Downloading… {0}% of {1} MB",
                    "내려받는 중… {1}MB 중 {0}%",
                    Math.floor((progress.loaded / progress.total) * 100),
                    megabytes(progress.total),
                  )
                : installed
                  ? tr(
                      "On this device: {0} words. Works offline.",
                      "이 기기에 있습니다. 단어 {0}개, 오프라인으로 씁니다.",
                      count(installed.words),
                    )
                  : published
                    ? tr(
                        "Not on this device yet: {0} words, a {1} MB download. Words are looked up offline once it is here.",
                        "아직 이 기기에 없습니다. 단어 {0}개, {1}MB를 한 번 내려받으면 오프라인으로 찾습니다.",
                        count(published.words),
                        megabytes(published.bytes),
                      )
                    : tr(
                        "No dictionary is published for these two languages. Selected sentences are still translated.",
                        "이 두 언어의 사전은 아직 없습니다. 드래그한 문장 번역은 쓸 수 있습니다.",
                      )}
          </p>
        </div>
        {builtIn(pair) ? (
          <span className="setting-tag">{tr("Included", "기본 포함")}</span>
        ) : busy ? (
          <button
            type="button"
            className="button"
            onClick={() => download.current?.abort()}
          >
            {tr("Cancel", "취소")}
          </button>
        ) : installed ? (
          <button
            type="button"
            className="button"
            onClick={() => void remove(id)}
          >
            {tr("Remove", "지우기")}
          </button>
        ) : published ? (
          <button
            type="button"
            className="button"
            disabled={!!progress}
            onClick={() => void start()}
          >
            {tr("Download", "내려받기")}
          </button>
        ) : null}
      </div>
      {busy && (
        <progress
          className="pack-progress"
          max={progress.total}
          value={progress.loaded}
          aria-label={tr("Download progress", "내려받기 진행률")}
        />
      )}
      {error && (
        <p className="pack-error" role="alert">
          {error}
        </p>
      )}
      {!builtIn(pair) && (
        <p className="pack-note">
          {tr(
            "Meanings for these languages come from Wiktionary (CC BY-SA 4.0). Coverage differs by language, and Chrome AI contextual meanings work for English to Korean only.",
            "이 언어들의 뜻은 위키낱말사전(CC BY-SA 4.0)에서 가져옵니다. 언어마다 수록 범위가 다르며, Chrome AI 문맥 풀이는 영어에서 한국어로만 지원합니다.",
          )}
        </p>
      )}
      {others.length > 0 && (
        <div className="pack-list">
          <h3>
            {tr("Other dictionaries on this device", "기기에 있는 다른 사전")}
          </h3>
          {others.map((pack) => (
            <div key={pack.pair}>
              <span>
                {label(pack.pair)}{" "}
                <small>
                  {tr("{0} words", "단어 {0}개", count(pack.words))}
                </small>
              </span>
              <span className="pack-actions">
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    const [source, target] = pack.pair.split("-") as [
                      Lang,
                      Lang,
                    ];
                    void choose({ source, target });
                  }}
                >
                  {tr("Use", "사용")}
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => void remove(pack.pair)}
                >
                  {tr("Remove", "지우기")}
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

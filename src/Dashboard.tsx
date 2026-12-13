import { definitionLabel } from "./lib/definition-labels";
import { t as tr } from "./lib/i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Download,
  FlaskConical,
  Github,
  MousePointer2,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { DictionaryCheck } from "./components/DictionaryCheck";
import { ChromeAISettings } from "./components/ChromeAISettings";
import { LanguagePacks } from "./components/LanguagePacks";
import { usePair } from "./components/usePair";
import { builtIn, languageName, nativePairName } from "./lib/languages";
import { DICTIONARY_WORDS } from "./lib/local-lexicon";
import { LanguageSelect, useLocale } from "./components/LanguageSelect";
import { vocabularyClient } from "./lib/vocabulary-client";
import {
  REVIEW_CHANNEL,
  VOCABULARY_KEY,
  vocabularyCSV,
  vocabularyJSON,
  type SavedWord,
} from "./lib/vocabulary";
import { REPOSITORY, VERSION } from "./lib/product";
import { API_ORIGIN } from "../extension/dictionary";
import { DEMO_AI_KEY, lookupDemoWord, setDemoAI } from "./lib/demo-lookup";
import { getSettings, WEB_ORIGINS, type Settings } from "../extension/settings";
import { useShortcut } from "./components/useShortcut";
import { DEFAULT_SHORTCUT, SHORTCUTS_URL, shortcutLabel } from "./lib/shortcut";

const route = () =>
  ["start", "words", "settings"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "start";
function download(text: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type })),
    anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Dashboard() {
  const packaged = location.protocol === "chrome-extension:";
  const locale = useLocale();
  const privacyURL = packaged
    ? chrome.runtime.getURL(
        locale === "ko" ? "privacy.ko.html" : "privacy.html",
      )
    : REPOSITORY +
      "/blob/main/" +
      (locale === "ko" ? "docs/ko/PRIVACY.md" : "PRIVACY.md");
  const [page, setPage] = useState(route),
    [words, setWords] = useState<SavedWord[]>([]);
  const [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all");
  const [shown, setShown] = useState(50);
  const [settings, setSettings] = useState<Settings>({
    online: false,
    localAI: false,
    allSites: true,
    siteOrigins: [],
  });
  const shortcut = useShortcut();
  const pair = usePair();
  const file = useRef<HTMLInputElement>(null);
  const refresh = useCallback(async () => {
    setWords(await vocabularyClient.list());
    if (packaged) {
      const data = await getSettings();
      setSettings({
        ...data,
        online:
          data.online &&
          (await chrome.permissions.contains({ origins: [API_ORIGIN] })),
        allSites:
          data.allSites &&
          (await chrome.permissions.contains({ origins: WEB_ORIGINS })),
      });
    } else
      setSettings((current) => ({
        ...current,
        localAI: localStorage.getItem(DEMO_AI_KEY) === "true",
      }));
  }, []);
  useEffect(() => {
    void refresh().catch((error) => setNotice(error.message));
    const hash = () => {
      setPage(route());
      setNotice("");
      window.scrollTo(0, 0);
    };
    const change = (changes: Record<string, unknown>) => {
      if (
        VOCABULARY_KEY in changes ||
        ["online", "localAI", "siteOrigins", "allSites"].some(
          (key) => key in changes,
        )
      )
        void refresh().catch((error) => setNotice(error.message));
    };
    const storage = (event: StorageEvent) => {
      if (event.key === VOCABULARY_KEY || event.key === DEMO_AI_KEY)
        void refresh().catch((error) => setNotice(error.message));
    };
    const localChange = () => {
      void refresh().catch((error) => setNotice(error.message));
    };
    window.addEventListener("hashchange", hash);
    window.addEventListener("storage", storage);
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel(REVIEW_CHANNEL)
        : undefined;
    channel?.addEventListener("message", localChange);
    window.addEventListener("focus", localChange);
    if (packaged) chrome.storage.onChanged.addListener(change);
    return () => {
      window.removeEventListener("hashchange", hash);
      window.removeEventListener("storage", storage);
      channel?.close();
      window.removeEventListener("focus", localChange);
      if (packaged) chrome.storage.onChanged.removeListener(change);
    };
  }, [refresh]);
  useEffect(() => setShown(50), [query, filter]);
  async function act(action: () => Promise<string | void>) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const message = await action();
      await refresh();
      if (message) setNotice(message);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : tr(
              "Could not complete the request. Please retry.",
              "처리하지 못했습니다. 다시 시도해 주세요.",
            ),
      );
    } finally {
      setBusy(false);
    }
  }
  const visible = words.filter(
    (word) =>
      (filter === "all" || word.known === (filter === "known")) &&
      `${word.word} ${word.lemma ?? ""} ${word.meaning}`
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
  async function toggleOnline(enabled: boolean) {
    if (
      enabled &&
      !(await chrome.permissions.contains({ origins: [API_ORIGIN] }))
    )
      return tr(
        "Access was not granted. You can still use the local dictionary.",
        "접근을 허용하지 않았습니다. 기기 사전은 계속 사용할 수 있어요.",
      );
    await chrome.storage.local.set({ online: enabled });
    return enabled
      ? tr(
          "Online English dictionary enabled. Only missing words will be sent.",
          "보조 영영 사전을 켰습니다. 기기 사전에 없는 단어만 보냅니다.",
        )
      : tr("Online dictionary disabled.", "보조 사전을 껐습니다.");
  }
  async function toggleAll(enabled: boolean) {
    if (
      enabled &&
      !(await chrome.permissions.contains({ origins: WEB_ORIGINS }))
    )
      return tr(
        "Allow site access in Chrome's extension settings first.",
        "먼저 Chrome 확장 관리에서 사이트 접근을 허용해 주세요.",
      );
    const update: Partial<Settings> = enabled
      ? { allSites: true }
      : { allSites: false, siteOrigins: [] };
    await chrome.storage.local.set(update);
    if (!enabled) {
      await chrome.runtime.sendMessage({ type: "GLIMPSE_STOP" });
    }
    return enabled
      ? tr(
          "Automatic use enabled on regular websites.",
          "일반 웹사이트에서 자동 사용을 켰습니다.",
        )
      : tr(
          "Automatic use stopped and the site list was cleared. Chrome permissions and saved words are unchanged.",
          "자동 사용을 멈추고 사이트 목록을 비웠습니다. Chrome 권한과 저장한 단어는 유지됩니다.",
        );
  }
  return (
    <div className="dashboard">
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        {tr("Skip to content", "본문으로 이동")}{" "}
      </a>
      <header className="dash-header">
        <a className="wordmark" href="./index.html">
          glimpse<span>.</span>
        </a>
        <span className="dash-edition">
          {tr(
            "Offline pop-up dictionary for Chrome",
            "Chrome용 오프라인 팝업 사전",
          )}
        </span>
        <LanguageSelect />
        <a
          className="github-link"
          href={REPOSITORY}
          target="_blank"
          rel="noreferrer"
        >
          <Github size={17} /> GitHub
        </a>
      </header>
      <div className="dash-layout">
        <aside className="dash-sidebar">
          <nav aria-label={tr("Glimpse navigation", "Glimpse 메뉴")}>
            {[
              ["start", tr("Getting started", "처음 사용하기"), MousePointer2],
              ["words", tr("My words", "내 단어장"), BookOpen],
              ["settings", tr("Settings", "설정"), Settings2],
            ].map(([key, label, Icon]) => {
              const Symbol = Icon as typeof BookOpen;
              return (
                <a
                  key={String(key)}
                  href={"#" + key}
                  aria-current={page === key ? "page" : undefined}
                >
                  <Symbol size={18} />
                  {String(label)}
                  {key === "words" && <span>{words.length}</span>}
                </a>
              );
            })}
          </nav>
          <div className="local-note">
            <ShieldCheck size={20} />
            <strong>
              {tr("Your words, on your device.", "조회한 단어는 내 기기에만.")}
            </strong>
            <p>
              {tr(
                "Words you look up appear here automatically, ready to review.",
                "조회한 단어는 이 기기의 단어장에 자동으로 모입니다.",
              )}{" "}
            </p>
            <a href={privacyURL} target="_blank" rel="noreferrer">
              {tr(
                "Privacy and data sources ↗",
                "개인정보와 데이터 출처 ↗",
              )}{" "}
            </a>
          </div>
          <small className="dash-version">
            {tr("Glimpse {0}, open source", "Glimpse {0}, 오픈 소스", VERSION)}
          </small>
        </aside>
        <main id="main-content" className="dash-content" tabIndex={-1}>
          {notice && (
            <div className="dash-notice" role="status">
              <span>{notice}</span>
              <button
                aria-label={tr("Dismiss message", "안내 닫기")}
                onClick={() => setNotice("")}
              >
                ×
              </button>
            </div>
          )}
          {page === "start" && (
            <>
              <div className="page-heading">
                <div className="eyebrow">A SMALL TOOL FOR A GOOD READ</div>
                <h1>
                  {tr("Look up a word.", "읽던 자리에서")} <br />
                  {tr("Keep reading.", "뜻을 만나세요.")}{" "}
                </h1>
                <p>
                  {tr(
                    "No need to select text or open a search box.",
                    "드래그하거나 검색창을 열 필요 없이.",
                  )}{" "}
                  <br />
                  {shortcut ? (
                    <>
                      {tr("Point at a word and press", "단어에 커서를 두고")}{" "}
                      <kbd>{shortcutLabel(shortcut)}</kbd>
                      {tr(".", "를 누르세요.")}
                    </>
                  ) : (
                    tr(
                      "Choose your lookup shortcut in Settings.",
                      "설정에서 조회 단축키를 확인해 주세요.",
                    )
                  )}
                </p>
                <p className="reading-pair">
                  {tr(
                    "Now reading {0}, with meanings in {1}.",
                    "지금은 {0} 글을 읽고, 뜻은 {1}로 보여줍니다.",
                    languageName(pair.source),
                    languageName(pair.target),
                  )}{" "}
                  <a href="#settings">
                    {tr("Choose other languages", "다른 언어 고르기")}
                  </a>
                </p>
              </div>
              <div className="onboard-grid">
                <section className="steps-panel">
                  <h2>
                    {tr(
                      "Three steps to your first word.",
                      "첫 단어까지, 세 단계.",
                    )}
                  </h2>
                  <ol>
                    <li>
                      <span>01</span>
                      <div>
                        <strong>
                          {tr("Open a webpage", "읽을 웹페이지 열기")}
                        </strong>
                        <p>
                          {tr(
                            "Works with regular text in articles, blogs and technical documentation.",
                            "뉴스, 블로그, 기술 문서의 일반 텍스트에서 사용할 수 있어요.",
                          )}{" "}
                        </p>
                      </div>
                    </li>
                    <li>
                      <span>02</span>
                      <div>
                        <strong>
                          {tr(
                            "Move the pointer to a word",
                            "단어 위로 커서 옮기기",
                          )}
                        </strong>
                        <p>
                          {tr(
                            "Glimpse is ready on regular websites by default. No need to open the extension popup first.",
                            "일반 웹사이트에서는 기본으로 준비됩니다. 확장 아이콘을 먼저 누를 필요가 없어요.",
                          )}{" "}
                        </p>
                      </div>
                    </li>
                    <li>
                      <span>03</span>
                      <div>
                        <strong>
                          {tr(
                            "Point and press the shortcut",
                            "커서 두고, 단축키 누르기",
                          )}
                        </strong>
                        <p>
                          {tr(
                            "To translate a sentence, select it and press the same shortcut, or click the small icon that appears. Esc or scrolling closes the result.",
                            "문장은 드래그한 뒤 같은 단축키를 누르면 번역됩니다. 드래그하면 뜨는 작은 아이콘을 눌러도 됩니다. Esc나 스크롤로 닫습니다.",
                          )}{" "}
                        </p>
                      </div>
                    </li>
                  </ol>
                  <a className="button primary" href="./index.html">
                    {tr("Practice on the reading page", "읽기 화면에서 연습")}{" "}
                    <ArrowUpRight size={16} />
                  </a>
                </section>
                <DictionaryCheck
                  lookup={(word) =>
                    packaged
                      ? chrome.runtime.sendMessage({
                          type: "GLIMPSE_DEFINE",
                          word,
                        })
                      : lookupDemoWord(word, false)
                  }
                />
              </div>
              <section className="help-row">
                <div>
                  <h2>{tr("Works offline.", "오프라인으로 씁니다.")}</h2>
                  <p>
                    {builtIn(pair)
                      ? tr(
                          "Korean meanings for {0} English headwords are on your device. The online English dictionary is optional and off by default.",
                          "영어 표제어 {0}개의 한국어 뜻이 기기에 들어 있습니다. 보조 영영 사전은 선택 사항이고 기본으로 꺼져 있어요.",
                          DICTIONARY_WORDS.toLocaleString("en-US"),
                        )
                      : tr(
                          "The {0} dictionary is downloaded once in Settings. After that, words are looked up on your device.",
                          "{0} 사전은 설정에서 한 번 내려받습니다. 그 뒤로는 기기에서 단어를 찾습니다.",
                          nativePairName(pair),
                        )}{" "}
                  </p>
                </div>
                <div>
                  <h2>
                    {tr(
                      "Shortcut not responding?",
                      "단축키가 반응하지 않나요?",
                    )}
                  </h2>
                  <p>
                    {tr(
                      "Glimpse looks up words in the language chosen under “I read” in Settings, now {0}. Move the pointer onto a word and press again. After updating the extension, refresh the webpage too.",
                      "Glimpse는 설정의 ‘읽는 글’에서 고른 언어(지금은 {0})의 단어를 찾습니다. 단어 위로 커서를 옮겨 다시 누르세요. 확장을 업데이트했다면 읽던 페이지도 새로고침하세요.",
                      languageName(pair.source),
                    )}{" "}
                  </p>
                  {packaged && (
                    <button
                      onClick={() =>
                        void chrome.tabs.create({
                          url: SHORTCUTS_URL,
                        })
                      }
                    >
                      {tr("Check shortcut", "단축키 확인")}{" "}
                    </button>
                  )}
                </div>
              </section>
              <p className="support-note">
                {tr(
                  "For PDFs, choose Open PDF in the extension and point at selectable text.",
                  "PDF는 확장 메뉴에서 PDF 열기를 누른 뒤, 선택할 수 있는 글자 위에 커서를 두세요.",
                )}{" "}
              </p>
            </>
          )}
          {page === "words" && (
            <>
              <div className="page-heading compact">
                <div className="eyebrow">YOUR WORDS, AT YOUR PACE</div>
                <h1>{tr("Your saved words.", "읽다가 만난 단어들.")}</h1>
                <p>
                  {tr(
                    "Keep words for later and mark the ones you know.",
                    "기억하고 싶은 단어를 모으고, 익숙해진 단어에는 표시를 남기세요.",
                  )}{" "}
                </p>
              </div>
              <div className="wordbook-toolbar">
                <label className="word-search">
                  <Search size={17} />
                  <input
                    aria-label={tr("Search saved words", "단어장 검색")}
                    placeholder={tr(
                      "Search by word or meaning",
                      "단어 또는 뜻 검색",
                    )}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                <div
                  className="word-filters"
                  role="group"
                  aria-label={tr("Learning status", "학습 상태")}
                >
                  {[
                    ["all", tr("All", "전체")],
                    ["learning", tr("Learning", "학습 중")],
                    ["known", tr("Familiar", "익숙한 단어")],
                  ].map(([value, label]) => (
                    <button
                      key={value}
                      aria-pressed={filter === value}
                      onClick={() => setFilter(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="wordbook-summary">
                <span>
                  {tr(
                    "{0} matching, {1} total",
                    "검색 결과 {0}개, 전체 {1}개",
                    visible.length,
                    words.length,
                  )}
                </span>
                <div>
                  <button
                    disabled={!words.length}
                    onClick={() =>
                      download(
                        vocabularyCSV(words),
                        "glimpse-words.csv",
                        "text/csv;charset=utf-8",
                      )
                    }
                  >
                    <Download size={14} /> CSV
                  </button>
                  <button
                    disabled={!words.length}
                    onClick={() =>
                      download(
                        vocabularyJSON(words),
                        "glimpse-backup.json",
                        "application/json",
                      )
                    }
                  >
                    <Download size={14} /> {tr("Backup", "백업")}{" "}
                  </button>
                  <button disabled={busy} onClick={() => file.current?.click()}>
                    <Upload size={14} /> {tr("Import", "가져오기")}{" "}
                  </button>
                  <input
                    ref={file}
                    hidden
                    type="file"
                    accept=".json,application/json"
                    aria-label={tr("Wordbook JSON backup", "단어장 JSON 백업")}
                    onChange={(event) => {
                      const selected = event.target.files?.[0];
                      event.target.value = "";
                      if (!selected) return;
                      void act(async () => {
                        const result = await vocabularyClient.import(
                          await selected.text(),
                        );
                        return tr(
                          "Added {0} words. Existing words were kept.",
                          "{0}개를 추가했습니다. 기존 단어는 유지했습니다.",
                          result.added,
                        );
                      });
                    }}
                  />
                </div>
              </div>
              {!visible.length ? (
                <div className="wordbook-empty">
                  <BookOpen size={34} />
                  <h2>
                    {words.length
                      ? tr("No matching words.", "검색에 맞는 단어가 없어요.")
                      : tr(
                          "No saved words yet.",
                          "다음에 만날 단어부터, 여기로.",
                        )}
                  </h2>
                  <p>
                    {words.length
                      ? tr(
                          "Try another search or learning filter.",
                          "다른 검색어나 학습 상태를 선택해 보세요.",
                        )
                      : tr(
                          "Look up a word on a webpage or in a PDF to start your wordbook.",
                          "웹페이지나 PDF에서 단어를 조회하면 여기에 자동으로 기록됩니다.",
                        )}
                  </p>
                  {!words.length && (
                    <a className="button primary" href="#start">
                      {tr("Look up your first word", "첫 단어 찾아보기")}{" "}
                    </a>
                  )}
                </div>
              ) : (
                <div className="saved-words">
                  {visible.slice(0, shown).map((word) => (
                    <article
                      key={word.word}
                      className={word.known ? "saved-word known" : "saved-word"}
                    >
                      <div className="saved-word-heading">
                        <div>
                          <h2>{word.word}</h2>
                          {word.lemma && word.lemma !== word.word && (
                            <small>
                              {tr("Base form:", "원형:")} {word.lemma}
                            </small>
                          )}
                        </div>
                        <div className="word-actions">
                          <button
                            disabled={busy}
                            aria-pressed={word.known}
                            aria-label={tr(
                              "Mark {0} as {1}",
                              "{0} {1} 표시",
                              word.word,
                              word.known
                                ? tr("learning", "학습 중으로")
                                : tr("familiar", "익숙한 단어로"),
                            )}
                            onClick={() =>
                              void act(async () => {
                                await vocabularyClient.mark(
                                  word.word,
                                  !word.known,
                                );
                              })
                            }
                          >
                            <Check size={16} />
                            {tr("Familiar", "익숙한 단어")}
                          </button>
                          <button
                            disabled={busy}
                            aria-label={tr("Delete {0}", "{0} 삭제", word.word)}
                            onClick={() =>
                              void act(async () => {
                                await vocabularyClient.remove(word.word);
                                return tr(
                                  "Removed from your wordbook: {0}",
                                  "단어장에서 삭제했습니다: {0}",
                                  word.word,
                                );
                              })
                            }
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      {word.senses.length ? (
                        <ol>
                          {word.senses.map((sense, i) => (
                            <li key={i}>
                              <small>
                                {definitionLabel(sense.partOfSpeech)}
                              </small>
                              {sense.meaning}
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <p>
                          {word.meaning ||
                            tr(
                              "Meaning not found yet",
                              "아직 뜻을 찾지 못했습니다",
                            )}
                        </p>
                      )}
                      <footer>
                        <span>
                          {[definitionLabel(word.source), word.license]
                            .filter(Boolean)
                            .join(", ")}
                        </span>
                        {word.sourceLinks.map((link) => (
                          <a
                            key={link.url}
                            href={link.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {link.label} {tr("source ↗", "출처 ↗")}{" "}
                          </a>
                        ))}
                      </footer>
                    </article>
                  ))}
                  {visible.length > shown && (
                    <button onClick={() => setShown((value) => value + 50)}>
                      {tr("Show next", "다음")}{" "}
                      {Math.min(50, visible.length - shown)}
                      {tr(" words", "개 보기")}{" "}
                    </button>
                  )}
                </div>
              )}
              <p className="support-note">
                {tr(
                  "Saved on this device. Removing the extension can delete the wordbook, so keep a JSON backup. Use CSV to move words to another study tool.",
                  "이 기기의 저장 공간에 보관합니다. 확장을 삭제하면 사라질 수 있으니 JSON 백업을 내려받아 두세요. CSV는 다른 학습 도구로 옮길 때 사용할 수 있습니다.",
                )}{" "}
              </p>
            </>
          )}
          {page === "settings" && (
            <>
              <div className="page-heading compact">
                <div className="eyebrow">ONLY WHAT YOU CHOOSE</div>
                <h1>{tr("Settings", "읽는 방식에 맞게.")}</h1>
                <p>
                  {tr(
                    "Choose your languages, shortcut, sites and connections.",
                    "읽는 언어와 단축키, 사용할 사이트와 외부 연결을 직접 고릅니다.",
                  )}
                </p>
              </div>
              {!packaged && (
                <div className="dash-notice">
                  {tr(
                    "This is the web demo. Glimpse is a Chrome extension: the shortcut, site access, Chrome AI and the online dictionary are set in the installed extension, from the Glimpse icon in Chrome’s toolbar. Languages chosen here apply to this demo only.",
                    "지금은 웹 데모입니다. Glimpse는 Chrome 확장 프로그램이라 단축키, 사이트 접근, Chrome AI, 보조 영영 사전은 설치한 확장에서 설정합니다(Chrome 도구 모음의 Glimpse 아이콘). 여기서 고른 언어는 이 데모에만 적용됩니다.",
                  )}{" "}
                </div>
              )}
              <LanguagePacks />
              <section className="setting-card">
                <h2>{tr("Keyboard shortcut", "단축키")}</h2>
                <p>
                  {tr(
                    "Press it with the pointer on a word to see its meaning, or with a sentence selected to translate it. The shortcut is set in Chrome, not on this page.",
                    "단어에 커서를 두고 누르면 뜻을, 문장을 드래그한 뒤 누르면 번역을 보여줍니다. 단축키는 이 화면이 아니라 Chrome에서 정합니다.",
                  )}
                </p>
                <label className="shortcut-label" htmlFor="lookup-shortcut">
                  {tr("Current shortcut", "현재 단축키")}
                </label>
                <div className="shortcut-control">
                  <input
                    id="lookup-shortcut"
                    readOnly
                    value={shortcutLabel(shortcut)}
                    aria-describedby="shortcut-help"
                  />
                  <button
                    disabled={!packaged}
                    onClick={() =>
                      void chrome.tabs.create({ url: SHORTCUTS_URL })
                    }
                  >
                    {tr("Change shortcut ↗", "단축키 변경 ↗")}
                  </button>
                </div>
                <p id="shortcut-help">
                  {packaged
                    ? tr(
                        "In Chrome, find Glimpse, click the pencil beside its shortcut, then press your new keys. Changes appear here when you return.",
                        "Chrome에서 Glimpse를 찾고 단축키 옆 연필을 누른 뒤 원하는 키 조합을 누르세요. 돌아오면 변경한 조합이 여기에 표시됩니다.",
                      )
                    : tr(
                        "This demo uses {0}. To choose a different shortcut, open Settings from the installed extension.",
                        "이 데모는 {0}를 사용합니다. 단축키를 바꾸려면 설치한 확장의 설정을 열어 주세요.",
                        shortcutLabel(DEFAULT_SHORTCUT),
                      )}
                </p>
                {packaged &&
                  shortcut !== null &&
                  shortcut !== DEFAULT_SHORTCUT && (
                    <p>
                      {shortcut === ""
                        ? tr(
                            "No shortcut is assigned. Another extension may already use the default; choose an available combination.",
                            "등록된 단축키가 없습니다. 다른 확장이 기본 조합을 사용 중일 수 있으니 사용 가능한 조합을 지정해 주세요.",
                          )
                        : tr(
                            "The default is {0}.",
                            "기본 단축키는 {0}입니다.",
                            shortcutLabel(DEFAULT_SHORTCUT),
                          )}
                    </p>
                  )}
              </section>
              {builtIn(pair) && (
                <section className="setting-card">
                  <h2>
                    {tr("More for English → Korean", "영어 → 한국어 추가 기능")}
                  </h2>
                  <p>
                    {tr(
                      "Two extras for reading English with meanings in Korean. Both stay off until you turn them on.",
                      "영어 글을 한국어 뜻으로 읽을 때 쓸 수 있는 두 가지입니다. 직접 켜기 전에는 꺼져 있습니다.",
                    )}
                  </p>
                  {(packaged || "LanguageModel" in globalThis) && (
                    <ChromeAISettings
                      enabled={settings.localAI}
                      onChange={async (localAI) => {
                        if (packaged)
                          await chrome.storage.local.set({ localAI });
                        else setDemoAI(localAI);
                        setSettings((current) => ({ ...current, localAI }));
                      }}
                    />
                  )}
                  <label className="setting-line">
                    <div>
                      <strong>
                        {tr("Online English dictionary", "보조 영영 사전")}
                      </strong>
                      <p>
                        {tr(
                          "Sends only a missing word to dictionaryapi.dev. No sentences, page URLs or cookies. The server can see your IP address.",
                          "기기 사전에 없는 단어 하나만 dictionaryapi.dev로 전송합니다. 문장, 페이지 주소, 쿠키는 보내지 않으며 서버에는 IP가 보일 수 있습니다.",
                        )}{" "}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.online}
                      disabled={!packaged || busy}
                      onChange={(e) =>
                        void act(() => toggleOnline(e.target.checked))
                      }
                    />
                  </label>
                  {packaged && (
                    <button
                      disabled={!settings.online || busy}
                      onClick={() =>
                        void act(async () => {
                          const result = await chrome.runtime.sendMessage({
                            type: "GLIMPSE_CHECK_ONLINE",
                          });
                          return result.status === "found"
                            ? tr(
                                "Connected. The dictionary on this device is still used first.",
                                "연결되었습니다. 기기 사전을 먼저 사용합니다.",
                              )
                            : result.meaning;
                        })
                      }
                    >
                      {tr("Check online connection", "온라인 연결 확인")}{" "}
                    </button>
                  )}
                </section>
              )}
              <section className="setting-card">
                <h2>{tr("Sentence translation", "문장 번역")}</h2>
                <p>
                  {tr(
                    "Select a sentence and press the shortcut, or click the small icon. Supported desktop Chrome pages translate it on your device, between the two languages chosen above; first use may download a model. Up to 2,000 characters, with no translation history saved.",
                    "문장을 드래그하고 단축키를 누르거나 작은 아이콘을 누르세요. 지원하는 데스크톱 Chrome 페이지에서는 위에서 고른 두 언어로 기기 안에서 번역합니다. 처음에는 모델을 내려받을 수 있습니다. 최대 2,000자를 번역하며 번역 기록은 저장하지 않습니다.",
                  )}
                </p>
                <p>
                  {tr(
                    "If local translation is unavailable, an optional Google Translate link opens a new tab and sends only your selection when clicked.",
                    "기기 내 번역을 사용할 수 없으면 Google 번역 링크를 제공합니다. 직접 눌렀을 때만 선택한 글을 전송하고 새 탭을 엽니다.",
                  )}
                </p>
              </section>
              <section className="setting-card">
                <h2>{tr("Site access", "사이트 접근")}</h2>
                <label className="setting-line">
                  <div>
                    <strong>
                      {tr(
                        "Use automatically on all websites",
                        "모든 웹사이트에서 자동 사용",
                      )}
                    </strong>
                    <p>
                      {tr(
                        "Glimpse is ready on every page you open, so the shortcut works without clicking the Glimpse icon first. Turn this off to choose sites one at a time from the Glimpse icon in Chrome’s toolbar. Chrome’s own site permission for the extension is managed in Chrome.",
                        "페이지를 열면 Glimpse가 바로 준비되어, Glimpse 아이콘을 누르지 않아도 단축키가 작동합니다. 끄면 Chrome 도구 모음의 Glimpse 아이콘에서 사이트를 하나씩 고를 수 있습니다. 확장의 사이트 접근 권한 자체는 Chrome에서 관리합니다.",
                      )}{" "}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.allSites}
                    disabled={!packaged || busy}
                    onChange={(e) =>
                      void act(() => toggleAll(e.target.checked))
                    }
                  />
                </label>
                <div className="site-list">
                  {packaged && (
                    <button
                      onClick={() =>
                        void chrome.tabs.create({
                          url: "chrome://extensions/?id=" + chrome.runtime.id,
                        })
                      }
                    >
                      {tr(
                        "Manage access in Chrome ↗",
                        "Chrome에서 접근 권한 관리 ↗",
                      )}
                    </button>
                  )}
                  <h3>{tr("Allowed sites", "개별 허용 사이트")}</h3>
                  {settings.siteOrigins.length ? (
                    settings.siteOrigins.map((origin) => (
                      <div key={origin}>
                        <code>{origin}</code>
                        <button
                          disabled={busy || settings.allSites}
                          onClick={() =>
                            void act(async () => {
                              await chrome.storage.local.set({
                                siteOrigins: settings.siteOrigins.filter(
                                  (s) => s !== origin,
                                ),
                              });
                              await chrome.runtime.sendMessage({
                                type: "GLIMPSE_STOP",
                              });
                              return tr(
                                "Automatic use stopped on this site.",
                                "이 사이트에서 자동 사용을 멈췄습니다.",
                              );
                            })
                          }
                        >
                          {tr("Remove", "해제")}{" "}
                        </button>
                      </div>
                    ))
                  ) : (
                    <p>
                      {tr(
                        "No sites chosen. With automatic use on all websites turned off, add a site from the Glimpse icon in Chrome’s toolbar while you are on it.",
                        "고른 사이트가 없습니다. 모든 웹사이트 자동 사용을 껐다면, 원하는 사이트에서 Chrome 도구 모음의 Glimpse 아이콘을 눌러 추가하세요.",
                      )}{" "}
                    </p>
                  )}
                </div>
              </section>
              <section className="setting-card lab-setting">
                <div>
                  <FlaskConical size={22} />
                  <h2>{tr("Eye-tracking lab", "시선 추적 실험실")}</h2>
                  <span className="setting-tag">BETA</span>
                </div>
                <p>
                  {tr(
                    "Test webcam calibration and accuracy on a separate reading page. The camera starts only when connected; frames are not saved or transmitted. Features, sentences and experiment records stay in this browser.",
                    "별도 읽기 화면에서 웹캠 보정과 정확도를 실험합니다. 카메라는 직접 연결할 때만 켜지며 영상은 저장하거나 전송하지 않습니다. 실험용 특징 수치, 문장, 기록은 이 브라우저에 보관합니다.",
                  )}{" "}
                </p>
                <a className="button" href="./index.html#lab">
                  {tr("Open lab ↗", "실험실 열기 ↗")}{" "}
                </a>
              </section>
              <section className="setting-card">
                <h2>
                  {tr("Report a dictionary issue", "함께 더 좋은 사전으로.")}
                </h2>
                <p>
                  {tr(
                    "Found a missing word or an odd definition? Report it on GitHub. Private sentences and page URLs are not needed.",
                    "뜻이 어색하거나 단어를 찾지 못했다면 GitHub에 제보할 수 있어요. 비공개 문장이나 페이지 주소는 첨부하지 않아도 됩니다.",
                  )}{" "}
                </p>
                <a
                  className="button"
                  href={REPOSITORY + "/issues/new/choose"}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr("Report an issue ↗", "문제 제보 ↗")}{" "}
                </a>
                <a
                  className="text-link"
                  href={privacyURL}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr(
                    "Privacy and dictionary licenses",
                    "개인정보 및 사전 라이선스",
                  )}{" "}
                </a>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

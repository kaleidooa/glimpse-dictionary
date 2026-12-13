import { t as tr } from "./lib/i18n";
import { Fragment, lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  FlaskConical,
  MousePointer2,
  ShieldCheck,
} from "lucide-react";
import { SAMPLE } from "./lib/text";
import { installReader } from "../extension/reader";
import { lookupPageWord } from "../extension/page-lookup";
import { lookupDemoWord, scanDemoText } from "./lib/demo-lookup";
import { DictionaryCheck } from "./components/DictionaryCheck";
import { usePair } from "./components/usePair";
import { builtIn, languageName } from "./lib/languages";

import { VERSION } from "./lib/product";
import "./product.css";
import { LanguageSelect, useLocale } from "./components/LanguageSelect";
import { useShortcut } from "./components/useShortcut";
import { shortcutLabel, SHORTCUTS_URL } from "./lib/shortcut";
const Lab = lazy(() => import("./LabApp"));
export default function App() {
  useLocale();
  const shortcut = useShortcut();
  const pair = usePair();
  const [lab, setLab] = useState(location.hash === "#lab");
  const [online, setOnline] = useState(false);
  const onlineRef = useRef(online);
  onlineRef.current = online;
  const packaged = location.protocol === "chrome-extension:";
  useEffect(() => {
    if (lab) return;
    const reader = installReader(
      (word, options) =>
        packaged
          ? lookupPageWord(word, options)
          : lookupDemoWord(word, onlineRef.current, options),
      undefined,
      undefined,
      undefined,
      (text, caret, starts, ends) =>
        packaged
          ? chrome.runtime
              .sendMessage({ type: "GLIMPSE_SCAN", text, caret, starts, ends })
              .catch(() => null)
          : scanDemoText(text, caret, starts, ends),
    );
    const key = (e: KeyboardEvent) => {
      if (
        e.altKey &&
        !e.shiftKey &&
        e.code === "KeyQ" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.repeat
      ) {
        e.preventDefault();
        void reader.trigger();
      }
    };
    const message = (
      value: { type?: string },
      sender: chrome.runtime.MessageSender,
      reply: (value: unknown) => void,
    ) => {
      if (sender.id !== chrome.runtime.id) return;
      if (value.type === "GLIMPSE_PING") reply({ ready: true });
      if (value.type === "GLIMPSE_TRIGGER") void reader.trigger();
    };
    if (packaged) chrome.runtime.onMessage.addListener(message);
    else window.addEventListener("keydown", key);
    return () => {
      reader.dispose();
      window.removeEventListener("keydown", key);
      if (packaged) chrome.runtime.onMessage.removeListener(message);
    };
  }, [lab, packaged]);
  if (lab)
    return (
      <>
        <div className="lab-return">
          <LanguageSelect />
          <button
            onClick={() => {
              setLab(false);
              history.replaceState(null, "", location.pathname);
            }}
          >
            {tr("← Back to the reading page", "← 읽기 화면으로 돌아가기")}{" "}
          </button>
          <span>
            {tr(
              "Eye-tracking lab (beta). Connect a webcam to start.",
              "시선 추적 실험실(베타). 웹캠을 직접 연결해야 시작합니다.",
            )}
          </span>
        </div>
        <Suspense
          fallback={
            <p className="loading-lab">
              {tr("Opening the lab…", "실험실을 열고 있어요…")}
            </p>
          }
        >
          <Lab />
        </Suspense>
      </>
    );
  return (
    <div className="product">
      <header className="product-nav">
        <a href="./index.html" className="product-brand">
          glimpse<span>.</span>
        </a>
        <a href="./dashboard.html#words">{tr("My words", "내 단어장")}</a>
        <LanguageSelect />
        <button
          onClick={() => {
            setLab(true);
            history.replaceState(null, "", "#lab");
          }}
        >
          <FlaskConical size={15} /> {tr("Lab", "실험실")} <b>BETA</b>
        </button>
      </header>
      <main className="product-main">
        <section className="product-intro" data-glimpse-ui>
          <div>
            <div className="eyebrow">KEEP YOUR PLACE. FIND THE MEANING.</div>
            <h1>
              {tr("Keep your place.", "읽던 자리에서,")} <br />
              <em>{tr("Find the meaning.", "바로 이해하기.")}</em>
            </h1>
            <p>
              {tr(
                "Point at an unfamiliar word and press the shortcut.",
                "모르는 단어에 커서를 두고 단축키를 누르세요.",
              )}{" "}
              <br />
              {tr(
                "The definition appears beside the word.",
                "뜻은 단어 옆에, 읽는 흐름은 그대로.",
              )}{" "}
              {tr(
                "To translate a sentence, select it and press the same shortcut.",
                "문장은 드래그한 뒤 같은 단축키를 누르면 번역됩니다.",
              )}
            </p>
          </div>
          <div className="shortcut-card">
            <MousePointer2 size={23} />
            <span>{tr("Point at a word", "단어에 커서 두기")}</span>
            <div>
              {shortcut ? (
                shortcut.split("+").map((key, index) => (
                  <Fragment key={index}>
                    {index > 0 && <i>+</i>}
                    <kbd>{key}</kbd>
                  </Fragment>
                ))
              ) : (
                <kbd>{shortcutLabel(shortcut)}</kbd>
              )}
            </div>
            <small>
              {tr(
                "No selection or search box needed",
                "드래그 없이, 검색창 없이",
              )}
            </small>
            {packaged && (
              <button
                onClick={() => void chrome.tabs.create({ url: SHORTCUTS_URL })}
              >
                {tr("Change shortcut ↗", "단축키 변경 ↗")}
              </button>
            )}
          </div>
        </section>
        <div className="product-columns">
          <article className="product-reader">
            <div className="reader-kicker">
              <BookOpen size={15} />
              <span>TRY IT HERE</span>
              <span>{tr("1 min read", "약 1분 읽기")}</span>
            </div>
            {pair.source !== "en" && (
              <p className="reader-note" data-glimpse-ui>
                {tr(
                  "This sample is in English, but Glimpse is set to read {0}. Try it on a page in that language, or choose English under “I read” in Settings.",
                  "이 예문은 영어인데, 지금은 {0} 글을 읽도록 설정되어 있습니다. 그 언어로 된 페이지에서 써 보거나 설정의 ‘읽는 글’에서 English를 고르세요.",
                  languageName(pair.source),
                )}{" "}
                <a href="./dashboard.html#settings">
                  {tr("Open Settings", "설정 열기")}
                </a>
              </p>
            )}
            <h2>The quiet art of curiosity</h2>
            <p className="reader-deck">
              Small moments. Unexpected discoveries.
            </p>
            {SAMPLE.split(/\n\s*\n/).map((p, i) => (
              <p className="reading-paragraph" key={i}>
                {p}
              </p>
            ))}
            <div className="reader-bottom">
              {tr("Point and press", "단어 위에서")}{" "}
              <strong>{shortcutLabel(shortcut)}</strong>{" "}
              {tr("Close with", "닫기")} <strong>Esc</strong>
              <ArrowUpRight size={17} />
            </div>
          </article>
          <aside className="product-aside" data-glimpse-ui>
            <section className="product-panel">
              <div className="panel-icon">
                <ShieldCheck size={19} />
              </div>
              <h3>{tr("Works on your device.", "기본은, 기기 안에서.")}</h3>
              <p>
                {tr(
                  "Words you look up go into your local wordbook for review.",
                  "조회한 단어는 이 기기의 단어장에서 다시 볼 수 있습니다.",
                )}{" "}
              </p>
              <div className="quiet-rule" />
              {!builtIn(pair) ? null : !packaged ? (
                <>
                  <label className="online-switch">
                    <input
                      type="checkbox"
                      checked={online}
                      onChange={(e) => setOnline(e.target.checked)}
                    />
                    <span>
                      {tr(
                        "Use online English dictionary",
                        "보조 영영 사전 사용",
                      )}
                    </span>
                  </label>
                  <small>
                    {tr(
                      "Only words missing from the local dictionary go to dictionaryapi.dev. Sentences and page URLs are omitted. The server can see your IP address. This option resets when you close the page.",
                      "기기 영한 사전에 없는 단어만 dictionaryapi.dev로 전송합니다. 문장과 페이지 주소는 보내지 않습니다. 서버에는 IP 주소가 보일 수 있습니다. 이 화면을 닫으면 꺼집니다.",
                    )}{" "}
                  </small>
                </>
              ) : (
                <small>
                  {tr(
                    "Manage the online English dictionary in extension settings.",
                    "보조 영영 사전 사용 여부는 Chrome 확장 설정에서 바꿀 수 있습니다.",
                  )}{" "}
                </small>
              )}
            </section>
            <DictionaryCheck
              lookup={(word) =>
                packaged
                  ? chrome.runtime.sendMessage({ type: "GLIMPSE_DEFINE", word })
                  : lookupDemoWord(word, onlineRef.current)
              }
            />
            {!packaged && (
              <section className="product-panel install-panel">
                <span className="eyebrow">BEYOND THIS PAGE</span>
                <h3>
                  {tr("Use it on other websites.", "읽는 웹사이트에서도.")}
                </h3>
                <p>
                  {tr(
                    "Install the Chrome extension to use the shortcut in articles, blogs and documentation.",
                    "Chrome 확장을 설치하면 뉴스, 블로그, 문서에서도 같은 단축키를 쓸 수 있어요.",
                  )}{" "}
                </p>
                <ol>
                  <li>
                    {tr("Open extension settings:", "확장 관리 화면 열기:")}{" "}
                    <code>chrome://extensions</code>
                  </li>
                  <li>{tr("Enable Developer mode", "개발자 모드 켜기")}</li>
                  <li>
                    {tr(
                      "In “Load unpacked”, choose",
                      "‘압축해제된 확장 프로그램 로드’에서",
                    )}{" "}
                    <code>dist-extension</code>{" "}
                    {tr("as the folder", "선택")}{" "}
                  </li>
                  <li>
                    {tr(
                      "Point at a word on any regular webpage and press {0}",
                      "일반 웹페이지의 단어 위에서 {0} 누르기",
                      shortcutLabel(shortcut),
                    )}
                  </li>
                </ol>
                <small>
                  {tr(
                    "Use Open PDF in the extension for PDFs with selectable text.",
                    "텍스트를 선택할 수 있는 PDF는 확장 메뉴의 PDF 열기로 읽으세요.",
                  )}{" "}
                </small>
              </section>
            )}
            <section className="lab-preview">
              <div>
                <FlaskConical size={18} />
                <b>{tr("Eye tracking", "시선 추적")}</b>
                <span>BETA</span>
              </div>
              <p>
                {tr(
                  "An experimental lab for webcam calibration, scrolling trials and additional training. Accuracy depends on your setup.",
                  "웹캠 보정, 스크롤 평가, 반복 학습을 위한 실험실입니다. 정확도는 환경에 따라 달라집니다.",
                )}{" "}
              </p>
              <small>
                {tr(
                  "The lab saves gaze features and experiment records in this browser. Camera frames are not saved or sent anywhere.",
                  "실험실에서는 시선 특징과 실험 기록이 이 브라우저에 저장됩니다. 카메라 영상은 전송하거나 저장하지 않습니다.",
                )}{" "}
              </small>
              <button
                onClick={() => {
                  setLab(true);
                  history.replaceState(null, "", "#lab");
                }}
              >
                {tr("Open lab", "실험실 열기")} <ArrowUpRight size={15} />
              </button>
            </section>
          </aside>
        </div>
        <footer className="product-footer">
          <span>
            glimpse. <i>A little less friction.</i>
          </span>
          <span>LOCAL FIRST, v{VERSION}</span>
        </footer>
      </main>
    </div>
  );
}

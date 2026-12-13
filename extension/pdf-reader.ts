/**
 * Glimpse PDF reader — the script behind the extension-owned pdf.html.
 *
 * - Renders with the official PDF.js viewer components (lazy canvas and text
 *   layer per page), so the regular Glimpse reader can hit-test real text.
 * - Sources: a local file chosen through a file input or dropped on the page
 *   (no file:// access), or one http(s) address handed over as
 *   `#url=<encoded-url>`. Remote bytes are fetched once, without credentials or
 *   referrer, and handed to PDF.js as data; PDF.js itself never touches the
 *   network. No scripting, XFA, eval or remote code is enabled.
 */
import "pdfjs-dist/legacy/web/pdf_viewer.css";
import "./pdf-reader.css";
// Import order matters: the viewer components read `globalThis.pdfjsLib`, which
// the library assigns while it is evaluated. The legacy builds are used because
// the modern PDF.js 6 bundles call APIs newer than Chrome 120 (for example
// Map.prototype.getOrInsertComputed, Promise.try, URL.parse and RegExp.escape).
import {
  AnnotationEditorType,
  AnnotationMode,
  GlobalWorkerOptions,
  PasswordResponses,
  getDocument,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
} from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  EventBus,
  LinkTarget,
  PDFLinkService,
  PDFViewer,
} from "pdfjs-dist/legacy/web/pdf_viewer.mjs";
import workerAsset from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { subscribeLocale, t } from "../src/lib/i18n";
import { initializeLocale } from "../src/lib/locale-client";
import { initializePair } from "../src/lib/language-client";
import { readShortcut, shortcutLabel } from "../src/lib/shortcut";
import { lookupPageWord } from "./page-lookup";
import { installReader } from "./reader";

/* ------------------------------------------------------------------ types */

type Source =
  | { kind: "file"; name: string; file: File }
  | { kind: "remote"; name: string; url: URL };
type Phase = "idle" | "loading" | "ready" | "error";
type Stage = "download" | "read" | "open";
type FailureCode =
  | "address"
  | "protocol"
  | "credentials"
  | "http"
  | "network"
  | "size"
  | "invalid"
  | "password"
  | "read"
  | "unknown";
type PasswordUpdate = (password: string | Error) => void;
type ScaleChange = { scale: number; presetValue?: string };
type TextLayerRendered = {
  pageNumber: number;
  error: unknown;
  source: { textLayer?: { div?: HTMLElement | null } | null };
};

class Failure extends Error {
  readonly code: FailureCode;
  readonly status: number | undefined;
  constructor(code: FailureCode, status?: number) {
    super(code);
    this.name = "GlimpsePdfFailure";
    this.code = code;
    this.status = status;
  }
}

/* -------------------------------------------------------------- constants */

const MAX_BYTES = 256 * 1024 * 1024;
const MAX_ADDRESS_LENGTH = 8192;
const TRIGGER = "GLIMPSE_PDF_TRIGGER";
const packaged = location.protocol === "chrome-extension:";

/** Packaged PDF.js data folders live at the extension root. */
const assetUrl = (folder: "cmaps" | "standard_fonts" | "wasm" | "iccs") =>
  packaged
    ? chrome.runtime.getURL(`pdf-assets/${folder}/`)
    : // Vite dev server only; the packaged reader always takes the branch above.
      new URL(`/node_modules/pdfjs-dist/${folder}/`, location.href).href;

GlobalWorkerOptions.workerSrc = new URL(workerAsset, import.meta.url).href;

/* -------------------------------------------------------------------- DOM */

function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Glimpse PDF reader: #${id} is missing`);
  return element as T;
}

const toolbar = document.querySelector<HTMLElement>(".gp-toolbar");
const container = byId<HTMLDivElement>("viewerContainer");
const viewerElement = byId<HTMLDivElement>("viewer");
const fileInput = byId<HTMLInputElement>("gp-file");
const documentBox = byId("gp-document");
const titleText = byId("gp-title");
const originText = byId("gp-origin");
const previousButton = byId<HTMLButtonElement>("gp-previous");
const nextButton = byId<HTMLButtonElement>("gp-next");
const pageInput = byId<HTMLInputElement>("gp-page");
const pageCount = byId("gp-count");
const zoomOutButton = byId<HTMLButtonElement>("gp-zoom-out");
const zoomInButton = byId<HTMLButtonElement>("gp-zoom-in");
const zoomLevel = byId<HTMLSelectElement>("gp-zoom-level");
const zoomCustom = byId<HTMLOptionElement>("gp-zoom-custom");
const panel = byId("gp-panel");
const panelTitle = byId("gp-panel-title");
const panelText = byId("gp-panel-text");
const panelHint = byId("gp-hint");
const progress = byId<HTMLProgressElement>("gp-progress");
const chooseButton = byId<HTMLButtonElement>("gp-choose");
const retryButton = byId<HTMLButtonElement>("gp-retry");
const cancelButton = byId<HTMLButtonElement>("gp-cancel");
const notice = byId("gp-notice");
const noticeText = byId("gp-notice-text");
const noticeClose = byId<HTMLButtonElement>("gp-notice-close");
const passwordDialog = byId<HTMLDialogElement>("gp-password");
const passwordForm = byId<HTMLFormElement>("gp-password-form");
const passwordText = byId("gp-password-text");
const passwordInput = byId<HTMLInputElement>("gp-password-input");
const passwordCancel = byId<HTMLButtonElement>("gp-password-cancel");
const passwordSubmit = byId<HTMLButtonElement>("gp-password-submit");
const live = byId("gp-live");

progress.setAttribute("aria-labelledby", "gp-panel-title");

/* ------------------------------------------------------------ PDF.js view */

// PDF.js insists on an absolutely positioned container; do not depend on the
// stylesheet having been applied before this module runs.
container.style.position = "absolute";

const eventBus = new EventBus();
const linkService = new PDFLinkService({
  eventBus,
  externalLinkTarget: LinkTarget.BLANK,
  externalLinkRel: "noopener noreferrer nofollow",
});
const viewer = new PDFViewer({
  container,
  viewer: viewerElement,
  eventBus,
  linkService,
  imageResourcesPath: packaged
    ? chrome.runtime.getURL("pdf-assets/images/")
    : "/node_modules/pdfjs-dist/web/images/",
  // Annotations are drawn and links stay clickable, but there are no form
  // widgets, no annotation editor and no scripting manager, so document
  // JavaScript actions are never bound or run.
  annotationMode: AnnotationMode.ENABLE,
  annotationEditorMode: AnnotationEditorType.DISABLE,
  enableAutoLinking: false,
  // Keep the browser's own ::selection painting on the text layer.
  enableSelectionRendering: false,
});
linkService.setViewer(viewer);

/* ------------------------------------------------------------------ state */

let phase: Phase = "idle";
let stage: Stage = "open";
let source: Source | null = null;
let failure: Failure | null = null;
let transfer: { loaded: number; total: number } | null = null;
/** Bumped on every open, cancel and failure; older async work checks it and stops. */
let generation = 0;
let controller: AbortController | null = null;
let loadingTask: PDFDocumentLoadingTask | null = null;
let pdfDocument: PDFDocumentProxy | null = null;
let zoomValue = "auto";
let shortcut: string | null = null;
let progressFrame = 0;
let wheelZoom = 1;
let dragDepth = 0;

/** Pages whose text layer rendered without any text (typically scans). */
const textless = new Set<number>();
let noticeDismissed = false;

let answerPassword: PasswordUpdate | null = null;
let passwordIncorrect = false;
let passwordChecking = false;

/* -------------------------------------------------------------- rendering */

function megabytes(bytes: number) {
  const value = bytes / (1024 * 1024);
  return value >= 10 ? String(Math.round(value)) : value.toFixed(1);
}

function announce(message: string) {
  live.textContent = "";
  if (!message) return;
  // Clearing first makes a repeated message audible again.
  requestAnimationFrame(() => {
    live.textContent = message;
  });
}

function renderStatic() {
  for (const element of document.querySelectorAll<HTMLElement>("[data-en]"))
    element.textContent = t(element.dataset.en ?? "", element.dataset.ko ?? "");
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-label-en]",
  )) {
    const label = t(
      element.dataset.labelEn ?? "",
      element.dataset.labelKo ?? "",
    );
    element.setAttribute("aria-label", label);
    if (element.hasAttribute("title")) element.title = label;
  }
}

function renderTitle() {
  document.title =
    source && phase !== "idle"
      ? `${source.name.slice(0, 120)} — Glimpse`
      : t("Glimpse — PDF reader", "Glimpse — PDF 리더");
}

function renderZoom(scale: number, preset?: string) {
  const options = Array.from(zoomLevel.options).filter(
    (option) => option !== zoomCustom,
  );
  const match =
    (preset ? options.find((option) => option.value === preset) : undefined) ??
    options.find((option) => Math.abs(Number(option.value) - scale) < 0.005);
  if (match) {
    zoomCustom.hidden = true;
    zoomLevel.value = match.value;
    return;
  }
  zoomCustom.hidden = false;
  zoomCustom.textContent = `${Math.round(scale * 100)}%`;
  zoomLevel.value = zoomCustom.value;
}

function renderToolbar() {
  const ready = phase === "ready";
  const pages = ready ? (pdfDocument?.numPages ?? 0) : 0;
  const page = ready ? viewer.currentPageNumber : 0;

  documentBox.hidden = !source || phase === "idle";
  if (source) {
    titleText.textContent = source.name;
    titleText.title = source.name;
    originText.textContent =
      source.kind === "remote"
        ? source.url.host
        : t("On this device", "이 기기의 파일");
  }

  pageInput.disabled = !ready;
  pageInput.max = String(Math.max(1, pages));
  // Never overwrite a number that is being typed.
  if (!ready || document.activeElement !== pageInput)
    pageInput.value = ready ? String(page) : "";
  pageCount.textContent = ready ? t("of {0}", "/ {0}", pages) : "";

  const focused = document.activeElement;
  previousButton.disabled = !ready || page <= 1;
  nextButton.disabled = !ready || page >= pages;
  // Disabling the focused button would drop keyboard focus on the floor.
  if (focused === previousButton && previousButton.disabled) nextButton.focus();
  else if (focused === nextButton && nextButton.disabled)
    previousButton.focus();

  zoomOutButton.disabled = !ready;
  zoomInButton.disabled = !ready;
  zoomLevel.disabled = !ready;
}

function describeFailure(error: Failure): { title: string; text: string } {
  const title = t("This PDF couldn't be opened", "PDF를 열 수 없습니다");
  const signIn = t(
    "Glimpse downloads PDFs without cookies or sign-in details, so a document that needs a login can't be fetched. Save the file and open it from this computer instead.",
    "Glimpse는 쿠키나 로그인 정보 없이 PDF를 내려받으므로 로그인이 필요한 문서는 가져올 수 없습니다. 파일을 저장한 뒤 ‘PDF 열기’로 열어 주세요.",
  );
  switch (error.code) {
    case "address":
      return {
        title,
        text: t(
          "The PDF address is missing or isn't a valid link.",
          "PDF 주소가 없거나 올바른 링크가 아닙니다.",
        ),
      };
    case "protocol":
      return {
        title,
        text: t(
          "Only http and https addresses can be opened here. For a file on this computer, use Open PDF.",
          "http 또는 https 주소만 열 수 있습니다. 이 컴퓨터에 있는 파일은 ‘PDF 열기’로 선택해 주세요.",
        ),
      };
    case "credentials":
      return {
        title,
        text: t(
          "Addresses that contain a user name or password are not opened.",
          "사용자 이름이나 비밀번호가 들어 있는 주소는 열지 않습니다.",
        ),
      };
    case "http": {
      const status = error.status ?? 0;
      if (status === 404 || status === 410)
        return {
          title,
          text: t(
            "No PDF was found at this address ({0}).",
            "이 주소에서 PDF를 찾을 수 없습니다({0}).",
            status,
          ),
        };
      const summary = t(
        "The server answered with an error ({0}).",
        "서버가 오류({0})를 반환했습니다.",
        status,
      );
      return {
        title,
        text:
          status === 401 || status === 403 ? `${summary} ${signIn}` : summary,
      };
    }
    case "network":
      return {
        title,
        text: t(
          "The PDF couldn't be downloaded. Check the connection and the address, or save the file and open it from this computer.",
          "PDF를 내려받지 못했습니다. 연결 상태와 주소를 확인하거나, 파일을 저장한 뒤 ‘PDF 열기’로 열어 주세요.",
        ),
      };
    case "size":
      return {
        title,
        text: t(
          "This PDF is larger than {0} MB, which is more than the reader opens.",
          "{0}MB보다 큰 PDF는 이 리더에서 열 수 없습니다.",
          Math.round(MAX_BYTES / (1024 * 1024)),
        ),
      };
    case "invalid": {
      const summary = t(
        "This isn't a PDF, or the file is damaged.",
        "PDF 파일이 아니거나 손상된 파일입니다.",
      );
      return {
        title,
        text: source?.kind === "remote" ? `${summary} ${signIn}` : summary,
      };
    }
    case "password":
      return {
        title: t(
          "This PDF is password-protected",
          "비밀번호로 보호된 PDF입니다",
        ),
        text: t(
          "It wasn't opened because no password was entered.",
          "비밀번호를 입력하지 않아 열지 않았습니다.",
        ),
      };
    case "read":
      return {
        title,
        text: t(
          "The file couldn't be read. It may have been moved or deleted.",
          "파일을 읽지 못했습니다. 파일이 이동되었거나 삭제되었을 수 있습니다.",
        ),
      };
    default:
      return {
        title,
        text: t(
          "Something went wrong while opening this PDF.",
          "PDF를 여는 중 문제가 발생했습니다.",
        ),
      };
  }
}

function renderPanel() {
  panel.hidden = phase === "ready";
  let title = "";
  let text = "";
  let hint = "";

  if (phase === "idle") {
    title = t("Read a PDF with Glimpse", "Glimpse로 PDF 읽기");
    text = t(
      "Choose a PDF from this computer, or drop one anywhere on this page. It opens right here in the browser and is never uploaded.",
      "이 컴퓨터에 있는 PDF를 선택하거나 이 페이지 아무 곳에나 끌어다 놓으세요. 파일은 브라우저 안에서 바로 열리며 업로드되지 않습니다.",
    );
    hint = shortcut
      ? t(
          "Then point at a word and press {0} to see what it means.",
          "그런 다음 단어 위에 커서를 두고 {0} 키를 누르면 뜻을 볼 수 있습니다.",
          shortcutLabel(shortcut),
        )
      : t(
          "Then point at a word and press your Glimpse shortcut to see what it means.",
          "그런 다음 단어 위에 커서를 두고 Glimpse 단축키를 누르면 뜻을 볼 수 있습니다.",
        );
  } else if (phase === "loading") {
    title =
      stage === "download"
        ? t("Downloading the PDF…", "PDF를 내려받는 중…")
        : stage === "read"
          ? t("Reading the file…", "파일을 읽는 중…")
          : t("Opening the PDF…", "PDF를 여는 중…");
    if (source)
      text =
        source.kind === "remote"
          ? `${source.name}, ${source.url.host}`
          : source.name;
    if (transfer)
      hint =
        transfer.total >= transfer.loaded && transfer.total > 0
          ? t(
              "{0} of {1} MB",
              "{1}MB 중 {0}MB",
              megabytes(transfer.loaded),
              megabytes(transfer.total),
            )
          : t("{0} MB", "{0}MB", megabytes(transfer.loaded));
  } else if (phase === "error" && failure) {
    ({ title, text } = describeFailure(failure));
  }

  panelTitle.textContent = title;
  panelText.textContent = text;
  panelText.hidden = !text;
  panelHint.textContent = hint;
  panelHint.hidden = !hint;

  progress.hidden = phase !== "loading";
  if (transfer && transfer.total >= transfer.loaded && transfer.total > 0) {
    progress.max = transfer.total;
    progress.value = transfer.loaded;
  } else progress.removeAttribute("value");

  const canRetry = phase === "error" && !!source;
  retryButton.hidden = !canRetry;
  retryButton.classList.toggle("gp-primary", canRetry);
  chooseButton.hidden = phase === "loading" || phase === "ready";
  chooseButton.classList.toggle("gp-primary", !canRetry);
  cancelButton.hidden = phase !== "loading";
}

function renderNotice() {
  const show =
    phase === "ready" &&
    !noticeDismissed &&
    textless.has(viewer.currentPageNumber);
  if (show) {
    const message = t(
      "This page has no selectable text. It may be a scanned image, so Glimpse can't look up its words.",
      "이 페이지에는 선택할 수 있는 텍스트가 없습니다. 스캔한 이미지일 수 있어 단어를 찾을 수 없습니다.",
    );
    noticeText.textContent = message;
    if (notice.hidden) announce(message);
  }
  notice.hidden = !show;
}

function renderPassword() {
  passwordText.dataset.state = passwordIncorrect ? "incorrect" : "";
  passwordText.textContent = passwordChecking
    ? t("Checking…", "확인하는 중…")
    : passwordIncorrect
      ? t(
          "That password didn't work. Try again.",
          "비밀번호가 맞지 않습니다. 다시 입력해 주세요.",
        )
      : t(
          "Enter the password to open {0}.",
          "{0} 문서를 열려면 비밀번호를 입력하세요.",
          source?.name ?? "PDF",
        );
  passwordInput.readOnly = passwordChecking;
  passwordSubmit.disabled = passwordChecking;
}

function render() {
  document.body.dataset.phase = phase;
  renderTitle();
  renderToolbar();
  renderPanel();
  renderNotice();
  renderPassword();
}

function focusPanelAction() {
  const target = !retryButton.hidden
    ? retryButton
    : !chooseButton.hidden
      ? chooseButton
      : cancelButton;
  target.focus({ preventScroll: true });
}

/* --------------------------------------------------------------- password */

function askPassword(update: PasswordUpdate, incorrect: boolean) {
  answerPassword = update;
  passwordIncorrect = incorrect;
  passwordChecking = false;
  renderPassword();
  passwordInput.value = "";
  if (!passwordDialog.open) passwordDialog.showModal();
  passwordInput.focus();
  if (incorrect) announce(passwordText.textContent ?? "");
}

function dismissPassword() {
  answerPassword = null;
  passwordIncorrect = false;
  passwordChecking = false;
  passwordInput.value = "";
  if (passwordDialog.open) passwordDialog.close();
}

/* ---------------------------------------------------------------- sources */

const isWebProtocol = (protocol: string) =>
  protocol === "https:" || protocol === "http:";

function remoteName(url: URL) {
  const last = url.pathname.split("/").filter(Boolean).pop() ?? "";
  try {
    return decodeURIComponent(last) || url.hostname;
  } catch {
    return last || url.hostname;
  }
}

/** Accepts only absolute http(s) addresses without embedded credentials. */
function parseRemote(raw: string): Source | Failure {
  const text = raw.trim();
  if (!text || text.length > MAX_ADDRESS_LENGTH) return new Failure("address");
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return new Failure("address");
  }
  if (!isWebProtocol(url.protocol)) return new Failure("protocol");
  if (url.username || url.password) return new Failure("credentials");
  url.hash = "";
  return { kind: "remote", name: remoteName(url), url };
}

/**
 * Reads `#url=<encoded-url>` and removes the fragment straight away, so the
 * remote address is not kept in the tab's address bar or session history.
 */
function takeAddress(): string | null {
  if (location.hash.length < 2) return null;
  const address = new URLSearchParams(location.hash.slice(1)).get("url");
  if (address === null) return null;
  history.replaceState(history.state, "", location.pathname + location.search);
  return address;
}

async function readFile(file: File): Promise<Uint8Array> {
  if (file.size > MAX_BYTES) throw new Failure("size");
  try {
    return new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new Failure("read");
  }
}

/**
 * The only network request this page makes: one GET for the document the user
 * asked for, without cookies, HTTP authentication or a referrer.
 */
async function download(
  url: URL,
  signal: AbortSignal,
  onProgress: (loaded: number, total: number) => void,
): Promise<Uint8Array> {
  let response: Response;
  try {
    response = await fetch(url.href, {
      method: "GET",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "follow",
      signal,
    });
  } catch (error) {
    throw signal.aborted ? error : new Failure("network");
  }
  const discard = () => void response.body?.cancel().catch(() => {});
  if (!response.ok) {
    discard();
    throw new Failure("http", response.status);
  }
  try {
    if (response.url && !isWebProtocol(new URL(response.url).protocol)) {
      discard();
      throw new Failure("protocol");
    }
  } catch (error) {
    if (error instanceof Failure) throw error;
  }
  const declared = Number(response.headers.get("content-length"));
  const total = Number.isFinite(declared) && declared > 0 ? declared : 0;
  if (total > MAX_BYTES) {
    discard();
    throw new Failure("size");
  }
  try {
    const body = response.body;
    if (!body) {
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength > MAX_BYTES) throw new Failure("size");
      return new Uint8Array(buffer);
    }
    const stream = body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    for (;;) {
      const { done, value } = await stream.read();
      if (done) break;
      loaded += value.byteLength;
      if (loaded > MAX_BYTES) {
        void stream.cancel().catch(() => {});
        throw new Failure("size");
      }
      chunks.push(value);
      onProgress(loaded, total);
    }
    const bytes = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return bytes;
  } catch (error) {
    if (error instanceof Failure || signal.aborted) throw error;
    throw new Failure("network");
  }
}

function toFailure(error: unknown): Failure {
  if (error instanceof Failure) return error;
  const name =
    typeof error === "object" && error !== null && "name" in error
      ? String((error as { name: unknown }).name)
      : "";
  if (name === "PasswordException") return new Failure("password");
  if (
    name === "InvalidPDFException" ||
    name === "FormatError" ||
    name === "XRefParseException"
  )
    return new Failure("invalid");
  return new Failure("unknown");
}

/* -------------------------------------------------------- open and close */

/** Stops everything that belongs to the current document or load. */
function release(): Promise<void> {
  controller?.abort();
  controller = null;
  dismissPassword();
  textless.clear();
  noticeDismissed = false;
  transfer = null;
  const task = loadingTask;
  loadingTask = null;
  if (pdfDocument) {
    pdfDocument = null;
    viewer.setDocument(null);
    linkService.setDocument(null);
  }
  // Destroying the task also terminates its worker.
  return task ? task.destroy().catch(() => {}) : Promise.resolve();
}

function reset() {
  generation += 1;
  void release();
  source = null;
  failure = null;
  phase = "idle";
  render();
  focusPanelAction();
}

function showFailure(error: Failure, keepSource: boolean) {
  generation += 1;
  void release();
  if (!keepSource) source = null;
  failure = error;
  phase = "error";
  render();
  announce(
    `${panelTitle.textContent ?? ""} ${panelText.textContent ?? ""}`.trim(),
  );
  focusPanelAction();
}

async function open(next: Source) {
  const run = ++generation;
  const current = () => run === generation;
  const previous = release();
  const abort = new AbortController();
  controller = abort;
  source = next;
  failure = null;
  stage = next.kind === "remote" ? "download" : "read";
  phase = "loading";
  render();
  announce(panelTitle.textContent ?? "");

  try {
    await previous;
    if (!current()) return;

    const data =
      next.kind === "remote"
        ? await download(next.url, abort.signal, (loaded, total) => {
            if (!current()) return;
            transfer = { loaded, total };
            if (!progressFrame)
              progressFrame = requestAnimationFrame(() => {
                progressFrame = 0;
                renderPanel();
              });
          })
        : await readFile(next.file);
    if (!current()) return;
    if (!data.byteLength) throw new Failure("invalid");

    stage = "open";
    transfer = null;
    render();

    const task = getDocument({
      data,
      // Only used to resolve relative link annotations; nothing is fetched.
      docBaseUrl: next.kind === "remote" ? next.url.href : undefined,
      cMapUrl: assetUrl("cmaps"),
      cMapPacked: true,
      standardFontDataUrl: assetUrl("standard_fonts"),
      wasmUrl: assetUrl("wasm"),
      iccUrl: assetUrl("iccs"),
      // Packaged data files are read by this page from its own origin.
      useWorkerFetch: false,
      enableXfa: false,
      // No separate renderer worker is packaged.
      disableWorkerRendering: true,
    });
    loadingTask = task;
    task.onPassword = (update: PasswordUpdate, reason: number) => {
      if (current())
        askPassword(update, reason === PasswordResponses.INCORRECT_PASSWORD);
    };

    const loaded = await task.promise;
    if (!current()) return;
    // Fail here, visibly, rather than inside the viewer where a broken first
    // page is only logged.
    await loaded.getPage(1);
    if (!current()) return;

    dismissPassword();
    controller = null;
    pdfDocument = loaded;
    viewer.setDocument(loaded);
    linkService.setDocument(loaded);
    phase = "ready";
    render();
    // A focused file input or select counts as "typing" for the reader and
    // would block lookups, so hand focus to the document.
    container.focus({ preventScroll: true });
    announce(
      t(
        "{0} opened, {1} pages.",
        "{0} 문서를 열었습니다. 총 {1}페이지입니다.",
        next.name,
        loaded.numPages,
      ),
    );
  } catch (error) {
    if (!current()) return;
    showFailure(toFailure(error), true);
  }
}

function openFile(file: File) {
  void open({ kind: "file", name: file.name || "PDF", file });
}

function openAddress(raw: string) {
  const parsed = parseRemote(raw);
  if (parsed instanceof Failure) showFailure(parsed, false);
  else void open(parsed);
}

/* ---------------------------------------------------------- viewer events */

eventBus.on("pagesinit", () => {
  // Keep the zoom the user last chose in this tab; "auto" on first use.
  viewer.currentScaleValue = zoomValue;
  renderToolbar();
});

eventBus.on("pagechanging", () => {
  renderToolbar();
  renderNotice();
});

eventBus.on("scalechanging", (event: ScaleChange) => {
  zoomValue = event.presetValue ?? String(event.scale);
  renderZoom(event.scale, event.presetValue);
  // Zooming moves the text under the pointer without necessarily scrolling;
  // a scroll event lets the reader drop any card that now points nowhere.
  container.dispatchEvent(new Event("scroll"));
});

eventBus.on("textlayerrendered", (event: TextLayerRendered) => {
  if (event.error || phase !== "ready") return;
  const text = event.source.textLayer?.div?.textContent ?? "";
  if (text.trim()) textless.delete(event.pageNumber);
  else textless.add(event.pageNumber);
  renderNotice();
});

window.addEventListener("resize", () => {
  if (phase !== "ready") return;
  const value = viewer.currentScaleValue;
  if (value === "auto" || value === "page-fit" || value === "page-width")
    viewer.currentScaleValue = value;
  viewer.update();
});

/* --------------------------------------------------------------- controls */

function announcePage() {
  announce(
    t(
      "Page {0} of {1}",
      "{1}페이지 중 {0}페이지",
      viewer.currentPageNumber,
      pdfDocument?.numPages ?? 0,
    ),
  );
}

function commitPage() {
  const page = Math.round(Number(pageInput.value));
  if (
    phase === "ready" &&
    pdfDocument &&
    page >= 1 &&
    page <= pdfDocument.numPages
  ) {
    if (page !== viewer.currentPageNumber) {
      viewer.currentPageNumber = page;
      announcePage();
    }
  }
  pageInput.value = phase === "ready" ? String(viewer.currentPageNumber) : "";
}

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  // Reset so that choosing the same file again still fires `change`.
  fileInput.value = "";
  if (file) openFile(file);
});
fileInput.addEventListener("cancel", () => {
  if (phase === "ready") container.focus({ preventScroll: true });
});
chooseButton.addEventListener("click", () => fileInput.click());
retryButton.addEventListener("click", () => {
  if (source) void open(source);
});
cancelButton.addEventListener("click", reset);

previousButton.addEventListener("click", () => {
  if (viewer.previousPage()) announcePage();
});
nextButton.addEventListener("click", () => {
  if (viewer.nextPage()) announcePage();
});
pageInput.addEventListener("change", commitPage);
pageInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  commitPage();
  container.focus({ preventScroll: true });
});

zoomOutButton.addEventListener("click", () => viewer.decreaseScale());
zoomInButton.addEventListener("click", () => viewer.increaseScale());
zoomLevel.addEventListener("change", () => {
  if (phase === "ready" && zoomLevel.value !== zoomCustom.value)
    viewer.currentScaleValue = zoomLevel.value;
});

noticeClose.addEventListener("click", () => {
  noticeDismissed = true;
  renderNotice();
  container.focus({ preventScroll: true });
});

passwordForm.addEventListener("submit", (event) => {
  // Keep the dialog open until PDF.js accepts or rejects the password.
  event.preventDefault();
  const update = answerPassword;
  if (!update || passwordChecking) return;
  answerPassword = null;
  passwordChecking = true;
  passwordIncorrect = false;
  renderPassword();
  update(passwordInput.value);
});
const cancelPassword = () => showFailure(new Failure("password"), true);
passwordCancel.addEventListener("click", cancelPassword);
passwordDialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  cancelPassword();
});

// Ctrl/Cmd + wheel (and trackpad pinch) zooms the document around the pointer.
container.addEventListener(
  "wheel",
  (event) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    if (phase !== "ready") return;
    const pixels =
      event.deltaMode === WheelEvent.DOM_DELTA_PIXEL
        ? event.deltaY
        : event.deltaY * 30;
    wheelZoom *= Math.exp(-Math.max(-150, Math.min(150, pixels)) / 480);
    const scale = viewer.currentScale;
    const target = Math.round(scale * wheelZoom * 100) / 100;
    if (!(scale > 0) || target === scale) return;
    wheelZoom = 1;
    viewer.updateScale({
      scaleFactor: target / scale,
      origin: [event.clientX, event.clientY],
      drawingDelay: 250,
    });
  },
  { passive: false },
);

window.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.altKey) return;
  if (!(event.ctrlKey || event.metaKey)) return;
  const key = event.key.toLowerCase();
  if (key === "o" && !event.shiftKey) {
    event.preventDefault();
    if (!passwordDialog.open) fileInput.click();
    return;
  }
  if (phase !== "ready" || passwordDialog.open) return;
  if (key === "=" || key === "+") viewer.increaseScale();
  else if (key === "-" || key === "_") viewer.decreaseScale();
  else if (key === "0") viewer.currentScaleValue = "auto";
  else return;
  event.preventDefault();
});

/* ---------------------------------------------------------- drag and drop */

const carriesFiles = (event: DragEvent) =>
  !!event.dataTransfer && event.dataTransfer.types.includes("Files");
const endDrag = () => {
  dragDepth = 0;
  document.body.classList.remove("gp-dragging");
};

window.addEventListener("dragenter", (event) => {
  if (!carriesFiles(event)) return;
  event.preventDefault();
  dragDepth += 1;
  document.body.classList.add("gp-dragging");
});
window.addEventListener("dragover", (event) => {
  if (!carriesFiles(event)) return;
  // Without this the browser would navigate the tab to the dropped file.
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
});
window.addEventListener("dragleave", (event) => {
  if (!carriesFiles(event)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) endDrag();
});
window.addEventListener("drop", (event) => {
  if (!carriesFiles(event)) return;
  event.preventDefault();
  endDrag();
  const file = event.dataTransfer?.files[0];
  if (file) openFile(file);
});

/* ---------------------------------------------------- Glimpse word lookup */

const reader = installReader(
  lookupPageWord,
  undefined,
  undefined,
  () => {
    if (!packaged) return;
    void chrome.runtime
      .sendMessage({ type: "GLIMPSE_OPEN_SETTINGS" })
      .catch(() => chrome.runtime.openOptionsPage())
      .catch(() => {});
  },
  (text, caret, starts, ends) =>
    packaged
      ? chrome.runtime
          .sendMessage({ type: "GLIMPSE_SCAN", text, caret, starts, ends })
          .catch(() => null)
      : Promise.resolve(null),
);

let lastLookup = -Infinity;
function lookupUnderPointer() {
  if (passwordDialog.open || phase !== "ready" || !container.matches(":hover"))
    return;
  const now = performance.now();
  if (now - lastLookup < 120) return;
  lastLookup = now;
  // The reader ignores the shortcut while a form control has focus. A toolbar
  // control that merely kept focus after use should not block a lookup made
  // with the pointer somewhere else.
  const active = document.activeElement;
  if (
    toolbar &&
    active instanceof HTMLElement &&
    toolbar.contains(active) &&
    !toolbar.matches(":hover")
  )
    container.focus({ preventScroll: true });
  // Link annotations lie above the text layer. The reader's hit test runs
  // synchronously inside trigger(), so lifting them out of the way for this
  // one call lets it reach the text span underneath.
  container.classList.add("gp-lookup");
  const pending = reader.trigger();
  container.classList.remove("gp-lookup");
  void pending.catch(() => {});
}

// Some Chrome configurations deliver the default shortcut directly to the
// reader tab. Respect reassigned and unassigned shortcuts in that case too.
window.addEventListener("keydown", (event) => {
  if (
    shortcut?.toLowerCase() !== "alt+q" ||
    event.defaultPrevented ||
    !event.altKey ||
    event.shiftKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.repeat ||
    event.code !== "KeyQ"
  )
    return;
  event.preventDefault();
  lookupUnderPointer();
});

if (packaged) {
  // The service worker broadcasts the shortcut to every extension page; only
  // the reader living in the addressed tab answers it.
  let ownTabId: number | undefined;
  const ownTab = chrome.tabs.getCurrent().then(
    (tab) => (ownTabId = tab?.id),
    () => undefined,
  );
  chrome.runtime.onMessage.addListener(
    (message: unknown, sender: chrome.runtime.MessageSender) => {
      if (sender.id !== chrome.runtime.id) return;
      if (typeof message !== "object" || message === null) return;
      const { type, tabId } = message as { type?: unknown; tabId?: unknown };
      if (type !== TRIGGER || typeof tabId !== "number") return;
      if (ownTabId !== undefined) {
        if (ownTabId === tabId) lookupUnderPointer();
        return;
      }
      void ownTab.then((id) => {
        if (id !== undefined && id === tabId) lookupUnderPointer();
      });
    },
  );
}

/* ---------------------------------------------------------------- startup */

window.addEventListener("hashchange", () => {
  const address = takeAddress();
  if (address !== null) openAddress(address);
});

async function start() {
  // Take the address before anything asynchronous so it leaves the URL at once.
  const address = takeAddress();
  await initializeLocale().catch(() => undefined);
  await initializePair().catch(() => undefined);
  renderStatic();
  render();
  // Subscribed after initializeLocale() so this title wins over its default.
  subscribeLocale(() => {
    renderStatic();
    render();
  });
  void readShortcut().then(
    (value) => {
      shortcut = value;
      renderPanel();
    },
    () => {},
  );
  if (address !== null) openAddress(address);
}

void start();

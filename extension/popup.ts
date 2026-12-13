import { definitionLabel } from "../src/lib/definition-labels";
import { t as tr } from "../src/lib/i18n";
import { getSettings, sitePattern, WEB_ORIGINS } from "./settings";
import { VERSION, DASHBOARD_PATH } from "../src/lib/product";
import type { Definition } from "../src/lib/definition-types";
import { getLocale, subscribeLocale, type Locale } from "../src/lib/i18n";
import { initializeLocale, setLocale } from "../src/lib/locale-client";
import { initializePair } from "../src/lib/language-client";
import {
  builtIn,
  getPair,
  languageName,
  pairId,
  pairName,
  subscribePair,
  typedWord,
  type Lang,
} from "../src/lib/languages";
import { installedPack } from "../src/lib/packs";
import {
  readShortcut,
  shortcutLabel,
  SHORTCUTS_URL,
} from "../src/lib/shortcut";
import { openPdfReader, isPdfTab } from "./pdf-navigation";
await initializeLocale().catch(() => {});
await initializePair().catch(() => {});
const byId = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
// A word every published dictionary for that reading language explains.
const SAMPLE: Record<Lang, string> = {
  en: "serendipity",
  ko: "도서관",
  es: "biblioteca",
  ja: "図書館",
  zh: "图书馆",
};
const say = (message: string) => {
  byId("status").textContent = message;
};
let pdfTab = false;
let tab: chrome.tabs.Tab | undefined,
  origin: string | null = null,
  busy = false;
const once = byId<HTMLButtonElement>("once"),
  always = byId<HTMLButtonElement>("site-enable"),
  disable = byId<HTMLButtonElement>("site-disable");
const open = (page: string) => {
  void chrome.tabs.create({
    url: chrome.runtime.getURL(DASHBOARD_PATH + "#" + page),
  });
};
byId("pdf").onclick = () =>
  run(async () => {
    await openPdfReader(pdfTab ? tab?.url : undefined);
  });
byId("words").onclick = () => open("words");
byId("settings").onclick = () => open("settings");
byId("shortcut-change").onclick = () => {
  void chrome.tabs.create({ url: SHORTCUTS_URL });
};
byId("help").onclick = () => open("start");
byId("privacy").onclick = () => {
  void chrome.tabs.create({
    url: chrome.runtime.getURL(
      getLocale() === "ko" ? "privacy.ko.html" : "privacy.html",
    ),
  });
};
function renderLanguage() {
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-en][data-ko]",
  ))
    element.textContent = tr(element.dataset.en!, element.dataset.ko!);
  // The languages chosen in Settings: the text that is read, then the meanings.
  const pair = getPair();
  const label = byId("dictionary-pair");
  label.textContent = pairName(pair);
  // "Offline" only once the dictionary for these two languages is on the device.
  void (
    builtIn(pair)
      ? Promise.resolve(true)
      : installedPack(pairId(pair)).then(Boolean, () => false)
  ).then((ready) => {
    if (ready && pairId(getPair()) === pairId(pair))
      label.textContent = tr("{0} (offline)", "{0} (오프라인)", pairName(pair));
  });
  byId<HTMLInputElement>("dictionary-word").placeholder = SAMPLE[pair.source];
  byId<HTMLSelectElement>("language").value = getLocale();
  byId("language").setAttribute(
    "aria-label",
    tr("Interface language", "화면 언어"),
  );
}
renderLanguage();
subscribePair(() => {
  renderLanguage();
  byId("dictionary-result").replaceChildren();
});
subscribeLocale(() => {
  renderLanguage();
  byId("status").textContent = "";
  byId("dictionary-result").replaceChildren();
  void refresh().catch(() => {});
});
byId<HTMLSelectElement>("language").onchange = (event) => {
  void setLocale((event.target as HTMLSelectElement).value as Locale).catch(
    () => {
      renderLanguage();
      say(
        tr(
          "Could not save the interface language. Try again.",
          "화면 언어를 저장하지 못했습니다. 다시 시도해 주세요.",
        ),
      );
    },
  );
};
byId("version").textContent = "v" + VERSION;
async function refresh() {
  byId("shortcut").textContent = shortcutLabel(
    await readShortcut().catch(() => null),
  );
  const settings = await getSettings();
  const all =
    settings.allSites &&
    (await chrome.permissions.contains({ origins: WEB_ORIGINS }));
  const allowed =
    !!origin &&
    (all ||
      (settings.siteOrigins.includes(origin) &&
        (await chrome.permissions.contains({ origins: [origin] }))));
  once.disabled = !origin;
  once.hidden = allowed;
  always.disabled = !origin || allowed;
  always.textContent = allowed
    ? tr("Automatic use enabled ✓", "자동 사용 중 ✓")
    : tr("Always use on this site", "이 사이트에서 항상 사용");
  disable.hidden = !origin || !settings.siteOrigins.includes(origin) || all;
  byId("site-state").textContent = !origin
    ? tr(
        "Glimpse can’t run on this page. Use the lookup box below, or open a regular webpage.",
        "이 페이지에서는 Glimpse를 쓸 수 없습니다. 아래 검색창을 쓰거나 일반 웹페이지를 열어 주세요.",
      )
    : allowed
      ? tr(
          "Point at a word for its meaning, or select a sentence to translate it, then press the shortcut.",
          "단어 위에서 단축키를 누르면 뜻이, 문장을 드래그한 뒤 누르면 번역이 나옵니다.",
        )
      : tr(
          "Try it on this tab first. Automatic use is optional.",
          "먼저 이번 탭에서 사용해 보세요. 자동 사용은 선택할 수 있어요.",
        );
}
function run(action: () => Promise<void>) {
  if (busy) return;
  busy = true;
  const controls = Array.from(
    document.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
      "main input, main button",
    ),
  );
  controls.forEach((control) => {
    control.disabled = true;
  });
  void action()
    .catch((error) =>
      say(
        error instanceof Error
          ? error.message
          : tr("Could not complete the request.", "처리하지 못했습니다."),
      ),
    )
    .finally(async () => {
      controls.forEach((control) => {
        control.disabled = false;
      });
      await refresh().catch(() =>
        say(
          tr(
            "Could not read extension settings. Close and reopen the popup.",
            "확장 설정을 읽지 못했습니다. 다시 열어 주세요.",
          ),
        ),
      );
      busy = false;
    });
}
async function activate() {
  if (tab?.id === undefined) return;
  const result = await chrome.runtime.sendMessage({
    type: "GLIMPSE_ACTIVATE",
    tabId: tab.id,
  });
  if (!result?.ok)
    throw new Error(
      result?.error ??
        tr(
          "Refresh the webpage and try again.",
          "웹페이지를 새로고침한 뒤 다시 시도해 주세요.",
        ),
    );
  say(
    tr(
      "Ready. Close this popup, move the pointer to a word and press the shortcut.",
      "준비됐어요. 이 창을 닫고 단어 위로 커서를 옮긴 뒤 단축키를 누르세요.",
    ),
  );
}
once.onclick = () => run(activate);
always.onclick = () =>
  run(async () => {
    if (!origin) return;
    if (!(await chrome.permissions.contains({ origins: [origin] }))) {
      say(
        tr(
          "Allow this site in Chrome's extension settings. You can also use it on this tab once.",
          "Chrome 확장 관리에서 이 사이트 접근을 허용해 주세요. 이번 탭에서 한 번 사용할 수도 있습니다.",
        ),
      );
      return;
    }
    const settings = await getSettings();
    await chrome.storage.local.set({
      siteOrigins: [...new Set([...settings.siteOrigins, origin])],
    });
    await activate();
  });
disable.onclick = () =>
  run(async () => {
    const settings = await getSettings();
    await chrome.storage.local.set({
      siteOrigins: settings.siteOrigins.filter((s) => s !== origin),
    });
    await chrome.runtime.sendMessage({ type: "GLIMPSE_STOP" });
    say(
      tr(
        "Automatic use disabled on this site.",
        "이 사이트에서 자동 사용을 해제했습니다.",
      ),
    );
  });
byId("dictionary-form").onsubmit = (event) => {
  event.preventDefault();
  const word = byId<HTMLInputElement>("dictionary-word").value.trim(),
    result = byId("dictionary-result");
  if (!typedWord(word, getPair().source)) {
    result.textContent = tr(
      "Enter one {0} word.",
      "{0} 단어 하나를 입력해 주세요.",
      languageName(getPair().source),
    );
    return;
  }
  run(async () => {
    result.textContent = tr("Looking up the word…", "뜻을 찾고 있어요…");
    const definition: Definition = await chrome.runtime.sendMessage({
      type: "GLIMPSE_DEFINE",
      word,
    });
    result.replaceChildren();
    const heading = document.createElement("strong");
    heading.className = "result-word";
    heading.textContent = word;
    const meaning = document.createElement("p");
    meaning.textContent =
      definition.senses
        ?.slice(0, 3)
        .map((sense) =>
          [definitionLabel(sense.partOfSpeech), sense.meaning]
            .filter(Boolean)
            .join(", "),
        )
        .join("\n") ?? definition.meaning;
    const info = document.createElement("small");
    info.textContent = [
      definition.matchedBy === "inflection"
        ? tr(
            "Base form: {0}",
            "원형: {0}",
            (definition.lemmas ?? [definition.lemma])
              .filter((item) => item?.toLowerCase() !== word.toLowerCase())
              .join(", "),
          )
        : "",
      definitionLabel(definition.source),
      definition.license,
    ]
      .filter(Boolean)
      .join(", ");
    result.append(heading, meaning, info);
    for (const source of definition.sourceLinks ?? []) {
      const link = document.createElement("a");
      link.href = source.url;
      // A found word links to where its meanings come from; a missing one links to a search.
      link.textContent =
        definition.status === "found"
          ? source.label + " " + tr("Source", "출처")
          : source.label;
      link.target = "_blank";
      link.rel = "noreferrer noopener";
      result.append(link);
    }
    if (definition.reviewError)
      say(
        tr("Could not record this lookup.", "이번 조회를 기록하지 못했습니다."),
      );
  });
};
run(async () => {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  pdfTab = !!tab && (await isPdfTab(tab));
  const siteCard = document.querySelector<HTMLElement>(".site-card");
  if (siteCard) siteCard.hidden = pdfTab;
  origin = sitePattern(tab?.url);
  byId("site").textContent = origin
    ? new URL(tab!.url!).hostname
    : tr("Not a regular webpage", "일반 웹페이지가 아님");
  const shortcut = await readShortcut();
  byId("shortcut").textContent = shortcutLabel(shortcut);
  if (!shortcut)
    say(
      tr(
        "No shortcut is assigned. Click Change shortcut above to choose one in Chrome.",
        "단축키가 비어 있습니다. 위의 단축키 변경을 눌러 Chrome에서 지정해 주세요.",
      ),
    );
});

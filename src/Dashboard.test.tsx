// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { vocabularyClient } from "./lib/vocabulary-client";
import { beforeEach as beforeLanguageTest } from "vitest";
import { applyLocale } from "./lib/i18n";
beforeLanguageTest(() => applyLocale("ko"));
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Dashboard } from "./Dashboard";
import { applyPair } from "./lib/languages";
import { VOCABULARY_KEY } from "./lib/vocabulary";
vi.mock("../extension/dictionary", () => ({
  API_ORIGIN: "https://api.dictionaryapi.dev/*",
  defineWord: vi.fn(async (word: string) => ({
    word,
    meaning: "우연한 발견",
    language: "ko",
    source: "위키낱말사전",
    status: "found",
  })),
}));
beforeEach(async () => {
  for (const entry of await vocabularyClient.list())
    await vocabularyClient.remove(entry.word);
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  localStorage.removeItem(VOCABULARY_KEY);
  history.replaceState(null, "", "/dashboard.html#start");
});
afterEach(() => {
  cleanup();
  applyPair("en", "ko");
  vi.restoreAllMocks();
  localStorage.removeItem(VOCABULARY_KEY);
});
async function navigate(page: string) {
  await act(async () => {
    history.replaceState(null, "", "/dashboard.html#" + page);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}
it("starts with actionable help and records each explicit query", async () => {
  render(<Dashboard />);
  fireEvent.click(screen.getByRole("button", { name: "serendipity" }));
  await screen.findByText("우연한 발견");
  expect(await vocabularyClient.list()).toMatchObject([
    { word: "serendipity" },
  ]);
  expect(screen.getByRole("link", { name: /읽기 화면에서 연습/ })).toBeTruthy();
});
it("updates the wordbook immediately after a lookup, then marks, filters and removes it", async () => {
  render(<Dashboard />);
  fireEvent.click(screen.getByRole("button", { name: "serendipity" }));
  await screen.findByText("우연한 발견");
  expect(screen.queryByRole("button", { name: "단어장에 저장" })).toBeNull();
  await navigate("words");
  expect(
    await screen.findByRole("heading", { name: "serendipity" }),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "serendipity 익숙한 단어로 표시" }),
  );
  await screen.findByRole("button", { name: "serendipity 학습 중으로 표시" });
  fireEvent.click(screen.getByRole("button", { name: "학습 중" }));
  expect(screen.queryByRole("heading", { name: "serendipity" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "전체" }));
  fireEvent.click(screen.getByRole("button", { name: "serendipity 삭제" }));
  await waitFor(() =>
    expect(screen.queryByRole("heading", { name: "serendipity" })).toBeNull(),
  );
});
it("does not expose working permission switches in the ordinary web preview", async () => {
  await navigate("settings");
  render(<Dashboard />);
  expect(
    screen
      .getByRole("checkbox", { name: /보조 영영 사전/ })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(
    screen
      .getByRole("checkbox", { name: /모든 웹사이트에서 자동 사용/ })
      .hasAttribute("disabled"),
  ).toBe(true);
});
it("speaks of the languages the reader chose, not of English and Korean", async () => {
  applyPair("es", "en");
  render(<Dashboard />);
  // Example words of the language being read, and where to get its dictionary.
  expect(screen.getByRole("button", { name: "perdió" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "serendipity" })).toBeNull();
  expect(
    (
      screen.getByRole("textbox", {
        name: "확인할 스페인어 단어",
      }) as HTMLInputElement
    ).value,
  ).toBe("casa");
  expect(
    await screen.findByText(
      "Español → English 사전이 아직 이 기기에 없습니다.",
    ),
  ).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "설정에서 내려받기" })
      .getAttribute("href"),
  ).toBe("./dashboard.html#settings");
  expect(document.body.textContent).not.toMatch(/영한|영어 단어|한국어 뜻/);
  // The extras that exist for English explained in Korean are not offered.
  await navigate("settings");
  expect(screen.queryByRole("checkbox", { name: /보조 영영 사전/ })).toBeNull();
  expect(screen.queryByText("영어 → 한국어 추가 기능")).toBeNull();
  // Back to English explained in Korean: they return, and the dictionary is named once.
  await act(async () => applyPair("en", "ko"));
  expect(screen.getByText("영어 → 한국어 추가 기능")).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: /보조 영영 사전/ })).toBeTruthy();
  expect(screen.getAllByText(/표제어 75,196개/)).toHaveLength(1);
});
it("puts the languages first in Settings", async () => {
  await navigate("settings");
  render(<Dashboard />);
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual([
    "언어",
    "단축키",
    "영어 → 한국어 추가 기능",
    "문장 번역",
    "사이트 접근",
    "시선 추적 실험실",
    "함께 더 좋은 사전으로.",
  ]);
});

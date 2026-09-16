// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { ChromeAISettings } from "./ChromeAISettings";
import { applyLocale } from "../lib/i18n";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("downloads only on a click and enables the preference after preparation", async () => {
  applyLocale("ko");
  const destroy = vi.fn();
  const create = vi.fn(async () => ({ destroy }));
  vi.stubGlobal("LanguageModel", {
    availability: vi.fn(async () => "downloadable"),
    create,
  });
  vi.stubGlobal("Translator", undefined);
  const onChange = vi.fn(async () => {});
  render(<ChromeAISettings enabled={false} onChange={onChange} />);
  await waitFor(() =>
    expect(screen.getByText(/모델을 한 번 준비/)).toBeTruthy(),
  );
  expect(create).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Chrome AI 준비하고 켜기" }),
  );
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(true));
  expect(destroy).toHaveBeenCalled();
  await screen.findByText(/영어 뜻 설명이 준비되었습니다/);
});
it("keeps AI disabled when the browser does not support it", async () => {
  applyLocale("en");
  vi.stubGlobal("LanguageModel", undefined);
  vi.stubGlobal("Translator", undefined);
  const onChange = vi.fn(async () => {});
  render(<ChromeAISettings enabled={false} onChange={onChange} />);
  await screen.findByText(/Unavailable here/);
  fireEvent.click(
    screen.getByRole("button", { name: "Prepare and enable Chrome AI" }),
  );
  await screen.findByText(/Chrome AI is unavailable/);
  expect(onChange).not.toHaveBeenCalled();
});

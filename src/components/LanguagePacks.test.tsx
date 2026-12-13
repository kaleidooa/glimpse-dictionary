// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { applyLocale } from "../lib/i18n";
import { applyPair, getPair } from "../lib/languages";
import { packFixture } from "../lib/pack-fixture";
import { installedPacks, removePack } from "../lib/packs";
import { LanguagePacks } from "./LanguagePacks";

beforeEach(() => {
  applyLocale("en");
  applyPair("en", "ko");
  localStorage.clear();
});
afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  for (const pack of await installedPacks()) await removePack(pack.pair);
  applyPair("en", "ko");
});
const choose = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("starts with the dictionary that comes with Glimpse and never explains a language in itself", async () => {
  render(<LanguagePacks />);
  expect(screen.getByText("Included")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Download" })).toBeNull();
  const meanings = screen.getByLabelText("Meanings in") as HTMLSelectElement;
  expect([...meanings.options].map((option) => option.value)).toEqual([
    "ko",
    "es",
    "ja",
    "zh",
  ]);
  // Reading Korean with Korean meanings makes no sense: the meanings move to English.
  choose("I read", "ko");
  await waitFor(() =>
    expect(getPair()).toEqual({ source: "ko", target: "en" }),
  );
  expect(localStorage.getItem("glimpse.reading")).toBe("ko");
  expect(localStorage.getItem("glimpse.meaning")).toBe("en");
  expect(
    [
      ...(screen.getByLabelText("Meanings in") as HTMLSelectElement).options,
    ].map((option) => option.value),
  ).not.toContain("ko");
});
it("swaps the two languages when the reader picks the meanings' language to read", async () => {
  applyPair("es", "ja");
  render(<LanguagePacks />);
  choose("I read", "ja");
  // Not Japanese explained in Korean, which nobody asked for.
  await waitFor(() =>
    expect(getPair()).toEqual({ source: "ja", target: "es" }),
  );
  expect(
    (screen.getByLabelText("Meanings in") as HTMLSelectElement).value,
  ).toBe("es");
});
it("downloads the dictionary for the chosen languages on request, then removes it", async () => {
  const pack = packFixture("es-ko", {
    libro: [{ g: "책" }],
    casa: [{ g: "집" }],
  });
  const request = vi.fn(pack.request);
  vi.stubGlobal("fetch", request);
  render(<LanguagePacks />);
  choose("I read", "es");
  const download = await screen.findByRole("button", { name: "Download" });
  expect(screen.getByRole("status").textContent).toContain(
    "Not on this device yet",
  );
  // Choosing a language downloads nothing by itself.
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(download);
  await screen.findByRole("button", { name: "Remove" });
  expect(screen.getByRole("status").textContent).toContain(
    "On this device: 2 words",
  );
  expect(request.mock.calls.map((call) => String(call[0]))).toEqual([
    expect.stringMatching(/\/packs\/v1\/index\.json$/),
    expect.stringMatching(/\/packs\/v1\/es-ko\.bin$/),
  ]);
  // Back on the built-in pair, the downloaded dictionary is listed and can be switched to.
  choose("I read", "en");
  await screen.findByText("Other dictionaries on this device");
  fireEvent.click(screen.getByRole("button", { name: "Use" }));
  await waitFor(() =>
    expect(getPair()).toEqual({ source: "es", target: "ko" }),
  );
  fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
  await screen.findByRole("button", { name: "Download" });
  expect(await installedPacks()).toEqual([]);
});
it("says so when a download fails and leaves nothing behind", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("", { status: 503 })),
  );
  applyPair("ja", "en");
  render(<LanguagePacks />);
  fireEvent.click(await screen.findByRole("button", { name: "Download" }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Could not download this dictionary",
  );
  expect(screen.getByRole("button", { name: "Download" })).toBeTruthy();
  expect(await installedPacks()).toEqual([]);
});

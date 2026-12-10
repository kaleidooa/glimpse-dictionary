import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { isPdfTab, openPdfReader } from "./pdf-navigation";

const create = vi.fn();
const executeScript = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("chrome", {
    runtime: { getURL: (path: string) => "chrome-extension://test/" + path },
    tabs: { create },
    scripting: { executeScript },
  });
});
afterEach(() => vi.unstubAllGlobals());

it("recognizes PDF paths and PDF responses from extensionless URLs", async () => {
  const tab = (url: string) => ({ id: 4, url }) as chrome.tabs.Tab;
  expect(await isPdfTab(tab("https://example.org/a.PDF?t=2"))).toBe(true);
  executeScript.mockResolvedValueOnce([{ result: true }]);
  expect(await isPdfTab(tab("https://example.org/download/9"))).toBe(true);
  executeScript.mockResolvedValueOnce([{ result: false }]);
  expect(await isPdfTab(tab("https://example.org/article"))).toBe(false);
});

it("opens local and credentialed documents using the file picker", () => {
  for (const url of [
    "file:///private/local.pdf",
    "https://user:pass@example.org/a.pdf",
    "blob:https://example.org/id",
  ]) {
    openPdfReader(url);
    expect(create).toHaveBeenLastCalledWith({
      url: "chrome-extension://test/lab/pdf.html",
    });
  }
});

it("preserves an encoded URL and its query in the reader fragment", () => {
  const source = "https://example.org/read?a=b%26c&q=%2B";
  openPdfReader(source);
  const url = new URL(create.mock.lastCall![0].url);
  expect(url.search).toBe("");
  expect(new URLSearchParams(url.hash.slice(1)).get("url")).toBe(source);
});

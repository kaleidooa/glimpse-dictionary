// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { positionWordPopup } from "./word-popup-position";

afterEach(() => vi.unstubAllGlobals());

it("uses clear space beside a word and tints only when every placement covers content", () => {
  const card = document.createElement("section");
  vi.spyOn(card, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 160, 64),
  );
  const anchor = new DOMRect(300, 240, 60, 20);
  const photo = document.createElement("img");
  const blank = document.createElement("div");
  const hitTest = vi.fn((x: number) => (x > anchor.right ? blank : photo));
  vi.stubGlobal("document", {
    elementFromPoint: hitTest,
    documentElement: document.documentElement,
  });
  positionWordPopup(card, anchor);
  expect(parseFloat(card.style.left)).toBeGreaterThan(anchor.right);
  expect(card.hasAttribute("data-over-content")).toBe(false);
  hitTest.mockReturnValue(photo);
  positionWordPopup(card, anchor);
  expect(parseFloat(card.style.top) + 64).toBeLessThan(anchor.top);
  expect(card.hasAttribute("data-over-content")).toBe(true);
  expect(card.style.pointerEvents).toBe("");
});

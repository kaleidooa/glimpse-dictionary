// @vitest-environment jsdom
import { expect, it } from "vitest";
import { pdfTextWindow } from "./pdf-text-window";

it("joins adjacent font runs and wrapped lines while separating columns", () => {
  document.body.innerHTML =
    '<div id="viewer"><div class="textLayer"></div></div>';
  const layer = document.querySelector(".textLayer")!;
  function run(value: string, x: number, y: number, width: number) {
    const span = document.createElement("span");
    span.setAttribute("role", "presentation");
    span.textContent = value;
    span.getBoundingClientRect = () => new DOMRect(x, y, width, 12);
    layer.append(span);
    return span.firstChild as Text;
  }
  run("The curi", 16, 8, 42);
  const target = run("osity", 58, 8, 24);
  run("was evident.", 16, 22, 76);
  run("Index", 180, 8, 32);
  const window = pdfTextWindow(target)!;
  expect(window.text).toBe("The curiosity was evident.\nIndex");
  const part = window.parts.find((item) => item.node === target)!;
  expect(window.text.slice(part.start, part.end)).toBe("osity");
});

import {
  MAX_CONTEXT,
  validContext,
  type WordContext,
} from "../src/lib/word-context";
import { pdfTextWindow } from "./pdf-text-window";
import { builtIn, getPair, unspaced, wordPattern } from "../src/lib/languages";

export type Hit = {
  word: string;
  rect: DOMRect;
  rects: DOMRect[];
  range: Range;
  context?: WordContext;
  /**
   * Japanese and Chinese only. The text around the pointer, for the dictionary to find the word in:
   * `caret` is the character under the pointer, `starts` where a word may begin, `ends` where the
   * browser's own word breaking sees a word end, and `at` turns the answer into a hit.
   */
  scan?: {
    text: string;
    caret: number;
    starts: number[];
    ends: number[];
    at(start: number, length: number): Hit | null;
  };
};
const ignored =
  'input,textarea,select,button,[contenteditable]:not([contenteditable="false"]),[role="textbox"],script,style,noscript,svg,canvas,iframe,object,embed,[data-glimpse-ui]';

function parent(element: Element): Element | null {
  return (
    element.parentElement ??
    (element.getRootNode() instanceof ShadowRoot
      ? (element.getRootNode() as ShadowRoot).host
      : null)
  );
}
export function isPrivateElement(element: Element | null): boolean {
  for (let e = element; e; e = parent(e)) {
    if (e.matches(ignored) || (e instanceof HTMLElement && e.isContentEditable))
      return true;
  }
  return false;
}
export function isTypingElement(element: Element | null): boolean {
  while (element?.shadowRoot?.activeElement)
    element = element.shadowRoot.activeElement;
  for (let e = element; e; e = parent(e)) {
    if (
      e.matches(
        'input,textarea,select,[role="textbox"],[contenteditable]:not([contenteditable="false"])',
      ) ||
      (e instanceof HTMLElement && e.isContentEditable)
    )
      return true;
  }
  return false;
}
function inline(element: Element) {
  const display = getComputedStyle(element).display;
  return display === "inline" || display === "contents";
}
/** Bounded, transient text window. No DOM wrapping, selection changes or page-wide scan. */
export function textWindow(node: Text) {
  if (
    location.protocol === "chrome-extension:" &&
    document.documentElement.classList.contains("glimpse-pdf")
  ) {
    const window = pdfTextWindow(node);
    if (window) return window;
  }
  let root: Node = node;
  while (
    root.parentElement &&
    inline(root.parentElement) &&
    !isPrivateElement(root.parentElement)
  )
    root = root.parentElement;
  if (root.parentElement && !isPrivateElement(root.parentElement))
    root = root.parentElement;
  const parts: { node: Text; start: number; end: number }[] = [];
  let text = "",
    visited = 0;
  const visit = (current: Node) => {
    if (++visited > 2000 || text.length > 32000) return;
    if (current.nodeType === Node.TEXT_NODE) {
      const value = current.textContent ?? "";
      if (value.length > 32000) {
        text += "\n";
        return;
      }
      parts.push({
        node: current as Text,
        start: text.length,
        end: text.length + value.length,
      });
      // Normal HTML source line breaks collapse to spaces. Keep UTF-16 offsets
      // intact and distinguish them from the boundaries around excluded regions.
      text +=
        value.includes("\n") &&
        current.parentElement &&
        !/^(pre|pre-wrap|pre-line|break-spaces)$/.test(
          getComputedStyle(current.parentElement).whiteSpace,
        )
          ? value.replace(/[\r\n]/g, " ")
          : value;
    } else if (current instanceof Element) {
      const style = getComputedStyle(current);
      if (
        isPrivateElement(current) ||
        style.display === "none" ||
        style.visibility === "hidden"
      ) {
        text += "\n";
        return;
      }
      const boundary = current.tagName === "BR" || !inline(current);
      if (boundary) text += "\n";
      for (const child of current.childNodes) visit(child);
      if (boundary) text += "\n";
    }
  };
  visit(root);
  return { text, parts };
}
const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

function sentenceAt(text: string, start: number, word: string) {
  // The sentence is read only by the on-device model, which works from English to Korean.
  // For every other pair it stays where it is, on the page.
  if (!builtIn(getPair())) return;
  const left = text.lastIndexOf("\n", start - 1) + 1;
  const newline = text.indexOf("\n", start);
  const block = text.slice(left, newline === -1 ? undefined : newline);
  const segment = segmenter.segment(block).containing(start - left);
  if (!segment) return;
  const index = start - left - segment.index;
  const clip = Math.max(
    0,
    Math.min(
      index - Math.floor((MAX_CONTEXT - word.length) / 2),
      segment.segment.length - MAX_CONTEXT,
    ),
  );
  const context = {
    sentence: segment.segment.slice(clip, clip + MAX_CONTEXT).trimEnd(),
    offset: index - clip,
  };
  return validContext(word, context) ? context : undefined;
}

export function selectedWordContext(range: Range, word: string) {
  if (range.startContainer.nodeType !== Node.TEXT_NODE) return;
  const { text, parts } = textWindow(range.startContainer as Text);
  const part = parts.find((p) => p.node === range.startContainer);
  const inside = range.toString().indexOf(word);
  if (!part || inside < 0) return;
  return sentenceAt(text, part.start + range.startOffset + inside, word);
}

const PARTICLE = /^[はがをにでとものへや]$/;
export function wordAtCaret(
  node: Text,
  offset: number,
  x: number,
  y: number,
): Hit | null {
  if (!node.isConnected || isPrivateElement(node.parentElement)) return null;
  const { text, parts } = textWindow(node);
  const part = parts.find((p) => p.node === node);
  if (!part) return null;
  const caret = part.start + offset;
  // The hit for one stretch of the window, if the pointer is on it.
  const span = (start: number, end: number): Hit | null => {
    const first = parts.find((p) => p.start <= start && p.end > start);
    const last = parts.find((p) => p.start < end && p.end >= end);
    if (!first || !last) return null;
    const range = document.createRange();
    range.setStart(first.node, start - first.start);
    range.setEnd(last.node, end - last.start);
    const rects = Array.from(range.getClientRects()).filter(
      (r) => r.width > 0 && r.height > 0,
    );
    const rect = rects.find(
      (r) =>
        r.width > 0 &&
        r.height > 0 &&
        x >= r.left &&
        x <= r.right &&
        y >= r.top &&
        y <= r.bottom,
    );
    if (!rect) return null;
    // Inline element and text boxes can overlap; do not stack the highlight tint.
    const fragments = rects.filter(
      (r, i) =>
        !rects.some(
          (other, j) =>
            j !== i &&
            other.left <= r.left &&
            other.right >= r.right &&
            other.top <= r.top &&
            other.bottom >= r.bottom &&
            (j < i || other.width > r.width || other.height > r.height),
        ),
    );
    const word = text.slice(start, end);
    return {
      word,
      rect,
      rects: fragments,
      range,
      context: sentenceAt(text, start, word),
    };
  };
  const language = getPair().source;
  // A caret lies on either side of a glyph. Test both adjacent candidates by their actual rectangles.
  for (const match of text.matchAll(wordPattern(language))) {
    const start = match.index,
      end = start + match[0].length;
    if (caret < start || caret > end) continue;
    if (!unspaced(language)) {
      if (match[0].length > 80) continue;
      const hit = span(start, end);
      if (hit) return hit;
      continue;
    }
    // No spaces between words: take the piece the browser's own word breaking gives, and
    // hand the dictionary the text around it to settle the real word.
    const pieces = [
      ...new Intl.Segmenter(language, { granularity: "word" }).segment(
        match[0],
      ),
    ];
    for (const at of [caret - 1, caret]) {
      if (at < start || at >= end) continue;
      const character = /[\udc00-\udfff]/.test(text[at]) ? at - 1 : at;
      const width = /[\ud800-\udbff]/.test(text[character]) ? 2 : 1;
      if (!span(character, character + width)) continue;
      const index = pieces.findIndex(
        (piece) =>
          start + piece.index <= character &&
          character < start + piece.index + piece.segment.length,
      );
      if (index < 0) continue;
      const from = start + pieces[index].index;
      const hit = span(from, from + pieces[index].segment.length);
      if (!hit) continue;
      // A word may begin a piece or more before the pointer: one for Chinese, whose pieces are
      // mostly words already, and up to three for Japanese, where an inflected verb comes in
      // pieces (食|べら|れ|なか|っ|た) and a particle ends the word before it.
      let first = index;
      while (
        first > 0 &&
        index - first < (language === "ja" ? 3 : 1) &&
        !(language === "ja" && PARTICLE.test(pieces[first - 1].segment))
      )
        first--;
      const before = start + pieces[first].index;
      const window = text.slice(before, Math.min(end, before + 40));
      if (character - before < window.length)
        hit.scan = {
          text: window,
          caret: character - before,
          // The pointed character itself may begin a word the browser ran into its neighbour (我在).
          starts: [
            ...new Set([
              ...pieces
                .slice(first, index + 1)
                .map((piece) => start + piece.index - before),
              character - before,
            ]),
          ],
          ends: pieces
            .map((piece) => start + piece.index + piece.segment.length - before)
            .filter((end) => end > 0 && end <= window.length),
          at: (offset, length) =>
            span(before + offset, before + offset + length),
        };
      return hit;
    }
  }
  return null;
}
export function wordAtPoint(x: number, y: number): Hit | null {
  let element = document.elementFromPoint(x, y);
  const roots: ShadowRoot[] = [];
  while (element?.shadowRoot) {
    const shadow = element.shadowRoot;
    roots.push(shadow);
    const child = shadow.elementFromPoint(x, y);
    if (!child || child === element) break;
    element = child;
  }
  if (!element || isPrivateElement(element)) return null;
  const doc = document as Document & {
    caretPositionFromPoint?: (
      x: number,
      y: number,
      options?: { shadowRoots: ShadowRoot[] },
    ) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const pos = doc.caretPositionFromPoint?.(x, y, { shadowRoots: roots });
  const range = !pos ? doc.caretRangeFromPoint?.(x, y) : null;
  const node = pos?.offsetNode ?? range?.startContainer;
  const offset = pos?.offset ?? range?.startOffset ?? 0;
  if (node?.nodeType !== Node.TEXT_NODE) return null;
  return wordAtCaret(node as Text, offset, x, y);
}

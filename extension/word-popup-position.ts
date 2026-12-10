type Edges = Pick<DOMRect, "left" | "top" | "right" | "bottom">;

// Sample geometry only. A nearby caret may snap to text even in an empty margin.
function coversContent(x: number, y: number) {
  const element = document.elementFromPoint?.(x, y);
  if (!element) return false;
  if (
    element.shadowRoot ||
    element.closest("img,svg,video,canvas,iframe,input,textarea,button")
  )
    return true;
  for (
    let parent: Element | null = element;
    parent;
    parent = parent.parentElement
  ) {
    const style = getComputedStyle(parent);
    if (style.backgroundImage && style.backgroundImage !== "none") return true;
    if (style.backgroundColor.startsWith("rgb(")) break;
  }
  const caret = document.caretRangeFromPoint?.(x, y);
  if (!(caret?.startContainer instanceof Text)) return false;
  const node = caret.startContainer;
  const offset = caret.startOffset;
  caret.setStart(node, Math.max(0, offset - 1));
  caret.setEnd(node, Math.min(node.length, offset + 1));
  return Array.from(caret.getClientRects()).some(
    (r) => r.left <= x && x <= r.right && r.top <= y && y <= r.bottom,
  );
}

export function positionWordPopup(card: HTMLElement, anchor: Edges) {
  const { width, height } = card.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth || innerWidth;
  const viewportHeight = document.documentElement.clientHeight || innerHeight;
  const gap = 6,
    margin = 8;
  const candidates = [
    [anchor.left, anchor.top - height - gap],
    [anchor.left, anchor.bottom + gap],
    [anchor.right + gap, anchor.top],
    [anchor.left - width - gap, anchor.top],
  ];
  let bestScore = Infinity;
  let best = { left: margin, top: margin, covered: false };
  const previous = card.style.pointerEvents;
  card.style.pointerEvents = "none";
  try {
    for (const [x, y] of candidates) {
      const left = Math.max(
        margin,
        Math.min(x, viewportWidth - width - margin),
      );
      const top = Math.max(
        margin,
        Math.min(y, viewportHeight - height - margin),
      );
      const overlapsWord =
        left < anchor.right &&
        left + width > anchor.left &&
        top < anchor.bottom &&
        top + height > anchor.top;
      let covered = 0;
      for (const dx of [0.15, 0.5, 0.85])
        for (const dy of [0.18, 0.5, 0.82])
          if (coversContent(left + width * dx, top + height * dy)) covered++;
      const score = (overlapsWord ? 10 : 0) + covered;
      if (score < bestScore) {
        bestScore = score;
        best = { left, top, covered: covered > 0 };
      }
      if (score === 0) break;
    }
  } finally {
    card.style.pointerEvents = previous;
  }
  card.style.left = `${best.left}px`;
  card.style.top = `${best.top}px`;
  card.toggleAttribute("data-over-content", best.covered);
}

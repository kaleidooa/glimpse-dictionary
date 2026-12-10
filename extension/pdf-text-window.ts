// PDF text runs are absolutely positioned. Their DOM boundaries alone cannot
// distinguish a font change inside a word from a space or a new column.
export function pdfTextWindow(node: Text) {
  const span = node.parentElement;
  const layer = span?.closest(".textLayer");
  if (!span || !layer || !layer.closest("#viewer")) return;
  const runs = layer.querySelectorAll<HTMLElement>('span[role="presentation"]');
  const anchor = Array.prototype.indexOf.call(runs, span);
  if (anchor < 0) return;
  let text = "";
  const parts: { node: Text; start: number; end: number }[] = [];
  let previous: DOMRect | undefined;
  for (
    let i = Math.max(0, anchor - 32);
    i <= Math.min(runs.length - 1, anchor + 32);
    i++
  ) {
    const run = runs[i];
    const child = run.firstChild;
    if (!(child instanceof Text) || child.length === 0) continue;
    const rect = run.getBoundingClientRect();
    if (previous) {
      const height = Math.max(previous.height, rect.height, 1);
      const gap = rect.left - previous.right;
      const dy = rect.top - previous.top;
      if (
        dy < -height / 2 ||
        dy > height * 2 ||
        (Math.abs(dy) < height / 2 && gap > height * 2)
      ) {
        text += "\n";
      } else if (Math.abs(dy) >= height / 2 || gap > height * 0.12) {
        text += " ";
      }
    }
    parts.push({
      node: child,
      start: text.length,
      end: text.length + child.length,
    });
    text += child.data;
    previous = rect;
  }
  return { text, parts };
}

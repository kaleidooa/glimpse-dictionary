import { recordTranslation } from "../src/lib/record-translation";
import { t as tr } from "../src/lib/i18n";
import {
  isTypingElement,
  wordAtPoint,
  selectedWordContext,
} from "./word-at-point";
import type { LookupOptions } from "./page-lookup";
import { createOverlay } from "./overlay";
import type { Definition } from "../src/lib/definitions";
import { selectedText, sameSelection, type SelectedText } from "./selection";
import { translateText, type Translate } from "./translation";
import { getLocale, subscribeLocale } from "../src/lib/i18n";
import { translateAIDefinition } from "../src/lib/chrome-ai";
import { subscribePair } from "../src/lib/languages";
import type { ScanMatch } from "../src/lib/pack-lexicon";
/** Asks the dictionary which word covers the character at `caret` in text written without spaces. */
export type Scan = (
  text: string,
  caret: number,
  starts: number[],
  ends: number[],
) => Promise<ScanMatch | null>;
export function installReader(
  lookup: (word: string, options?: LookupOptions) => Promise<Definition>,
  onTranslated: (
    definition: Definition,
  ) => Promise<unknown> = recordTranslation,
  translate: Translate = translateText,
  openSettings?: () => void,
  scan?: Scan,
) {
  const overlay = createOverlay(onTranslated, openSettings);
  let point: { x: number; y: number } | null = null,
    scrollTime = -Infinity;
  let selection: SelectedText | null = null,
    dragging = false,
    selectingUI = false;
  let selectionTimer: ReturnType<typeof setTimeout> | undefined;
  const ownUI = (event: Event) =>
    event
      .composedPath()
      .some(
        (node) =>
          node instanceof Element && node.hasAttribute("data-glimpse-ui"),
      );
  const clearSelection = () => {
    clearTimeout(selectionTimer);
    selection = null;
    selectingUI = false;
    overlay.close();
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType !== "touch")
      point = { x: event.clientX, y: event.clientY };
  };
  const leave = (event: PointerEvent) => {
    if (!event.relatedTarget) point = null;
  };
  const scroll = (event: Event) => {
    if (ownUI(event)) return;
    scrollTime = performance.now();
    clearSelection();
  };
  const blur = () => {
    dragging = false;
    selectingUI = false;
    point = null;
    clearSelection();
  };
  window.addEventListener("pointermove", move, {
    passive: true,
    capture: true,
  });
  window.addEventListener("pointerout", leave, true);
  window.addEventListener("scroll", scroll, { passive: true, capture: true });
  window.addEventListener("blur", blur);
  const lookupHit = async (hit: SelectedText["hit"], word: string) => {
    const controller = new AbortController();
    const update = overlay.show(hit, undefined, {
      title: word,
      cancel: () => controller.abort(),
    });
    let ordinary: Definition | undefined;
    let shown: Definition | undefined;
    // What the reader has already been shown, so asking again brings something else.
    const exclude: number[] = [],
      rejected: string[] = [];
    const remember = (definition: Definition) => {
      shown = definition;
      if (definition.senseChoice !== undefined)
        exclude.push(definition.senseChoice);
      if (definition.generated)
        rejected.push(definition.originalMeaning ?? definition.meaning);
    };
    // A generated gloss is English: show it in Korean and save that.
    const settle = async (definition: Definition) => {
      if (!controller.signal.aborted && definition.generated) {
        definition = await translateAIDefinition(
          definition,
          AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        );
      }
      if (
        definition.generated &&
        definition.originalMeaning &&
        definition.language === "ko"
      ) {
        try {
          await onTranslated(definition);
        } catch {
          definition = { ...definition, reviewError: true };
        }
      }
      return definition;
    };
    const askAgain = async () => {
      const context = hit.context,
        reviewId = shown?.reviewId;
      if (!context || !reviewId || controller.signal.aborted) return;
      const nothing = () =>
        update.ai({
          busy: false,
          retry: askAgain,
          note: tr(
            "The AI found no other reading.",
            "AI가 다른 풀이를 찾지 못했습니다.",
          ),
        });
      update.ai({ busy: true });
      try {
        const next = await settle(
          await lookup(word, {
            context,
            signal: controller.signal,
            preview: () => {},
            again: {
              reviewId,
              exclude: exclude.slice(-16),
              rejected: rejected.slice(-4),
            },
          }),
        );
        if (controller.signal.aborted) return;
        if (next.status !== "found") {
          nothing();
          return;
        }
        remember(next);
        update(next, ordinary);
        update.ai({ busy: false, retry: askAgain });
      } catch {
        if (!controller.signal.aborted) nothing();
      }
    };
    try {
      const preview = (entry: Definition) => {
        if (controller.signal.aborted) return;
        ordinary = entry;
        update(entry);
      };
      const definition = await settle(
        hit.context
          ? await lookup(word, {
              context: hit.context,
              signal: controller.signal,
              preview,
              thinking: () => update.ai({ busy: true }),
            })
          : await lookup(word),
      );
      if (controller.signal.aborted) return;
      remember(definition);
      update(definition, ordinary);
      update.ai({
        busy: false,
        retry:
          definition.askAI && definition.reviewId && hit.context
            ? askAgain
            : undefined,
      });
    } catch {
      update({
        word,
        meaning: tr(
          "If you reloaded the extension, refresh this webpage.",
          "확장을 새로 불러왔다면 이 페이지를 새로고침해 주세요.",
        ),
        language: getLocale(),
        source: tr("Check connection", "연결 확인 필요"),
      });
      update.ai({ busy: false });
    }
  };
  // A selected word is looked up in its sentence; anything longer is translated.
  const useSelection = async (current: SelectedText) => {
    if (!current.word) {
      overlay.translate(current.hit, current.text, translate);
      return;
    }
    current.hit.context = selectedWordContext(current.hit.range, current.word);
    await lookupHit(current.hit, current.word);
  };
  const refreshSelection = () => {
    if (dragging || performance.now() - scrollTime < 180) return;
    const next = selectedText();
    if (!next) {
      if (selection) clearSelection();
      return;
    }
    if (sameSelection(selection?.hit ?? null, next.hit)) return;
    selection = next;
    overlay.offer(next.hit, !!next.word, () => {
      const current = selectedText();
      if (!current || !sameSelection(next.hit, current.hit)) {
        clearSelection();
        return;
      }
      void useSelection(current);
    });
  };
  const scheduleSelection = () => {
    clearTimeout(selectionTimer);
    if (!dragging && !selectingUI)
      selectionTimer = setTimeout(
        refreshSelection,
        Math.max(90, 185 - (performance.now() - scrollTime)),
      );
  };
  const down = (event: PointerEvent) => {
    selectingUI = ownUI(event);
    if (selectingUI) {
      clearTimeout(selectionTimer);
      return;
    }
    dragging = true;
    clearSelection();
  };
  const up = (event: PointerEvent) => {
    dragging = false;
    if (!ownUI(event)) scheduleSelection();
  };
  const escape = (event: KeyboardEvent) => {
    if (!ownUI(event)) selectingUI = false;
    if (event.key === "Escape") clearSelection();
  };
  const cancelDrag = () => {
    dragging = false;
    selectingUI = false;
    clearSelection();
  };
  window.addEventListener("pointerdown", down, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", cancelDrag, true);
  window.addEventListener("keydown", escape, true);
  window.addEventListener("resize", clearSelection);
  document.addEventListener("selectionchange", scheduleSelection);
  const stopLocale = subscribeLocale(clearSelection);
  const stopPair = subscribePair(clearSelection);
  const ready = () =>
    overlay.show(
      null,
      tr(
        "Ready. Point at a word, or select a sentence, and press the shortcut.",
        "사용 준비가 되었습니다. 단어에 커서를 두거나 문장을 드래그한 뒤 단축키를 누르세요.",
      ),
    );
  // True while the pointer is on the selected text or right beside it, as it is when a drag has just ended.
  const onSelection = (
    hit: SelectedText["hit"],
    at: { x: number; y: number },
  ) =>
    hit.rects.some(
      (rect) =>
        at.x >= rect.left - 8 &&
        at.x <= rect.right + 8 &&
        at.y >= rect.top - 6 &&
        at.y <= rect.bottom + 6,
    );
  // Every frame of a tab hears the shortcut. A selection left in a frame the reader has clicked away from is not the one they mean.
  const focused = () =>
    document.hasFocus() &&
    !document.activeElement?.matches("iframe,frame,object,embed");
  let turns = 0;
  const trigger = async () => {
    const turn = ++turns;
    const selected = focused() ? selectedText() : null;
    if (document.hidden || (!point && !selected)) return;
    if (
      isTypingElement(document.activeElement) ||
      performance.now() - scrollTime < 180
    ) {
      overlay.close();
      return;
    }
    // A selected sentence is what the shortcut translates, wherever the pointer has gone since.
    // A selected word gives way once the pointer has moved on to another word.
    let hit =
      point &&
      !(selected && (!selected.word || onSelection(selected.hit, point)))
        ? wordAtPoint(point.x, point.y)
        : null;
    clearTimeout(selectionTimer);
    // Japanese and Chinese: the dictionary settles where the word under the pointer starts and ends.
    if (hit?.scan && scan) {
      const found = await scan(
        hit.scan.text,
        hit.scan.caret,
        hit.scan.starts,
        hit.scan.ends,
      ).catch(() => null);
      // A newer press of the shortcut has taken over while the dictionary answered.
      if (turn !== turns) return;
      hit = (found && hit.scan.at(found.start, found.length)) ?? hit;
    }
    if (hit) {
      selection = null;
      await lookupHit(hit, hit.word);
    } else if (selected) {
      selection = selected;
      await useSelection(selected);
    } else overlay.close();
  };
  return {
    trigger,
    ready,
    dispose() {
      clearSelection();
      stopLocale();
      stopPair();
      overlay.dispose();
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerout", leave, true);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", cancelDrag, true);
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("resize", clearSelection);
      document.removeEventListener("selectionchange", scheduleSelection);
    },
  };
}

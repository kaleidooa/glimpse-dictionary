import { definitionLabel, dictionaryText } from "../lib/definition-labels";
import { positionWordPopup } from "../../extension/word-popup-position";
import { t as tr } from "../lib/i18n";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { BrowserDefinitionProvider, type Definition } from "../lib/definitions";
import type { WordBox } from "../lib/selection";
const provider = new BrowserDefinitionProvider();
export function MeaningPopup({
  word,
  triggerId,
  onClose,
}: {
  word: WordBox;
  triggerId: string;
  onClose: () => void;
}) {
  const [definition, setDefinition] = useState<Definition | null>(null),
    [expanded, setExpanded] = useState(false);
  const element = useRef<HTMLDivElement>(null),
    closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    let cancelled = false;
    setDefinition(null);
    setExpanded(false);
    void provider.getDefinition(word.word, word.sentence).then((d) => {
      if (!cancelled) setDefinition(d);
    });
    return () => {
      cancelled = true;
    };
  }, [triggerId, word.word, word.sentence]);
  useLayoutEffect(() => {
    if (element.current) positionWordPopup(element.current, word);
  }, [definition, word, expanded]);
  useEffect(() => {
    const click = (e: PointerEvent) => {
      if (!element.current?.contains(e.target as Node)) closeRef.current();
    };
    window.addEventListener("pointerdown", click);
    return () => window.removeEventListener("pointerdown", click);
  }, []);
  return (
    <div
      ref={element}
      className="meaning-popup"
      role="status"
      aria-live="polite"
    >
      <div className="meaning-heading">
        <strong>{word.word}</strong>
        <span>{definition?.phonetic}</span>
        <button
          aria-label={tr("Close definition", "뜻 닫기")}
          onClick={onClose}
        >
          <X size={13} />
        </button>
      </div>
      {definition?.matchedBy === "inflection" && (
        <small>
          {tr("Base form:", "원형:")}{" "}
          {(definition.lemmas ?? [definition.lemma])
            .filter(
              (item) => item?.toLowerCase() !== definition.word.toLowerCase(),
            )
            .join(", ")}
        </small>
      )}
      {definition?.senses?.length ? (
        definition.senses.slice(0, expanded ? undefined : 1).map((sense, i) => (
          <p key={i}>
            <small>{definitionLabel(sense.partOfSpeech)} </small>
            {dictionaryText(sense.meaning)}
          </p>
        ))
      ) : (
        <p>
          {definition
            ? dictionaryText(definition.meaning)
            : tr("Looking up the word…", "뜻을 찾고 있어요…")}
        </p>
      )}
      {(definition?.senses?.length ?? 0) > 1 && (
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded
            ? tr("Show less", "접기")
            : tr("More meanings", "다른 뜻 보기")}
        </button>
      )}
      {definition?.generated && (
        <small>{tr("AI-generated", "AI 생성 뜻")}</small>
      )}
      {definition?.status &&
        definition.status !== "found" &&
        definition.sourceLinks?.map((link) => (
          <a
            key={link.url}
            href={link.url}
            target="_blank"
            rel="noreferrer noopener"
          >
            {link.label}
          </a>
        ))}
    </div>
  );
}

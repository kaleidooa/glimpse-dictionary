export type WordContext = { sentence: string; offset: number };
export const MAX_CONTEXT = 600;

export function validContext(
  word: string,
  value: unknown,
): value is WordContext {
  if (!value || typeof value !== "object") return false;
  const { sentence, offset } = value as Partial<WordContext>;
  return (
    typeof sentence === "string" &&
    sentence.length <= MAX_CONTEXT &&
    typeof offset === "number" &&
    Number.isInteger(offset) &&
    offset >= 0 &&
    sentence.slice(offset, offset + word.length) === word &&
    /[a-z]/i.test(
      sentence.slice(0, offset) + sentence.slice(offset + word.length),
    )
  );
}

/**
 * Dictionary forms a Korean word (one run of Hangul between spaces) may stand for.
 * Particles and endings follow the stem, so each leading part is tried, longest first.
 * Irregular stems (도와 from 돕다, 몰라 from 모르다) come with the language pack.
 */
const BASE = 0xac00;
const VOWELS = 21;
const TAILS = 28;
const syllable = (char: string) => {
  const code = char.charCodeAt(0) - BASE;
  if (code < 0 || code > 11171) return null;
  return {
    lead: Math.floor(code / (VOWELS * TAILS)),
    vowel: Math.floor(code / TAILS) % VOWELS,
    tail: code % TAILS,
  };
};
const compose = (lead: number, vowel: number, tail = 0) =>
  String.fromCharCode(BASE + (lead * VOWELS + vowel) * TAILS + tail);
// Final consonants an ending adds to a stem: ㄴ (간), ㄹ (갈), ㅁ (감), ㅂ (갑니다), ㅆ (갔다).
const ENDING_TAILS = new Set([4, 8, 16, 17, 20]);
// A stem vowel merged with the ending's vowel: 봐 from 보, 줘 from 주, 마셔 from 마시, 해 from 하, 돼 from 되, 써 from 쓰.
const MERGED: Record<number, number[]> = {
  9: [8],
  14: [13],
  6: [20],
  1: [0],
  10: [11],
  4: [18],
  0: [18],
};
/** The candidates with `span`, the number of syllables of the word each one accounts for. */
export function koreanStems(input: string): { key: string; span: number }[] {
  const word = input.normalize("NFC");
  const out: { key: string; span: number }[] = [];
  let span = word.length;
  const add = (value: string) => {
    if (value && !out.some((item) => item.key === value))
      out.push({ key: value, span });
  };
  const stem = (value: string) => {
    add(value);
    if (!value.endsWith("다")) add(value + "다");
  };
  for (let length = word.length; length >= 1 && out.length < 60; length--) {
    span = length;
    const part = word.slice(0, length);
    stem(part);
    const last = syllable(part[length - 1]);
    if (!last) continue;
    const head = part.slice(0, -1);
    const open = last.tail
      ? ENDING_TAILS.has(last.tail)
        ? compose(last.lead, last.vowel)
        : null
      : part[length - 1];
    if (last.tail && open) stem(head + open);
    if (open)
      for (const vowel of MERGED[last.vowel] ?? [])
        stem(head + compose(last.lead, vowel));
  }
  return out;
}
export const koreanCandidates = (input: string) =>
  koreanStems(input).map((item) => item.key);

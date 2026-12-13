/**
 * Chrome's translator answers a short gloss as a polite sentence or a command
 * ("승인합니다", "받으십시오"). A wordbook entry reads as the plain form ("승인하다").
 */
const FIRST = 0xac00;
const FINAL_N = 4;
const FINAL_B = 17;
const final = (syllable: string) => (syllable.charCodeAt(0) - FIRST) % 28;
const hangul = (syllable: string) => /^[가-힣]$/.test(syllable);
const open = (syllable: string) =>
  String.fromCharCode(syllable.charCodeAt(0) - final(syllable));
// Stems that lose their final ㄹ before these endings: 만듭니다 and 만드십시오 are 만들다.
const lost = new Map([
  ["만드", "만들"],
  ["흔드", "흔들"],
  ["힘드", "힘들"],
]);
const lostWhole = new Map([
  ["여", "열"],
  ["노", "놀"],
  ["우", "울"],
  ["머", "멀"],
  ["느", "늘"],
  ["미", "밀"],
  ["도", "돌"],
  ["버", "벌"],
  ["아", "알"],
  ["드", "들"],
  ["부", "불"],
  ["무", "물"],
]);
// 안다 and 신다 are already dictionary forms.
const plain = new Set(["안다", "신다"]);
function stem(text: string) {
  const start = text.lastIndexOf(" ") + 1;
  const word = text.slice(start);
  for (const [short, full] of lost)
    if (word.endsWith(short))
      return text.slice(0, text.length - short.length) + full;
  const whole = lostWhole.get(word);
  return whole ? text.slice(0, start) + whole : text;
}
function ending(text: string, verb: boolean) {
  const polite = /^(.*[가-힣])(?:십시오|세요)$/.exec(text);
  if (polite) {
    let base = polite[1];
    // 받으십시오 is 받다, but 모으십시오 is 모으다.
    const before = base.at(-2) ?? "";
    if (base.endsWith("으") && hangul(before) && final(before))
      base = base.slice(0, -1);
    return stem(base) + "다";
  }
  if (text.endsWith("습니다") && text.length > 3)
    return text.slice(0, -3) + "다";
  const formal = text.at(-3) ?? "";
  if (text.endsWith("니다") && hangul(formal) && final(formal) === FINAL_B)
    return stem(text.slice(0, -3) + open(formal)) + "다";
  // Only a verb: nouns such as 판다 and 베란다 end the same way.
  if (!verb) return text;
  if (text.endsWith("는다") && hangul(formal) && final(formal))
    return text.slice(0, -2) + "다";
  const present = text.at(-2) ?? "";
  if (
    text.endsWith("다") &&
    hangul(present) &&
    final(present) === FINAL_N &&
    !plain.has(text.slice(text.lastIndexOf(" ") + 1))
  )
    return stem(text.slice(0, -2) + open(present)) + "다";
  return text;
}
export function wordbookForm(text: string, partOfSpeech?: string) {
  return text
    .split(/\s*[.;。]+\s*/)
    .map((part) => ending(part.trim(), partOfSpeech === "verb"))
    .filter(Boolean)
    .join("; ");
}

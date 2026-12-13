const HAN = "\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff";
const OPEN = "(（\\[〔";
const CLOSE = ")）\\]〕";
const filler = `${HAN}\\s,、/~\\-`;
const hanja = new RegExp(`[${HAN}]`);
// 예약(豫約)하다, 배[船]의, 신- (新): a bracket after a Korean word that holds only its Hanja spelling.
const spelling = new RegExp(
  `(?<=[가-힣][-~]?\\(?)\\s*[${OPEN}][${filler}]*[${HAN}][${filler}]*[${CLOSE}](?:\\s+(?=[,.;:${CLOSE}]))?`,
  "g",
);
// 조류 (藻類; 수중 광합성 생물): the Hanja spelling opens a bracketed explanation.
const leading = new RegExp(
  `(?<=[가-힣]\\s*[${OPEN}])\\s*[${HAN}]+\\s*[,;:]\\s*`,
  "g",
);
// 토기, 土器: the Hanja spelling is listed after the Korean word.
const listed = new RegExp(
  `(?<=[가-힣])\\s*,\\s*[${HAN}]+(?=\\s*(?:[,.${CLOSE}]|$))`,
  "g",
);
// 여운((餘韻) (yeoun(): two source glosses carry a broken romanization after the Hanja.
const brokenReading = /\(\s*\([a-z]+\(\)/g;
// 부연(敷衍)하다, 부연(敷演)하다 reads 부연하다, 부연하다 once the Hanja is gone.
const repeated = /(^|[,;]\s*)([^,;()]+)(?:,\s*\2)+(?=\s*(?:[,;.)]|$))/g;
// (특히 英), (美구어): a usage label written as one Hanja says where a sense is used, so it is spelled out.
const region = /([英美])(?=([가-힣])?)/g;
const regions: Record<string, string> = { 英: "영국", 美: "미국" };
// (詩語) marks a poetic word; one source spells it 時語.
const poetic = /[詩時]語/g;
const rest = new RegExp(`\\s*[${HAN}]+`, "g");
const emptyBracket = new RegExp(`\\s*[${OPEN}]\\s*[${CLOSE}]`, "g");

/** Drops a closing parenthesis that nothing opened; a few source glosses carry one after a Hanja note. */
function balanced(text: string) {
  let depth = 0;
  let result = "";
  for (const char of text) {
    if (char === "(" || char === "（") depth++;
    else if (char === ")" || char === "）") {
      if (!depth) continue;
      depth--;
    }
    result += char;
  }
  return result;
}

/**
 * Returns a Korean gloss with no Hanja in it.
 * A Hanja spelling beside a Korean word, such as 예약(豫約)하다, is dropped. A usage label such as (특히 英)
 * becomes (특히 영국). Any other Hanja is removed, together with a bracket it leaves empty.
 */
export function withoutHanja(gloss: string) {
  if (!hanja.test(gloss)) return gloss;
  let text = balanced(
    gloss
      .replace(spelling, "")
      .replace(leading, "")
      .replace(listed, "")
      .replace(brokenReading, ""),
  )
    .replace(repeated, "$1$2")
    .replace(
      region,
      (_, label: string, next?: string) => regions[label] + (next ? " " : ""),
    )
    .replace(poetic, "시어");
  if (hanja.test(text))
    text = text
      .replace(rest, "")
      .replace(emptyBracket, "")
      .replace(/\s*,(?=\s*(?:,|$))/g, "")
      .replace(/\s{2,}/g, " ");
  return text.trim();
}

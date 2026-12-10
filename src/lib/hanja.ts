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
// 부연(敷衍)하다, 부연(敷演)하다 reads 부연하다, 부연하다 once the Hanja is gone.
const repeated = /(^|[,;]\s*)([^,;()]+)(?:,\s*\2)+(?=\s*(?:[,;.)]|$))/g;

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
 * Removes Hanja written alongside a Korean gloss, such as 예약(豫約)하다.
 * Labels that are themselves written in Hanja, such as (특히 英), are not a second spelling and stay.
 */
export function withoutHanja(gloss: string) {
  if (!hanja.test(gloss)) return gloss;
  return balanced(
    gloss.replace(spelling, "").replace(leading, "").replace(listed, ""),
  )
    .replace(repeated, "$1$2")
    .trim();
}

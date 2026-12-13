/**
 * Dictionary forms a stretch of Japanese text may be an inflection of.
 * Each rule swaps an ending; rules are applied in turn (食べられなかった, 食べられない, 食べられる, 食べる).
 * Nothing here knows which results are words: the dictionary decides.
 */
// u-row ending, then its a, i, e, o rows and the stem before て and た, with whether those turn into で and だ.
const GODAN: [string, string, string, string, string, string, boolean][] = [
  ["う", "わ", "い", "え", "お", "っ", false],
  ["く", "か", "き", "け", "こ", "い", false],
  ["ぐ", "が", "ぎ", "げ", "ご", "い", true],
  ["す", "さ", "し", "せ", "そ", "し", false],
  ["つ", "た", "ち", "て", "と", "っ", false],
  ["ぬ", "な", "に", "ね", "の", "ん", true],
  ["ぶ", "ば", "び", "べ", "ぼ", "ん", true],
  ["む", "ま", "み", "め", "も", "ん", true],
  ["る", "ら", "り", "れ", "ろ", "っ", false],
];
const rules: [string, string][] = [];
const rule = (from: string, ...to: string[]) => {
  for (const item of to) rules.push([from, item]);
};
for (const [u, a, i, e, o, stem, voiced] of GODAN) {
  rule(i + "ます", u);
  rule(i + "たい", u);
  rule(i + "ながら", u);
  rule(i, u);
  rule(a + "ない", u);
  rule(a + "ず", u);
  rule(a + "れる", u);
  rule(a + "せる", u);
  rule(e + "ば", u);
  rule(e + "る", u);
  rule(e, u);
  rule(o + "う", u);
  rule(stem + (voiced ? "だ" : "た"), u);
  rule(stem + (voiced ? "で" : "て"), u);
}
// One-step verbs (食べる, 見る) drop る before every ending.
for (const ending of [
  "ます",
  "ない",
  "た",
  "て",
  "れば",
  "よう",
  "られる",
  "させる",
  "たい",
  "ろ",
  "ず",
  "ながら",
])
  rule(ending, "る");
// Polite, negative and wish forms reduce to a plainer form first.
rule("ました", "ます");
rule("ません", "ます");
rule("ませんでした", "ます");
rule("ましょう", "ます");
rule("なかった", "ない");
rule("なくて", "ない");
rule("ないで", "ない");
rule("なければ", "ない");
rule("たかった", "たい");
rule("たくない", "たい");
rule("たくて", "たい");
for (const te of ["て", "で"])
  for (const tail of [
    "いる",
    "いた",
    "います",
    "いました",
    "いない",
    "る",
    "た",
    "ください",
    "から",
    "も",
    "は",
  ])
    rule(te + tail, te);
rule("たら", "た");
rule("たり", "た");
rule("だら", "だ");
rule("だり", "だ");
// Adjectives in い.
for (const ending of [
  "くない",
  "かった",
  "くて",
  "く",
  "ければ",
  "さ",
  "そう",
  "すぎる",
  "くなる",
])
  rule(ending, "い");
// する, also after a noun (勉強します is 勉強 with する), and 来る, 行く.
for (const ending of [
  "します",
  "した",
  "して",
  "しない",
  "しよう",
  "すれば",
  "される",
  "させる",
  "できる",
  "したい",
  "し",
])
  rule(ending, "する", "");
rule("する", "");
for (const [form, base] of [
  ["来ます", "来る"],
  ["来た", "来る"],
  ["来て", "来る"],
  ["来ない", "来る"],
  ["来よう", "来る"],
  ["来れば", "来る"],
  ["来られる", "来る"],
  ["きます", "くる"],
  ["きた", "くる"],
  ["きて", "くる"],
  ["こない", "くる"],
  ["こよう", "くる"],
  ["行った", "行く"],
  ["行って", "行く"],
  ["いった", "いく"],
  ["いって", "いく"],
])
  rule(form, base);

export function japaneseCandidates(input: string): string[] {
  const word = input.normalize("NFKC");
  const seen = new Set([word]);
  let level = [word];
  // A bare stem is a one-step verb without its る: 食べ, 見.
  seen.add(word + "る");
  for (let depth = 0; depth < 4 && seen.size < 90; depth++) {
    const next: string[] = [];
    for (const form of level)
      for (const [from, to] of rules) {
        if (form.length < from.length || !form.endsWith(from)) continue;
        const candidate = form.slice(0, -from.length) + to;
        if (!candidate || seen.has(candidate)) continue;
        seen.add(candidate);
        next.push(candidate);
      }
    level = next;
  }
  seen.delete(word);
  return [...seen];
}

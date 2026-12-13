/**
 * Dictionary forms a Spanish word may be an inflection of, by regular rules only.
 * Irregular forms come with the language pack. No imports: the pack build script loads this file too.
 */
const AR =
  "o as a amos áis an é aste ó asteis aron aba abas ábamos abais aban e es emos éis en ara aras áramos arais aran ase ases ásemos aseis asen are ares áremos areis aren ando ado ada ados adas ad".split(
    " ",
  );
const ER =
  "o es e emos éis en í iste ió imos isteis ieron ía ías íamos íais ían a as amos áis an iera ieras iéramos ierais ieran iese ieses iésemos ieseis iesen iere ieres iéremos iereis ieren iendo ido ida idos idas ed".split(
    " ",
  );
const IR = [
  ...ER.filter((e) => !["emos", "éis", "ed"].includes(e)),
  "ís",
  "id",
];
const FUTURE = "é ás á emos éis án ía ías íamos íais ían".split(" ");
const CLITICS = /(?:me|te|se|nos|os|lo|la|le|los|las|les)$/;
const plain = (text: string) =>
  text.normalize("NFD").replace(/[́]/g, "").normalize("NFC");
function verbs(word: string, out: Set<string>) {
  for (const [endings, infinitive] of [
    [AR, "ar"],
    [ER, "er"],
    [IR, "ir"],
  ] as const)
    for (const ending of endings)
      if (word.length > ending.length && word.endsWith(ending)) {
        const stem = word.slice(0, -ending.length);
        out.add(stem + infinitive);
        // Spelling keeps the sound of the stem: busqué, llegué, empecé, averigüé.
        if (infinitive === "ar" && /^[eé]/.test(ending)) {
          if (stem.endsWith("qu")) out.add(stem.slice(0, -2) + "car");
          if (stem.endsWith("gu")) out.add(stem.slice(0, -1) + "ar");
          if (stem.endsWith("gü")) out.add(stem.slice(0, -1) + "uar");
          if (stem.endsWith("c")) out.add(stem.slice(0, -1) + "zar");
        }
        if (infinitive !== "ar" && /^[aoá]/.test(ending)) {
          if (stem.endsWith("zc"))
            out.add(stem.slice(0, -2) + "c" + infinitive);
          if (stem.endsWith("j")) out.add(stem.slice(0, -1) + "g" + infinitive);
          if (stem.endsWith("z")) out.add(stem.slice(0, -1) + "c" + infinitive);
          if (stem.endsWith("g"))
            out.add(stem.slice(0, -1) + "gu" + infinitive);
        }
      }
  for (const ending of FUTURE)
    if (word.endsWith(ending)) {
      const stem = word.slice(0, -ending.length);
      if (/[aeií]r$/.test(stem)) out.add(plain(stem));
    }
}
export function spanishCandidates(input: string): string[] {
  const word = input.normalize("NFC").toLowerCase();
  const out = new Set<string>();
  // Nouns and adjectives: plural and feminine.
  if (word.endsWith("ces")) out.add(word.slice(0, -3) + "z");
  if (word.endsWith("es") && word.length > 3) {
    const stem = word.slice(0, -2);
    out.add(stem);
    out.add(plain(stem));
    // The accent of -ón, -án, -és and the like is not written in the plural.
    out.add(
      stem.replace(
        /([aeiou])([ns])$/,
        (_, vowel, last) => "áéíóú"["aeiou".indexOf(vowel)] + last,
      ),
    );
  }
  if (word.endsWith("s") && word.length > 2) out.add(word.slice(0, -1));
  if (word.endsWith("as") && word.length > 3) out.add(word.slice(0, -2) + "o");
  if (word.endsWith("a") && word.length > 2) out.add(word.slice(0, -1) + "o");
  if (/(?:ora|ona|esa|ina)s?$/.test(word))
    out.add(
      plain(word.replace(/as?$/, ""))
        .replace(/on$/, "ón")
        .replace(/es$/, "és")
        .replace(/in$/, "ín"),
    );
  if (word.endsWith("mente") && word.length > 7) {
    const base = word.slice(0, -5);
    out.add(base);
    if (base.endsWith("a")) out.add(base.slice(0, -1) + "o");
  }
  for (const [suffix, endings] of [
    ["ito", ["o", "a"]],
    ["ita", ["a", "o"]],
    ["ísimo", ["o"]],
    ["ísima", ["o", "a"]],
  ] as const) {
    for (const tail of ["", "s"])
      if (
        word.endsWith(suffix + tail) &&
        word.length > suffix.length + tail.length + 2
      )
        for (const ending of endings)
          out.add(word.slice(0, -(suffix.length + tail.length)) + ending);
  }
  verbs(word, out);
  // An infinitive, gerund or command with pronouns attached: dárselo, mirándola, dime.
  let bare = word;
  for (let i = 0; i < 2; i++) {
    const match = CLITICS.exec(bare);
    if (!match || bare.length - match[0].length < 2) break;
    bare = bare.slice(0, -match[0].length);
    const stem = plain(bare);
    out.add(stem);
    verbs(stem, out);
  }
  out.delete(word);
  return [...out].filter((item) => item.length > 1).slice(0, 48);
}

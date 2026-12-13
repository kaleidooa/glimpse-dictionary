// Builds the downloadable language packs in packs/v1 from Wiktionary extracts published by kaikki.org.
// Inputs are read from .qa/packs-src (see INPUTS below for the URLs); nothing is downloaded here.
//   node --max-old-space-size=8192 scripts/build-packs.mjs            build every pack
//   node --max-old-space-size=8192 scripts/build-packs.mjs --fresh    read the inputs again instead of the extract cache
import { createReadStream } from "node:fs";
import { mkdir, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { createGunzip, gzipSync, gunzipSync } from "node:zlib";
import { createInterface } from "node:readline";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { PACK_FORMAT, PACK_SHARDS, packShard } from "../src/lib/pack-format.ts";
import { spanishCandidates } from "../src/lib/lang/spanish.ts";
import { withoutHanja } from "../src/lib/hanja.ts";

const LANGS = ["en", "ko", "es", "ja", "zh"];
const SOURCE = resolve(".qa/packs-src");
const CACHE = resolve(".qa/packs-cache");
const OUTPUT = resolve("packs/v1");
const fresh = process.argv.includes("--fresh");
export const INPUTS = {
  ko: [
    "kowiktionary.jsonl.gz",
    "https://kaikki.org/kowiktionary/raw-wiktextract-data.jsonl.gz",
  ],
  es: [
    "eswiktionary.jsonl.gz",
    "https://kaikki.org/eswiktionary/raw-wiktextract-data.jsonl.gz",
  ],
  ja: [
    "jawiktionary.jsonl.gz",
    "https://kaikki.org/jawiktionary/raw-wiktextract-data.jsonl.gz",
  ],
  zh: [
    "zhwiktionary.jsonl.gz",
    "https://kaikki.org/zhwiktionary/raw-wiktextract-data.jsonl.gz",
  ],
  "en-ko": [
    "en-Korean.jsonl.gz",
    "https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl",
  ],
  "en-es": [
    "en-Spanish.jsonl.gz",
    "https://kaikki.org/dictionary/Spanish/kaikki.org-dictionary-Spanish.jsonl",
  ],
  "en-ja": [
    "en-Japanese.jsonl.gz",
    "https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl",
  ],
  "en-zh": [
    "en-Chinese.jsonl.gz",
    "https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl",
  ],
  "en-en": [
    "en-English.jsonl.gz",
    "https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl",
  ],
};
const language = (code) => (code === "cmn" ? "zh" : code);
const LATIN = /^\p{Script=Latin}+(?:['\-]\p{Script=Latin}+)*$/u;
const KANA = /^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u;
/** The key a word of `lang` is stored and looked up under, or null when it is not a single word. */
function headword(lang, raw) {
  if (typeof raw !== "string") return null;
  const word = raw.normalize("NFKC").trim().replace(/’/g, "'");
  if (!word) return null;
  if (lang === "en" || lang === "es")
    return LATIN.test(word) && word.length <= 40 ? word.toLowerCase() : null;
  if (lang === "ko")
    return /^[가-힣]+$/.test(word) && word.length <= 15 ? word : null;
  if (lang === "ja")
    return /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々]+$/u.test(
      word,
    ) && [...word].length <= 15
      ? word
      : null;
  if (lang === "zh")
    return /^\p{Script=Han}+$/u.test(word) && [...word].length <= 8
      ? word
      : null;
  return null;
}
const SCRIPT = {
  en: /\p{Script=Latin}/u,
  es: /\p{Script=Latin}/u,
  ko: /[가-힣]/,
  ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
  zh: /\p{Script=Han}/u,
};
const SKIP_POS = new Set([
  "romanization",
  "soft-redirect",
  "syllable",
  "suffix",
  "prefix",
  "affix",
  "infix",
  "interfix",
  "circumfix",
  "symbol",
  "punct",
  "combining_form",
  "root",
  "phrase",
  "proverb",
  "prep_phrase",
]);
const LABEL =
  /^(?:名[词詞]|动词|動詞|形容[词詞]|副[词詞]|代[词詞]|介[词詞]|连词|連詞|感[叹嘆][词詞]|数词|數詞|冠[词詞]|助[词詞]|及物|不及物)$/;
function clean(text) {
  let value = String(text)
    .replace(/<[^>]*>/g, "")
    .split(/\n+/)
    .map((line) => line.replace(/^[*#:;\s]+/, "").trim())
    .filter((line) => line && !LABEL.test(line))
    .join("; ")
    .replace(/\s*\(Classifier:[^)]*\)/g, "")
    .replace(/ *\u00b7 */g, ", ")
    .replace(/\s+/g, " ")
    .trim();
  if (value.length > 220) {
    const cut = value.slice(0, 220);
    const stop = Math.max(
      cut.lastIndexOf("; "),
      cut.lastIndexOf(". "),
      cut.lastIndexOf("。"),
      cut.lastIndexOf("；"),
    );
    value =
      (stop > 80
        ? cut.slice(0, stop)
        : cut.slice(
            0,
            cut.lastIndexOf(" ") > 120 ? cut.lastIndexOf(" ") : 220,
          )) + "…";
  }
  return value;
}
async function* lines(file) {
  const reader = createInterface({
    input: createReadStream(resolve(SOURCE, file)).pipe(createGunzip()),
    crlfDelay: Infinity,
  });
  for await (const line of reader) {
    if (!line) continue;
    try {
      yield JSON.parse(line);
    } catch {
      /* A truncated line is skipped. */
    }
  }
}
async function cached(name, build) {
  const path = resolve(CACHE, name + ".json.gz");
  if (!fresh)
    try {
      return JSON.parse(gunzipSync(await readFile(path)).toString("utf8"));
    } catch {
      /* Not extracted yet. */
    }
  console.log("extracting", name);
  const data = await build();
  await mkdir(CACHE, { recursive: true });
  await writeFile(path, gzipSync(JSON.stringify(data), { level: 4 }));
  return data;
}
/** One entry of `lang` whose meanings are written in `target`: [key, pos, title, glosses] plus the forms it redirects to. */
function entry(lang, target, item, forms) {
  const key = headword(lang, item.word);
  if (!key) return null;
  let pos = item.pos === "unknown" ? "" : (item.pos ?? "");
  if (!pos && target === "ko") {
    const category = (item.categories ?? []).map((c) => c.name ?? c).join(" ");
    pos = /형용사/.test(category)
      ? "adj"
      : /부사/.test(category)
        ? "adv"
        : /동사/.test(category)
          ? "verb"
          : /명사/.test(category)
            ? "noun"
            : "";
  }
  if (SKIP_POS.has(pos) || (pos === "character" && lang !== "zh")) return null;
  if (
    (lang === "en" || lang === "es") &&
    pos === "name" &&
    /^\p{Lu}/u.test(item.word)
  )
    return null;
  const glosses = [];
  for (const sense of item.senses ?? []) {
    const tags = sense.tags ?? [];
    if (tags.includes("no-gloss")) continue;
    const redirect = sense.form_of ?? sense.alt_of;
    if (
      redirect?.length ||
      tags.includes("form-of") ||
      tags.includes("alt-of")
    ) {
      for (const other of redirect ?? []) {
        const lemma = headword(lang, other.word);
        if (lemma && lemma !== key) forms?.push([key, lemma]);
      }
      continue;
    }
    const gloss = clean((sense.glosses ?? []).at(-1) ?? "");
    if (!gloss || !SCRIPT[target].test(gloss) || glosses.includes(gloss))
      continue;
    glosses.push(gloss);
    if (glosses.length === 6) break;
  }
  return glosses.length
    ? [key, pos, item.word === key ? 0 : item.word, glosses]
    : null;
}
const pinyinOf = (item) => {
  const sound = (item.sounds ?? []).find(
    (s) =>
      typeof s.zh_pron === "string" &&
      s.tags?.includes("Pinyin") &&
      s.tags?.includes("Mandarin"),
  );
  return sound ? sound.zh_pron.replace(/\s*\(.*$/, "").trim() : "";
};
const simplifiedOf = (item) =>
  (item.forms ?? [])
    .filter(
      (f) =>
        f.tags?.some((t) => /^Simplified[- ]Chinese$/.test(t)) &&
        typeof f.form === "string",
    )
    .map((f) => f.form);
const split = (word) =>
  String(word ?? "")
    .split(/\s*[\/,、，;；]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
/** A whole Wiktionary edition written in `target`: entries of the other four languages, and its own translation tables turned around. */
async function edition(target) {
  const direct = Object.fromEntries(LANGS.map((l) => [l, []]));
  const reverse = Object.fromEntries(LANGS.map((l) => [l, []]));
  const simplified = [],
    pinyin = [];
  for await (const item of lines(INPUTS[target][0])) {
    const lang = language(item.lang_code);
    if (!LANGS.includes(lang)) continue;
    if (lang !== target) {
      const found = entry(lang, target, item);
      if (found) direct[lang].push(found);
      continue;
    }
    const head = String(item.word ?? "").trim();
    if (!head || head.length > 30 || /\n/.test(head)) continue;
    if (target === "zh") {
      for (const form of simplifiedOf(item)) simplified.push([head, form]);
      const sound = pinyinOf(item);
      if (sound) pinyin.push([head, sound]);
    }
    if (SKIP_POS.has(item.pos) || item.pos === "character") continue;
    const tables = [
      ...(item.translations ?? []),
      ...(item.senses ?? []).flatMap((s) => s.translations ?? []),
    ];
    for (const table of tables) {
      const other = language(table.lang_code ?? table.code);
      if (!LANGS.includes(other) || other === target) continue;
      for (const part of split(table.word)) {
        const key = headword(other, part);
        if (key)
          reverse[other].push([
            key,
            head,
            item.pos === "unknown" ? "" : (item.pos ?? ""),
          ]);
      }
    }
  }
  return { direct, reverse, simplified, pinyin };
}
/** Entries of one language in the English edition, with what that language needs to resolve other spellings. */
async function english(lang) {
  const direct = [],
    forms = [],
    readings = [],
    simplified = [],
    pinyin = [],
    conjugated = [];
  for await (const item of lines(INPUTS["en-" + lang][0])) {
    if (language(item.lang_code) !== lang) continue;
    const found = entry(lang, "en", item, lang === "es" ? forms : undefined);
    if (found) direct.push(found);
    const key = headword(lang, item.word);
    if (!key) continue;
    if (lang === "ja") {
      // The headword with each kanji replaced by its reading, as the entry itself spells it out.
      const canonical = (item.forms ?? []).find(
        (form) => form.tags?.includes("canonical") && Array.isArray(form.ruby),
      );
      let kana = canonical?.form ?? "";
      let from = 0;
      for (const [base, reading] of canonical?.ruby ?? []) {
        const at = kana.indexOf(base, from);
        if (at < 0) {
          kana = "";
          break;
        }
        kana = kana.slice(0, at) + reading + kana.slice(at + base.length);
        from = at + reading.length;
      }
      kana = kana.replace(/[\s\u3000]/g, "");
      if (kana && kana !== key && KANA.test(kana))
        readings.push([key, kana, (item.senses ?? []).length]);
    } else if (lang === "zh") {
      for (const form of simplifiedOf(item)) simplified.push([key, form]);
      const sound = pinyinOf(item);
      if (sound) pinyin.push([key, sound]);
    } else if (lang === "ko" && (item.pos === "verb" || item.pos === "adj")) {
      for (const form of item.forms ?? [])
        if (
          form.tags?.some((t) => t === "infinitive" || t === "sequential") &&
          headword("ko", form.form)
        )
          conjugated.push([
            form.form,
            key,
            form.tags.includes("sequential") ? 1 : 0,
          ]);
    }
  }
  return { direct, forms, readings, simplified, pinyin, conjugated };
}
/** Translation tables of English words: [word, pos, sense, {es, ja, zh, ko}]. */
async function tables() {
  const out = [];
  for await (const item of lines(INPUTS["en-en"][0])) {
    if (item.lang_code !== "en") continue;
    if (
      !item.translations?.length &&
      !item.senses?.some((sense) => sense.translations?.length)
    )
      continue;
    const word = String(item.word ?? "").trim();
    if (!word || word.length > 40 || SKIP_POS.has(item.pos)) continue;
    const senses = new Map();
    const take = (table, label) => {
      const lang = language(table.lang_code ?? table.code);
      if (lang === "en" || !LANGS.includes(lang)) return;
      const sense = String(table.sense ?? label ?? "").trim();
      const group = senses.get(sense) ?? {};
      for (const part of split(table.word))
        if (part.length <= 40 && !(group[lang] ??= []).includes(part))
          group[lang].push(part);
      senses.set(sense, group);
    };
    // A table Wiktextract could place sits on its sense; the rest stay on the entry.
    for (const sense of item.senses ?? [])
      for (const table of sense.translations ?? [])
        take(table, (sense.glosses ?? []).at(-1));
    for (const table of item.translations ?? []) take(table);
    for (const [sense, group] of senses)
      if (Object.keys(group).length)
        out.push([word, item.pos ?? "", sense.slice(0, 160), group]);
  }
  return out;
}

const data = { edition: {}, english: {} };
for (const target of ["ko", "es", "ja", "zh"])
  data.edition[target] = await cached("edition-" + target, () =>
    edition(target),
  );
for (const lang of ["ko", "es", "ja", "zh"])
  data.english[lang] = await cached("english-" + lang, () => english(lang));
data.tables = await cached("english-tables", tables);

// Traditional to Simplified, character by character, learned from the word pairs Wiktionary lists.
const pairs = [...data.edition.zh.simplified, ...data.english.zh.simplified];
const votes = new Map();
for (const [traditional, simple] of pairs) {
  const a = [...traditional],
    b = [...simple];
  if (a.length !== b.length) continue;
  a.forEach((char, i) => {
    const tally = votes.get(char) ?? new Map();
    tally.set(b[i], (tally.get(b[i]) ?? 0) + 1);
    votes.set(char, tally);
  });
}
const simple = new Map();
for (const [char, tally] of votes) {
  const [best, count] = [...tally].sort((x, y) => y[1] - x[1])[0];
  const total = [...tally.values()].reduce((sum, n) => sum + n, 0);
  if (best !== char && count >= 2 && count / total >= 0.6)
    simple.set(char, best);
}
const simplify = (text) => {
  let out = "";
  for (const char of text) out += simple.get(char) ?? char;
  return out;
};
const pinyin = new Map();
for (const [word, sound] of [
  ...data.english.zh.pinyin,
  ...data.edition.zh.pinyin,
]) {
  const key = simplify(word);
  if (!pinyin.has(key)) pinyin.set(key, sound);
}
// A word written in kanji may be read in more than one way (本: もと, ほん): up to three are kept.
// The readings with the most senses come first: 今日 is きょう before こんにち.
const kanaSenses = new Map();
for (const [word, reading, senses] of data.english.ja.readings) {
  const counts = kanaSenses.get(word) ?? new Map();
  counts.set(reading, (counts.get(reading) ?? 0) + (senses || 1));
  kanaSenses.set(word, counts);
}
const kanaLists = new Map(
  [...kanaSenses].map(([word, counts]) => [
    word,
    [...counts]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([reading]) => reading),
  ]),
);
const kana = new Map(
  [...kanaLists].map(([word, list]) => [word, list.join(", ")]),
);

const NAMES = {
  en: "English",
  ko: "Korean",
  es: "Spanish",
  ja: "Japanese",
  zh: "Chinese",
};
const norm = (text) =>
  text
    .toLowerCase()
    .replace(/[\s.,;:!?。、，；！？]+$/u, "")
    .trim();
// A gloss that only names an inflected form or a minor place says nothing the reader came for.
const NOISE = {
  ja: /^["“「]?[\p{Script=Latin}\- ]+["”」]?\s*の[^。]{0,24}(?:形|複数|単数|人称|分詞|比較級|最上級|活用)[^。]*。?$/u,
  zh: /的(?:复数|过去式|过去分词|现在分词|第[一二三]人称|比较级|最高级|变位|阴性|阳性|单数|动名词)/,
  ko: /의\s*(?:복수|과거|현재\s*분사|과거\s*분사|[123]인칭|삼인칭|비교급|최상급|여성형|남성형)/,
  es: /^(?:Plural|Forma|Femenino|Participio|Gerundio|Primera|Segunda|Tercera|Pretérito|Comparativo|Superlativo)\b[^.]{0,40}\bdel?\b/i,
  en: /\((?:an? |the )?(?:town|village|township|residential community|subdistrict|county|district|community|area|hamlet|urban village|rural committee|neighbou?rhood|locality|suburb|city|prefecture-level city|county-level city|province|banner|island|river|mountain|street|road|station)[^)]*\)$/i,
};
const HANJA_NOTE = /^汉字或谚汉混合表记：[^（〈]*[（〈]([^）〉]+)[）〉]$/;
function assemble(source, target) {
  const entries = new Map(),
    seen = new Map();
  // Chinese headwords are kept in Simplified; every other spelling leads to that key.
  const spellings = new Map();
  const canon = (key) => {
    if (source !== "zh") return key;
    const plainKey = simplify(key);
    if (plainKey !== key) spellings.set(key, plainKey);
    return plainKey;
  };
  // Translation tables write foreign names with a dot between their parts. A name is joined
  // (katakana in Japanese, any in Chinese); anything else was a list.
  const undotted = (text) =>
    text.replace(/\s*\u00b7\s*/g, (dot, at) =>
      target === "zh" ||
      (target === "ja" &&
        /[\u30a0-\u30ff]/.test(text[at - 1] ?? "") &&
        /[\u30a0-\u30ff]/.test(text[at + dot.length] ?? ""))
        ? ""
        : ", ",
    );
  const finish = (gloss) =>
    undotted(
      target === "zh"
        ? simplify(gloss)
        : target === "ko" && (source === "en" || source === "es")
          ? withoutHanja(gloss)
          : gloss,
    );
  const add = (key, item) => {
    const list = entries.get(key) ?? [];
    if (list.length >= 8) return false;
    const gloss = finish(item.g).trim();
    const id = norm(gloss);
    if (!id) return false;
    const known = seen.get(key) ?? new Set();
    if (known.has(id)) return false;
    known.add(id);
    seen.set(key, known);
    const next = { g: gloss };
    for (const field of ["p", "t", "w", "e"])
      if (item[field]) next[field] = item[field];
    // The English hint is shown beside the meaning; the page title is kept exact for its link.
    if (next.e) next.e = next.e.replace(/\s*\u00b7\s*/g, ", ");
    list.push(next);
    entries.set(key, list);
    return true;
  };
  const direct =
    target === "en"
      ? data.english[source].direct
      : data.edition[target].direct[source];
  // The Chinese edition lists most Korean words only with their Hanja spelling: kept for words nothing else explains.
  const hanjaOnly = [];
  for (const [raw, pos, title, glosses] of direct) {
    const key = canon(raw);
    for (const g of glosses) {
      const note =
        source === "ko" && target === "zh"
          ? HANJA_NOTE.exec(simplify(g))
          : null;
      if (note) {
        if (/^[\p{Script=Han}\s]+$/u.test(note[1]))
          hanjaOnly.push([key, note[1].replace(/\s+/g, "")]);
        continue;
      }
      if (NOISE[target].test(target === "zh" ? simplify(g) : g)) continue;
      add(key, { g, p: pos, t: title || undefined });
    }
  }
  const directWords = entries.size;
  // English translation tables. For English words they give the meaning outright; for two other
  // languages, an English sense translated into both pairs their words.
  const offered = new Map();
  const offer = (key, item) =>
    (offered.get(key) ?? offered.set(key, []).get(key)).push(item);
  data.tables.forEach(([word, pos, sense, group], order) => {
    // A table also lists related languages under the same heading (Dungan in Cyrillic under Chinese).
    const to = (group[target] ?? []).filter((part) =>
      SCRIPT[target].test(part),
    );
    if (!to.length) return;
    const gloss = [...new Set(to.map(finish))].slice(0, 3).join(", ");
    if (source === "en") {
      const key = headword("en", word);
      if (key && !(pos === "name" && /^\p{Lu}/u.test(word)))
        offer(key, {
          g: gloss,
          p: pos,
          e: sense,
          w: "en",
          t: word === key ? undefined : word,
          rank: order,
        });
      return;
    }
    (group[source] ?? []).forEach((part, index) => {
      const key = headword(source, part);
      if (key)
        offer(canon(key), {
          g: gloss,
          p: pos,
          w: "en",
          t: word,
          rank:
            index * 1000 +
            Math.min(9, group[source].length) * 100 +
            Math.min(99, word.length * 4 + sense.length / 8),
        });
    });
  });
  const viaTables = () => {
    let count = 0;
    for (const [key, list] of offered) {
      const had = entries.has(key);
      for (const item of list.sort((a, b) => a.rank - b.rank)) add(key, item);
      if (!had && entries.has(key)) count++;
    }
    return count;
  };
  // Translation tables turned around: a source word listed under a target headword means that headword.
  const turned = new Map();
  const turn = (key, head, pos) => {
    const byPos = turned.get(key) ?? new Map();
    const heads = byPos.get(pos) ?? [];
    if (!heads.includes(head)) heads.push(head);
    byPos.set(pos, heads);
    turned.set(key, byPos);
  };
  if (target === "en") {
    for (const [word, pos, , group] of data.tables)
      for (const part of group[source] ?? []) {
        const key = headword(source, part);
        if (key) turn(canon(key), word, pos);
      }
  } else
    for (const [key, head, pos] of data.edition[target].reverse[source])
      turn(canon(key), head, pos);
  const viaTurned = (limit) => {
    let count = 0;
    for (const [key, byPos] of turned) {
      const had = entries.get(key)?.length ?? 0;
      if (had >= limit) continue;
      const known = [...(seen.get(key) ?? [])].join("\n");
      for (const [pos, heads] of byPos) {
        const unseen = heads
          .filter((head) => !known.includes(norm(finish(head))))
          .slice(0, 4);
        if (unseen.length)
          add(key, { g: unseen.join(", "), p: pos, t: unseen[0] });
      }
      if (!had && entries.has(key)) count++;
    }
    return count;
  };
  let viaEnglish = 0,
    turnedWords = 0;
  if (source === "en") {
    viaEnglish = viaTables();
    turnedWords = viaTurned(1);
  } else if (target === "en") turnedWords = viaTurned(1);
  else {
    turnedWords = viaTurned(3);
    viaEnglish = viaTables();
  }
  let hanjaWords = 0;
  for (const [key, spelling] of hanjaOnly)
    if (!entries.has(key) && add(key, { g: "汉字：" + spelling })) hanjaWords++;
  // Other spellings and inflected forms that lead to a headword.
  const forms = new Map();
  const lead = (form, lemma) => {
    if (form === lemma || !entries.has(lemma)) return;
    const list = forms.get(form) ?? [];
    if (!list.includes(lemma) && list.length < 4) list.push(lemma);
    forms.set(form, list);
  };
  const readings = new Map();
  if (source === "es") {
    for (const [form, lemma] of data.english.es.forms)
      if (entries.has(lemma) && !spanishCandidates(form).includes(lemma))
        lead(form, lemma);
  } else if (source === "ko") {
    for (const [form, lemma, sequential] of data.english.ko.conjugated) {
      const stem = lemma.slice(0, -1);
      const shown = sequential ? form.replace(/니$/, "") : form;
      if (shown && !shown.startsWith(stem)) lead(shown, lemma);
    }
  } else if (source === "ja") {
    const byReading = new Map();
    for (const key of entries.keys()) {
      if (!kana.has(key)) continue;
      readings.set(key, kana.get(key));
      // Each reading written in kana leads to the word.
      for (const reading of kanaLists.get(key))
        (
          byReading.get(reading) ?? byReading.set(reading, []).get(reading)
        ).push(key);
    }
    for (const [reading, keys] of byReading)
      for (const key of keys.sort(
        (a, b) => entries.get(b).length - entries.get(a).length,
      ))
        lead(reading, key);
  } else if (source === "zh") {
    for (const [spelling, key] of spellings) lead(spelling, key);
    for (const [traditional, form] of pairs) {
      const key = simplify(traditional);
      lead(traditional, key);
      if (headword("zh", form)) lead(form, key);
    }
    for (const key of entries.keys()) {
      const sound = pinyin.get(key);
      if (sound) readings.set(key, sound);
    }
  }
  const shards = Array.from({ length: PACK_SHARDS }, () => ({ e: {} }));
  let senses = 0;
  for (const key of [...entries.keys()].sort()) {
    shards[packShard(key)].e[key] = entries.get(key);
    senses += entries.get(key).length;
  }
  for (const form of [...forms.keys()].sort())
    (shards[packShard(form)].f ??= {})[form] = forms.get(form);
  for (const key of [...readings.keys()].sort())
    (shards[packShard(key)].r ??= {})[key] = readings.get(key);
  const pair = `${source}-${target}`;
  const editions = [...new Set([target, "en"])]
    .map((code) => `${code}.wiktionary.org`)
    .join(" and ");
  return {
    file: {
      format: PACK_FORMAT,
      pair,
      source,
      target,
      words: entries.size,
      senses,
      forms: forms.size,
      license: "CC BY-SA 4.0",
      attribution: `${NAMES[source]} words with ${NAMES[target]} meanings, adapted from Wiktionary contributors (${editions}) via Kaikki/Wiktextract. Each entry links to its page.`,
      shards,
    },
    stats: {
      words: entries.size,
      senses,
      forms: forms.size,
      direct: directWords,
      turned: turnedWords,
      viaEnglish,
      hanjaWords,
    },
    random: (count) => {
      const keys = [...entries.keys()];
      return Array.from(
        { length: count },
        (_, i) => keys[Math.floor((keys.length * (i + 0.37)) / count)],
      ).map(
        (key) =>
          key +
          " = " +
          entries
            .get(key)
            .map((item) => item.g)
            .join(" | "),
      );
    },
    sample: (word) => entries.get(word) ?? forms.get(word),
  };
}

await mkdir(OUTPUT, { recursive: true });
for (const name of await readdir(OUTPUT))
  if (/\.(?:bin|json\.gz)$/.test(name)) await rm(resolve(OUTPUT, name));
const index = { format: PACK_FORMAT, packs: {} };
const SAMPLES = {
  en: ["book", "running", "quickly"],
  ko: ["학교", "먹다", "도와", "예쁘다"],
  es: ["libro", "puedo", "hablar", "rápido"],
  ja: ["食べる", "たべる", "高い", "日本語"],
  zh: ["学习", "學習", "图书馆", "书"],
};
// Words a pack explains only by their Hanja spelling: said plainly in the README.
const spelledOnly = [];
for (const source of LANGS)
  for (const target of LANGS) {
    if (source === target || (source === "en" && target === "ko")) continue;
    const { file, stats, sample, random } = assemble(source, target);
    if (stats.hanjaWords)
      spelledOnly.push(
        `- In \`${file.pair}.bin\`, ${stats.hanjaWords.toLocaleString("en-US")} of the ${stats.words.toLocaleString("en-US")} words come from pages that give only the Hanja spelling of a Korean word. They are kept, with that spelling shown in place of a meaning, because nothing else explains them.`,
      );
    const json = Buffer.from(JSON.stringify(file));
    const packed = gzipSync(json, { level: 9 });
    // Not ".gz": some servers send such a file as gzip-encoded JSON, and the browser would
    // then hand over the unpacked text, which no longer matches the published checksum.
    const name = `${file.pair}.bin`;
    await writeFile(resolve(OUTPUT, name), packed);
    index.packs[file.pair] = {
      file: name,
      bytes: packed.length,
      raw: json.length,
      words: stats.words,
      senses: stats.senses,
      forms: stats.forms,
      sha256: createHash("sha256").update(packed).digest("hex"),
    };
    console.log(
      file.pair,
      JSON.stringify(stats),
      (packed.length / 1048576).toFixed(2) + " MB",
    );
    if (process.argv.includes("--samples"))
      for (const word of SAMPLES[source])
        console.log(
          "   ",
          word,
          JSON.stringify(sample(word) ?? null).slice(0, 260),
        );
    if (process.argv.includes("--random"))
      for (const line of random(5)) console.log("    ~", line.slice(0, 150));
  }
await writeFile(
  resolve(OUTPUT, "index.json"),
  JSON.stringify(index, null, 2) + "\n",
);
const hashes = [];
for (const [name, [file, url]] of Object.entries(INPUTS)) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(resolve(SOURCE, file)))
    hash.update(chunk);
  hashes.push(`| ${name} | ${url} | \`${hash.digest("hex")}\` |`);
}
await writeFile(
  resolve(OUTPUT, "README.md"),
  `# Glimpse language packs

One file per language pair: \`es-ko.bin\` is gzip-compressed JSON that holds Spanish words with Korean meanings. The extension downloads a pack only when the reader asks for it in Settings, checks it against the SHA-256 in \`index.json\`, and keeps it on the device. English to Korean is not here: it ships inside the extension.

## Source and license

Every meaning is adapted from Wiktionary, the free dictionary written by its contributors, through the machine-readable extracts that [Kaikki](https://kaikki.org/) publishes with [Wiktextract](https://github.com/tatuylonen/wiktextract). The text is available under the [Creative Commons Attribution-ShareAlike 4.0 License](https://creativecommons.org/licenses/by-sa/4.0/), and these packs are distributed under the same license.

Each entry names the Wiktionary page it came from: \`https://{edition}.wiktionary.org/wiki/{title}\`, where the edition is the language of the meanings unless the entry says otherwise, and the title is the headword unless the entry says otherwise. The contributor history of a page is at \`https://{edition}.wiktionary.org/w/index.php?title={title}&action=history\`. No endorsement by Wiktionary, Wikimedia, Kaikki or their contributors is implied.

## What was changed

- Kept single words of the five languages (English, Korean, Spanish, Japanese, Chinese) and up to eight meanings a word.
- A pack draws on three kinds of entries, in this order: entries for the word in the Wiktionary edition written in the language of the meanings; that edition's translation tables read the other way round; and English Wiktionary's translation tables, where one English sense translated into both languages pairs their words.
- Removed markup, glosses that only name an inflected form, and glosses over 220 characters were shortened.
- Chinese headwords are stored in Simplified characters, with Traditional spellings listed as other forms; Chinese meanings are converted to Simplified with a character table learned from the spellings Wiktionary lists.
- Korean meanings of English and Spanish words have Hanja spellings removed.
${spelledOnly.join("\n")}
- Spanish inflected forms that regular rules do not explain, Japanese kana readings and Korean irregular stems are listed so that a word in running text leads to its dictionary form.

The build script is \`scripts/build-packs.mjs\` in this repository.

## Inputs

| Input | URL | SHA-256 |
| --- | --- | --- |
${hashes.join("\n")}
`,
);
const total = Object.values(index.packs).reduce(
  (sum, pack) => sum + pack.bytes,
  0,
);
console.log(
  "packs",
  Object.keys(index.packs).length,
  "total",
  (total / 1048576).toFixed(1) + " MB",
  "simplified characters",
  simple.size,
);

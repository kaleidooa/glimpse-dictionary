import type { Definition, DefinitionSense } from "./definition-types";
import { t } from "./i18n";
import { candidates } from "./lang/candidates";
import {
  NATIVE_NAMES,
  pairId,
  unspaced,
  wordKey,
  type Lang,
  type Pair,
} from "./languages";
import type { PackEntry } from "./pack-format";
import { PackReader } from "./packs";

// Part-of-speech names in the language of the meanings.
const POS: Record<Lang, Record<string, string>> = {
  en: {
    noun: "noun",
    verb: "verb",
    adj: "adjective",
    adv: "adverb",
    prep: "preposition",
    pron: "pronoun",
    conj: "conjunction",
    det: "determiner",
    intj: "interjection",
    article: "article",
    num: "numeral",
    name: "proper noun",
    particle: "particle",
    classifier: "classifier",
    character: "character",
  },
  ko: {
    noun: "명사",
    verb: "동사",
    adj: "형용사",
    adv: "부사",
    prep: "전치사",
    pron: "대명사",
    conj: "접속사",
    det: "한정사",
    intj: "감탄사",
    article: "관사",
    num: "수사",
    name: "고유명사",
    particle: "조사",
    classifier: "분류사",
    character: "한자",
  },
  es: {
    noun: "sustantivo",
    verb: "verbo",
    adj: "adjetivo",
    adv: "adverbio",
    prep: "preposición",
    pron: "pronombre",
    conj: "conjunción",
    det: "determinante",
    intj: "interjección",
    article: "artículo",
    num: "numeral",
    name: "nombre propio",
    particle: "partícula",
    classifier: "clasificador",
    character: "carácter",
  },
  ja: {
    noun: "名詞",
    verb: "動詞",
    adj: "形容詞",
    adv: "副詞",
    prep: "前置詞",
    pron: "代名詞",
    conj: "接続詞",
    det: "限定詞",
    intj: "感動詞",
    article: "冠詞",
    num: "数詞",
    name: "固有名詞",
    particle: "助詞",
    classifier: "助数詞",
    character: "漢字",
  },
  zh: {
    noun: "名词",
    verb: "动词",
    adj: "形容词",
    adv: "副词",
    prep: "介词",
    pron: "代词",
    conj: "连词",
    det: "限定词",
    intj: "叹词",
    article: "冠词",
    num: "数词",
    name: "专有名词",
    particle: "助词",
    classifier: "量词",
    character: "汉字",
  },
};
type Match = { lemma: string; entries: PackEntry[]; reading?: string };
export type ScanMatch = { start: number; length: number };
const MAX_SCAN = 12;

/** Looks words up in a downloaded language pack. */
export class PackLexicon {
  constructor(private reader = new PackReader()) {}
  clear() {
    this.reader.clear();
  }
  /** Whether the pack for this pair is on the device. */
  async ready(pair: Pair) {
    return !!(await this.reader.meta(pairId(pair)));
  }
  private async matches(
    word: string,
    pair: Pair,
    limit: number,
  ): Promise<Match[]> {
    const id = pairId(pair);
    const found: Match[] = [];
    const take = async (lemma: string, pos?: string) => {
      if (found.length >= limit || found.some((m) => m.lemma === lemma)) return;
      const hit = await this.reader.get(id, lemma);
      const entries = hit?.entries?.filter(
        (entry) => !pos || !entry.p || entry.p === pos,
      );
      if (entries?.length)
        found.push({ lemma, entries, reading: hit?.reading });
    };
    // Korean: once a stem of two syllables or more explains the word (학교 in 학교에서),
    // its first syllable alone (학) is not offered as another reading.
    let long = false;
    for (const candidate of candidates(word, pair.source)) {
      if (found.length >= limit) break;
      if (long && candidate.span === 1) break;
      const hit = await this.reader.get(id, candidate.key);
      if (!hit) return [];
      if (hit.entries?.length) await take(candidate.key, candidate.pos);
      for (const lemma of hit.forms ?? []) await take(lemma);
      if (found.length && (candidate.span ?? 0) >= 2) long = true;
    }
    return found;
  }
  async lookup(word: string, pair: Pair): Promise<Definition | null> {
    const started = performance.now();
    let matches = await this.matches(word, pair, 3);
    // Unspaced text may hand over more than one word: fall back to its leading part.
    if (!matches.length && unspaced(pair.source)) {
      const chars = [...wordKey(word, pair.source)];
      for (
        let length = chars.length - 1;
        length >= 1 && !matches.length;
        length--
      )
        matches = await this.matches(chars.slice(0, length).join(""), pair, 3);
    }
    if (!matches.length) return null;
    const groups = new Map<string, DefinitionSense[]>();
    for (const match of matches)
      for (const entry of match.entries) {
        const group = `${match.lemma}:${entry.p ?? ""}`,
          list = groups.get(group) ?? [];
        if (!list.some((sense) => sense.meaning === entry.g))
          list.push({
            meaning: entry.g,
            partOfSpeech: POS[pair.target][entry.p ?? ""],
            headword: match.lemma,
          });
        groups.set(group, list);
      }
    const senses: DefinitionSense[] = [];
    for (let depth = 0; depth < 8; depth++)
      for (const list of groups.values())
        if (list[depth] && senses.length < 8) senses.push(list[depth]);
    const pages = new Map<string, string>();
    for (const match of matches)
      for (const entry of match.entries) {
        const title = entry.t ?? match.lemma;
        const url = `https://${entry.w ?? pair.target}.wiktionary.org/wiki/${encodeURIComponent(title)}`;
        if (pages.size < 4 && !pages.has(url)) pages.set(url, title);
      }
    const sourceLinks = [...pages].map(([url, label]) => ({ label, url }));
    const lemma = matches[0].lemma;
    return {
      word,
      lemma,
      lemmas: matches.map((match) => match.lemma),
      senses,
      meaning: senses.map((sense) => sense.meaning).join("; "),
      language: pair.target,
      source: t(
        "Wiktionary language pack, {0} to {1}, offline",
        "위키낱말사전 언어팩, {0} → {1}, 오프라인",
        NATIVE_NAMES[pair.source],
        NATIVE_NAMES[pair.target],
      ),
      sourceUrl: sourceLinks[0]?.url,
      sourceLinks,
      license: "CC BY-SA 4.0",
      phonetic: matches.find((match) => match.reading)?.reading,
      matchedBy: wordKey(word, pair.source) === lemma ? "exact" : "inflection",
      status: "found",
      elapsedMs: performance.now() - started,
    };
  }
  /**
   * In text without spaces, finds the longest dictionary word that covers the character at
   * `caret`, starting from one of `starts` (earliest first).
   */
  async scan(
    text: string,
    caret: number,
    starts: number[],
    pair: Pair,
    ends: number[] = [],
  ): Promise<ScanMatch | null> {
    if (!unspaced(pair.source)) return null;
    const spans: [number, number][] = [];
    for (const start of [...new Set(starts)].sort((a, b) => a - b)) {
      if (start < 0 || start > caret) continue;
      const limit = Math.min(MAX_SCAN, text.length - start);
      for (let length = limit; start + length > caret; length--)
        spans.push([start, length]);
    }
    // The stretches to try fall all over the pack: read those parts in one go.
    const keys = new Set<string>();
    for (const [start, length] of spans)
      for (const candidate of candidates(
        text.slice(start, start + length),
        pair.source,
      ))
        keys.add(candidate.key);
    await this.reader.warm(pairId(pair), keys);
    // The earliest start wins, and from it the longest word that reaches the pointer. A word that
    // ends where the browser sees a word end comes first: 图书馆 before 图书馆学 in 图书馆学习.
    const found = new Map<string, boolean>();
    const known = async (start: number, length: number) => {
      const key = `${start}:${length}`;
      if (!found.has(key))
        found.set(
          key,
          (await this.matches(text.slice(start, start + length), pair, 1))
            .length > 0,
        );
      return found.get(key)!;
    };
    const boundaries = new Set(ends);
    if (boundaries.size)
      for (const [start, length] of spans)
        if (boundaries.has(start + length) && (await known(start, length)))
          return { start, length };
    for (const [start, length] of spans)
      if (await known(start, length)) return { start, length };
    return null;
  }
}
export const packLexicon = new PackLexicon();

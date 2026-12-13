/**
 * A language pack is one downloadable dictionary: words of `source`, meanings in `target`.
 * This file has no imports so that the build script can load it as it is.
 */
export const PACK_FORMAT = 1;
export const PACK_SHARDS = 256;
export type PackEntry = {
  /** The meaning, in the target language. */
  g: string;
  /** Part of speech, as a Wiktextract key such as noun or verb. */
  p?: string;
  /** Wiktionary page this came from, when it is not the headword itself. */
  t?: string;
  /** Wiktionary edition of that page, when it is not the target language's. */
  w?: string;
  /** The English sense a translation was listed under. */
  e?: string;
};
export type PackShard = {
  /** Headword to its entries. */
  e: Record<string, PackEntry[]>;
  /** Another spelling or an inflected form, to the headwords it may stand for. */
  f?: Record<string, string[]>;
  /** Headword to its reading: kana for Japanese, pinyin for Chinese. */
  r?: Record<string, string>;
};
export type PackFile = {
  format: number;
  pair: string;
  source: string;
  target: string;
  words: number;
  senses: number;
  forms: number;
  license: string;
  attribution: string;
  shards: PackShard[];
};
/** Which shard holds a word: FNV-1a over UTF-16 code units. */
export function packShard(word: string, count: number = PACK_SHARDS): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < word.length; i++) {
    hash ^= word.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % count;
}

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { t as tr } from "./i18n";
import type { Definition, DefinitionSense } from "./definition-types";
import { dictionaryText } from "./definition-labels";
import { normalizeWord, validWord } from "./morphology";
import { isLang, type Lang } from "./languages";
import { withoutHanja } from "./hanja";

export const VOCABULARY_KEY = "glimpse.vocabulary.v1";
export const REVIEW_CHANNEL = "glimpse.wordbook.changed";
export type SavedWord = {
  word: string;
  lemma?: string;
  meaning: string;
  language: Lang;
  senses: DefinitionSense[];
  source: string;
  license?: string;
  sourceLinks: { label: string; url: string }[];
  savedAt: number;
  known: boolean;
  unresolved?: true;
};
const clean = (value: unknown, max: number) =>
  typeof value === "string" ? dictionaryText(value).trim().slice(0, max) : "";
export const isDictionarySource = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length <= 500 &&
  /^https:\/\/((en|ko|es|ja|zh)\.wiktionary\.org|stardict\.uber\.space|github\.com|dictionaryapi\.dev)\//.test(
    value,
  );
function parseEntry(value: unknown): SavedWord {
  if (!value || typeof value !== "object")
    throw new Error(
      tr("Invalid wordbook file.", "올바른 단어장 파일이 아닙니다."),
    );
  const data = value as Record<string, unknown>;
  if (
    !validWord(data.word) ||
    !isLang(data.language) ||
    (!clean(data.meaning, 1800) && data.unresolved !== true) ||
    !Number.isSafeInteger(data.savedAt) ||
    Number(data.savedAt) < 0 ||
    Number(data.savedAt) > 1e13
  )
    throw new Error(
      tr(
        "The wordbook contains an invalid entry.",
        "단어장에 올바르지 않은 항목이 있습니다.",
      ),
    );
  // Meanings saved before the dictionary dropped Hanja, or restored from an older backup, may still carry it.
  const gloss = (text: unknown, max: number) =>
    data.language === "ko" ? withoutHanja(clean(text, max)) : clean(text, max);
  const senses: DefinitionSense[] = Array.isArray(data.senses)
    ? data.senses.slice(0, 3).flatMap((s) =>
        s && typeof s === "object" && clean(s.meaning, 600)
          ? [
              {
                meaning: gloss(s.meaning, 600),
                partOfSpeech: clean(s.partOfSpeech, 40) || undefined,
                headword: validWord(s.headword)
                  ? normalizeWord(s.headword)
                  : undefined,
              },
            ]
          : [],
      )
    : [];
  const sourceLinks = Array.isArray(data.sourceLinks)
    ? data.sourceLinks.slice(0, 8).flatMap((link) =>
        link && isDictionarySource(link.url)
          ? [
              {
                label: clean(link.label, 80) || tr("Source", "출처"),
                url: link.url,
              },
            ]
          : [],
      )
    : [];
  return {
    ...(data.unresolved === true ? { unresolved: true as const } : {}),
    word: normalizeWord(data.word),
    lemma: validWord(data.lemma) ? normalizeWord(data.lemma) : undefined,
    meaning: gloss(data.meaning, 1800),
    language: data.language as Lang,
    senses,
    source: clean(data.source, 120),
    license: clean(data.license, 80) || undefined,
    sourceLinks,
    savedAt: Number(data.savedAt),
    known: data.known === true,
  };
}
export function parseVocabularyBackup(text: string): SavedWord[] {
  let data;
  try {
    data = JSON.parse(text.replace(/^\ufeff/, ""));
  } catch {
    throw new Error(
      tr("Could not read the JSON file.", "JSON 파일을 읽지 못했습니다."),
    );
  }
  if (
    data?.format !== "glimpse-vocabulary" ||
    data.version !== 1 ||
    !Array.isArray(data.entries)
  )
    throw new Error(
      tr(
        "This is not a Glimpse wordbook backup.",
        "Glimpse 단어장 JSON 백업이 아닙니다.",
      ),
    );
  return data.entries.map(parseEntry);
}
export function vocabularyJSON(entries: SavedWord[]) {
  return JSON.stringify(
    {
      format: "glimpse-vocabulary",
      version: 1,
      exportedAt: new Date().toISOString(),
      entries,
    },
    null,
    2,
  );
}
export function vocabularyCSV(entries: SavedWord[]) {
  const cell = (value: unknown) => {
    const text = String(value ?? "");
    return (
      '"' +
      (/^[\s]*[=+@\-\t\r]/.test(text) ? "'" + text : text).replace(/"/g, '""') +
      '"'
    );
  };
  const rows = [
    [
      "word",
      "lemma",
      "meaning",
      "source",
      "license",
      "source_urls",
      "saved_at",
      "known",
    ],
    ...entries.map((e) => [
      e.word,
      e.lemma,
      e.meaning,
      e.source,
      e.license,
      e.sourceLinks.map((s) => s.url).join(" "),
      new Date(e.savedAt).toISOString(),
      e.known,
    ]),
  ];
  return "\ufeff" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
}

type ReviewWord = SavedWord & { requestId?: string; generated?: boolean };
interface ReviewDB extends DBSchema {
  words: { key: string; value: ReviewWord };
  meta: { key: string; value: boolean };
}
export class VocabularyStore {
  private connection?: Promise<IDBPDatabase<ReviewDB>>;
  constructor(
    private readLegacy: () => Promise<unknown>,
    private clearLegacy: () => Promise<void>,
    private name = "glimpse-review",
  ) {}
  private db() {
    return (this.connection ??= this.open().catch((error) => {
      this.connection = undefined;
      throw error;
    }));
  }
  private async open() {
    const db = await openDB<ReviewDB>(this.name, 1, {
      upgrade(db) {
        db.createObjectStore("words", { keyPath: "word" });
        db.createObjectStore("meta");
      },
    });
    try {
      if (!(await db.get("meta", "migrated"))) {
        const legacy = await this.readLegacy();
        let entries: SavedWord[] = [];
        if (legacy != null) {
          const raw = legacy as { version: number; entries: unknown[] };
          if (raw.version !== 1 || !Array.isArray(raw.entries))
            throw new Error(
              tr(
                "Could not read the existing wordbook.",
                "기존 단어장을 읽을 수 없습니다.",
              ),
            );
          entries = raw.entries.map(parseEntry);
        }
        const tx = db.transaction(["meta", "words"], "readwrite");
        if (!(await tx.objectStore("meta").get("migrated"))) {
          for (const entry of entries) await tx.objectStore("words").put(entry);
          await tx.objectStore("meta").put(true, "migrated");
        }
        await tx.done;
        if (legacy != null) await this.clearLegacy();
      }
      // Reading cleans each entry as well, so a failed rewrite only waits for the next start.
      await this.removeHanja(db).catch(() => {});
      return db;
    } catch (error) {
      db.close();
      throw error;
    }
  }
  /** Rewrites, once, the Korean meanings that were saved while the dictionary still carried Hanja. */
  private async removeHanja(db: IDBPDatabase<ReviewDB>) {
    if (await db.get("meta", "hanjaRemoved")) return;
    const tx = db.transaction(["meta", "words"], "readwrite");
    for (const entry of await tx.objectStore("words").getAll()) {
      // Entries written by earlier versions are not all the same shape.
      if (entry.language !== "ko" || typeof entry.meaning !== "string")
        continue;
      const meaning = withoutHanja(entry.meaning);
      const old = Array.isArray(entry.senses) ? entry.senses : [];
      const senses = old.map((sense) =>
        typeof sense?.meaning === "string"
          ? { ...sense, meaning: withoutHanja(sense.meaning) }
          : sense,
      );
      if (
        meaning !== entry.meaning ||
        senses.some((sense, i) => sense?.meaning !== old[i]?.meaning)
      )
        await tx
          .objectStore("words")
          .put({ ...entry, meaning, ...(old.length ? { senses } : {}) });
    }
    await tx.objectStore("meta").put(true, "hanjaRemoved");
    await tx.done;
  }
  private notify() {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(REVIEW_CHANNEL);
    channel.postMessage("changed");
    channel.close();
  }
  async list() {
    return (await (await this.db()).getAll("words"))
      .map(parseEntry)
      .sort((a, b) => b.savedAt - a.savedAt);
  }
  async begin(word: string, requestId: string) {
    if (!validWord(word)) throw new Error("Invalid word");
    const key = normalizeWord(word);
    const tx = (await this.db()).transaction("words", "readwrite");
    const old = await tx.store.get(key);
    await tx.store.put({
      ...(old ?? {
        word: key,
        meaning: "",
        language: "ko",
        source: "",
        sourceLinks: [],
        senses: [],
        known: false,
        unresolved: true,
      }),
      savedAt: Date.now(),
      requestId,
      generated: false,
    });
    await tx.done;
    this.notify();
  }
  async finish(definition: Definition, requestId: string) {
    if (definition.status !== "found") return;
    const tx = (await this.db()).transaction("words", "readwrite");
    const old = await tx.store.get(normalizeWord(definition.word));
    if (old?.requestId !== requestId) return;
    const senses = definition.senses?.length
      ? definition.senses.slice(0, 3)
      : [
          {
            meaning: definition.meaning,
            partOfSpeech: definition.partOfSpeech,
          },
        ];
    const cleanEntry = parseEntry({
      ...definition,
      senses,
      meaning: senses.map((s) => s.meaning).join("; "),
      savedAt: old.savedAt,
      known: old.known,
      sourceLinks:
        definition.sourceLinks ??
        (definition.sourceUrl
          ? [{ label: tr("Source", "출처"), url: definition.sourceUrl }]
          : []),
    });
    await tx.store.put({
      ...cleanEntry,
      requestId,
      generated: definition.generated === true,
    });
    await tx.done;
    this.notify();
  }
  async translate(
    word: string,
    requestId: string,
    original: string,
    meaning: string,
  ) {
    if (
      typeof meaning !== "string" ||
      meaning.length > 1200 ||
      !/[가-힣]/.test(meaning)
    )
      return;
    const tx = (await this.db()).transaction("words", "readwrite");
    const old = await tx.store.get(normalizeWord(word));
    if (
      old?.requestId !== requestId ||
      !old.generated ||
      old.language !== "en" ||
      old.meaning !== original
    )
      return;
    await tx.store.put({
      ...old,
      language: "ko",
      meaning,
      senses: [{ meaning, partOfSpeech: old.senses?.[0]?.partOfSpeech }],
      source: tr(
        "Chrome AI, generated, machine translated",
        "Chrome AI, 생성된 뜻, 기계 번역",
      ),
    });
    await tx.done;
    this.notify();
  }
  async remove(word: string) {
    await (await this.db()).delete("words", normalizeWord(word));
    this.notify();
  }
  async mark(word: string, known: boolean) {
    const tx = (await this.db()).transaction("words", "readwrite");
    const entry = await tx.store.get(normalizeWord(word));
    if (entry) await tx.store.put({ ...entry, known });
    await tx.done;
    this.notify();
  }
  async import(text: string) {
    const entries = parseVocabularyBackup(text);
    const tx = (await this.db()).transaction("words", "readwrite");
    let added = 0;
    for (const entry of entries) {
      if (await tx.store.getKey(entry.word)) continue;
      await tx.store.add(entry);
      added++;
    }
    await tx.done;
    this.notify();
    return { added };
  }
}

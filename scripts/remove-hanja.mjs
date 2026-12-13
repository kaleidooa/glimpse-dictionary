// Removes Hanja from the Korean glosses in public/dictionary, in place.
// Run it after import-dictionary.mjs and import-stardict.py; running it again changes nothing.
//   node scripts/remove-hanja.mjs          rewrite the data and manifest.json
//   node scripts/remove-hanja.mjs --list   also print every gloss that changes
// The rule itself is src/lib/hanja.ts, which the app also applies to wordbook entries saved earlier.
import { readFile, writeFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { withoutHanja } from "../src/lib/hanja.ts";

const root = resolve("public/dictionary");
const list = process.argv.includes("--list");
const hanja = /[㐀-䶿一-鿿豈-﫿]/;
const note =
  "Hanja removed from Korean glosses: a Hanja spelling beside a Korean word is dropped and a usage label written in Hanja is spelled out in Korean.";

const manifestPath = resolve(root, "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const unique = new Set();
const summary = {};
for (const source of ["wiktionary", "kengdic", "bilingual", "quick"]) {
  let rewritten = 0,
    dropped = 0,
    words = 0,
    senses = 0,
    bytes = 0;
  for (const file of (await readdir(resolve(root, source))).sort()) {
    if (!/^[a-z]\.json$/.test(file)) continue;
    const path = resolve(root, source, file);
    const before = await readFile(path, "utf8");
    const shard = JSON.parse(before);
    for (const [word, entries] of Object.entries(shard)) {
      const kept = [];
      for (const entry of entries) {
        const gloss = withoutHanja(entry.gloss);
        if (gloss !== entry.gloss) {
          rewritten++;
          if (list)
            console.log(`${source} ${word}: ${entry.gloss}  =>  ${gloss}`);
        }
        const next = JSON.stringify({ ...entry, gloss });
        // The importers keep only glosses with Korean in them and no repeated sense; keep that true.
        if (!/[가-힣]/.test(gloss) || kept.includes(next)) dropped++;
        else kept.push(next);
      }
      if (kept.length) shard[word] = kept.map((entry) => JSON.parse(entry));
      else delete shard[word];
    }
    const after = JSON.stringify(shard);
    if (after !== before) await writeFile(path, after);
    for (const [word, entries] of Object.entries(shard)) {
      unique.add(word);
      words++;
      senses += entries.length;
      const left = entries.find((entry) => hanja.test(entry.gloss));
      if (left)
        throw new Error(`Hanja left in ${source} ${word}: ${left.gloss}`);
    }
    bytes += Buffer.byteLength(after);
  }
  manifest.counts[source] = { words, senses };
  manifest.bytes[source] = bytes;
  summary[source] = { rewritten, dropped, words, senses };
}
manifest.uniqueWords = unique.size;
if (!manifest.changes.includes(note)) manifest.changes += " " + note;
const text = JSON.stringify(manifest, null, 2) + "\n";
if (text !== (await readFile(manifestPath, "utf8")))
  await writeFile(manifestPath, text);
console.table(summary);
console.log("unique words:", unique.size);

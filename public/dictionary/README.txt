Glimpse English-to-Korean dictionary data

wiktionary/*.json: Adapted from the Korean Wiktionary contributors via Kaikki/Wiktextract, CC BY-SA 4.0.
Entry attribution: https://ko.wiktionary.org/wiki/{entry.title}
Contributor history: https://ko.wiktionary.org/w/index.php?title={entry.title}&action=history
Extraction: https://kaikki.org/kowiktionary/%EC%98%81%EC%96%B4/index.html
License: https://creativecommons.org/licenses/by-sa/4.0/
No endorsement by Wiktionary, Wikimedia, Kaikki or their contributors is implied.

kengdic/*.json: Derived from Kengdic by Joe Speigle and contributors, with maintenance by Nate Garfield and the community.
https://github.com/garfieldnate/kengdic
The upstream offers MPL 2.0 or LGPL 2.0+; this distribution uses MPL 2.0.
License: https://www.mozilla.org/MPL/2.0/
These JSON files are the source form of the modified data, supplied under MPL 2.0.
Upstream identifiers are retained in the id fields. The transformation source is included in import-dictionary.mjs.
The original TSV can be retrieved from the upstream URL. Source hashes are recorded in manifest.json.

The data collections are distributed as separate files, not relicensed as one database.
Changes: restriction to English single-word headwords, Korean gloss checks, normalization, deduplication, and indexing.
No generated translations or the third-party open-english-korean-dict aggregate are imported.
Changed 2026-12-13 in wiktionary, bilingual and quick: Hanja removed from the Korean glosses. A Hanja spelling printed beside a Korean word is dropped, and a usage label written in Hanja is spelled out in Korean (英 as 영국, 美 as 미국, 詩語 as 시어). 899 glosses changed; no entry was added or removed.
The cleanup is scripts/remove-hanja.mjs with src/lib/hanja.ts in https://github.com/kaleidooa/glimpse-dictionary

WordNet 3.0 exception lists: Copyright Princeton University. See WORDNET-LICENSE.txt.
The bundled application code uses 5,635 inflected spellings transformed from the WordNet exception files.
Original Glimpse editorial entries are separate from both public databases and are not Wiktionary or Kengdic material.
Full license texts are included as CC-BY-SA-4.0.txt, MPL-2.0.txt and WORDNET-LICENSE.txt.

bilingual/*.json: English Wiktionary contributors via Kaikki/Wiktextract and Daniel Gregorini's KOReader Dicts en-ko distribution (CC BY-SA 4.0). See KOREADER-ATTRIBUTION.txt and WORDNET-LICENSE.txt.
https://github.com/DanielGregorini/koreader-dicts
Entry attribution and contributor history: https://en.wiktionary.org/wiki/{headword}
Changes: parsed the StarDict sense markup into paired English glosses and Korean translations for single words; excluded entries without Korean.

quick/*.json: quick_english-korean 2.4.2 from the StarDict Korean catalogue.
https://stardict.uber.space/ko/index.html
The catalogue lists GPL and links to GPL 3.0; the license text is supplied in GPL-3.0.txt.
Changes: extracted single-word Korean entries, stripped StarDict markup, and indexed by initial letter.
The editable JSON and import-stardict.py are distributed with the extension. manifest.json records the archive URLs and SHA-256 digests.

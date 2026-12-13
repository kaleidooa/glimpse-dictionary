# Third-party notices

The PDF reader bundles Mozilla PDF.js under Apache-2.0. Its fonts, color profiles, character maps and image decoders ship with their license notices. IndexedDB access uses idb under the ISC license.

The MIT license in this repository applies to original Glimpse code, not to the following data or dependencies. Bundled releases also contain complete notices and license texts.

| Material | Attribution and license | Included notice |
|---|---|---|
| Korean Wiktionary extracts | Korean Wiktionary contributors, via Kaikki/Wiktextract. Adapted data: CC BY-SA 4.0 | [Data provenance](public/dictionary/README.txt), [license](public/dictionary/CC-BY-SA-4.0.txt) |
| Kengdic extracts | Joe Speigle and contributors; maintained by Nate Garfield and the community. MPL 2.0 selected from the upstream dual license | [Upstream notice](public/dictionary/KENGDIC-UPSTREAM-README.md), [license](public/dictionary/MPL-2.0.txt) |
| Bilingual senses from KOReader Dicts | English Wiktionary contributors via Kaikki/Wiktextract and Daniel Gregorini's koreader-dicts, CC BY-SA 4.0. Includes Princeton WordNet material | [Attribution](public/dictionary/KOREADER-ATTRIBUTION.txt), [CC BY-SA](public/dictionary/CC-BY-SA-4.0.txt), [WordNet](public/dictionary/WORDNET-LICENSE.txt) |
| quick_english-korean | StarDict Korean catalogue, distributed under the GNU GPL | [Source and changes](public/dictionary/README.txt), [GPL](public/dictionary/GPL-3.0.txt) |
| Downloadable dictionaries (`packs/v1`), fetched on request and not part of the extension ZIP | Contributors to the English, Korean, Spanish, Japanese and Chinese Wiktionary, via Kaikki/Wiktextract. Adapted data: CC BY-SA 4.0. Each entry links to its Wiktionary page | [Sources, changes and input checksums](packs/v1/README.md) |
| WordNet 3.0 exception lists | Princeton University | [WordNet license](public/dictionary/WORDNET-LICENSE.txt) |
| React / React DOM / scheduler | Meta Platforms and contributors, MIT | Included in release THIRD-PARTY-NOTICES.txt |
| Lucide | Lucide contributors, ISC; Feather contributors, MIT | Included in release THIRD-PARTY-NOTICES.txt |
| MediaPipe Tasks Vision | Google, Apache 2.0 | [Included license](extension/licenses/mediapipe.txt) |

The transformed dictionary JSON is the editable source form and is distributed with its transformation script. Wiktionary and Kengdic data remain separate files. Entry links provide Wiktionary attribution and access to contributor history. Saved vocabulary exports retain source links and license labels.

The experimental face model is downloaded from Google's versioned MediaPipe model endpoint by `scripts/setup-assets.mjs`; it is not authored by Glimpse. See the [official model guide](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker). No endorsement by these projects or contributors is implied.

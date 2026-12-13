# Development notes

## Build and package

`npm ci` copies MediaPipe WASM and downloads the face model. Retry a failed download with `npm run assets`. Only the eye-tracking lab uses the model; the dictionary does not.

`npm run build` builds the web demo. `npm run build:extension` replaces the generated `dist-extension` directory. On Windows, `npm run package:extension` produces a ZIP and SHA-256 file in `release/`. On other systems with PowerShell 7, run `pwsh -File scripts/package-extension.ps1`.

The web demo and extension have separate storage. Site permissions work only in the installed extension. Reload both the extension and the page after changing a content script. HTTP/HTTPS access is required at installation. The worker dynamically registers the reader at `document_start`; automatic use defaults to on and respects an explicit off preference and Chrome's permission restrictions.

Alt+Q is the default shortcut. Chrome owns the installed binding; the popup, reader demo and settings read `commands.getAll()`. Settings refreshes it when the page regains focus. Shortcut changes go through `chrome://extensions/shortcuts`; the web demo uses Alt+Q locally.

## The bundled English-to-Korean dictionary

`extension/word-at-point.ts` finds the word under the pointer. Lookup runs in the extension worker through `src/lib/local-lexicon.ts`. A temporary overlay marks the word's text rectangles without wrapping page text or changing the browser selection. It closes with the popup on scroll; lookups wait for 180 ms of scroll stability and ignore late results after closing.

Text selection offers a small button after the drag ends, the same open-book icon for a word and a sentence, and the shortcut acts on the selection as well. A selected sentence is translated wherever the pointer has gone since; a selected single word gives way to the word under the pointer once the pointer has moved on to another word. The translation card opens only when the translation is ready, with no interim text. The one wait that is reported is a model download still under way after 700 ms. Every frame of a tab receives the shortcut, so only the focused frame uses its selection. Selected words use the same dictionary; sentences use Chrome's Translator API. Chrome starts a model download only from a user activation in the page. The button supplies one, but the extension shortcut reaches the page as a message, so a first use by shortcut shows a button that starts the download. Selection reads are bounded to 2,000 characters and exclude editable areas. Chrome 138+ on desktop supports the API, but insecure pages and frame permissions can prevent access. A model may download on first use. Translation instances are destroyed after use and canceled on close; there is no translation cache or automatic online fallback. The optional Google Translate link sends the selection in its URL only when clicked.

| Data                                  | Headwords | Senses | License      |
| ------------------------------------- | --------: | -----: | ------------ |
| Korean Wiktionary, via Kaikki         |    13,649 | 19,747 | CC BY-SA 4.0 |
| Kengdic                               |    45,771 | 73,535 | MPL 2.0      |
| English Wiktionary via KOReader Dicts |    18,128 | 22,348 | CC BY-SA 4.0 |
| StarDict quick_english-korean         |    67,831 | 71,119 | GPL 3.0      |

The union contains 75,196 headwords. To rebuild all four sources, run the base import and then `python scripts/import-stardict.py en-ko.zip stardict-quick_eng-kor-2.4.2.tar.bz2` with the archives identified in the manifest. Data files remain separate, with provenance in `public/dictionary/manifest.json` and [notices](../THIRD-PARTY-NOTICES.md). Import scripts live in `scripts/`. After any import, run `node scripts/remove-hanja.mjs`: it removes Hanja from the Korean glosses in place and updates the manifest, and a test fails while a gloss still contains Hanja. Original corrections belong in `src/lib/editorial.ts`.

Lookup loads alphabetic JSON shards on demand, shares concurrent reads and keeps at most 12 shards in memory. WordNet exceptions and spelling rules produce lemma candidates; round-trip checks distinguish `hoped → hope` from `hopped → hop`. Homographs such as `saw` can retain more than one interpretation. The UI shows up to eight senses before optional local disambiguation.

Missing words try enabled Chrome AI before the optional Free Dictionary API (2.5-second timeout, requiring the online setting and host permission). Chrome AI is off until explicitly prepared in Settings. Preparation starts the Prompt API and English-to-Korean Translator from the same visible button activation; first use can download large models. Lookup itself only creates models with `available` status and never starts a download.

The extension worker uses `LanguageModel` with English input/output and JSON-constrained, validated responses, a 15-second inference deadline, at most two concurrent requests, duplicate-request sharing, and a 64-entry memory-only success cache. Only for contextual lookup, the reader passes up to 600 characters of the containing sentence, with the target occurrence identified. When the dictionary lists English senses for the word, the model chooses a numbered sense with a bundled Korean translation. When none fits, or the dictionary lacks the word, a second prompt returns one wordbook line: a part of speech and a gloss of at most 120 characters (`maxLength` in the response schema, which Chrome enforces, also caps the free text of the choosing prompt). The gloss has to explain the target alone, not the words around it. `borrowed()` in `src/lib/chrome-ai.ts` lists the content words a gloss shares with the rest of the sentence, leaving out the target's own forms. If there are any, the word is asked for once more with those words ruled out, and the answer that borrows fewer is kept. The sentence stays in that second request: without it a word such as _bank_ beside _river_ would be explained as a place for money. A missing word therefore usually costs one model run, and two when the first gloss leans on its neighbours. Checked against the model on the development machine, none of 48 glosses for words outside the dictionary described the surrounding sentence, and one was flagged for sharing a word with it; the check is a word-overlap heuristic and does not catch a paraphrase. A listed word without English senses gives the model nothing to choose between, so it is shown at once without a model run. The popup shows a small ring while the model works and then an **AI** button; asking again sends the sense numbers and glosses already shown so the model leaves them out. Contextual requests bypass the word cache. The worker records each requested word in IndexedDB before lookup and updates its entry with the resulting sense. Request IDs prevent late results from replacing a newer lookup or restoring a deleted word. The reader/dashboard translates generated English meanings with the window-only Translator API when ready (8-second deadline), and `src/lib/gloss-form.ts` turns the translator's polite or imperative ending into the plain dictionary form; on-page results also offer an explicit translation/download button. Closing a reader result cancels translation. English survives unavailable/failed translation. Local translations update a matching worker-generated explanation without retaining page text. Generated explanations carry an AI label. When the model selects a dictionary sense, the popup updates the meaning in place. Unknown or invalid model output is not saved as a definition. Naver search links are click-only and never fetched by the extension. Chrome unloads the model after a short idle period, so the first model run after a pause also pays for loading it (about 8 to 10 seconds on the development machine, against about 2 to 3 seconds per run once loaded).

References: [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api), [extension-specific API contexts](https://github.com/GoogleChrome/modern-web-guidance/blob/main/skills/chrome-extensions/references/extensions/prompt-api.md), [Translator API](https://developer.chrome.com/docs/ai/translator-api). Prompt API support and actual Korean translation availability must be detected at runtime; Korean is not a supported Prompt API output language in the current documentation. Tests use native API doubles; model output quality and hardware/download behavior require live Chrome checks.

## Checks

```sh
npm run check:public
npm test
npm run build
npm run build:extension
npm run check:extension
npm run benchmark:dictionary
```

`check:public` reads the files Git tracks and fails on text that must not be published, so stage new files before running it. Tests cover dictionary files, downloadable dictionaries and the word finders for each language, inflections, text boundaries, scrolling, permission checks, Chrome AI prompts and answers, the popup and settings pages, wordbook storage and eye-lab calibration. The package check runs the actual built worker against packaged data using Chrome API doubles. It is not a live Chrome integration test. GitHub Actions runs the tests and packaging on Linux.

The benchmark checks every bundled headword and records Node file-lookup timings. Reports in `reports/` exclude Chrome IPC, rendering and OS cold-cache costs. The 398-word sample was used to fix missing entries, so it is not an independent accuracy benchmark. Dictionary completeness does not establish sense accuracy.

For installed-extension testing, open a regular webpage and use the first shortcut without opening the extension popup. Check the word marker before and after scrolling, turn automatic use off and back on, and try Chrome's site-access restrictions. Look up a word, reload, export a backup, delete the test word and restore it. Also check an unavailable online service. Automated browser checks have covered the localhost wordbook flow; installed-extension permission/shortcut integration and native file backup/restore remain manual checks.

## Eye lab

Open **Settings → Eye-tracking lab**. Mouse mode exercises the interface without a camera. For webcam trials, connect the camera and choose precise calibration (25 positions twice) or quick calibration (9 positions). Hold your head still and follow each point. Calibration ends with new validation positions that were not used for fitting.

Choose evaluation or additional training, then 50, 100 or 200 trials. Look at the underlined target, wait briefly and press Space. Scroll to sample different parts of the page. Mouse results are recorded separately and say nothing about webcam accuracy.

Additional training needs at least 30 stable trials across 15 screen regions. A held-out portion checks whether to apply the candidate model. After applying it, run a new evaluation; the model-selection score is not a final accuracy result. Recalibrate after changing zoom, viewport size, posture or camera position.

The lab stores features, coordinates, sentences, calibration and trial records locally. JSON contains the detailed records; CSV contains trial rows. Export before clearing records. Camera frames are neither recorded nor sent to a server. See [privacy](../PRIVACY.md).

For the localhost lab only, developers can put an `OPENAI_API_KEY` in `.env` to enable contextual definitions for missing words. This sends the word and sentence to OpenAI and may incur API charges. Do not use a `VITE_` prefix or publish the key. The server middleware is absent from static builds and extension packages.

## Languages and packs

A reader chooses two languages in Settings: the one they read and the one meanings are shown in (`glimpse.reading`, `glimpse.meaning` in `chrome.storage.local`; `src/lib/languages.ts`). English, Korean, Spanish, Japanese and Chinese combine freely. English to Korean is the bundled dictionary above and the default. Each of the other 19 directed pairs is a pack that is downloaded on request (the interface and the READMEs call it a dictionary), and sentence translation uses Chrome's Translator API for the same pair. Contextual meanings with Chrome AI and the online dictionary stay English to Korean. The interface language setting changes labels independently of these two languages.

A pack is one gzip-compressed JSON file, `packs/v1/<source>-<target>.bin` (not named `.gz`, which some servers would send as gzip-encoded JSON and so change the bytes the browser receives), listed with its size and SHA-256 in `packs/v1/index.json` (`src/lib/pack-format.ts`). `src/lib/packs.ts` downloads it from `raw.githubusercontent.com` without credentials or a referrer, verifies the checksum, and stores its 256 shards in IndexedDB (`glimpse-packs`); `PackReader` keeps up to one whole pack, 256 shards, in memory. `src/lib/pack-lexicon.ts` answers a lookup: the word as written, then its candidates from `src/lib/lang/` (English lemmas, Spanish endings, Korean particles and endings, Japanese inflection), then the forms a pack lists itself (irregular Spanish verbs, Korean irregular stems, Japanese kana readings, Traditional Chinese spellings). A pair without a pack answers `pack-missing` and points to Settings.

Japanese and Chinese have no spaces, and the browser's own word breaking splits inflected verbs. `word-at-point.ts` therefore sends up to 40 characters around the pointer to the worker (`GLIMPSE_SCAN`) with the places a word may start (the browser's pieces before the pointer: one for Chinese, up to three for Japanese, never across a particle) and the places the browser sees a word end. The worker returns the dictionary word that covers the pointed character: the earliest start wins, then a word that ends on one of those boundaries (图书馆 rather than 图书馆学 in 图书馆学习), then the longest. If nothing matches, the browser's own piece is looked up. The sentence around a word is collected only for English to Korean.

To rebuild the packs, download the Kaikki extracts named in `scripts/build-packs.mjs` (about 1.3 GB) into `.qa/packs-src/` and run `node --max-old-space-size=8192 scripts/build-packs.mjs`. It writes the packs, `index.json` and `packs/v1/README.md` with the input checksums. A pack draws on the Wiktionary edition written in the target language, that edition's translation tables read in reverse, and English Wiktionary's translation tables, through which two non-English languages are paired by a shared English sense. Pivoted pairs are the thinnest. `VITE_PACK_BASE` points a development build at another pack folder. A published pack must keep working for installed copies: change the format only under a new `packs/v2/` folder.

The interface defaults to English. UI strings use `t(english, korean)`; dictionary glosses and user content are not translated. The language preference stays on the device. Keep translations next to the corresponding English strings, and test both languages when changing a flow.

## Releasing

1. Set the same version in `package.json`, `package-lock.json` (two places, or run `npm install --package-lock-only`) and `extension/manifest.json`. The settings page reads it from `package.json`.
2. Run the checks above, commit and push to `main`, and wait for the **Verify and package** workflow to pass.
3. Tag the commit `v<version>` and push the tag. The workflow runs again for the tag and keeps `Glimpse-<version>.zip` as an artifact for 14 days.
4. Build the ZIP and its `.sha256` file with `npm run package:extension`, create the GitHub release for the tag and attach both. The READMEs send readers to the latest release, so the ZIP there is what people install.
5. If the names or descriptions in `extension/_locales/` changed, copy them into the store listing from `docs/webstore/listing.md`.

A pack in `packs/v1/` is fetched from `main` by installed copies, so a change there reaches readers as soon as it is pushed, without a release.

## Working with Claude Code and Codex

Open Claude Code in this checkout and enable the project’s `codex@openai-codex` plugin. Run `/codex:setup` to verify your Codex CLI and login. Use `/codex:review` in the Claude session for a second review of local changes before pushing. [Official plugin](https://github.com/openai/codex-plugin-cc)

# Glimpse

[한국어](docs/ko/README.md)

A Chrome extension for looking up English words in Korean. Point at a word and press **Alt+Q**. A faint highlight marks the word while its definition is open. You can save words for later.

The dictionary includes 51,109 headwords and works offline. Optional Chrome AI explains missing words on your device; an optional online English dictionary provides another fallback. The interface supports English (default) and Korean.

You can also select text and click the small icon: a **book** shows a word's definition; the **translation icon** translates an English sentence into Korean. Hover over the icon for its label. Sentence translation uses Chrome's on-device model on supported desktop pages. First use may download a model. Selections are limited to 2,000 characters and are not saved. If local translation is unavailable, an optional link sends the selection to Google Translate in a new tab when clicked.

## Install

1. Download the ZIP from [Releases](https://github.com/kaleidooa/glimpse-dictionary/releases) and unzip it.
2. Open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**.
3. Select the folder containing `manifest.json`.
4. Open an English webpage, move the pointer over a word, and press **Alt+Q**. Lookup is ready by default on regular websites.

Keep the extracted folder in place. After replacing it with an update, reload the extension and refresh your open webpages.

The popup and **Settings → Keyboard shortcut** show your current keys. Click **Change shortcut**, find Glimpse in Chrome, and enter your preferred combination. New installs default to Alt+Q; an existing installation may keep its earlier or custom shortcut. You can also open `chrome://extensions/shortcuts` directly.

This is a beta distributed through GitHub, not the Chrome Web Store. Chrome internal pages, PDF viewers, images, canvas text and editable fields are unsupported.

## Wordbook and settings

For missing words, open **Settings → Chrome AI for missing words → Prepare and enable Chrome AI** once. Chrome may download several GB of models. On supported desktop Chrome, Gemini Nano generates an English explanation; Chrome's Translator converts it to Korean where available. Otherwise the English explanation remains readable, with a Korean translation button on the page. AI results are labeled and may be inaccurate. Lookup order: bundled dictionary → enabled local AI → enabled online dictionary. Missing results also offer a Naver Dictionary link, which sends the word only when clicked. No API key is required; availability depends on Chrome, hardware, storage and page permissions.

Click **Save word** in a definition to add it to your local wordbook. Search saved words, mark familiar ones, export CSV, or back up and restore JSON. Nothing is saved just by looking up a word.

Settings lets you change the interface language, enable the online dictionary and turn off automatic use on all sites. You can then enable individual sites from the extension popup. Chrome's own site-access settings take precedence. Definitions from the bundled dictionary are in Korean regardless of interface language. Eye tracking is available in a separate experimental lab and requires calibration.

## Development

Requires Node.js 24.

```sh
npm ci
npm run dev
```

The demo runs at `http://127.0.0.1:5173`. To build the extension:

```sh
npm test
npm run build:extension
npm run check:extension
```

Load `dist-extension` in Chrome. See [development notes](docs/DEVELOPMENT.md) for packaging, benchmarks, the eye lab and test limits. Bug reports and pull requests are welcome; include reproduction steps and the checks you ran. For dictionary corrections, include a source we can legally redistribute.

## Privacy and license

No account or analytics. Saved words stay on your device. Online lookup is off by default. See [privacy](PRIVACY.md) and [security reporting](SECURITY.md).

Original code is [MIT](LICENSE). Dictionary data, dependencies and the face model have [separate licenses and attribution](THIRD-PARTY-NOTICES.md).

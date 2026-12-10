# Glimpse

Point at an English word and press <kbd>Alt</kbd> + <kbd>Q</kbd> to see its Korean meaning. The bundled dictionary covers **75,196 headwords** offline.

[한국어](docs/ko/README.md) | [Install](#install) | [Development](docs/DEVELOPMENT.md)

![The cursor moves to “curiosity”. Pressing Alt+Q highlights the word and opens its Korean definition, 호기심.](docs/images/word-lookup.gif)

## Install

Download Glimpse from GitHub while the Chrome Web Store release is in preparation.

1. Download the latest `Glimpse-<version>.zip` from [GitHub Releases](https://github.com/kaleidooa/glimpse-dictionary/releases) and unzip it into a folder you can keep.
2. In `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
3. Open an English webpage, point at a word and press <kbd>Alt</kbd> + <kbd>Q</kbd>. To change the shortcut, open `chrome://extensions/shortcuts`.

### Update an existing installation

1. Replace the files in the folder you originally loaded with the contents of the new ZIP. Keep `manifest.json` at the same path. If you loaded this repository’s `dist-extension` folder, rebuild it with `npm run build:extension`.
2. Open `chrome://extensions` and click **Reload** (↻) on the existing Glimpse card. Keeping the same installation preserves your wordbook and settings.
3. Refresh the English webpage you were reading and try <kbd>Alt</kbd> + <kbd>Q</kbd>. The Glimpse card shows the installed version.

## Which meaning fits?

| Sentence | Meaning of *bank* |
| --- | --- |
| We sat on the **bank** of the river. | 둑 (the edge of a river) |
| She borrowed money from the **bank**. | 은행 (a financial institution) |

On supported devices, turn on **Settings → Contextual meanings with Chrome AI → Prepare and enable Chrome AI**. The first setup can download several GB. Glimpse shows the dictionary entry immediately, then Gemini Nano reads the sentence on your device and picks a matching sense. If none fits, it can generate a short explanation, with Korean translation when available.

## PDFs and word review

On an online PDF, press **Alt+Q** to open it in the Glimpse reader. For a downloaded or private PDF, choose **Open PDF** in the extension and select the file. Point at selectable text and press **Alt+Q** to look up a word. The reader opens files up to 256 MiB. Image-only scans need a text layer from OCR first.

Open **My words** to review your lookups, newest first. Repeated words update the same entry and keep their learning status. Words with no definition yet also stay in the list.

<details>
<summary><strong>Build from source</strong> (Node.js 24)</summary>

```sh
npm ci
npm run build:extension
```

Load `dist-extension` in Chrome. Use `npm run dev` for the web demo or `npm test` to run the tests.

</details>

[Privacy](PRIVACY.md) | [Report a security issue](SECURITY.md) | [MIT license](LICENSE) | [Dictionary credits and licenses](THIRD-PARTY-NOTICES.md)

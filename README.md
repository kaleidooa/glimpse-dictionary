# Glimpse

Point at an English word and press <kbd>Alt</kbd> + <kbd>Q</kbd> to see its Korean meaning. The bundled dictionary covers **75,196 headwords** offline.

[한국어](docs/ko/README.md) · [Install](#install) · [Development](docs/DEVELOPMENT.md)

![The cursor moves to “curiosity”. Pressing Alt+Q highlights the word and opens its Korean definition, 호기심.](docs/images/word-lookup.gif)

## Install

1. For the current version of `main`, open the latest successful [GitHub Actions build](https://github.com/kaleidooa/glimpse-dictionary/actions/workflows/ci.yml?query=branch%3Amain+is%3Asuccess). Under **Artifacts**, download `glimpse-extension` and unpack the Glimpse ZIP inside. Tagged versions are available from [Releases](https://github.com/kaleidooa/glimpse-dictionary/releases).
2. In `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
3. Open an English webpage, point at a word and press <kbd>Alt</kbd> + <kbd>Q</kbd>. To change the shortcut, open `chrome://extensions/shortcuts`.

## Which meaning fits?

| Sentence | Meaning of *bank* |
| --- | --- |
| We sat on the **bank** of the river. | 둑 · the edge of a river |
| She borrowed money from the **bank**. | 은행 · a financial institution |

On supported devices, turn on **Settings → Contextual meanings with Chrome AI → Prepare and enable Chrome AI**. The first setup can download several GB. Glimpse shows the dictionary entry immediately, then Gemini Nano reads the sentence on your device and picks a matching sense. If none fits, it can generate a short explanation, with Korean translation when available.

**Translate a sentence** by selecting it and clicking the translation icon. **Save a word** from its popup to review it later, export CSV or back up your wordbook as JSON.

<details>
<summary><strong>Build from source</strong> · Node.js 24</summary>

```sh
npm ci
npm run build:extension
```

Load `dist-extension` in Chrome. Use `npm run dev` for the web demo or `npm test` to run the tests.

</details>

[Privacy](PRIVACY.md) · [Report a security issue](SECURITY.md) · [MIT license](LICENSE) · [Dictionary credits and licenses](THIRD-PARTY-NOTICES.md)

# Glimpse

Point at a word and press <kbd>Alt</kbd> + <kbd>Q</kbd>. Its meaning appears beside the word, right where you’re reading. Glimpse starts out reading English and explaining it in Korean, and you can [choose other languages](#choose-your-languages).

[한국어](docs/ko/README.md) | [Español](docs/es/README.md) | [日本語](docs/ja/README.md) | [中文](docs/zh/README.md) | [Install](#install) | [Development](docs/DEVELOPMENT.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/word-lookup.png">
  <img src="docs/images/word-lookup.gif" alt="The cursor moves to the word book in the sentence I read a book on the train. With Alt held down, pressing Q opens a Glimpse popup beside the word that shows the noun 책, 도서 (a book to read). The cursor then moves to book in Let’s book a room for tonight. The same keys show the verb 예약하다 (to reserve).">
</picture>

## One word, two meanings

> I read a **book** on the train. → **책** (a book to read)
>
> Let’s **book** a room for tonight. → **예약하다** (to reserve)

To see the meaning that fits each sentence, as shown here, turn on **contextual meanings**. Glimpse then uses Chrome AI on your device to choose it. This works for English explained in Korean.

<details>
<summary>Enable contextual meanings</summary>

On a supported device, open **Settings → Contextual meanings with Chrome AI → Prepare and enable Chrome AI**. The first setup may download several GB. When you look up a word, the dictionary entry appears first and updates when the contextual meaning is ready. While Chrome AI is working, a small ring turns beside **AI** in the popup. If the meaning does not fit, click **AI** there to ask again for a different reading. A word the dictionary lacks is explained in one line, a part of speech and a short meaning, and marked as AI-generated.

</details>

## Translate a sentence

Drag to select a sentence and press <kbd>Alt</kbd> + <kbd>Q</kbd>. Chrome translates it on your device into the language you chose for meanings, Korean unless you change it, and the translation appears beside the selection. While a sentence stays selected, the shortcut translates that sentence wherever the pointer is. Click elsewhere to clear the selection and go back to single words.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/sentence-translation.png">
  <img src="docs/images/sentence-translation.gif" alt="The cursor drags across the sentence The night train leaves at ten, so we still have time for dinner. and selects it. With Alt held down, pressing Q opens a Glimpse popup below the selection that shows the Korean translation 야간 열차는 10시에 출발하므로 아직 저녁을 먹을 시간이 있습니다.">
</picture>

The text you select is not sent to a server. This needs Chrome 138 or later on a desktop computer. The first translation may need a one-time model download: if the popup asks, press its button to start.

## Choose your languages

Open **Settings → Languages** and pick the language you read and the language you want meanings in. Any two of English, Korean, Spanish, Japanese and Chinese work together.

- English explained in Korean comes with Glimpse.
- For any other combination, press **Download** once. The dictionary for those two languages, 0.6 to 8.2 MB, is saved on your device, and words are looked up offline from then on.
- Selected sentences are translated between the same two languages.

A few things to know:

- The downloadable dictionaries are built from Wiktionary, so some combinations know fewer words and give plainer meanings than others.
- Japanese and Chinese words are shown with their reading, kana or pinyin. Chinese meanings use Simplified characters, and Traditional text is recognized too.
- Contextual meanings with Chrome AI and the optional online dictionary work for English explained in Korean only.
- Glimpse’s own menus and settings are in English or Korean.

## Install

Download Glimpse from GitHub while the Chrome Web Store release is in preparation.

1. Download the latest `Glimpse-<version>.zip` from [GitHub Releases](https://github.com/kaleidooa/glimpse-dictionary/releases) and unzip it into a folder you can keep.
2. In `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
3. Open a webpage in English, point at a word and press <kbd>Alt</kbd> + <kbd>Q</kbd>. To change the shortcut, open `chrome://extensions/shortcuts`. To read another language, [choose your languages](#choose-your-languages) first.

### Update an existing installation

1. Replace the files in the folder you originally loaded with the contents of the new ZIP. Keep `manifest.json` at the same path. If you loaded this repository’s `dist-extension` folder, rebuild it with `npm run build:extension`.
2. Open `chrome://extensions` and click **Reload** (↻) on the existing Glimpse card. Keeping the same installation preserves your wordbook and settings.
3. Refresh the webpage you were reading and try <kbd>Alt</kbd> + <kbd>Q</kbd>. The Glimpse card shows the installed version.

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

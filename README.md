# Glimpse

**An offline pop-up dictionary for Chrome.** Look up a word, keep reading.

Glimpse is a free, open-source Chrome extension for reading in another language. Point at a word and press <kbd>Alt</kbd> + <kbd>Q</kbd>: its meaning appears beside the word, right where you’re reading. No new tab, no copy and paste, no account.

[Install](#install) | [한국어](docs/ko/README.md) | [Español](docs/es/README.md) | [日本語](docs/ja/README.md) | [中文](docs/zh/README.md) | [Development](docs/DEVELOPMENT.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/word-lookup-en.png">
  <img src="docs/images/word-lookup-en.gif" alt="The cursor moves to the word capítulo in the Spanish sentence Leo un capítulo en el tren. With Alt held down, pressing Q opens a Glimpse popup beside the word that shows the noun chapter. The cursor then moves to perdió in Ana perdió la llave del hotel. The same keys show its base form, perder, and the verb to lose.">
</picture>

The demo reads Spanish and explains it in English, with that dictionary downloaded in Settings.

## Why Glimpse

- **You never leave the sentence.** The pointer is already on the word, so one shortcut is enough: no double-click, no selection, no search box. The meaning opens beside the word and closes with <kbd>Esc</kbd> or a scroll.
- **It works offline, on your device.** Words are looked up in a dictionary stored inside the extension, and selected sentences are translated by Chrome on your computer. Glimpse has no account, no ads, no analytics and no server of its own.
- **Five languages, twenty directions.** Read English, Korean, Spanish, Japanese or Chinese and get the meanings in any of the others.
- **It knows the word behind the word.** _took_ is explained as _take_, _perdió_ as _perder_. Japanese and Chinese words are found in text without spaces and shown with their reading.
- **Your word list builds itself.** Every word you look up is kept in **My words** on your device, ready to review, mark as familiar or export.
- **It reads PDFs too.** Open a PDF in the Glimpse reader and use the same shortcut.

## Any form of a word

> Leo un **capítulo** en el tren. → **chapter**
>
> Ana **perdió** la llave del hotel. → base form **perder**, **to lose**

Point at the word as it is written. Glimpse recognizes plurals, verb forms and other endings, shows the base form and explains that. If the word has more meanings, the popup shows the first and lists the others when you ask.

## Translate a sentence

Drag to select a sentence and press <kbd>Alt</kbd> + <kbd>Q</kbd>. Chrome translates it on your device into the language you chose for meanings, and the translation appears beside the selection. While a sentence stays selected, the shortcut translates that sentence wherever the pointer is. Click elsewhere to clear the selection and go back to single words.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/images/sentence-translation-en.png">
  <img src="docs/images/sentence-translation-en.gif" alt="The cursor drags across the Spanish sentence El tren nocturno sale a las diez, así que aún hay tiempo para cenar. and selects it. With Alt held down, pressing Q opens a Glimpse popup below the selection that shows the English translation The night train leaves at ten, so there is still time for dinner.">
</picture>

The text you select is not sent to a server. This needs Chrome 138 or later on a desktop computer. The first translation may need a one-time model download: if the popup asks, press its button to start.

## Choose your languages

Glimpse starts out reading English and explaining it in Korean. To change that, open **Settings → Languages** and pick the language you read and the language you want meanings in. Any two of English, Korean, Spanish, Japanese and Chinese work together. For the demo above, that is **I read** Español and **Meanings in** English.

- English explained in Korean comes with Glimpse.
- For any other combination, press **Download** once. The dictionary for those two languages, 0.6 to 8.2 MB, is saved on your device, and words are looked up offline from then on.
- Each direction is its own dictionary: Spanish explained in English and English explained in Spanish are two downloads.
- Selected sentences are translated between the same two languages.

A few things to know:

- The downloadable dictionaries are built from Wiktionary, so some combinations know fewer words and give plainer meanings than others.
- Korean explained in Chinese is the thinnest of them: most of its words show only their Hanja spelling, not a full meaning.
- Japanese and Chinese words are shown with their reading, kana or pinyin. Chinese meanings use Simplified characters, and Traditional text is recognized too.
- Contextual meanings with Chrome AI and the optional online dictionary work for English explained in Korean only.
- Glimpse’s own menus and settings are in English or Korean.

## Meanings that fit the sentence

For English explained in Korean, Glimpse can also choose the meaning that fits the sentence:

> I read a **book** on the train. → **책** (a book to read)
>
> Let’s **book** a room for tonight. → **예약하다** (to reserve)

Turn on **contextual meanings** and Glimpse uses Chrome AI on your device to choose it. The [Korean README](docs/ko/README.md) shows this in motion.

<details>
<summary>Enable contextual meanings</summary>

On a supported device, open **Settings** and, under **Contextual meanings with Chrome AI**, press **Prepare and enable Chrome AI**. The first setup may download several GB. When you look up a word, the dictionary entry appears first and updates when the contextual meaning is ready. While Chrome AI is working, a small ring turns beside **AI** in the popup. If the meaning does not fit, click **AI** there to ask again for a different meaning.

A word the dictionary lacks is explained in one line, a part of speech and a short meaning, and marked as AI-generated. The explanation is of that word alone: the sentence is read only to tell which meaning is meant, and an answer that describes the words around it is asked for again.

</details>

## Install

Glimpse is a Chrome extension: it runs inside Chrome on a desktop computer, version 120 or later (sentence translation needs 138 or later). Download it from GitHub while the Chrome Web Store release is in preparation.

1. Download the latest `Glimpse-<version>.zip` from [GitHub Releases](https://github.com/kaleidooa/glimpse-dictionary/releases) and unzip it into a folder you can keep.
2. In `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
3. Glimpse opens its **Getting started** page. A new install explains English in Korean, so first [choose your languages](#choose-your-languages) under **Settings → Languages** there. You can reach Settings later from the Glimpse icon in Chrome’s toolbar.
4. Open a webpage in the language you read, point at a word and press <kbd>Alt</kbd> + <kbd>Q</kbd>. To change the shortcut, open `chrome://extensions/shortcuts`.

### Update an existing installation

1. Replace the files in the folder you originally loaded with the contents of the new ZIP. Keep `manifest.json` at the same path. If you loaded this repository’s `dist-extension` folder, rebuild it with `npm run build:extension`.
2. Open `chrome://extensions` and click **Reload** (↻) on the existing Glimpse card. Keeping the same installation preserves your wordbook, settings and downloaded dictionaries.
3. Refresh the webpage you were reading and try <kbd>Alt</kbd> + <kbd>Q</kbd>. The Glimpse card shows the installed version.

## PDFs and word review

On an online PDF, press <kbd>Alt</kbd> + <kbd>Q</kbd> to open it in the Glimpse reader. For a downloaded or private PDF, choose **Open PDF** in the extension and select the file. Point at selectable text and press <kbd>Alt</kbd> + <kbd>Q</kbd> to look up a word. The reader opens files up to 256 MB. Image-only scans need a text layer from OCR first.

Open **My words** to review your lookups, newest first. Repeated words update the same entry and keep their learning status. Words with no definition yet also stay in the list.

## Experimental eye-tracking lab

**Settings → Eye-tracking lab** opens a beta page where you can try pointing at words with your gaze. For now it reads English text only. The webcam is used only after you press **Connect webcam**; frames are processed on your device and are not saved or sent. Details are in [Privacy](PRIVACY.md#experimental-eye-lab).

<details>
<summary><strong>Build from source</strong> (Node.js 24)</summary>

```sh
npm ci
npm run build:extension
```

Load `dist-extension` in Chrome. Use `npm run dev` for the web demo or `npm test` to run the tests.

</details>

[Privacy](PRIVACY.md) | [Report a security issue](SECURITY.md) | [MIT license](LICENSE) | [Dictionary credits and licenses](THIRD-PARTY-NOTICES.md)

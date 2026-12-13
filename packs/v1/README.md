# Glimpse language packs

One file per language pair: `es-ko.bin` is gzip-compressed JSON that holds Spanish words with Korean meanings. The extension downloads a pack only when the reader asks for it in Settings, checks it against the SHA-256 in `index.json`, and keeps it on the device. English to Korean is not here: it ships inside the extension.

## Source and license

Every meaning is adapted from Wiktionary, the free dictionary written by its contributors, through the machine-readable extracts that [Kaikki](https://kaikki.org/) publishes with [Wiktextract](https://github.com/tatuylonen/wiktextract). The text is available under the [Creative Commons Attribution-ShareAlike 4.0 License](https://creativecommons.org/licenses/by-sa/4.0/), and these packs are distributed under the same license.

Each entry names the Wiktionary page it came from: `https://{edition}.wiktionary.org/wiki/{title}`, where the edition is the language of the meanings unless the entry says otherwise, and the title is the headword unless the entry says otherwise. The contributor history of a page is at `https://{edition}.wiktionary.org/w/index.php?title={title}&action=history`. No endorsement by Wiktionary, Wikimedia, Kaikki or their contributors is implied.

## What was changed

- Kept single words of the five languages (English, Korean, Spanish, Japanese, Chinese) and up to eight meanings a word.
- A pack draws on three kinds of entries, in this order: entries for the word in the Wiktionary edition written in the language of the meanings; that edition's translation tables read the other way round; and English Wiktionary's translation tables, where one English sense translated into both languages pairs their words.
- Removed markup, glosses that only name an inflected form, and glosses over 220 characters were shortened.
- Chinese headwords are stored in Simplified characters, with Traditional spellings listed as other forms; Chinese meanings are converted to Simplified with a character table learned from the spellings Wiktionary lists.
- Korean meanings of English and Spanish words have Hanja spellings removed.
- In `ko-zh.bin`, 169,178 of the 202,287 words come from pages that give only the Hanja spelling of a Korean word. They are kept, with that spelling shown in place of a meaning, because nothing else explains them.
- Spanish inflected forms that regular rules do not explain, Japanese kana readings and Korean irregular stems are listed so that a word in running text leads to its dictionary form.

The build script is `scripts/build-packs.mjs` in this repository.

## Inputs

| Input | URL | SHA-256 |
| --- | --- | --- |
| ko | https://kaikki.org/kowiktionary/raw-wiktextract-data.jsonl.gz | `689f1eae23b133f34ce24715028ad9aaafd2b8726bc7c351aecf09b3aa123847` |
| es | https://kaikki.org/eswiktionary/raw-wiktextract-data.jsonl.gz | `b81575966cfcdca91f8c8cd8f7ee5ed76bfd27ae9f178096859ee25f30386951` |
| ja | https://kaikki.org/jawiktionary/raw-wiktextract-data.jsonl.gz | `5b178ebd70b5e99f675a4ae7dbdf0a14ef5d1c41a3b4e72575e0994b216944ca` |
| zh | https://kaikki.org/zhwiktionary/raw-wiktextract-data.jsonl.gz | `4b28161eb88a792ef58dde576203ccc1fc57422c89b02e162a574c49a5065dd7` |
| en-ko | https://kaikki.org/dictionary/Korean/kaikki.org-dictionary-Korean.jsonl | `2bf0aeac466458f2621e0ecfdd72b7b5b00a90c0e775443d55d369d6dab5ea83` |
| en-es | https://kaikki.org/dictionary/Spanish/kaikki.org-dictionary-Spanish.jsonl | `b25cd18584e510c516e4c9afac42a87e5acfd6bc1a13ea96a94057899521a427` |
| en-ja | https://kaikki.org/dictionary/Japanese/kaikki.org-dictionary-Japanese.jsonl | `1e0b1e48498e5af6665bad258c5b713b824ff6cc8f6b7d8d9e33c2ad89838158` |
| en-zh | https://kaikki.org/dictionary/Chinese/kaikki.org-dictionary-Chinese.jsonl | `9663c01322014cea417fbe4812cc073ca2d6a6998946edb244bf4f26853819c9` |
| en-en | https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl | `4d03b6cba283744756c57ff661c2c6cbfe34fcf8ff513a966576cf7d97e91a99` |

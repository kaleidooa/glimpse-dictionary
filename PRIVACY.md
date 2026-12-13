# Privacy

[한국어](docs/ko/PRIVACY.md) | [Español](docs/es/PRIVACY.md) | [日本語](docs/ja/PRIVACY.md) | [中文](docs/zh/PRIVACY.md)

Updated December 13, 2026.

Glimpse has no accounts, analytics, ads or backend service. The project is maintained at [kaleidooa/glimpse-dictionary](https://github.com/kaleidooa/glimpse-dictionary).

## Dictionary and wordbook

On an authorized page, Glimpse keeps the latest pointer position in memory. Pressing the shortcut or clicking the lookup action reads the word and nearby text. If text is selected, the shortcut reads the selection instead. Input fields and editable areas are excluded.

Looking up a word automatically adds it to the extension’s local IndexedDB wordbook, including words without a definition yet. It stores the word, its base form, available senses and attribution, latest lookup time and learning status. Repeated lookups update the same entry. Sentences, page addresses, PDF names and PDF contents are excluded.

You can delete words individually, export CSV or JSON, and import JSON locally. Importing adds only the words that are not in the list yet. Existing wordbooks migrate on first use. The demo has a separate database. Removing the extension removes its wordbook. Keep a downloaded JSON backup to restore it.

### Reading PDFs

A local file is read on your device. Opening an online PDF in the Glimpse reader requests that document from its source without cookies or a referrer. The source receives ordinary network information, including your IP address. Glimpse does not upload or retain a copy of the PDF.

## Languages and downloadable dictionaries

Out of the box, Glimpse reads English and explains it in Korean with a dictionary that is part of the extension. In Settings you can choose another pair among English, Korean, Spanish, Japanese and Chinese. The choice is stored on the device.

A dictionary for another pair is downloaded only when you press **Download** in Settings. Glimpse then makes two requests to this project’s public GitHub repository at `raw.githubusercontent.com`: one for the list of published dictionaries and one for the dictionary file. The second names the two languages. Neither carries cookies, a referrer, words or page content. GitHub receives ordinary network information, including your IP address, and handles it under its own policies. Glimpse checks the file against its published SHA-256 checksum and keeps it in the extension’s IndexedDB. From then on, words of that pair are looked up on the device. **Remove** deletes the dictionary, and removing the extension deletes all of them.

Japanese and Chinese are written without spaces between words. To find where the word under the pointer begins and ends, the page hands the extension up to 40 characters around the pointer. They are compared with the dictionary on the device and are not stored or sent anywhere. For every pair other than English explained in Korean, the sentence around a word is not used.

## Search and source links

Missing results include a search link: Naver Dictionary when English is explained in Korean, Wiktionary for other languages. Entries from a downloaded dictionary also link to the Wiktionary pages they come from. Only clicking a link sends the word in a URL to that site, along with normal website visit information; it can remain in browser history. Glimpse does not automatically open or fetch these links.

## Optional Chrome AI

Chrome AI is off by default and is used only when English is explained in Korean. **Prepare and enable Chrome AI** lets Chrome download the models. When enabled, a word lookup can use up to 600 characters from the containing sentence, the position of the word and public dictionary sense descriptions. Gemini Nano processes these on the device. Page addresses and sentences are never sent to an online dictionary or AI server. English explanations can be translated locally into Korean. The worker keeps up to 64 context-free explanations in memory. The wordbook updates when a contextual meaning or its local translation becomes available.

## Optional online lookup

Online lookup is off by default and applies only when English is explained in Korean. If enabled and Chrome permits access, missing English words are sent individually over HTTPS to `api.dictionaryapi.dev`. Glimpse omits sentences, page URLs, cookies and referrers. The provider can see your IP address and request time; its server handling is outside this project's control. See [Free Dictionary API](https://dictionaryapi.dev/).

The connection check sends the fixed word `serendipity`. Saving an online-only word may repeat its lookup. Turning the option off stops further online queries.

## Sentence translation

Pressing the shortcut with text selected, or clicking the book button that appears beside the selection, processes the selected text, up to 2,000 characters, with Chrome's on-device Translator API, between the two languages chosen in Settings. Chrome may download a language model on first use. Glimpse does not send that text to a translation server or save the selection or result. Closing the result cancels pending translation. Availability depends on the browser and the page's permissions.

If local translation fails, **Send to Google Translate** is an optional external link. Clicking it sends the selection to Google in a new tab. The text is included in the URL and may remain in browser history. Google also receives normal website visit information and handles the text under its own policies. Glimpse never opens this link automatically.

## Preferences and permissions

The interface language, the language you read and the language of the meanings, the Chrome AI and online lookup switches, and the list of allowed sites stay on the device. The default interface language is English.

The extension requests access to HTTP/HTTPS websites at installation. Automatic use is on by default, so each page is ready for the first shortcut or text selection. Page listeners keep the latest pointer position and temporarily hold the selection in memory. They do not scan the page or look up words automatically. `activeTab` and `scripting` also support activation from the extension popup.

Turning off automatic use on all sites stops active readers and clears the individual site list. You can then enable individual sites from the popup. Saved words and the online dictionary setting remain unchanged. This switch does not revoke Chrome's host permissions; manage those in Chrome's extension settings.

## Experimental eye lab

The camera starts only after you click **Connect webcam** and allow access. Frames are processed locally and are not saved or transmitted. Disconnecting the camera or closing the lab stops its tracks.

The lab stores eye and face feature values, gaze coordinates, timestamps, text and sentences, calibration, trial targets and results, viewport size and scroll state in its own localStorage. These appear in lab exports. **Clear experiment records** removes the local lab records and calibration. Ordinary webpages do not collect gaze data.

Only a separately run localhost lab with a developer-configured OpenAI key can send a missing word and its sentence to OpenAI. Provider terms and API charges apply. The Chrome extension does not make these requests.

## Links and contact

Source and GitHub links open only when clicked. Issues and comments on GitHub are public; private browsing content and exports are not needed to report a bug. Use [private reporting](SECURITY.md) for security issues.

User data is used only for the features described here, consistent with the Chrome Web Store User Data Policy's Limited Use requirements. It is not sold or used for advertising. Changes to data handling will be reflected in this document and the product.

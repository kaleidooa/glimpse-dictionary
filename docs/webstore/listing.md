# Chrome Web Store listing

## English

Point at an English word on a webpage and press Alt+Q to see its Korean meaning beside the word. Glimpse includes 75,196 headwords for offline reading. Open text PDFs in the Glimpse reader. Words you look up are automatically added to your local wordbook for review and export.

On supported devices, enable Chrome AI to choose the meaning that fits the sentence. Chrome may download several GB of models during setup. Select an English sentence and press Alt+Q, or click Translate, to use Chrome’s on-device English-to-Korean translator.

Glimpse requests website access so the first shortcut can use the current pointer position. You can limit automatic lookup to individual sites. An optional online English dictionary receives a single word when the offline dictionary has no entry. Opening an online PDF requests the document directly from its source. Opening a Naver Dictionary or Google Translate link sends the word or selected text to that site.

The experimental eye-tracking lab lets you test pointing at words with your gaze. Starting a webcam trial requires camera permission. Video frames are processed on your device. Calibration and gaze measurements stay in the lab’s local storage until you clear them or export a copy.

## 한국어

영어 웹페이지에서 단어에 커서를 두고 Alt+Q를 누르면 바로 옆에 한국어 뜻이 나타납니다. 영어 표제어 75,196개를 오프라인에서 조회할 수 있습니다. 텍스트 PDF도 Glimpse 리더에서 읽을 수 있습니다. 조회한 단어는 단어장에 자동으로 기록되어 복습하거나 파일로 내보낼 수 있습니다.

지원되는 기기에서는 Chrome AI를 켜면 문장을 읽고 문맥에 맞는 뜻을 골라 줍니다. 처음 준비할 때 수 GB의 모델을 내려받을 수 있습니다. 영어 문장을 선택한 뒤 Alt+Q나 번역 버튼을 누르면 Chrome이 기기에서 한국어로 번역합니다.

첫 단축키 입력에서 커서 위치를 찾기 위해 웹사이트 접근 권한을 요청합니다. 자동 사용을 원하는 사이트로 제한할 수 있습니다. 보조 영영 사전을 켜면 오프라인 사전에 없는 단어 하나를 외부 사전으로 보냅니다. 네이버 사전 또는 Google 번역 링크를 열면 해당 서비스에 단어나 선택한 문장이 전달됩니다.

시선 추적 실험실에서는 눈으로 단어를 가리키는 방식을 시험해 볼 수 있습니다. 웹캠 실험은 카메라 권한을 허용한 뒤 시작합니다. 영상은 기기에서 처리하며, 보정값과 시선 측정 기록은 실험실에서 직접 삭제하거나 파일로 내보낼 수 있습니다.

## Dashboard fields

| Field | Value |
| --- | --- |
| Category | Education |
| Homepage | https://github.com/kaleidooa/glimpse-dictionary |
| Support | https://github.com/kaleidooa/glimpse-dictionary/issues |
| Privacy policy | https://github.com/kaleidooa/glimpse-dictionary/blob/main/PRIVACY.md |
| Store icon | [128 × 128 PNG](../../extension/icons/icon128.png) |
| Screenshot | [1280 × 800 PNG](lookup.png) |
| Single purpose | Read English webpages and text PDFs in Korean, and review words from those lookups. |
| Website access | Track the latest pointer location on permitted HTTP and HTTPS pages so a shortcut can find the word immediately. Readers can restrict automatic activation by site. The optional online dictionary queries api.dictionaryapi.dev. Opening an online PDF downloads it from the source the reader chose. |
| scripting | Register the reader on permitted pages and inject it when the user activates the current tab. |
| activeTab | Access the current tab when the user invokes the extension, including activation from the toolbar popup. |
| storage | Keep preferences and allowed sites on the device, and migrate existing wordbooks to local IndexedDB. |
| Remote code | The PDF renderer and its worker ship in the ZIP. Extension scripts and the lab’s MediaPipe JavaScript, WebAssembly and face model ship in the ZIP. Chrome manages downloads for its built-in AI APIs. The optional dictionary returns data over HTTPS. |

### Privacy practices

Disclose website content (words, selections and surrounding sentences), user activity (pointer position and lab interactions), site access (the active origin and user-configured allowed sites), and the optional camera lab (local face and gaze measurements). Each deliberate word lookup adds a local review entry. Local PDF files are processed on the device. Opening an online PDF contacts its source. The lab also stores timestamps, calibration, gaze targets and trial text locally; exports are user-initiated. The online dictionary receives the missing word and can see the requester’s IP address. External dictionary and translation links disclose their search text when clicked. The extension has no accounts, analytics or advertising. [Privacy policy](../../PRIVACY.md) | [Chrome Web Store data-handling guidance](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)

### Reviewer test

1. Open a regular webpage with selectable English text, such as the English Wikipedia article on curiosity. Move the pointer onto the word *curiosity* and press Alt+Q. The popup shows **호기심**. If another extension owns the shortcut, assign it under `chrome://extensions/shortcuts`.
2. Open the extension’s wordbook and find *curiosity*. Repeat the lookup and verify that there is one entry. Choose Open PDF in the extension and select a local English PDF. Point at selectable text and press Alt+Q. Its word appears in the same wordbook.
3. On a device with Chrome Translator available, select an English sentence and press Alt+Q, or click the translation button. Chrome may request a model download, which starts from a button in the popup. Contextual meanings have a separate setup button in Settings.

## When the store listing is public

Open the published item URL in a signed-out browser and verify that it offers **Add to Chrome**. Make that URL the primary install link in both [English](../../README.md) and [Korean](../ko/README.md). Explain that Chrome updates store installations automatically and keep the ZIP instructions for unpacked installations. For readers moving from an unpacked copy, include the wordbook JSON export and import steps so they can transfer their saved words.

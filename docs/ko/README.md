# Glimpse

영어 단어에 커서를 두고 <kbd>Alt</kbd> + <kbd>Q</kbd>를 누르면 읽던 자리에서 한국어 뜻을 확인할 수 있습니다. 기본 사전에는 **표제어 75,196개**가 들어 있어 오프라인에서도 쓸 수 있습니다.

[English](../../README.md) | [설치](#설치) | [개발 문서](../DEVELOPMENT.md)

![커서가 curiosity 위로 이동하고 Alt+Q를 누르면 단어 곁에 한국어 뜻 ‘호기심’이 나타납니다.](../images/word-lookup.gif)

## 설치

현재 배포처는 GitHub입니다. Chrome 웹 스토어 공개를 준비하고 있습니다.

1. [GitHub 릴리스](https://github.com/kaleidooa/glimpse-dictionary/releases)에서 최신 `Glimpse-<버전>.zip`을 내려받아 계속 사용할 폴더에 압축을 풉니다.
2. `chrome://extensions`에서 **개발자 모드 → 압축해제된 확장 프로그램을 로드합니다**를 누르고 `manifest.json`이 들어 있는 폴더를 선택하세요.
3. 영어 웹페이지에서 단어에 커서를 두고 <kbd>Alt</kbd> + <kbd>Q</kbd>를 누르세요. 단축키는 `chrome://extensions/shortcuts`에서 바꿀 수 있습니다.

### 이미 설치했다면

1. 처음 Chrome에 등록한 폴더에 새 ZIP의 내용물을 덮어쓰세요. `manifest.json`이 같은 위치에 있어야 합니다. 이 저장소의 `dist-extension` 폴더를 등록했다면 `npm run build:extension`으로 새 버전을 빌드하세요.
2. `chrome://extensions`에서 기존 Glimpse 카드의 **새로고침(↻)**을 누르세요. 같은 설치를 유지하면 단어장과 설정이 보존됩니다.
3. 읽던 영어 웹페이지도 새로고침한 뒤 <kbd>Alt</kbd> + <kbd>Q</kbd>를 눌러 보세요. 설치된 버전은 Glimpse 카드에서 확인할 수 있습니다.

## 이 문장에서 어떤 뜻일까?

| 영어 문장 | 이때 *bank*의 뜻 |
| --- | --- |
| We sat on the **bank** of the river. | 둑 |
| She borrowed money from the **bank**. | 은행 |

지원되는 기기에서 **설정 → Chrome AI 문맥 뜻풀이 → Chrome AI 준비하고 켜기**를 누르세요. 처음에는 수 GB의 모델을 내려받을 수 있습니다. 단어를 조회하면 사전 뜻이 먼저 뜨고, Gemini Nano가 기기에서 문장을 읽어 알맞은 뜻을 고릅니다. 맞는 항목이 없으면 짧은 설명을 생성하며, 번역 모델이 준비돼 있으면 한국어로 보여줍니다.

## PDF 읽기와 단어 복습

온라인 PDF에서 **Alt+Q**를 누르면 Glimpse 리더가 열립니다. 내려받은 파일이나 로그인이 필요한 문서는 확장 메뉴의 **PDF 열기**에서 파일을 선택하세요. 리더 안에서 영어 단어에 커서를 두고 **Alt+Q**를 누르면 뜻이 뜹니다. 256 MiB 이하의 파일을 열 수 있습니다. 이미지로만 된 스캔본은 먼저 OCR로 텍스트를 추가해야 합니다.

확장 메뉴의 **단어장**에서 최근 조회한 단어부터 복습하세요. 같은 단어는 한 항목으로 갱신되고 기존 학습 상태가 유지됩니다. 아직 뜻을 찾지 못한 단어도 목록에 남습니다.

<details>
<summary><strong>소스에서 빌드하기</strong> (Node.js 24)</summary>

```sh
npm ci
npm run build:extension
```

Chrome에서 `dist-extension` 폴더를 로드하세요. 웹 데모는 `npm run dev`, 테스트는 `npm test`로 실행합니다.

</details>

[개인정보 안내](PRIVACY.md) | [보안 문제 보고](../../SECURITY.md) | [MIT 라이선스](../../LICENSE) | [사전 출처와 라이선스](../../THIRD-PARTY-NOTICES.md)

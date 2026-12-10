# Glimpse

영어 단어에 커서를 두고 <kbd>Alt</kbd> + <kbd>Q</kbd>를 누르면 읽던 자리에서 한국어 뜻을 확인할 수 있습니다. 기본 사전에는 **표제어 75,196개**가 들어 있어 오프라인에서도 쓸 수 있습니다.

[English](../../README.md) · [설치](#설치) · [개발 문서](../DEVELOPMENT.md)

![글에서 curiosity가 강조되고 바로 아래 팝업에 한국어 뜻 ‘호기심’과 단어장 저장 버튼이 나타난 모습](../images/word-lookup.png)

## 설치

1. 최신 기능을 쓰려면 [GitHub Actions](https://github.com/kaleidooa/glimpse-dictionary/actions/workflows/ci.yml?query=branch%3Amain+is%3Asuccess)에서 가장 최근에 성공한 `main` 빌드를 여세요. **Artifacts**에서 `glimpse-extension`을 내려받고 안에 있는 Glimpse ZIP까지 압축을 풉니다. 버전별 ZIP은 [Releases](https://github.com/kaleidooa/glimpse-dictionary/releases)에서 받을 수 있습니다.
2. `chrome://extensions`에서 **개발자 모드 → 압축해제된 확장 프로그램을 로드합니다**를 누르고 `manifest.json`이 들어 있는 폴더를 선택하세요.
3. 영어 웹페이지에서 단어에 커서를 두고 <kbd>Alt</kbd> + <kbd>Q</kbd>를 누르세요. 단축키는 `chrome://extensions/shortcuts`에서 바꿀 수 있습니다.

## 이 문장에서 어떤 뜻일까?

| 영어 문장 | 이때 *bank*의 뜻 |
| --- | --- |
| We sat on the **bank** of the river. | 둑 |
| She borrowed money from the **bank**. | 은행 |

지원되는 기기에서 **설정 → Chrome AI 문맥 뜻풀이 → Chrome AI 준비하고 켜기**를 누르세요. 처음에는 수 GB의 모델을 내려받을 수 있습니다. 단어를 조회하면 사전 뜻이 먼저 뜨고, Gemini Nano가 기기에서 문장을 읽어 알맞은 뜻을 고릅니다. 맞는 항목이 없으면 짧은 설명을 생성하며, 번역 모델이 준비돼 있으면 한국어로 보여줍니다.

**문장 번역**은 문장을 드래그한 뒤 번역 아이콘을 누르세요. **단어장에 저장**을 누르면 나중에 복습하거나 CSV로 내보낼 수 있습니다. 단어장 백업과 복원에는 JSON을 사용합니다.

<details>
<summary><strong>소스에서 빌드하기</strong> · Node.js 24</summary>

```sh
npm ci
npm run build:extension
```

Chrome에서 `dist-extension` 폴더를 로드하세요. 웹 데모는 `npm run dev`, 테스트는 `npm test`로 실행합니다.

</details>

[개인정보 안내](PRIVACY.md) · [보안 문제 보고](../../SECURITY.md) · [MIT 라이선스](../../LICENSE) · [사전 출처와 라이선스](../../THIRD-PARTY-NOTICES.md)

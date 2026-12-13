# Glimpse

단어에 커서를 두고 <kbd>Alt</kbd> + <kbd>Q</kbd>를 누르세요. 읽던 단어 바로 옆에 뜻이 뜹니다. 처음에는 영어 글을 한국어로 풀이하고, [다른 언어도 고를 수 있습니다](#언어-고르기).

[English](../../README.md) | [Español](../es/README.md) | [日本語](../ja/README.md) | [中文](../zh/README.md) | [설치](#설치) | [개발 문서](../DEVELOPMENT.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="../images/word-lookup-ko.png">
  <img src="../images/word-lookup-ko.gif" alt="커서가 I read a book on the train.의 book으로 이동한다. Alt를 누른 채 Q를 누르면 단어 옆 Glimpse 팝업에 명사 뜻 ‘책, 도서’가 뜬다. 이어서 커서가 Let’s book a room for tonight.의 book으로 이동하고, 같은 키를 누르면 동사 뜻 ‘예약하다’가 뜬다.">
</picture>

## 같은 *book*도 문장에 따라 뜻이 달라요

> I read a **book** on the train.<br>
> 나는 기차에서 **책**을 읽었다. (`book` = 책)
>
> Let’s **book** a room for tonight.<br>
> 오늘 밤 묵을 방을 **예약하자**. (`book` = 예약하다)

이렇게 문장에 맞는 뜻을 보려면 **문맥 뜻풀이**를 켜세요. Glimpse가 기기 안의 Chrome AI로 그 자리에 어울리는 뜻을 고릅니다. 영어 글을 한국어로 풀이할 때 쓸 수 있습니다.

<details>
<summary>문맥 뜻풀이 켜기</summary>

지원되는 기기에서 **설정 → Chrome AI 문맥 뜻풀이 → Chrome AI 준비하고 켜기**를 누르세요. 처음 설정할 때는 수 GB의 모델을 내려받을 수 있습니다. 단어를 조회하면 기본 사전 뜻이 먼저 뜨고, 문맥에 맞는 뜻을 찾으면 팝업이 갱신됩니다. Chrome AI가 돌아가는 동안에는 팝업의 **AI** 글자 옆에서 작은 고리가 돕니다. 뜻이 맞지 않으면 그 자리의 **AI** 버튼을 눌러 다른 풀이를 다시 받아 보세요. 사전에 없는 단어는 품사와 짧은 뜻 한 줄로 풀이하고, AI가 생성한 설명이라고 표시합니다.

</details>

## 문장은 드래그해서 번역해요

문장을 드래그해 선택하고 <kbd>Alt</kbd> + <kbd>Q</kbd>를 누르세요. Chrome이 기기 안에서 뜻을 보여줄 언어로 번역하고, 선택한 글 옆에 번역이 뜹니다. 따로 바꾸지 않았다면 한국어입니다. 문장이 선택되어 있는 동안에는 커서가 어디에 있든 단축키가 그 문장을 번역합니다. 다시 단어를 찾으려면 다른 곳을 클릭해 선택을 푸세요.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="../images/sentence-translation-ko.png">
  <img src="../images/sentence-translation-ko.gif" alt="커서가 The night train leaves at ten, so we still have time for dinner. 문장을 드래그해 선택한다. Alt를 누른 채 Q를 누르면 선택한 글 아래 Glimpse 팝업에 한국어 번역 ‘야간 열차는 10시에 출발하므로 아직 저녁을 먹을 시간이 있습니다.’가 뜬다.">
</picture>

선택한 글은 서버로 보내지 않습니다. 데스크톱 Chrome 138 이상에서 쓸 수 있습니다. 처음 한 번은 번역 모델을 내려받아야 할 수 있습니다. 팝업에 안내가 뜨면 버튼을 눌러 시작하세요.

## 언어 고르기

**설정 → 언어**에서 읽는 글의 언어와 뜻을 보여줄 언어를 고르세요. 영어, 한국어, 스페인어, 일본어, 중국어 중 어느 둘이든 짝지을 수 있습니다.

- 영어 글을 한국어로 풀이하는 사전은 Glimpse에 들어 있습니다.
- 그 밖의 조합은 **내려받기**를 한 번 누르세요. 두 언어의 사전(0.6~8.2MB)이 기기에 저장되고, 그 뒤로는 오프라인으로 단어를 찾습니다.
- 드래그한 문장도 같은 두 언어로 번역합니다.

알아 둘 점:

- 내려받는 사전은 위키낱말사전으로 만들었습니다. 조합에 따라 실린 단어가 적거나 뜻풀이가 단순할 수 있습니다.
- 일본어와 중국어 단어에는 읽는 법(가나, 병음)이 함께 뜹니다. 중국어 뜻은 간체로 보여주고, 번체로 쓴 글도 알아봅니다.
- Chrome AI 문맥 뜻풀이와 보조 온라인 사전은 영어 글을 한국어로 풀이할 때만 씁니다.
- Glimpse의 메뉴와 설정 화면은 영어와 한국어로 제공합니다.

## 설치

현재 배포처는 GitHub입니다. Chrome 웹 스토어 공개를 준비하고 있습니다.

1. [GitHub 릴리스](https://github.com/kaleidooa/glimpse-dictionary/releases)에서 최신 `Glimpse-<버전>.zip`을 내려받아 계속 사용할 폴더에 압축을 풉니다.
2. `chrome://extensions`에서 **개발자 모드 → 압축해제된 확장 프로그램을 로드합니다**를 누르고 `manifest.json`이 들어 있는 폴더를 선택하세요.
3. 영어 웹페이지에서 단어에 커서를 두고 <kbd>Alt</kbd> + <kbd>Q</kbd>를 누르세요. 단축키는 `chrome://extensions/shortcuts`에서 바꿀 수 있습니다. 다른 언어로 된 글을 읽으려면 먼저 [언어를 고르세요](#언어-고르기).

### 이미 설치했다면

1. 처음 Chrome에 등록한 폴더에 새 ZIP의 내용물을 덮어쓰세요. `manifest.json`이 같은 위치에 있어야 합니다. 이 저장소의 `dist-extension` 폴더를 등록했다면 `npm run build:extension`으로 새 버전을 빌드하세요.
2. `chrome://extensions`에서 기존 Glimpse 카드의 **새로고침(↻)**을 누르세요. 같은 설치를 유지하면 단어장과 설정이 보존됩니다.
3. 읽던 웹페이지도 새로고침한 뒤 <kbd>Alt</kbd> + <kbd>Q</kbd>를 눌러 보세요. 설치된 버전은 Glimpse 카드에서 확인할 수 있습니다.

## PDF 읽기와 단어 복습

온라인 PDF에서 **Alt+Q**를 누르면 Glimpse 리더가 열립니다. 내려받은 파일이나 로그인이 필요한 문서는 확장 메뉴의 **PDF 열기**에서 파일을 선택하세요. 리더 안에서 단어에 커서를 두고 **Alt+Q**를 누르면 뜻이 뜹니다. 256 MiB 이하의 파일을 열 수 있습니다. 이미지로만 된 스캔본은 먼저 OCR로 텍스트를 추가해야 합니다.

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

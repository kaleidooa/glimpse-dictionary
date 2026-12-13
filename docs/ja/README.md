# Glimpse

単語にカーソルを合わせて <kbd>Alt</kbd> + <kbd>Q</kbd> を押すと、読んでいるその場所、単語のすぐ横に意味が表示されます。最初は英語の文章を韓国語で説明する設定になっていて、[ほかの言語も選べます](#言語を選ぶ)。

[English](../../README.md) | [한국어](../ko/README.md) | [Español](../es/README.md) | [中文](../zh/README.md) | [インストール](#インストール) | [開発ドキュメント（英語）](../DEVELOPMENT.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="../images/word-lookup.png">
  <img src="../images/word-lookup.gif" alt="カーソルが I read a book on the train. の book に移動する。Alt を押したまま Q を押すと、単語の横に Glimpse のポップアップが開き、名詞の意味「책, 도서」（本）が表示される。続いてカーソルが Let’s book a room for tonight. の book に移動し、同じキーで動詞の意味「예약하다」（予約する）が表示される。">
</picture>

デモは初期設定の言語（英語の文章、韓国語の意味）で録画しています。

## 同じ単語でも、文によって意味が変わる

> I read a **book** on the train. → **책**（本）
>
> Let’s **book** a room for tonight. → **예약하다**（予約する）

このように文に合った意味を表示するには、**文脈に合わせた意味**をオンにします。Glimpse が端末上の Chrome AI を使って意味を選びます。英語の文章を韓国語で説明する場合に使えます。

<details>
<summary>文脈に合わせた意味をオンにする</summary>

対応している端末で **Settings → Contextual meanings with Chrome AI → Prepare and enable Chrome AI** を開きます。初回の準備では数 GB のモデルをダウンロードすることがあります。単語を調べると、まず辞書の意味が表示され、文脈に合う意味が見つかるとポップアップが更新されます。Chrome AI が動いている間は、ポップアップの **AI** の横で小さな輪が回ります。意味が合わないときは、その **AI** をクリックして別の解釈をもう一度求められます。辞書にない単語は、品詞と短い意味の 1 行で説明し、AI が生成した説明であることを表示します。

</details>

## 文はドラッグして翻訳

文をドラッグして選択し、<kbd>Alt</kbd> + <kbd>Q</kbd> を押します。Chrome が端末上で、意味の表示に選んだ言語（変更していなければ韓国語）に翻訳し、選択した文の横に訳文が表示されます。文を選択している間は、カーソルがどこにあってもショートカットはその文を翻訳します。単語の検索に戻るには、別の場所をクリックして選択を解除してください。

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="../images/sentence-translation.png">
  <img src="../images/sentence-translation.gif" alt="カーソルが The night train leaves at ten, so we still have time for dinner. という文をドラッグして選択する。Alt を押したまま Q を押すと、選択範囲の下に Glimpse のポップアップが開き、韓国語訳「야간 열차는 10시에 출발하므로 아직 저녁을 먹을 시간이 있습니다.」が表示される。">
</picture>

選択した文章がサーバーに送られることはありません。デスクトップ版の Chrome 138 以降が必要です。最初の翻訳では、翻訳モデルを一度だけダウンロードすることがあります。ポップアップに案内が出たら、ボタンを押して開始してください。

## 言語を選ぶ

**Settings → Languages** を開き、読む文章の言語と、意味を表示する言語を選びます。英語、韓国語、スペイン語、日本語、中国語のうち、どの 2 つでも組み合わせられます。

- 英語を韓国語で説明する辞書は Glimpse に含まれています。
- それ以外の組み合わせでは、**Download** を一度押してください。その 2 言語の辞書（0.6～8.2 MB）が端末に保存され、以後はオフラインで単語を調べられます。
- 選択した文も、同じ 2 言語の間で翻訳されます。

知っておきたいこと：

- ダウンロードする辞書はウィクショナリーをもとに作っています。組み合わせによっては、収録語が少なかったり、説明が簡素だったりします。
- 日本語と中国語の単語には、読み（かな、ピンイン）も表示されます。中国語の意味は簡体字で表示し、繁体字で書かれた文章も認識します。
- Chrome AI による文脈に合わせた意味と、任意のオンライン辞書は、英語を韓国語で説明する場合にだけ使えます。
- Glimpse のメニューと設定画面は英語または韓国語です。

## インストール

Chrome ウェブストアでの公開を準備中のため、現在は GitHub からダウンロードします。

1. [GitHub Releases](https://github.com/kaleidooa/glimpse-dictionary/releases) から最新の `Glimpse-<バージョン>.zip` をダウンロードし、今後も残しておくフォルダーに展開します。
2. `chrome://extensions` で**デベロッパー モード**をオンにし、**パッケージ化されていない拡張機能を読み込む**をクリックして、`manifest.json` が入っているフォルダーを選択します。
3. **Settings → Languages** で[言語を選びます](#言語を選ぶ)。そのあと、読む言語のウェブページを開き、単語にカーソルを合わせて <kbd>Alt</kbd> + <kbd>Q</kbd> を押します。ショートカットは `chrome://extensions/shortcuts` で変更できます。

### すでにインストールしている場合

1. 最初に読み込んだフォルダーの中身を、新しい ZIP の内容で置き換えます。`manifest.json` は同じ場所に置いてください。このリポジトリの `dist-extension` フォルダーを読み込んだ場合は、`npm run build:extension` でビルドし直します。
2. `chrome://extensions` を開き、Glimpse のカードで**再読み込み**（↻）をクリックします。同じインストールを使い続ければ、単語帳、設定、ダウンロードした辞書はそのまま残ります。
3. 読んでいたウェブページも再読み込みして、<kbd>Alt</kbd> + <kbd>Q</kbd> を試してください。インストールされているバージョンは Glimpse のカードで確認できます。

## PDF と単語の復習

オンラインの PDF で **Alt+Q** を押すと、Glimpse リーダーで開きます。ダウンロードした PDF や非公開の PDF は、拡張機能の **Open PDF** からファイルを選択してください。選択できるテキストにカーソルを合わせて **Alt+Q** を押すと、単語を調べられます。256 MiB までのファイルを開けます。画像だけのスキャンは、先に OCR でテキストを追加する必要があります。

**My words** を開くと、調べた単語を新しい順に復習できます。同じ単語は 1 つの項目として更新され、学習状態も保たれます。まだ意味が見つかっていない単語も一覧に残ります。

<details>
<summary><strong>ソースからビルドする</strong>（Node.js 24）</summary>

```sh
npm ci
npm run build:extension
```

Chrome で `dist-extension` を読み込みます。ウェブ版のデモは `npm run dev`、テストは `npm test` で実行します。

</details>

[プライバシー](PRIVACY.md) | [セキュリティの問題を報告する](../../SECURITY.md) | [MIT ライセンス](../../LICENSE) | [辞書の出典とライセンス](../../THIRD-PARTY-NOTICES.md)

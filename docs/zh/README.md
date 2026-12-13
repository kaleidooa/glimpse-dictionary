# Glimpse

**Chrome 上的离线取词词典。** 查个词，接着读。

Glimpse 是一款免费、开源的 Chrome 扩展程序，用来阅读外语文章。把光标移到一个单词上，按 <kbd>Alt</kbd> + <kbd>Q</kbd>，释义就会出现在这个单词旁边，就在你正在阅读的地方。不用打开新标签页，不用复制粘贴，也不用注册账号。

[安装](#安装) | [English](../../README.md) | [한국어](../ko/README.md) | [Español](../es/README.md) | [日本語](../ja/README.md) | [开发文档（英文）](../DEVELOPMENT.md)

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="../images/word-lookup-zh.png">
  <img src="../images/word-lookup-zh.gif" alt="光标移到句子 I read a book on the train. 中的 book 上。按住 Alt 再按 Q，单词旁边弹出 Glimpse 窗口，显示名词释义“书, 书本, 书籍, 卷, 簿”。接着光标移到 He took the key to room twelve. 中的 took 上，按同样的键，显示它的原形 take 和动词释义“拿”。">
</picture>

演示中阅读的是英文，释义用中文显示，使用的是在设置里下载的词典。

## Glimpse 的特点

- **不用离开正在读的句子。** 光标本来就在单词上，按一次快捷键就够了：不用双击，不用选中，也不用搜索框。释义在单词旁边打开，按 <kbd>Esc</kbd> 或滚动页面就会关闭。
- **离线可用，一切都在你的设备上。** 单词在保存在扩展程序里的词典中查找，选中的句子由 Chrome 在你的电脑上翻译。Glimpse 没有账号、广告和使用统计，也没有自己的服务器。
- **五种语言，二十个方向。** 阅读英语、韩语、西班牙语、日语或中文，用其余任何一种语言看释义。
- **照着文章里的写法就能查。** _took_ 会按 _take_ 来解释，_children_ 按 _child_ 来解释。日语和中文这类不用空格分词的文字，也能找出单词并显示读音。
- **单词本自动生成。** 查过的单词都保存在你设备上的 **My words** 里，可以复习、标记为已掌握，或者导出。
- **也能读 PDF。** 在 Glimpse 阅读器里打开 PDF，用同一个快捷键。

## 词形变了也能查

> I read a **book** on the train. → **书, 书本, 书籍, 卷, 簿**
>
> He **took** the key to room twelve. → 原形 **take**，**拿**

直接把光标放在文章里的单词上就行。Glimpse 能认出复数、动词变形等各种词形，显示它的原形，并解释原形的意思。如果一个词有多个意思，弹窗先显示第一个，其余的可以在弹窗里展开。

## 翻译一个句子

拖动选中一个句子，然后按 <kbd>Alt</kbd> + <kbd>Q</kbd>。Chrome 会在你的设备上把它翻译成你为释义选择的语言，译文显示在选中文字的旁边。只要句子还处于选中状态，无论光标在哪里，快捷键翻译的都是这个句子。点击别处取消选中，就可以继续查单词。

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="../images/sentence-translation-zh.png">
  <img src="../images/sentence-translation-zh.gif" alt="光标拖过句子 The night train leaves at ten, so we still have time for dinner. 并选中它。按住 Alt 再按 Q，选中文字的下方弹出 Glimpse 窗口，显示中文译文“夜班火车十点出发，所以我们还有时间吃饭。”">
</picture>

你选中的文字不会发送到服务器。需要电脑上的 Chrome 138 或更高版本。第一次翻译可能需要下载一次翻译模型：如果弹窗提示，请按其中的按钮开始。

## 选择语言

Glimpse 一开始读的是英文、用韩语解释。想要更改，请打开 **Settings → Languages**，选择你阅读的语言，以及希望用哪种语言显示释义。英语、韩语、西班牙语、日语和中文，任意两种都可以搭配。上面演示用的设置是：**I read** 选 English，**Meanings in** 选 中文。

- 用韩语解释英文的词典已经包含在 Glimpse 里。
- 其他组合只需按一次 **Download**。这两种语言的词典（0.6 到 8.2 MB）会保存在你的设备上，此后可以离线查词。
- 每个方向是一部独立的词典：用英语解释西班牙语和用西班牙语解释英语，需要分别下载。
- 选中的句子也在这两种语言之间翻译。

需要了解的几点：

- 可下载的词典根据维基词典制作，所以有些组合收录的词比较少，释义也比较简单。
- 用中文解释韩语的词典内容最少：大多数词只显示对应的汉字写法，没有完整的释义。
- 日语和中文单词会同时显示读音（假名或拼音）。中文释义使用简体字，用繁体字写的文章同样可以识别。
- Chrome AI 语境释义和可选的在线词典只适用于用韩语解释英文。
- Glimpse 自身的菜单和设置界面为英文或韩文。

## 符合句子的释义

用韩语解释英文时，Glimpse 还能挑出符合句子的意思：

> I read a **book** on the train. → **책**（书）
>
> Let’s **book** a room for tonight. → **예약하다**（预订）

打开**语境释义**后，Glimpse 会用你设备上的 Chrome AI 来挑选。[韩语版 README](../ko/README.md) 里有动态演示。

<details>
<summary>打开语境释义</summary>

在支持的设备上，先把 **Languages** 设为 English → 한국어，然后打开 **Settings**，在 **Contextual meanings with Chrome AI** 下按 **Prepare and enable Chrome AI**。第一次设置时可能需要下载几个 GB 的模型。查词时会先显示词典里的释义，找到符合语境的意思后，弹窗会随之更新。Chrome AI 运行期间，弹窗里 **AI** 旁边会有一个小圆环在转。如果意思不合适，点一下那里的 **AI**，就能再要一个别的意思。

词典里没有的词会用一行来解释，包含词性和简短的意思，并标明是 AI 生成的。解释的只是这一个词：句子只用来判断它在这里是哪个意思，如果答案把周围的词也一起解释了，就会重新再问一次。

</details>

## 安装

Glimpse 是 Chrome 扩展程序，在电脑上的 Chrome 120 或更高版本中运行，句子翻译需要 Chrome 138 或更高版本。Chrome 应用商店的版本还在准备中，目前请从 GitHub 下载。

1. 从 [GitHub Releases](https://github.com/kaleidooa/glimpse-dictionary/releases) 下载最新的 `Glimpse-<版本>.zip`，解压到一个会长期保留的文件夹。
2. 在 `chrome://extensions` 中打开**开发者模式**，点击**加载未打包的扩展程序**，选择包含 `manifest.json` 的文件夹。
3. 安装后会打开 Glimpse 的 **Getting started** 页面。刚安装时是用韩语解释英文，所以请先在这个页面的 **Settings → Languages** 里[选择语言](#选择语言)。以后也可以从 Chrome 工具栏上的 Glimpse 图标打开 Settings。
4. 打开一个你要阅读的语言的网页，把光标移到单词上，按 <kbd>Alt</kbd> + <kbd>Q</kbd>。快捷键可以在 `chrome://extensions/shortcuts` 中修改。

### 更新已安装的版本

1. 用新 ZIP 里的内容替换当初加载的那个文件夹里的文件，`manifest.json` 要保持在原来的位置。如果加载的是本仓库的 `dist-extension` 文件夹，请用 `npm run build:extension` 重新构建。
2. 打开 `chrome://extensions`，在 Glimpse 卡片上点击**重新加载**（↻）。继续使用同一个安装，单词本、设置和已下载的词典都会保留。
3. 刷新正在阅读的网页，再试一次 <kbd>Alt</kbd> + <kbd>Q</kbd>。Glimpse 卡片上会显示已安装的版本。

## PDF 与单词复习

打开在线 PDF 后按 <kbd>Alt</kbd> + <kbd>Q</kbd>，就会在 Glimpse 阅读器中打开它。已下载或需要登录才能看的 PDF，请在扩展程序里选择 **Open PDF**，再选择文件。把光标移到可选中的文字上，按 <kbd>Alt</kbd> + <kbd>Q</kbd> 即可查词。阅读器可以打开不超过 256 MB 的文件。只有图片的扫描件需要先用 OCR 加上文字层。

打开 **My words** 可以复习查过的单词，最新的排在最前。重复查的词会更新同一个条目，并保留学习状态。暂时没有找到释义的词也会留在列表里。

## 实验性的视线追踪实验室

**Settings → Eye-tracking lab** 会打开一个测试版页面，可以试着用视线来指向单词。目前只能阅读英文。只有按下 **Connect webcam** 之后才会使用摄像头，画面在你的设备上处理，不会保存，也不会发送出去。详情见[隐私说明](PRIVACY.md#实验性的视线实验室)。

<details>
<summary><strong>从源代码构建</strong>（Node.js 24）</summary>

```sh
npm ci
npm run build:extension
```

在 Chrome 中加载 `dist-extension`。网页演示用 `npm run dev`，运行测试用 `npm test`。

</details>

[隐私说明](PRIVACY.md) | [报告安全问题](../../SECURITY.md) | [MIT 许可证](../../LICENSE) | [词典来源与许可](../../THIRD-PARTY-NOTICES.md)

# ¡Habla Ya!（今すぐ話せ！）

メキシコのスペイン語を、ゲーム感覚で「口から出る」ようにするアプリです。
スマホでもパソコンでも、ブラウザで開くだけで使えます。ホーム画面に追加すればアプリのように使え、機内モードでも開けます。

| モード | 中身 |
|---|---|
| ⚡ Arma la Frase（型ドリル）★一番大事 | 日本語を見たら、制限時間内に声に出して言う。正解が続くとコンボ。並べ替えモードもあり |
| 🃏 Lotería（フレーズカード） | ロテリア風のカード。日本語→スペイン語／スペイン語→日本語 |
| 👂 ¿Qué Dijo?（聞き取り） | 音声だけを聞いて、意味や返事を4択で選ぶ |
| 🌮 Misión（会話ミッション） | 屋台・タクシー・市場などで、相手に返事をする。★1〜3 |
| 📖 Mi Historia（私の話） | 自分のことを話す文を登録。復習にも出てくる |

---

## スマホで開く方法

1. スマホのブラウザ（iPhone は **Safari**、Android は **Chrome**）で、公開した URL を開きます。
   例：`https://（GitHubのユーザー名）.github.io/habla-ya/`
2. **ホーム画面に追加**すると、アプリのように開けます（機内モードでも使えます）。
   - iPhone：下の「共有」ボタン（□に↑）→「ホーム画面に追加」
   - Android：右上の「︙」→「ホーム画面に追加」または「アプリをインストール」
3. **スペイン語の声を入れる**（入っていないと、アプリの上に案内が出て音が鳴りません）
   - iPhone：設定 → アクセシビリティ → 読み上げコンテンツ → 声 → スペイン語 →「スペイン語（メキシコ）」の声をダウンロード
   - Android：設定で「テキスト読み上げ」を検索 → Google 音声 → 音声データをインストール → スペイン語
4. **マイク判定**：型ドリルや会話で「🎤 タップして話す」を押すと、マイクの許可を聞かれるので「許可」にします。
   マイク判定が使えない端末・ネットにつながっていないときは、自動で「答えを見て自分で判定」に切りかわります。

### 進み具合をスマホ⇔パソコンで移す
設定（⚙️）→「進み具合の書き出し・読み込み」
1. 今の端末で「⬇ 書き出す」→ `habla-ya-日付.json` ができる
2. そのファイルを移したい端末へ送る（AirDrop・メール・LINE・Google ドライブなど）
3. 移したい端末で「⬆ 読み込む」→ ファイルを選ぶ

---

## GitHub Pages で公開する方法（はじめての人向け）

### A. コマンドで（Claude Code に頼むのがいちばん楽）
Claude に「GitHub Pages で公開して」と頼めば、次の作業をやってくれます。自分でやるときは：

```sh
cd C:\apps\language
git init
git add .
git commit -m "最初の版"
gh repo create habla-ya --public --source . --push
gh api repos/{owner}/habla-ya/pages -X POST -f "source[branch]=main" -f "source[path]=/"
```
1〜2分待つと `https://（ユーザー名）.github.io/habla-ya/` で開けます。

### B. ブラウザで
1. https://github.com/new で、Repository name に `habla-ya` と入れて **Public** を選び「Create repository」
2. できたページの「uploading an existing file」から、このフォルダの中身を全部ドラッグして「Commit changes」
3. リポジトリの **Settings → Pages** を開き、Branch を `main`、フォルダを `/ (root)` にして「Save」
4. 1〜2分待つと、ページの上に URL が出ます

### 直したあと
直したファイルを GitHub に上げる（`git add . && git commit -m "直した" && git push`）だけです。
アプリはいつもネットの新しい物を先に読むので、**開き直すと新しい版**になります（ネットがないときは前に保存した版で動きます）。

---

## レベルの足し方

1. `SPEC.md` の「7. データ形式」に合わせて `packs/level6.json` を作る
   （Claude に「仕様書の形式でレベル6を作って。テーマは〇〇」と頼めばよい）
2. `packs/index.json` の一覧に `"level6.json"` を1行足す
   ```json
   { "packs": ["level1.json", "level2.json", "level3.json", "level4.json", "level5.json", "level6.json"] }
   ```
3. チェックする：`node tools/check-packs.js`（「エラー 0 件」になればOK）
4. GitHub に上げる → アプリを開き直すと出てくる

レベル5をクリア（型ドリルを全部7問以上・会話を全部★1以上）すると、レベル6が開きます。

### 中身を書くときの決まり（チェック用スクリプトが見ます）
- id の形：単語 `w6-xxx`、フレーズ `p6-xxx`、型 `pt6-xxx`、聞き取り `l6-01`、会話 `m-xxx`（全レベルで重ならない）
- 型ドリルの答えには、型の決まった部分（`Quiero ___.` なら quiero）が入っていること。1つの型に 10 問以上
- 聞き取りは選択肢 4 つ。`"kind": "reply"` にすると「返事を選ぶ」問題（`answer` と `choices_ja` も書く）
- 会話の `char` は、アプリにいるキャラクターから選ぶ：`taquero`（屋台のおじさん）`taxista` `marchanta`（市場のおばさん）`recepcionista` `chavo`（若者）`abuelita` `mesera` `farmaceutica` `amiga` `policia` `vendedor`
- 会話の返事の `next` は次の場面の番号（今より大きい数）、会話を終える返事は `null`。変な返事は `"bad": true` と相手の反応 `react_es` / `react_ja`
- メキシコの言い方だけ（ustedes、carro、jugo、celular…）。vosotros・coche・zumo などスペイン式の言い方はエラーになります
- `yomi`（読み）はカタカナ

---

## パソコンで試す（直すとき）

ファイルを直接ダブルクリックで開くと、中身（packs）が読めません。かんたんなサーバーで開きます：

```sh
cd C:\apps\language
python -m http.server 8765
```
ブラウザで http://127.0.0.1:8765/ を開く。

### チェックとテスト
```sh
node tools/check-packs.js   # 中身（レベル1〜5）の形・メキシコ式の言い方・会話のつながり
node tools/test.js          # 発音判定・ファイルのそろい・読み込む名前の書き間違い
```

---

## しくみ（ファイルの構成）

フレームワークなしの HTML / CSS / JavaScript です。ビルドは要りません。

```
index.html            画面の骨組み（パペル・ピカドの切り抜き模様もここ）
css/app.css           見た目（色・タラベラ焼き風の模様・夜モード）
js/main.js            画面の切り替え
js/core.js            保存・中身の読み込み・復習の間隔・経験値・ランク・バッジ・今日のミッション
js/judge.js           発音判定（記号・大文字・アクセントを無視。8割一致は「おしい」）
js/speech.js          読み上げ（es-MX → es-US → es-419 → その他の es の順で声を選ぶ）とマイク
js/sfx.js             効果音・マリアッチ風ファンファーレ（Web Audio で合成）
js/fx.js              紙吹雪・お祝い画面・お知らせ
js/chars.js           会話の相手（オリジナルのキャラクターを SVG で描く）
js/modes/*.js         各モード
packs/                中身（レベルごと）と一覧 index.json
sw.js                 オフライン用（Service Worker）
manifest.webmanifest  ホーム画面に追加するための情報
tools/                チェック用スクリプト・テスト
old/prototype.html    最初の試作版（参考）
```

- 進み具合はブラウザ（localStorage）に保存されます。ブラウザのデータを消すと消えるので、ときどき「書き出す」をしておくと安心です。
- 試作版（スペイン語 はじめの一歩）を同じブラウザで使っていた場合、最初に開いたときにカードの進み具合を引き継ぎます。

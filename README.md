# 大学将棋 団体戦オーダー システム

レートを **直接入力** するか **棋譜解析** で入れ、7人制団体戦のオーダーを最適化するツール一式です。
ブラウザ完結・サーバー不要。GitHub Pages 等の静的ホスティングにそのまま置けます。

## 構成（2ページ）

- `index.html` — 団体戦オーダー最適化（本体）
  - 名簿のレートを直接入力／レート貼り付け／棋譜解析の結果を取り込み
  - 相手の想定オーダーに対する推奨オーダー・勝率・盤別内訳
  - 状況の自動保存＋名前付き保存スロット
- `kifu.html` — 棋譜からレート推定
  - 棋譜(KIF)をブラウザ内のやねうら王(WASM)で解析し、勝率損失・悪手率・暫定レートを算出
  - 「編成ツールへ送る」で推定レートを本体へ受け渡し（同一サイト内のブラウザ保存経由）

2ページは同じサイト（同一オリジン）に置くことで連携します。

### 棋譜解析に必要なファイル（すべてリポジトリ直下。`eval/` だけサブフォルダ）

- `coi-serviceworker.min.js` — GitHub Pages で `SharedArrayBuffer`（マルチスレッド）を有効化
- `yaneuraou.halfkp.noeval.js` / `.wasm` / `.worker.js` — NNUE版エンジン（既定）
- `yaneuraou.material.js` / `.wasm` / `.worker.js` — 駒得評価版エンジン（軽量モード）
- `eval/nn.bin.gz` — NNUE評価関数 tanuki-『Háo』（gzip 約29MB、展開後64MB）
- `eval/gpl-3.0.txt` — 評価関数に同梱されていた GPLv3 本文

※ npm の `@mizarjp/yaneuraou.halfkp` は実体が halfKPE9 ビルドで標準NNUEの `nn.bin` を読めません。`halfkp.noeval` を使うこと。

## 公開手順（Netlify・現在の公開先）

1. Netlify で「Import an existing project」→ GitHub → このリポジトリ（branch `main`、Build command・Publish directory は空欄）。
2. `_headers` が COOP/COEP を付けるので、棋譜解析のマルチスレッドがそのまま動く。
3. 公開URL: https://shogi-member-tool.netlify.app/ （push すると自動で更新）

## 公開手順（GitHub Pages・旧）

1. リポジトリを作り、`index.html` と `kifu.html`（と本README）を置く。
2. リポジトリの Settings → Pages → Branch を `main` / `/root` にして保存。
3. 数分後、`https://<ユーザー名>.github.io/<リポジトリ名>/` で公開。
4. 部員はこのURLを開くだけ。インストール不要。

## パスワード

`index.html` には簡易パスワードがあります（既定 `shogibu2026`）。現在は `REQUIRE_PASSWORD = false` で無効にしています（`true` で有効）。
変更するにはブラウザのコンソールで `await sha256("新しいパスワード")` を実行し、
出た文字列をファイル冒頭の `PASS_HASH` に貼り替えてください。
※クライアント側の簡易認証で、機密保護用ではありません。

## 棋譜解析の精度について（重要）

- 既定は **NNUE評価**（`@mizarjp/yaneuraou.halfkp.noeval` ＋ tanuki-『Háo』, FV_SCALE=20）。位置的な悪手も評価に反映されます。
  初回のみ評価関数（約30MB）をダウンロードし、以降はブラウザのキャッシュを使います。
- 画面上で **駒得評価（material）** に切り替え可能（軽量・動作確認用。レート推定には不向き）。
- 勝率損失→実レートの換算には floodgate/24 での **較正** が必要（暫定レートは手で調整可）。

## 速度（任意）

- エンジンは最大4スレッドで動作（20万ノード/局面で1局面あたり約0.2秒、PC環境による）。
- マルチスレッドには `COOP/COEP` ヘッダが必要。GitHub Pages では設定できないため `coi-serviceworker` で代替しています。

## ライセンス

- エンジン: やねうら王 WebAssembly版（`@mizarjp/yaneuraou.*`）は **GPLv3**。
  配布時はライセンス表記と、ソース（https://github.com/yaneurao/YaneuraOu ）への案内を添えること。
- 評価関数: tanuki-『Háo』（標準NNUE halfkp_256x2-32-32）。配布元 https://github.com/nodchip/tanuki-/releases/tag/tanuki-.halfkp_256x2-32-32.2023-05-08 、
  **GPLv3**（配布アーカイブに `gpl-3.0.txt` 同梱、リポジトリも GPL-3.0）。本リポジトリでは gzip 圧縮して `eval/nn.bin.gz` として再配布。
- 評価関数を差し替える場合は、その評価関数個別の再配布条件を必ず確認すること（水匠系は再配布不可・支援者頒布）。
- 非商用の部内利用を想定。一般公開・商用に広げる場合は各条項を再確認のこと。
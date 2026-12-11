# 大学将棋 団体戦オーダー システム — 引き継ぎ文脈（CLAUDE.md）

このファイルは claude.ai 側での開発内容を Claude Code に引き継ぐためのもの。
**配置場所: リポジトリ直下 `shogi_member_tool/CLAUDE.md`**（Claude Code が自動で文脈として読む）。

## 0. 作者と進め方
- 作者: アオ（GitHub: kokikurozu）。Windows + Python(`py`) + VS Code。GitHub Pages 運用。
- 進め方の希望: **一度に大量のコードを出さず、対話しながら段階的に**。
  **新規ファイルを作る時は配置ディレクトリを必ず明示**。
- 個人開発（部活ツール）。学術的な位置づけの話は不要。

## 1. 何を作っているか
7人制の大学将棋 団体戦で、**レートから最適なオーダー（出場7人の選抜）を決める**Webツール一式。
レートの入れ方は「直接入力」か「棋譜解析で推定」。**ブラウザ完結・サーバー不要・インストール不要**（部員はリンクを開くだけ）が設計目標。

ルールの要点（最適化の前提）:
- 14人の名簿は**並べ替え禁止**。各対戦で名簿から7人を**選抜するだけ**（名簿順を保った部分列）。候補は C(14,7)=3432 通り。
- 相手も同じ制約。双方同時提出だが、ツールは「相手の想定オーダー上位〜10通り＋確率」を仮定した best-response。
- 盤 i は 自分の選抜i番目 対 相手の選抜i番目。勝敗は7盤中4勝でチーム勝ち。

## 2. ファイル構成（公開パッケージ＝GitHub Pagesに置く6ファイル＋README）
すべてリポジトリ**直下（同一階層）**に置く。エンジンは自分と同じフォルダから wasm/worker を自動探索するため階層厳守。
- `index.html` — 団体戦オーダー最適化（本体・入口）
- `kifu.html` — 棋譜からレート推定（やねうら王WASMをブラウザ内実行）
- `coi-serviceworker.min.js` — GitHub Pages で `SharedArrayBuffer` を有効化（coi-serviceworker v0.1.7, MIT, credentialless既定）
- `yaneuraou.material.js` — エンジン本体（Emscripten UMD, 約51KB）
- `yaneuraou.material.wasm` — エンジンWASM（約577KB, **バイナリ**。コピペ厳禁、必ずファイルで）
- `yaneuraou.material.worker.js` — pthreadワーカー（約3KB）
- `README.md` — 公開手順・注意・ライセンス

### 別系統の Python版（第一部・ローカル用、ネイティブ水匠/やねうら王が必要）
精度重視の推定はこちら。作者の手元にある。
- `shogi_skill.py` — KIF を USIエンジンで解析、平均勝率損失・悪手率からレート推定（cshogi + USI）
- `team_order.py` — CLI版オーダー最適化（JSON設定を読む）
- `rating_models.py` — レート差→勝率（81dojo正規CDF / Elo）
- `sample_config.json` — team_order.py 用サンプル（`ui`キーはPython側が無視するのでWeb書き出しJSONと互換）

## 3. 検証済みの技術的事実（再導出しない。すべて実測・確認済み）

### エンジン（やねうら王 WASM）
- npm `@mizarjp/yaneuraou.material` v7.6.3-alpha.0。**material評価（駒得のみ）**で評価ファイル不要。GPLv3。
- ブラウザのグローバル: `YaneuraOu_Material()`（Promiseを返すファクトリ）。Nodeでも `require()` で動く。
- API: `eng.postMessage("usi command")` 送信、`eng.addMessageListener(line=>...)` 受信。評価値は `info ... score cp N`（手番側視点、詰みは score mate）。
- **Node検証済み**: USIハンドシェイク（usiok/readyok）、局面評価、**KIF→エンジン→勝率損失の全パイプラインが一気通貫で動作**（サンプル15手で先手0.00%/後手1.18%）。
- material はブラウザビルドが**マルチスレッド**（pthread）前提 → `SharedArrayBuffer` 必須 → だから coi-serviceworker が要る。

### NNUE化（2026-12-11 実装・ローカル検証済み）
- **npm `@mizarjp/yaneuraou.halfkp` は使えない**: 実体は halfKPE9 ビルド（`id name ... halfKPE9`）で評価関数も内蔵されておらず、標準HalfKPの nn.bin は「failed to read」。
- 正解は **`@mizarjp/yaneuraou.halfkp.noeval`**（グローバル `YaneuraOu_HalfKP_noeval()`、`id name YaneuraOu NNUE 7.63 32WASM`）。
- 評価関数: **tanuki-『Háo』**（nodchip/tanuki- リリース `tanuki-.halfkp_256x2-32-32.2023-05-08`、GPLv3、64.2MB）。推奨 **FV_SCALE=20**。gzip で 29.5MB → `eval/nn.bin.gz` として配信し、ブラウザで `DecompressionStream` 展開。
- 読み込み手順: `FS.writeFile("/nn.bin",buf)` → `usi` → `setoption EvalDir .` / `EvalFile nn.bin` / `FV_SCALE 20` → `isready` → readyok。
- 速度実測（Chrome系, 16コア機）: 1スレッド約29万nps、4スレッド約126万nps（20万ノード≈0.17秒/局面）。
- 内蔵ブラウザ枠では Service Worker 登録不可のため、coi経路は COOP/COEP ヘッダ付きローカルサーバで代替検証した（本番の coi 経由は未検証）。
- 評価ファイルのライセンス（重要）: **水匠は無償公開が水匠5で終了、以降は支援者頒布＝再配布不可**。自己ホスト配布なら **tanuki- 系（Hao/Li 等、再配布可）** を選び個別条件を確認。
- material はそのまま配布可（やねうら王本体の一部＝GPL）。NNUE化で初めて評価ファイルのライセンスが効く。

### レート差 → 勝率（rating_models.py / 両HTML共通）
- **81dojoモデル**: 正規分布CDF `p = Φ((自分−相手)/σ)`、**σ=285**。
  根拠: 81dojoの非対称化閾値 192.23点 = 正規分布の上側四分位点（勝率75%, z=0.67449）、285×0.67449=192.23 と一致。
  ※192.23超の非対称は「レート更新量」の設計で、**勝率カーブは対称の正規CDF**。
- **Eloモデル**: `p = 1/(1+10^(-(自分−相手)/400))`。差200で約76%。81dojo正規CDFと差300点まで誤差0.3%以内。
- erf近似（Abramowitz-Stegun 7.1.26）で normalCdf 実装（scipy不要）。Φ(192.23/285)=75.0000% 検証済み。

### 勝率損失（棋譜解析のコア、shogi_skill.py / kifu.html 共通）
- 評価値→勝率は `sigmoid(cp/600)`（a=600）。発散防止でcpを±4000クランプ。
- **各局面を1回だけ評価**（効率版）。手 i の損失: `loss = max(0, wr[i] − (1 − wr[i+1]))`。
- ※material評価は cp スケールが NNUE と違い a=600 は本来NNUE用。material時の数値は参考。

### オーダー最適化（team_order.py / index.html 共通）
- 全 C(14,7)=3432 選抜を全探索。チーム勝率 = ポアソン二項分布DPで P(勝ち盤数 ≥ 4)。目的関数 team_win / expected_boards 切替。
- 名簿位置 p の選手が立てられる盤 = `[max(1, p−(N−K)), min(p, K)]`（14人7制なら [max(1,p−7), min(7,p)]）。中央（位置7・8）が全盤、両端固定。

### 戦略上の実測結論（議論の到達点。蒸し返さない）
- **最適選抜を使う限り、名簿の並びは勝率にほぼ影響しない**（配置間差は平均0.02pt、相手ごと最大〜2pt・符号は相手次第）。
- **良い初期配置＝レート降順**（読みやすい＋素の上位7人が強い順の安全な既定＋勝率で損しない）。
- **交互配置は勝率中立**（降順と同点。操作性の利点のみ）。移動距離の総量は保存、エースは交互でも位置1=盤1固定。
- **「相手に合わせて配置最適化」**（ペアスワップ山登り）は今の相手にレート降順比 最大〜2pt（過剰適合）。
- 勝率に効く順: **レーティング精度 ＞ 相手オーダーの読み ＞＞ 名簿の並び**。
- 損失→**絶対レート**の換算は floodgate/24 での**較正が未実施**。現状の推定レートは暫定。

## 4. アプリの主な機能（index.html）
- パスワード（SHA-256照合。冒頭 `PASS_HASH`、既定 `shogibu2026`。変更: コンソールで `await sha256("新")`）。
- 自/相手 各14人の名簿。自チームは ▲▼並べ替え＋各行に「立てる盤」の帯。
- ボタン: 「レート降順に整列」「交互配置に整列」「相手に合わせて配置を最適化」「配置をバラバラにする」（相手名簿シャッフル）。
- 相手の想定オーダー: チップ手動選択 / 「レート順で自動生成（N件・確率降順）」。
- 結果: 形勢バー・最強7人比デルタ・駒タイル盤別・上位ランキング（**クリックで詳細切替**）・相手別内訳・「どう編成を変えたか」日本語説明。
- 保存: 自動保存（localStorage `bankubari.state.v1`）＋名前付きスロット（`bankubari.slots.v1`）。JSON書出/読込（team_order.py 互換, `ui`ブロック付き）。
- レート取り込み: 「レートを貼り付け」（`名前 レート`、名前一致で更新）＋「棋譜解析の結果を取り込む」。

### 連携（kifu.html → index.html）
- 共有キュー localStorage `bankubari.pendingRatings.v1`（`[{name, rating}]`、同名は最新で上書き）。
- kifu側「編成ツールへ送る」で push、index側「棋譜解析の結果を取り込む」で名前一致更新＋キュー消去。同一オリジン前提。検証済み。

## 5. 現在のデプロイ状態と【未解決の問題】★最優先
- リポジトリ: `kokikurozu/shogi_member_tool`。GitHub Pages 有効化済み（Deploy from a branch, main / root）。
- URL: `https://kokikurozu.github.io/shogi_member_tool/`。index表示・81dojo棋譜読み込みまで動作確認済み。
- **問題（2026-12-11 未解決）**: 棋譜ページで「エンジン読み込み失敗: SharedArrayBuffer is not defined」が継続。
  - 対策として coi-serviceworker 追加 ＋ エンジン自己ホスト化（CDN→ローカル3ファイル）を実施、HTML2つも更新版に差し替えた「つもり」。
  - だが DevTools の Sources に **`cdn.jsdelivr.net` が残り、coi/ローカルengineが見えない** → **古い版の kifu.html がまだデプロイされている**疑いが濃厚（差し替え漏れ or キャッシュ）。
- **原因判明（2026-12-11）**: Pages のビルド（commit 9407747）が 2026-07-09 から `status: building` のまま停止し、古い版が配信され続けていた（`gh api repos/kokikurozu/shogi_member_tool/pages/builds` で確認）。リモートには新版が届いている。次の push で再ビルド。Jekyll 処理を避けるため `.nojekyll` を追加。
- 以下は当初の切り分け手順（参考）:
  1. ローカルリポジトリ `C:\Users\kokik\Downloads\shogi_member_tool` の `kifu.html` 先頭を確認。`cdn.jsdelivr` が残れば古い版 → 新版（`coi-serviceworker.min.js` と `yaneuraou.material.js` をローカル参照）に差し替え。
  2. 6ファイルが全部リポジトリ直下にあるか（特に `.wasm` がバイナリで約577KBか）。`git add .` / `commit` / `push`。
  3. デプロイ後、各ファイルURLが404にならないか確認。ブラウザで `crossOriginIsolated`（Console）が true か。false なら coi未適用（ハードリロード / SW unregister / Clear site data）。
  4. Claude Code は Chrome ツール・ローカルgit・エンジンのローカルNodeテストが使えるので、この切り分けを直接実行できる。

## 6. 次にやること（優先順）
1. **デプロイ確認**（§5）。GitHub Pages 上の kifu.html が「エンジン準備完了（NNUE評価 tanuki-『Háo』・Nスレッド）」になること。
2. ~~NNUE化~~ 済（§3「NNUE化」）。
3. **較正**: floodgate 公開棋譜で「平均勝率損失 → レート」を回帰、暫定バンドを実レート換算に。
4. （任意）複数相手スロットに対する名簿順探索（頑健な名簿）。今は過剰適合の単一相手最適化のみ。

## 7. ライセンス（配布時の義務）
- エンジン（やねうら王WASM, `@mizarjp/yaneuraou.material`）＝**GPLv3**。自己ホスト配布にあたり:
  - `yaneuraou.material.js` 冒頭のライセンス表記を改変せず残す。
  - README に GPLv3 である旨と、やねうら王ソース https://github.com/yaneurao/YaneuraOu への案内を残す（配布元 npm `@mizarjp/yaneuraou.material` も添えると丁寧）。
  - 自作HTML/JSはWASMとUSIテキストで会話する疎結合。Publicリポジトリでソースも見える。
- 評価ファイル同梱段（NNUE化）では、その評価ファイル個別の再配布条件を必ず確認（水匠系NG・tanuki-系OK）。
- 非商用の部内利用想定。一般公開・商用に広げる時は各条項を再確認。

## 8. 速度（任意）
- 単スレッドWASMは追加設定なしで動く。マルチスレッド高速化には `COOP/COEP` ヘッダが必要。
- GitHub Pages はヘッダ設定不可 → coi-serviceworker で回避中。本格的に速度が要るなら Cloudflare Pages / Netlify（`_headers` で COOP/COEP 設定可）へ移すのも手。

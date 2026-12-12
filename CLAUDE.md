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

## 2. ファイル構成（GitHub Pagesに置くファイル＋README）
すべてリポジトリ**直下（同一階層）**に置く。エンジンは自分と同じフォルダから wasm/worker を自動探索するため階層厳守。
- `index.html` — 団体戦オーダー最適化（本体・入口）
- `kifu.html` — 棋譜からレート推定（やねうら王WASMをブラウザ内実行）
- `coi-serviceworker.min.js` — GitHub Pages で `SharedArrayBuffer` を有効化（coi-serviceworker v0.1.7, MIT, credentialless既定）
- `yaneuraou.material.js` — エンジン本体（Emscripten UMD, 約51KB）
- `yaneuraou.material.wasm` — エンジンWASM（約577KB, **バイナリ**。コピペ厳禁、必ずファイルで）
- `yaneuraou.material.worker.js` — pthreadワーカー（約3KB）
- `yaneuraou.halfkp.noeval.js` / `.wasm` / `.worker.js` — NNUE版エンジン（既定）
- `eval/nn.bin.gz` / `eval/gpl-3.0.txt` — 評価関数 tanuki-『Háo』と GPLv3 本文（`eval/` のみサブフォルダ。kifu.html が fetch する）
- `guide.html` — 使い方ページ / `notes.html` — 注意事項ページ（番号付き5項目: オーダーは気休め・推定レート・予告なく変更・利用記録・免責/ライセンス）
- `usage-log.js` — 利用記録（§4「利用記録」）。index/kifu/guide/notes の4ページが読み込む
- `manifest.webmanifest` / `icon-192.png` / `icon-512.png` / `icon-maskable-512.png` / `apple-touch-icon.png` — PWA（ホーム画面に追加）。start_url は index.html
- `apps_script/usage_log.gs` — 利用記録の受け口（Google Apps Script のソース控え。Pages では使わない）
- `.nojekyll` — Pages の Jekyll 処理を無効化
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
- 本番（GitHub Pages, https）で coi-serviceworker 経由の動作を確認済み（2026-12-12）: `crossOriginIsolated`=true、4スレッドで準備完了、25手の解析が約3.1秒。
- ※ Service Worker は http の localhost（`127.0.0.1`）では内蔵ブラウザ枠で登録に失敗した。ローカル検証は COOP/COEP ヘッダ付きサーバで行う。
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

### 汎用名簿（相手に合わせない3ボタン、2026-12-12 実装）
- 仮想の相手: 各盤のレートを独立な正規乱数（平均=自チーム上位7人の平均、SD=名簿全体のSD）で作る。探索用16チーム（seed 20261212）と、表示・採否判定用の確認48チーム（seed 777001）は別。
- 「選択肢が多い」= 14人全員の C(14,7) を評価し、**相手ごとの最善7人の顔ぶれが何種類に分かれるか**を最大化（同点は平均勝率で）。降順と「主力の盤の幅」の2点から山登り。確認48チームで種類が増え平均が0.5pt以上落ちない時だけ採用、だめならレート降順のまま。PCで約10秒。
- 旧版の指標（最善−2pt以内の選抜数、候補は上位10人）は「誰を選んでも同じ」を数えており、主力を前に固める偏った並びになっていた → 廃止。
- 実測（サンプル名簿・確認48チーム）: **レート降順だと最善7人は常に1通り**（上から7人が常に最善）。主力の盤の幅 3通り、平均して強い 10通り、選択肢が多い 12通り。ランダム配置100通りは中央値6〜7・最大12。
- ※この相手モデルでは「平均して強い」が降順比 +2pt 程度出るが、下の「並びはほぼ影響しない(0.02pt)」とは相手の前提が違う（あちらは実際の相手名簿・想定オーダー）。混同しない。
- 実装の落とし穴: `Int8Array.prototype.map` は型付き配列を返すので名前に変換すると全部 0 になる → `Array.from(arr, fn)` を使う。

- **名簿は上下対称**（位置p⇔N+1−p、盤b⇔K+1−b）。並びを上下逆さにしても勝率は同じ（仮想の相手400チームで差0.01〜0.13pt＝誤差）。2026-12-12、ボタンの並びが上寄り（上が強く下が弱い）になっていたのを修正: 交互配置は上半分を上から・下半分を下から交互にし強い順に上下交互、主力の盤の幅は同点の上下ペアを交互、平均して強い/選択肢が多いは降順と主力の盤の幅から山登り→その上下逆さも候補に入れ、最善から0.2pt以内で上7人と下7人の平均差が最小のものを採る（平均して強いも14人全員の評価に変更）。実測(サンプル、上7平均/下7平均): 交互 1547/1340→1474/1413、幅 1466/1421→1447/1440、平均して強い 1543/1344→1456/1432、選択肢が多い →1493/1394（12通りを維持）。

### 戦略上の実測結論（議論の到達点。蒸し返さない）
- **最適選抜を使う限り、名簿の並びは勝率にほぼ影響しない**（配置間差は平均0.02pt、相手ごと最大〜2pt・符号は相手次第）。
- **良い初期配置＝レート降順**（読みやすい＋素の上位7人が強い順の安全な既定＋勝率で損しない）。
- **交互配置は勝率中立**（降順と同点。操作性の利点のみ）。移動距離の総量は保存、エースは交互でも位置1=盤1固定。
- **「相手に合わせて配置最適化」**（ペアスワップ山登り）は今の相手にレート降順比 最大〜2pt（過剰適合）。
- 勝率に効く順: **レーティング精度 ＞ 相手オーダーの読み ＞＞ 名簿の並び**。
- 損失→**絶対レート**の換算は floodgate/24 での**較正が未実施**。現状の推定レートは暫定。

## 4. アプリの主な機能（index.html）
- パスワード（SHA-256照合。冒頭 `PASS_HASH`、既定 `shogibu2026`。変更: コンソールで `await sha256("新")`）。**2026-12-12 から `REQUIRE_PASSWORD = false` で画面を出していない**（true に戻せば復活）。
- 自/相手 各14人の名簿。自チームは ▲▼並べ替え＋各行に「立てる盤」の帯。
- ボタン: 「レート降順に整列」「交互配置に整列」「相手に合わせて配置を最適化」「配置をバラバラにする」（相手名簿シャッフル）。
- 汎用名簿: 「選択肢が多い」「主力の盤の幅」「平均して強い」（§3「汎用名簿」）。
- 結果に「最強7人以外の出現率」（相手案ごとに最適を取った時、最強7人以外が最適になる確率と選手ごとの出場率）。
- 相手の想定オーダー: チップ手動選択 / 「レート順で自動生成（N件・確率降順）」。
- 結果: 形勢バー・最強7人比デルタ・駒タイル盤別・上位ランキング（**クリックで詳細切替**）・相手別内訳・「どう編成を変えたか」日本語説明。
- 前回の続き: localStorage `bankubari.session.v1`（最適化したか・見ていた候補の順位）。開き直すと `run({silent:true})` で結果まで復元（記録は送らない）。kifu は `bankubari.kifu.v1`（棋譜・選手名・設定・解析結果 loss）。
- 「表示中のオーダーをスプレッドシートに記録」: 対戦名＋表示中の候補を logUsage("オーダーを記録") で送り、Apps Script が「オーダー記録」シートに1将〜7将・勝率などを1行で追記（受け口はバージョン2で再デプロイ済み、URL不変）。
- 保存: 自動保存（localStorage `bankubari.state.v1`）＋名前付きスロット（`bankubari.slots.v1`）。JSON書出/読込（team_order.py 互換, `ui`ブロック付き）。
- レート取り込み: 「レートを貼り付け」（`名前 レート`、名前一致で更新）＋「棋譜解析の結果を取り込む」。

### 全ページ共通・スマホ
- 上部に共通リンクバー（オーダー／棋譜解析／使い方／注意事項）。index のリンクは Claudeアプリ版のため絶対URL。
- スマホ（幅640px以下）: index は flex の order で「名簿 → 相手の想定 → 結果 → 詳細設定（`<details id=advBox>`、スマホでは閉じて開始）」、最適化ボタンは画面下に固定、候補は1位のみ表示（「他の候補を表示」）。PCは従来どおり。
- Claudeアプリ版（アーティファクト slug `e6f98b7c-094e-417c-9949-261ffe4a505d`）は index.html 単体。index を変えたら publish_files で更新する。CSPで外部送信不可のため利用記録は動かない。

### 利用記録（2026-12-12 稼働）
- `usage-log.js` の `logUsage(action, data, summary)` を各ページの操作から呼ぶ（`window.logUsage&&` でガード）。
- 送り先1: Google スプレッドシート「団体戦オーダー 利用記録」（作者のDrive）の「log」シート。受け口は単独の Apps Script プロジェクト（ウェブアプリ、実行=自分、アクセス=全員）。URL は usage-log.js の `LOG_URL`。シートIDはリポジトリに書かない（gs 控えは空欄）。列: 日時・端末番号・ページ・操作・要約・端末・起動方法・詳細(JSON)。
- 記録内容: ページを開いた、パスワード成否、各ボタン、最適化（名簿・相手の想定・設定・推奨と上位案）、棋譜解析（棋譜本文・選手名・推定レート・エンジン・秒数）、編成ツールへ送る、エンジン読込の成否。端末番号 = localStorage `bankubari.deviceId.v1` のランダム8桁（個人は特定しない）。注意事項ページで告知済み。
- 送り先2: GoatCounter `https://shogi-oder.goatcounter.com`（ページ表示＋操作名のイベント回数のみ、中身は送らない）。COEP credentialless 下でも動作確認済み。初回訪問は coi-serviceworker の自動再読み込みと重なり1回取りこぼすことがある。
- **ローカル検証時の注意**: LOG_URL が本番シートなので、手元で操作すると実データに混ざる。テスト時はページ側で `window.logUsage=()=>{}` にしてから操作する。
- Apps Script を curl で試す時は `-X POST` を付けない（リダイレクト先にPOSTして 411 になる）。Git Bash からの日本語は文字化けする。

### 連携（kifu.html → index.html）
- 共有キュー localStorage `bankubari.pendingRatings.v1`（`[{name, rating}]`、同名は最新で上書き）。
- kifu側「編成ツールへ送る」で push、index側「棋譜解析の結果を取り込む」で名前一致更新＋キュー消去。同一オリジン前提。検証済み。

## 5. 現在のデプロイ状態
- **2026-12-12 から公開先は Netlify**: `https://shogi-member-tool.netlify.app/`（プロジェクト名 shogi-member-tool、GitHub の main と連携し push で自動デプロイ、ビルドなし）。`_headers` で COOP/COEP(credentialless) を付与（coi-serviceworker は保険で残す）。目的は URL に GitHub アカウント名を出さないこと。index のリンクは Netlify の絶対URL。
- **作業は `dev` ブランチに push し、一通り終わったら main にマージして公開**（作者の指示、2026-12-12）。main への push ごとに Netlify の本番デプロイ＝無料枠300クレジット中15を消費するため。dev は Netlify・GitHub Pages とも公開されない（確認済み）。
- 以下は GitHub Pages 時代の記録。

## 5-旧. GitHub Pages のデプロイ状態（2026-12-12 解決済み）
- リポジトリ: `kokikurozu/shogi_member_tool`。GitHub Pages 有効化済み（Deploy from a branch, main / root）。`.nojekyll` あり。
- URL: `https://kokikurozu.github.io/shogi_member_tool/`。index・kifu とも動作確認済み。
- **解決した問題**: 棋譜ページの「SharedArrayBuffer is not defined」。原因は commit 9407747 の Pages ビルドが失敗（`building` のまま停止）し、CDN参照の古い kifu.html が配信され続けていたこと。commit 2e23a52 の push で再ビルド成功、全ファイル200・バイナリ一致を確認。
- ローカル検証用サーバ: scratchpad の `tools/coi_server.py <root> <port> [--coi]`（COOP/COEP付与・no-store）。ポート 8765 は別アプリが使用中なので使わない。
- 今後デプロイが反映されない時の確認: `gh api repos/kokikurozu/shogi_member_tool/pages/builds/latest` と Actions の「pages build and deployment」の結果を見る。ブラウザ側は Console で `crossOriginIsolated` が true か（false ならハードリロード / SW unregister / Clear site data）。

## 6. 次にやること（優先順）
1. ~~デプロイ確認~~ 済（§5）。
2. ~~NNUE化~~ 済（§3「NNUE化」）。
3. **較正**: floodgate 公開棋譜で「平均勝率損失 → レート」を回帰、暫定バンドを実レート換算に。
4. ~~（任意）頑健な名簿~~ 汎用名簿3種で対応済み（§3「汎用名簿」）。仮想の相手は独立乱数なので、実際の相手名簿の分布で作る余地はある。
5. 利用記録を見て、使われ方に合わせて改善（スプレッドシートの端末番号で並べ替え／GoatCounter のグラフ）。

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

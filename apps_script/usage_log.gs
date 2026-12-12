/**
 * 団体戦オーダー 利用記録の受け口（Google Apps Script）
 * 置き場所: 記録用スプレッドシートの「拡張機能 → Apps Script」に貼り付けて、ウェブアプリとしてデプロイする。
 *   単独の Apps Script プロジェクトに置く場合は、下の SPREADSHEET_ID に記録先シートのIDを入れる。
 * 各ページ(usage-log.js)から POST された JSON を「log」シートに1行ずつ追記する。
 */
const SPREADSHEET_ID = "";   // 空ならこのスクリプトが入っているスプレッドシートに書く
const SHEET_NAME = "log";
const HEADERS = ["日時", "端末番号", "ページ", "操作", "要約", "端末", "起動方法", "詳細(JSON)", "ブラウザ", "開いたURL"];
// 「表示中のオーダーを記録」ボタンの内容は、読みやすい形で別シートにも1行ずつ残す
const ORDER_SHEET = "オーダー記録";
const ORDER_HEADERS = ["日時", "端末番号", "対戦名", "1将", "2将", "3将", "4将", "5将", "6将", "7将",
  "チーム勝率(%)", "期待勝ち盤数", "最悪の相手案(%)", "最強7人の勝率(%)", "候補の順位", "相手案の数", "勝率モデル"];
const MAX_CELL = 49000;      // セルの上限(5万文字)に収める
const MAX_BODY = 300000;     // これより大きい送信は捨てる(いたずら対策)

function doPost(e) {
  const raw = (e && e.postData && e.postData.contents) || "";
  if (raw.length > MAX_BODY) return out("too large");
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse(raw);
    const ss = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(SHEET_NAME);
    if (!sh) {
      sh = ss.insertSheet(SHEET_NAME);
      sh.appendRow(HEADERS);
      sh.setFrozenRows(1);
    } else if (sh.getLastColumn() < HEADERS.length) {
      sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);   // 後から増やした列の見出しを足す
    }
    sh.appendRow([
      new Date(),
      cell(d.id),
      cell(d.page), cell(d.action), cell(d.summary), cell(d.device),
      d.standalone ? "ホーム画面アプリ" : "ブラウザ",
      cell(d.data == null ? "" : JSON.stringify(d.data)),
      cell(d.browser), cell(d.host),
    ]);
    if (d.action === "オーダーを記録" && d.data && d.data.record) {
      const r = d.data.record;
      let so = ss.getSheetByName(ORDER_SHEET);
      if (!so) { so = ss.insertSheet(ORDER_SHEET); so.appendRow(ORDER_HEADERS); so.setFrozenRows(1); }
      const names = (r.order || []).map(p => p && p.name);
      const num = v => (typeof v === "number" && isFinite(v)) ? v : "";
      so.appendRow([new Date(), cell(d.id), cell(r.match)]
        .concat([0, 1, 2, 3, 4, 5, 6].map(i => cell(names[i] || "")))
        .concat([num(r.teamWin), num(r.expectedBoards), num(r.worst), num(r.strongestTeamWin), num(r.rank), num(r.lineups), cell(r.model)]));
    }
    return out("ok");
  } catch (err) {
    return out("error: " + err);
  } finally {
    lock.releaseLock();
  }
}

function doGet() { return out("usage log endpoint"); }

// 文字列化・長さ制限・数式として解釈されないようにする
function cell(v) {
  let s = v == null ? "" : String(v);
  if (s.length > MAX_CELL) s = s.slice(0, MAX_CELL) + "…(省略)";
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function out(s) { return ContentService.createTextOutput(s); }

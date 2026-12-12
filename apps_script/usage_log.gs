/**
 * 団体戦オーダー 利用記録の受け口（Google Apps Script）
 * 置き場所: 記録用スプレッドシートの「拡張機能 → Apps Script」に貼り付けて、ウェブアプリとしてデプロイする。
 *   単独の Apps Script プロジェクトに置く場合は、下の SPREADSHEET_ID に記録先シートのIDを入れる。
 * 各ページ(usage-log.js)から POST された JSON を「log」シートに1行ずつ追記する。
 */
const SPREADSHEET_ID = "";   // 空ならこのスクリプトが入っているスプレッドシートに書く
const SHEET_NAME = "log";
const HEADERS = ["日時", "端末番号", "ページ", "操作", "要約", "端末", "起動方法", "詳細(JSON)"];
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
    }
    sh.appendRow([
      new Date(),
      cell(d.id),
      cell(d.page), cell(d.action), cell(d.summary), cell(d.device),
      d.standalone ? "ホーム画面アプリ" : "ブラウザ",
      cell(d.data == null ? "" : JSON.stringify(d.data)),
    ]);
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

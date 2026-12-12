/* 利用記録: 操作の内容を開発者のGoogleスプレッドシートへ送り、回数を GoatCounter で数える（notes.html「利用記録について」参照）。
   受け口は apps_script/usage_log.gs。LOG_URL が空の間は送らず、コンソールに出すだけ。 */
(function () {
  const LOG_URL = "https://script.google.com/macros/s/AKfycbwRNU1y92ksKSF69_3oitahe-lgwkaaLyLmjyGUih0YfGSnJBqECs8vK9Erv0f8bEtm/exec"; // Apps Script のウェブアプリ(apps_script/usage_log.gs)
  const GOATCOUNTER = "https://shogi-oder.goatcounter.com/count"; // 利用回数のグラフ用（中身は送らない）

  // GoatCounter: ページ表示は自動で数える。操作は名前だけをイベントとして数える
  try {
    const gc = document.createElement("script");
    gc.async = true; gc.crossOrigin = "anonymous"; gc.src = "https://gc.zgo.at/count.js"; gc.dataset.goatcounter = GOATCOUNTER;
    (document.head || document.documentElement).appendChild(gc);
  } catch (e) {}

  const page = (location.pathname.split("/").pop() || "index.html").replace(/\.html$/, "") || "index";
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  function device() {
    const u = navigator.userAgent;
    const ipad = /Mac/.test(u) && navigator.maxTouchPoints > 1;
    const os = /iPhone|iPod/.test(u) ? "iOS" : (/iPad/.test(u) || ipad) ? "iPadOS" : /Android/.test(u) ? "Android"
      : /Windows/.test(u) ? "Windows" : /Mac/.test(u) ? "Mac" : "その他";
    const kind = /iPhone|iPod/.test(u) || (/Android/.test(u) && /Mobile/.test(u)) ? "スマホ"
      : (/iPad|Android/.test(u) || ipad) ? "タブレット" : "PC";
    return kind + "(" + os + ")";
  }

  // ブラウザの種類（LINE などアプリ内のブラウザでは棋譜解析が動かないので、見分けられるようにする）
  function browser() {
    const u = navigator.userAgent, v = re => { const m = u.match(re); return m ? " " + m[1] : ""; };
    if (/ Line\//i.test(u)) return "LINE(アプリ内)";
    if (/Instagram/.test(u)) return "Instagram(アプリ内)";
    if (/FBAN|FBAV|FB_IAB/.test(u)) return "Facebook(アプリ内)";
    if (/Twitter|TwitterAndroid/.test(u)) return "X(アプリ内)";
    if (/Android/.test(u) && /; wv\)/.test(u)) return "Androidアプリ内";
    if (/SamsungBrowser/.test(u)) return "Samsung Internet" + v(/SamsungBrowser\/(\d+)/);
    if (/EdgA?\/|EdgiOS/.test(u)) return "Edge" + v(/Edg(?:A|iOS)?\/(\d+)/);
    if (/OPR\//.test(u)) return "Opera" + v(/OPR\/(\d+)/);
    if (/Firefox|FxiOS/.test(u)) return "Firefox" + v(/(?:Firefox|FxiOS)\/(\d+)/);
    if (/CriOS/.test(u)) return "Chrome" + v(/CriOS\/(\d+)/);
    if (/Chrome\//.test(u)) return "Chrome" + v(/Chrome\/(\d+)/);
    if (/iPhone|iPad|iPod|Macintosh/.test(u) && !/Safari\//.test(u)) return "iOSアプリ内";
    if (/Safari\//.test(u)) return "Safari" + v(/Version\/(\d+)/);
    return "その他";
  }

  // 端末ごとのランダムな番号(誰かは分からない。同じ端末・同じブラウザなら同じ番号)
  function deviceId() {
    const K = "bankubari.deviceId.v1";
    try {
      let id = localStorage.getItem(K);
      if (!id) {
        const b = new Uint8Array(4); crypto.getRandomValues(b);
        id = [...b].map(x => x.toString(16).padStart(2, "0")).join("");
        localStorage.setItem(K, id);
      }
      return id;
    } catch (e) { return "(保存不可)"; }
  }

  window.logUsage = function (action, data, summary) {
    try {
      const rec = { id: deviceId(), page, action, summary: summary || "", data: data == null ? null : data, device: device(), standalone,
        browser: browser(), host: location.host };
      if (action !== "ページを開いた" && window.goatcounter && window.goatcounter.count)
        window.goatcounter.count({ path: page + "/" + action, title: action, event: true });
      if (!LOG_URL) { console.debug("[利用記録]", rec); return; }
      const body = JSON.stringify(rec);
      fetch(LOG_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" },
        body, keepalive: body.length < 60000 }).catch(() => {});
    } catch (e) { /* 記録に失敗してもツールの動作には影響させない */ }
  };

  // ページを開いた記録（棋譜ページは初回に自動で再読み込みされるので、少し待ってから送る）
  window.addEventListener("load", () => setTimeout(() => {
    let from = ""; try { from = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
    window.logUsage("ページを開いた", { from });
  }, 1500));
})();

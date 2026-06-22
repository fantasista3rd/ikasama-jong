/* いかさまーじゃん アクセス解析 (analytics.js)
 *
 * 【Google アナリティクス(GA4)を使う場合】
 *  1. https://analytics.google.com でプロパティを作成し、「測定ID」(G-から始まる10桁前後)を取得
 *  2. 下の GA_MEASUREMENT_ID をその測定IDに書き換える
 *  3. デプロイし直す
 * 未設定（X が残っている）の間は何もしません。
 *
 * 【Cloudflare Web Analytics を使う場合（Cookie不要・お手軽）】
 *  Cloudflare の管理画面で発行されるスニペット <script ... data-cf-beacon> を
 *  index.html の </body> 直前に1行貼るだけ。その場合は GA は使わなくてOKです。
 */

const GA_MEASUREMENT_ID = "G-XXXXXXXXXX"; // ← GA4 の測定ID

(function () {
  if (!GA_MEASUREMENT_ID || /X{4,}/.test(GA_MEASUREMENT_ID)) return; // 未設定なら何もしない
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA_MEASUREMENT_ID);
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID);
})();

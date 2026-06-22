/* いかさまーじゃん 広告（AdSense）連携 (ads.js)
 *
 * 使い方（審査通過後）:
 *  1. 下の ADS_CONFIG.client を自分のパブリッシャーID（ca-pub-XXXXXXXXXXXXXXXX）に書き換える
 *  2. AdSenseで作った広告ユニットのスロットID（10桁）を slotTop / slotBottom に設定
 *  3. enabled を true にする
 *  4. デプロイし直す
 * 設定が未完了（X が残っている / enabled=false）の間は、プレースホルダー枠のまま表示する。
 */

const ADS_CONFIG = {
  client: "ca-pub-XXXXXXXXXXXXXXXX", // ← AdSense パブリッシャーID
  slotTop: "0000000000",            // ← 上部バナーのスロットID
  slotBottom: "0000000000",         // ← 下部バナーのスロットID
  enabled: false,                   // ← 審査通過＆ID設定後に true
};

(function () {
  const cfg = ADS_CONFIG;
  // 未設定なら広告枠を隠して、公開サイトをすっきり見せる
  if (!cfg.enabled || /X{4,}/.test(cfg.client)) {
    ["ad-slot-top", "ad-slot-bottom"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.display = "none";
    });
    return;
  }

  // AdSense ライブラリを読み込む
  const s = document.createElement("script");
  s.async = true;
  s.crossOrigin = "anonymous";
  s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(cfg.client);
  document.head.appendChild(s);

  function mount(id, slot) {
    const box = document.getElementById(id);
    if (!box || !slot || /^0+$/.test(slot)) return;
    box.innerHTML = "";
    box.removeAttribute("aria-hidden");
    const ins = document.createElement("ins");
    ins.className = "adsbygoogle";
    ins.style.display = "block";
    ins.setAttribute("data-ad-client", cfg.client);
    ins.setAttribute("data-ad-slot", slot);
    ins.setAttribute("data-ad-format", "auto");
    ins.setAttribute("data-full-width-responsive", "true");
    box.appendChild(ins);
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { /* noop */ }
  }

  // DOM 構築後に枠へ広告ユニットを差し込む
  window.addEventListener("load", function () {
    mount("ad-slot-top", cfg.slotTop);
    mount("ad-slot-bottom", cfg.slotBottom);
  });
})();

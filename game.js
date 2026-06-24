/* いかさまーじゃん (ikasama-jong)
 * STEP 1（高級雀魂風・微調整版）
 *  - 牌は自前描画。筒子/索子は実際の牌に近い配置、白は無地
 *  - 両隣の手牌は横向き／他家の河は席に合わせて回転
 *  - 自動ツモ／手牌は横一列／王牌＋ドラ／風・点数・場の展望
 * ※ 役判定・点数計算・鳴き・イカサマは後のSTEPで実装する。
 */

const SUITS = ["m", "p", "s", "z"];
const KAN = ["一", "二", "三", "四", "五", "六", "七", "八", "九"];

// 筒子・索子の「1行あたりの個数」配置（実際の牌に近い形）
const PIN_ROWS = { 1: [1], 2: [1, 1], 3: [1, 1, 1], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [3, 2, 2], 8: [2, 2, 2, 2], 9: [3, 3, 3] };
const SOU_ROWS = { 1: [1], 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [3, 3], 7: [1, 3, 3], 8: [4, 4], 9: [3, 3, 3] };

// 各玉/竹の色（b=青 g=緑 r=赤）。未指定はデフォルト色
const PIN_COLORS = {
  2: ["b", "b"], 3: ["b", "r", "b"], 4: ["b", "b", "b", "b"],
  5: ["b", "b", "r", "b", "b"], 6: ["r", "r", "b", "b", "b", "b"],
  7: ["r", "r", "r", "b", "b", "b", "b"], 8: ["b", "b", "b", "b", "b", "b", "b", "b"],
  9: ["b", "b", "b", "r", "r", "r", "b", "b", "b"],
};
const SOU_COLORS = {
  2: ["g", "g"], 3: ["g", "g", "g"], 4: ["g", "g", "g", "g"],
  5: ["g", "g", "r", "g", "g"], 6: ["g", "g", "g", "g", "g", "g"],
  7: ["r", "g", "g", "g", "g", "g", "g"], 8: ["g", "g", "g", "g", "g", "g", "g", "g"],
  9: ["g", "r", "g", "g", "r", "g", "g", "r", "g"],
};
const COLOR_CLASS = { b: "", g: " green", r: " red" };       // 筒子（既定=青）
const BAR_COLOR_CLASS = { g: "", b: " blue", r: " red" };    // 索子（既定=緑）

function tileOrder(t) { return SUITS.indexOf(t.suit) * 10 + t.rank; }
function sameTile(a, b) { return a.suit === b.suit && a.rank === b.rank; }
function suitClass(t) {
  return t.suit === "m" ? "man" : t.suit === "p" ? "pin" : t.suit === "s" ? "sou" : "honor";
}

function doraFromIndicator(t) {
  if (t.suit === "z") {
    if (t.rank <= 4) return { suit: "z", rank: (t.rank % 4) + 1 };
    return { suit: "z", rank: t.rank === 7 ? 5 : t.rank + 1 };
  }
  return { suit: t.suit, rank: t.rank === 9 ? 1 : t.rank + 1 };
}

// ===== 牌の図柄HTML =====
function faceHTML(t) {
  if (t.suit === "m") {
    return `<div class="face m-face"><span class="m-num">${KAN[t.rank - 1]}</span><span class="m-suit">萬</span></div>`;
  }
  if (t.suit === "p") {
    // 1筒は大きい多色玉
    if (t.rank === 1) return `<div class="face"><span class="pin1"></span></div>`;
    const rows = PIN_ROWS[t.rank];
    const colors = PIN_COLORS[t.rank] || [];
    let html = "", idx = 0;
    rows.forEach((n) => {
      let row = "";
      for (let i = 0; i < n; i++) {
        row += `<span class="pip${COLOR_CLASS[colors[idx]] || ""}"></span>`;
        idx++;
      }
      html += `<div class="prow">${row}</div>`;
    });
    const cls = t.rank === 3 ? " diag3" : t.rank === 7 ? " p7" : "";
    return `<div class="face"><div class="pat pin${cls}">${html}</div></div>`;
  }
  if (t.suit === "s") {
    // 1索は鳥
    if (t.rank === 1)
      return `<div class="face"><div class="sou1"><span class="sou1-head"></span><span class="bar sou1-body"></span></div></div>`;
    // 8索：4隅の縦棒＋上「^」下「v」のシェブロン（中央に菱形の空き）
    if (t.rank === 8)
      return `<div class="face"><div class="sou8">` +
        `<span class="bar v tl"></span><span class="bar v tr"></span>` +
        `<span class="bar v bl"></span><span class="bar v br"></span>` +
        `<span class="bar d tcl"></span><span class="bar d tcr"></span>` +
        `<span class="bar d bcl"></span><span class="bar d bcr"></span>` +
        `</div></div>`;
    const rows = SOU_ROWS[t.rank];
    const colors = SOU_COLORS[t.rank] || [];
    let html = "", idx = 0;
    rows.forEach((n) => {
      let row = "";
      for (let i = 0; i < n; i++) {
        row += `<span class="bar${BAR_COLOR_CLASS[colors[idx]] || ""}"></span>`;
        idx++;
      }
      html += `<div class="prow">${row}</div>`;
    });
    const extra = t.rank === 5 ? " q5" : "";
    return `<div class="face"><div class="pat sou${extra}">${html}</div></div>`;
  }
  // 字牌
  if (t.rank === 5) return `<div class="face"></div>`; // 白＝無地
  const Z = { 1: ["東", "z-ton"], 2: ["南", "z-nan"], 3: ["西", "z-sha"], 4: ["北", "z-pei"], 6: ["發", "z-hatsu"], 7: ["中", "z-chun"] };
  const [ch, cls] = Z[t.rank];
  return `<div class="face"><span class="z-char ${cls}">${ch}</span></div>`;
}

// ===== 山の生成 =====
function buildWall() {
  const wall = [];
  let id = 0;
  const ranks = { m: 9, p: 9, s: 9, z: 7 };
  for (const suit of SUITS)
    for (let r = 1; r <= ranks[suit]; r++)
      for (let n = 0; n < 4; n++) wall.push({ suit, rank: r, id: id++ });
  return wall;
}
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ===== ゲーム状態 =====
// 席: 0=あなた(東/下) 1=下家(南/右) 2=対面(西/上) 3=上家(北/左)
const SEAT_IDS = ["bottom", "right", "top", "left"];
let state = null;

const WIND_CHARS = ["東", "南", "西", "北"];

// タイトル画面に戻る（モード選択へ）
function showTitle() {
  const t = document.getElementById("title-screen");
  if (t) t.style.display = "flex";
}

// ゲーム開始（type: 'tonpuu'=東風戦 / 'hanchan'=半荘戦）
function startGame(type) {
  state = {
    scores: [25000, 25000, 25000, 25000],
    round: 1,
    honba: 0,
    dealer: 0,
    riichiSticks: 0,
    meter: 40,
    heat: 0,
    gameType: type,
    totalKyoku: type === "hanchan" ? 8 : 4, // 東風=4局 / 半荘=8局（東4＋南4）
    nakiOn: true, // 鳴き確認（ポン/チー/カン）を出すか
  };
  const t = document.getElementById("title-screen");
  if (t) t.style.display = "none";
  beginKyoku();
}

// 場風（東場=1 / 南場=2）
function roundWindRank() { return state.round <= 4 ? 1 : 2; }

// 1局のセットアップ
function beginKyoku() {
  const wall = shuffle(buildWall());
  const deadWall = wall.splice(0, 14);
  const doraIndicators = [deadWall[4]];

  const hands = [[], [], [], []];
  for (let i = 0; i < 13; i++)
    for (let s = 0; s < 4; s++) hands[s].push(wall.pop());
  hands.forEach((h) => h.sort((a, b) => tileOrder(a) - tileOrder(b)));

  state.wall = wall;
  state.deadWall = deadWall;
  state.doraIndicators = doraIndicators;
  state.uraIndicators = [deadWall[5]]; // 裏ドラ（リーチ和了時のみ使用）
  state.hands = hands;
  state.melds = [[], [], [], []]; // 各家の鳴き（副露）
  state.discards = [[], [], [], []];
  state.riichi = [false, false, false, false];
  state.ippatsu = [false, false, false, false];
  state.drawn = null;
  state.justDrew = false; // ツモ直後フラグ（嶺上・ツモ和了判定用）
  state.rinshan = false;
  state.busy = false;
  state.afterCall = false; // 鳴き後の打牌待ち
  state.winResult = null;
  state.gen = (state.gen || 0) + 1; // 局世代（古いタイマー無視用）
  state.xray = false; // 透視（覗き見）
  state.heat = Math.max(0, (state.heat || 0) - 0.03); // ヒートは局ごとに少し冷める
  state.phase = "play";
  state.turn = state.dealer; // 親からツモ開始

  document.getElementById("btn-next").style.display = "none";
  document.getElementById("result-overlay").style.display = "none";
  hideCallBar();
  render();
  advanceTurn();
}

// 席sの風（親基準・打順 0→1→2→3）
function windOf(s) { return WIND_CHARS[(s - state.dealer + 4) % 4]; }
function seatWindRank(s) { return ((s - state.dealer + 4) % 4) + 1; }
function isDealerSeat(s) { return s === state.dealer; }
function isMenzen(s) { return state.melds[s].every((m) => m.type === "ankan"); }

// 和了評価（役があれば結果、無ければ null）
function evalWin(seat, winTile, isTsumo, extra) {
  extra = extra || {};
  const concealed = state.hands[seat].concat([winTile]);
  const melds = state.melds[seat].map((m) => ({ type: m.type, tiles: m.tiles }));
  return window.IJScore.evaluateHand({
    concealed, melds, winTile, isTsumo,
    seatWind: seatWindRank(seat), roundWind: roundWindRank(), isDealer: isDealerSeat(seat),
    riichi: state.riichi[seat], ippatsu: state.ippatsu[seat],
    doraInd: state.doraIndicators, uraInd: state.uraIndicators,
    haitei: extra.haitei || false, houtei: extra.houtei || false,
    rinshan: extra.rinshan || false, chankan: extra.chankan || false,
  });
}

function isTenpai(seat) {
  const melds = state.melds[seat].map((m) => ({ type: m.type, tiles: m.tiles }));
  return window.IJScore.waitTiles(state.hands[seat], melds).length > 0;
}
// 振聴：自分の待ち牌が自分の河にある
function isFuriten(seat) {
  const melds = state.melds[seat].map((m) => ({ type: m.type, tiles: m.tiles }));
  const waits = window.IJScore.waitTiles(state.hands[seat], melds);
  const own = new Set(state.discards[seat].map((t) => window.IJScore.tIdx(t)));
  if (waits.some((w) => own.has(w))) return true;
  return !!state.riichiFuriten && state.riichiFuriten[seat];
}

// ===== 描画 =====
function makeTileEl(t, { size = "", faceDown = false, tsumo = false } = {}) {
  const el = document.createElement("div");
  el.className = "tile " + (t ? suitClass(t) : "");
  if (size) el.classList.add(size);
  if (tsumo) el.classList.add("tsumo");
  if (faceDown) el.classList.add("back");
  else el.innerHTML = faceHTML(t);
  return el;
}

// 牌を席向きに回すラッパー
function slotWrap(el, seat, size) {
  const s = document.createElement("div");
  s.className = `slot s-${seat} ${size}`;
  s.appendChild(el);
  return s;
}

function render() {
  document.getElementById("wall-count").textContent = state.wall.length;
  const nakiBtn = document.getElementById("btn-naki");
  if (nakiBtn) nakiBtn.textContent = "鳴き: " + (state.nakiOn ? "ON" : "OFF");
  const bafu = roundWindRank() === 1 ? "東" : "南";
  document.getElementById("round-name").textContent = bafu + (((state.round - 1) % 4) + 1) + "局";
  const bafuEl = document.getElementById("bafu"); if (bafuEl) bafuEl.textContent = bafu;
  document.getElementById("honba").textContent = state.honba;

  // 手番・状況ラベル
  const label = document.getElementById("turn-label");
  if (state.phase === "ryuukyoku") label.textContent = "流局";
  else if (state.phase === "abort") label.textContent = "途中流局：" + (state.abortReason || "");
  else if (state.phase === "end") label.textContent = "終局";
  else if (state.phase === "callwait") label.textContent = "鳴く？（ボタンで選択）";
  else label.textContent = state.turn === 0
    ? ((state.drawn || state.afterCall) ? "あなたの番（捨てる牌をクリック）" : "あなたの番…")
    : "CPUの番…";

  // 点数・風・親・手番ハイライト
  ["bottom", "right", "top", "left"].forEach((seat, s) => {
    document.getElementById("pt-" + seat).textContent = state.scores[s];
    document.getElementById("wind-" + seat).textContent = windOf(s);
    document.getElementById("oya-" + seat).textContent = (s === state.dealer) ? "親" : "";
    const np = document.getElementById("np-" + seat);
    np.classList.toggle("dealer", s === state.dealer);
    np.classList.toggle("turn", state.phase === "play" && s === state.turn);
    np.classList.toggle("riichi-on", !!(state.riichi && state.riichi[s]));
    np.classList.toggle("winner", state.phase === "win" && state.winResult && s === state.winResult.winner);
    const stick = document.getElementById("rstick-" + seat);
    if (stick) stick.classList.toggle("show", !!(state.riichi && state.riichi[s]));
  });

  // ドラ表示牌
  const doraBox = document.getElementById("dora-tiles");
  doraBox.innerHTML = "";
  const dummy = { suit: "z", rank: 1 };
  state.doraIndicators.forEach((t) => doraBox.appendChild(makeTileEl(t, { size: "small" })));
  for (let k = state.doraIndicators.length; k < 5; k++)
    doraBox.appendChild(makeTileEl(dummy, { size: "small", faceDown: true }));

  // 自分の手牌（横一列）＋ツモ牌。ツモ牌の有無で左の牌がズレないよう、無いときは透明スペーサーを置く
  const ph = document.getElementById("player-hand");
  ph.innerHTML = "";
  const dimSet = state.dimExcept ? new Set(state.dimExcept) : null;
  state.hands[0].forEach((t, idx) => {
    const el = makeTileEl(t);
    if (dimSet && !dimSet.has(window.IJScore.tIdx(t))) el.classList.add("dimmed");
    el.addEventListener("click", () => onPlayerDiscard(idx, false));
    ph.appendChild(el);
  });
  if (state.drawn) {
    const el = makeTileEl(state.drawn, { tsumo: true });
    if (dimSet && !dimSet.has(window.IJScore.tIdx(state.drawn))) el.classList.add("dimmed");
    el.addEventListener("click", () => onPlayerDiscard(null, true));
    ph.appendChild(el);
  } else {
    const sp = makeTileEl(dummy, { tsumo: true }); // 場所取りの透明スペーサー
    sp.classList.add("tsumo-spacer");
    ph.appendChild(sp);
  }

  // 相手の手牌（透視ONなら表向き）
  const reveal = !!state.xray;
  const box2 = document.getElementById("hand-top");
  box2.innerHTML = "";
  state.hands[2].forEach((t) => box2.appendChild(makeTileEl(reveal ? t : dummy, { size: "small", faceDown: !reveal })));

  [["right", 1], ["left", 3]].forEach(([seat, s]) => {
    const box = document.getElementById("hand-" + seat);
    box.innerHTML = "";
    state.hands[s].forEach((t) => {
      const el = makeTileEl(reveal ? t : dummy, { size: "tiny", faceDown: !reveal });
      box.appendChild(slotWrap(el, seat, "tiny"));
    });
  });

  // 河（捨て牌）は差分のみ更新（毎回作り直さない）
  renderDiscards();

  if (typeof updateCheatUI === "function") updateCheatUI();

  // 鳴き（副露）：各家の向きに回転して表示
  SEAT_IDS.forEach((seat, s) => renderMelds(seat, s));

  updateTenpaiInfo();
}

// 自分が聴牌（またはリーチ）なら待ち牌を表示
function updateTenpaiInfo() {
  const box = document.getElementById("tenpai-info");
  if (!box) return;
  if (!state || state.phase === "win" || state.phase === "end") { box.classList.remove("show"); return; }
  const melds = state.melds[0].map((m) => ({ type: m.type, tiles: m.tiles }));
  const waits = window.IJScore.waitTiles(state.hands[0], melds);
  if (!waits.length) { box.classList.remove("show"); return; }
  document.getElementById("tenpai-label").textContent = (state.riichi[0] ? "リーチ" : "聴牌") + " 待ち";
  const wb = document.getElementById("wait-tiles");
  wb.innerHTML = "";
  waits.sort((a, b) => a - b).forEach((i) => wb.appendChild(makeTileEl(window.IJScore.idxToTile(i), { size: "small" })));
  box.classList.add("show");
}

// リーチ演出
function riichiFlashShow() {
  const f = document.getElementById("riichi-flash");
  if (!f) return;
  f.style.display = "flex";
  const band = f.querySelector(".riichi-band");
  band.style.animation = "none"; void band.offsetWidth; band.style.animation = "";
  setTimeout(() => { f.style.display = "none"; }, 1100);
}

// 河（捨て牌）の差分更新：既存の牌は作り直さず、増えたぶんだけ追加する
function renderDiscards() {
  SEAT_IDS.forEach((seat, s) => {
    const pile = document.getElementById("discard-" + seat);
    const tiles = state.discards[s];
    // 取り上げ等で減った／配り直し時はその河だけ作り直す
    if (pile.children.length > tiles.length) pile.innerHTML = "";
    // 不足分だけ追加（新しく置いた牌だけアニメする）
    for (let i = pile.children.length; i < tiles.length; i++) {
      pile.appendChild(slotWrap(makeTileEl(tiles[i], { size: "small" }), seat, "small"));
    }
    // 最新の打牌の強調を付け替え
    const last = tiles.length - 1;
    [...pile.children].forEach((c, i) => c.classList.toggle("fresh", s === state.lastDiscardSeat && i === last));
  });
}

// 席の基本回転角（その家の向き）
const SEAT_ROT = { bottom: 0, right: -90, top: 180, left: 90 };
// 回転した牌を正しい外形で置くラッパー
function rotTile(t, size, deg, faceDown) {
  const norm = ((deg % 360) + 360) % 360;
  const w = document.createElement("div");
  w.className = "mt-rot r" + norm + (size ? " " + size : "");
  w.appendChild(makeTileEl(t, { size, faceDown }));
  return w;
}
function renderMelds(seat, s) {
  const box = document.getElementById("meld-" + seat);
  box.innerHTML = "";
  const size = seat === "bottom" ? "" : "small";
  const base = SEAT_ROT[seat];
  const vertical = seat === "left" || seat === "right";
  box.classList.toggle("melds-vertical", vertical);
  state.melds[s].forEach((m) => {
    const g = document.createElement("div");
    g.className = "meld" + (vertical ? " meld-v" : "");
    if (m.type === "ankan") {
      m.tiles.forEach((t, i) => g.appendChild(rotTile(t, size, base, i === 0 || i === 3)));
    } else {
      m.tiles.forEach((t, i) => {
        if (i === m.calledIndex) {
          g.appendChild(rotTile(t, size, base + 90)); // 鳴いた牌は枠内で90°
          if (m.type === "kakan" && m.added) g.appendChild(rotTile(m.added, size, base + 90));
        } else {
          g.appendChild(rotTile(t, size, base));
        }
      });
    }
    box.appendChild(g);
  });
}

// 安全なタイマー：局が変わったタイマーは無視し、例外時も busy を解除して固まらせない
function later(ms, fn) {
  const gen = state.gen;
  setTimeout(() => {
    if (!state || state.gen !== gen) return; // 別の局のタイマー → 無視
    try { fn(); }
    catch (e) {
      state.busy = false;
      window.__ijErr = (window.__ijErr || "") + e.message + " @ " + ((e.stack || "").split("\n")[1] || "") + " || ";
      console.error("ikasama-jong error:", e);
      try { render(); } catch (_) { }
    }
  }, ms);
}

// ===== 手番エンジン =====
// 現在の手番を処理して次へ。席0=プレイヤーは打牌待ち、それ以外はCPU自動。
function advanceTurn() {
  if (state.phase !== "play") return;
  if (state.wall.length === 0) return ryuukyoku();

  if (state.turn === 0) {
    // プレイヤー：自動ツモ → ツモ/リーチ/カン/九種の選択肢
    later(300, () => {
      if (state.phase !== "play" || state.turn !== 0 || state.drawn) return;
      state.drawn = state.wall.pop();
      state.meter = Math.min(100, (state.meter || 0) + 10); // ツモでゲージ充填
      // ツモ和了の成否を一発有効のうちに確定して保存
      state.pendingTsumo = evalWin(0, state.drawn, true, { haitei: state.wall.length === 0, rinshan: state.rinshan });
      state.rinshan = false;
      render();
      if (state.riichi[0]) {
        // リーチ中：ツモのみ確認、無ければ自動ツモ切り
        if (state.pendingTsumo) showHumanTurnBar();
        else later(550, autoTsumogiri);
      } else {
        showHumanTurnBar();
      }
    });
  } else {
    // CPU
    state.busy = true;
    render();
    const s = state.turn;
    later(420, () => {
      if (state.phase !== "play") { state.busy = false; return; }
      if (state.wall.length === 0) { state.busy = false; return ryuukyoku(); }
      const tenpai13 = isTenpai(s);
      const drew = state.wall.pop();
      // ツモ和了？
      const tw = evalWin(s, drew, true, { haitei: state.wall.length === 0, rinshan: state.rinshan });
      state.rinshan = false;
      if (tw) { state.busy = false; return declareTsumo(s, drew, tw); }
      state.ippatsu[s] = false; // ツモらなければ一発は消える
      state.hands[s].push(drew);
      state.hands[s].sort((a, b) => tileOrder(a) - tileOrder(b));
      if (canKyuushu(s)) { state.busy = false; return declareKyuushu(s); }
      let di;
      if (state.riichi[s]) {
        di = state.hands[s].findIndex((t) => sameTile(t, drew)); // ツモ切り固定
      } else if (isMenzen(s) && state.wall.length >= 4 && tenpai13 && Math.random() < 0.9) {
        declareRiichi(s); // 門前テンパイ → リーチ宣言してツモ切り
        di = state.hands[s].findIndex((t) => sameTile(t, drew));
      } else {
        di = cpuChooseDiscard(s);
      }
      const discard = state.hands[s].splice(di, 1)[0];
      state.hands[s].sort((a, b) => tileOrder(a) - tileOrder(b));
      state.discards[s].push(discard);
      state.busy = false;
      render();
      afterDiscard(s, discard);
    });
  }
}

function autoTsumogiri() {
  if (state.phase !== "play" || state.turn !== 0 || !state.drawn) return;
  const t = state.drawn; state.drawn = null;
  state.ippatsu[0] = false;
  state.discards[0].push(t);
  render();
  afterDiscard(0, t);
}

// ===== プレイヤーの打牌 =====
function onPlayerDiscard(idx, fromDraw) {
  if (state.phase !== "play" || state.turn !== 0 || state.busy) return;
  if (state.riichi[0]) return; // リーチ中は手出し不可（自動ツモ切り）
  if (!state.drawn && !state.afterCall) return; // 捨てる牌が無い
  hideCallBar(); // ボタンを消す
  let discardTile;
  if (fromDraw) {
    discardTile = state.drawn;
    state.drawn = null;
  } else {
    discardTile = state.hands[0][idx];
    state.hands[0].splice(idx, 1);
    if (state.drawn) { state.hands[0].push(state.drawn); state.drawn = null; }
    state.hands[0].sort((a, b) => tileOrder(a) - tileOrder(b));
  }
  state.afterCall = false;
  state.ippatsu[0] = false; // 通常打牌で一発の窓は閉じる
  // リーチ宣言保留 → 打牌後テンパイなら成立（一発フラグはここで再セット）
  if (state.riichiPending) {
    state.riichiPending = false;
    if (isTenpai(0)) declareRiichi(0);
  }
  state.discards[0].push(discardTile);
  render();
  afterDiscard(0, discardTile);
}

// ===== 打牌後：ロン → 鳴き → 次へ =====
function afterDiscard(from, tile) {
  state.lastDiscardSeat = from; // 最新の打牌を強調表示
  // ロン判定（from以外を打順で）
  const ronSeats = [];
  for (let d = 1; d <= 3; d++) {
    const s = (from + d) % 4;
    if (isFuriten(s)) continue;
    const r = evalWin(s, tile, false, { houtei: state.wall.length === 0 });
    if (r) ronSeats.push({ seat: s, result: r });
  }
  if (ronSeats.length) {
    const human = ronSeats.find((x) => x.seat === 0);
    if (human) { showRonBar(human, from, tile, ronSeats); return; }
    const win = ronSeats[0]; // 頭ハネ（打順先）
    state.busy = true; render();
    later(700, () => applyWin(win.seat, win.result, from, tile, false));
    return;
  }
  // 人間（席0）が鳴けるか（鳴きOFFのときは確認を出さずスキップ）
  if (from !== 0 && state.nakiOn) {
    const opts = humanCallOptions(from, tile);
    if (opts.length) { showCallBar(opts, from, tile); return; }
  }
  // CPUの鳴き（役牌ポンを時々）
  const cpu = decideCpuCall(from, tile);
  if (cpu) { state.busy = true; render(); later(550, () => execCall(cpu.seat, cpu.type, cpu.tiles, from, tile)); return; }
  proceedAfter(from);
}

// ロン選択バー（人間）
function showRonBar(human, from, tile, ronSeats) {
  state.phase = "callwait";
  const bar = document.getElementById("call-bar");
  bar.innerHTML = "";
  const ron = document.createElement("button");
  ron.textContent = "ロン";
  ron.addEventListener("click", () => { state.phase = "play"; hideCallBar(); applyWin(0, human.result, from, tile, false); });
  bar.appendChild(ron);
  const skip = document.createElement("button");
  skip.textContent = "スキップ"; skip.className = "skip";
  skip.addEventListener("click", () => {
    state.phase = "play"; hideCallBar();
    if (!state.riichiFuriten) state.riichiFuriten = [false, false, false, false];
    if (state.riichi[0]) state.riichiFuriten[0] = true; // リーチ後の見逃しは永久振聴
    // 残りのCPUロン
    const cpu = ronSeats.find((x) => x.seat !== 0);
    if (cpu) { state.busy = true; render(); later(500, () => applyWin(cpu.seat, cpu.result, from, tile, false)); return; }
    // 鳴き判定へ
    const co = decideCpuCall(from, tile);
    if (co) { state.busy = true; render(); later(450, () => execCall(co.seat, co.type, co.tiles, from, tile)); return; }
    proceedAfter(from);
  });
  bar.appendChild(skip);
  bar.style.display = "";
  render();
}

function proceedAfter(from) {
  if (state.phase !== "play") return;
  if (checkSuufonRenda()) return abort("四風連打"); // 1巡目全員同じ風 → 途中流局
  if (state.wall.length === 0) return ryuukyoku();
  state.turn = (from + 1) % 4;
  render();
  advanceTurn();
}

// 1巡目に全員が同じ風牌を捨てた（鳴き無し）
function checkSuufonRenda() {
  if (state.melds.some((m) => m.length)) return false;
  if (!state.discards.every((d) => d.length === 1)) return false;
  const f = state.discards[0][0];
  if (f.suit !== "z" || f.rank > 4) return false;
  return state.discards.every((d) => d[0].suit === "z" && d[0].rank === f.rank);
}

// ===== 鳴き判定 =====
function countInHand(s, t) { return state.hands[s].filter((x) => x.suit === t.suit && x.rank === t.rank).length; }
function hasTile(s, suit, rank) { return state.hands[s].some((x) => x.suit === suit && x.rank === rank); }

// チーの組み合わせ（下家＝打牌者の次の席のみ）
function chiPatterns(s, t) {
  if (t.suit === "z") return [];
  const pats = [];
  const need = (a, b) => hasTile(s, t.suit, a) && hasTile(s, t.suit, b);
  if (t.rank >= 3 && need(t.rank - 2, t.rank - 1)) pats.push([t.rank - 2, t.rank - 1]);
  if (t.rank >= 2 && t.rank <= 8 && need(t.rank - 1, t.rank + 1)) pats.push([t.rank - 1, t.rank + 1]);
  if (t.rank <= 7 && need(t.rank + 1, t.rank + 2)) pats.push([t.rank + 1, t.rank + 2]);
  return pats;
}

// 人間が鳴ける選択肢
function humanCallOptions(from, t) {
  const opts = [];
  const cnt = countInHand(0, t);
  if (cnt >= 3) opts.push({ type: "kan" });
  if (cnt >= 2) opts.push({ type: "pon" });
  if (from === 3 /* 上家＝席0の左 */ && chiPatterns(0, t).length) opts.push({ type: "chi" });
  return opts;
}

// 役牌か（三元牌＝白發中、場風、自風）
function isYakuhai(seat, t) {
  if (t.suit !== "z") return false;
  if (t.rank >= 5) return true;              // 白發中
  if (t.rank === roundWindRank()) return true; // 場風
  return t.rank === ((seat - state.dealer + 4) % 4) + 1; // 自風
}

// CPUの鳴き判断（役牌ポンのみ・確率的）
function decideCpuCall(from, t) {
  for (let d = 1; d <= 3; d++) {
    const s = (from + d) % 4;
    if (s === 0) continue;            // 人間は別処理
    if (countInHand(s, t) >= 2 && isYakuhai(s, t) && Math.random() < 0.85)
      return { seat: s, type: "pon", tiles: null };
  }
  return null;
}

// ===== 鳴きの実行 =====
function takeFromHand(s, suit, rank, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const i = state.hands[s].findIndex((x) => x.suit === suit && x.rank === rank);
    out.push(state.hands[s].splice(i, 1)[0]);
  }
  return out;
}

// 副露を組む。鳴いた牌は「誰から鳴いたか」で左/中/右に置く
//  rel=(from-seat)%4 : 3=上家→左, 2=対面→中, 1=下家→右
function buildMeld(seat, type, concealed, called, from) {
  const rel = (from - seat + 4) % 4;
  const tiles = [...concealed];
  const pos = rel === 3 ? 0 : rel === 1 ? tiles.length : 1;
  tiles.splice(pos, 0, called);
  return { type, from, tiles, calledIndex: pos };
}

function execCall(seat, type, _tiles, from, t) {
  hideCallBar();
  state.busy = false;
  state.ippatsu = [false, false, false, false]; // 鳴きで全員の一発が消える
  // 打牌者の河から鳴かれた牌を取り上げる（最新の捨て牌）
  state.discards[from].pop();

  if (type === "pon") {
    const used = takeFromHand(seat, t.suit, t.rank, 2);
    state.melds[seat].push(buildMeld(seat, "pon", used, { ...t }, from));
  } else if (type === "kan") {
    const used = takeFromHand(seat, t.suit, t.rank, 3);
    state.melds[seat].push(buildMeld(seat, "kan", used, { ...t }, from));
    // 嶺上牌（王牌の末尾から）を補充
    if (state.deadWall.length) state.hands[seat].push(state.deadWall.pop());
  } else if (type === "chi") {
    const pat = (_tiles && _tiles.length === 2) ? _tiles : chiPatterns(seat, t)[0]; // 選んだ形 or 既定
    const used = [
      takeFromHand(seat, t.suit, pat[0], 1)[0],
      takeFromHand(seat, t.suit, pat[1], 1)[0],
    ].sort((a, b) => a.rank - b.rank);
    state.melds[seat].push(buildMeld(seat, "chi", used, { ...t }, from));
  }
  state.hands[seat].sort((a, b) => tileOrder(a) - tileOrder(b));

  // 鳴いた人が打牌する番（ツモなし）
  state.turn = seat;
  if (seat === 0) {
    state.afterCall = true;
    render();
  } else {
    state.busy = true;
    render();
    later(500, () => {
      state.busy = false;
      const di = cpuChooseDiscard(seat);
      const disc = state.hands[seat].splice(di, 1)[0];
      state.hands[seat].sort((a, b) => tileOrder(a) - tileOrder(b));
      state.discards[seat].push(disc);
      render();
      afterDiscard(seat, disc);
    });
  }
}

// ===== 鳴きボタンUI =====
function showCallBar(opts, from, t) {
  state.phase = "callwait";
  const bar = document.getElementById("call-bar");
  bar.innerHTML = "";
  const labels = { pon: "ポン", chi: "チー", kan: "カン" };
  opts.forEach((o) => {
    const b = document.createElement("button");
    b.textContent = labels[o.type];
    if (o.type === "chi") {
      b.addEventListener("click", () => chooseChi(from, t)); // チーは形が複数あれば選ばせる
    } else {
      b.addEventListener("click", () => { state.phase = "play"; execCall(0, o.type, null, from, t); });
    }
    bar.appendChild(b);
  });
  bar.appendChild(makeSkipButton(from, t));
  bar.style.display = "";
  render();
}

function makeSkipButton(from, t) {
  const skip = document.createElement("button");
  skip.textContent = "スキップ";
  skip.className = "skip";
  skip.addEventListener("click", () => {
    state.dimExcept = null;
    state.phase = "play";
    hideCallBar();
    const cpu = decideCpuCall(from, t);
    if (cpu) { state.busy = true; render(); later(400, () => execCall(cpu.seat, cpu.type, cpu.tiles, from, t)); }
    else proceedAfter(from);
  });
  return skip;
}

// チーの形が複数あるとき選ばせる（対象牌以外を暗くする）
function chooseChi(from, t) {
  const patterns = chiPatterns(0, t);
  if (patterns.length <= 1) { state.phase = "play"; execCall(0, "chi", patterns[0], from, t); return; }
  // 候補に使う牌だけ明るく、他は暗く
  const keep = new Set([window.IJScore.tIdx(t)]);
  patterns.forEach((p) => p.forEach((r) => keep.add(window.IJScore.tIdx({ suit: t.suit, rank: r }))));
  state.dimExcept = [...keep];
  const bar = document.getElementById("call-bar");
  bar.innerHTML = "";
  patterns.forEach((p) => {
    const b = document.createElement("button");
    [p[0], t.rank, p[1]].sort((a, b2) => a - b2).forEach((r) => b.appendChild(makeTileEl({ suit: t.suit, rank: r }, { size: "small" })));
    b.addEventListener("click", () => { state.dimExcept = null; state.phase = "play"; execCall(0, "chi", p, from, t); });
    bar.appendChild(b);
  });
  bar.appendChild(makeSkipButton(from, t));
  bar.style.display = "";
  render(); // 暗転を反映
}

function hideCallBar() {
  const bar = document.getElementById("call-bar");
  if (bar) { bar.style.display = "none"; bar.innerHTML = ""; }
}

// ===== 自分の番の選択肢（九種九牌・暗槓・加槓） =====
function countYaochuTypes(tiles) {
  const set = new Set();
  tiles.forEach((t) => {
    if (t.suit === "z") set.add("z" + t.rank);
    else if (t.rank === 1 || t.rank === 9) set.add(t.suit + t.rank);
  });
  return set.size;
}

// 九種九牌：鳴き無し・第一ツモ時に么九9種以上
function canKyuushu(seat) {
  if (state.melds.some((m) => m.length)) return false;
  if (state.discards[seat].length !== 0) return false;
  const tiles = seat === 0 ? state.hands[0].concat(state.drawn ? [state.drawn] : []) : state.hands[seat];
  if (tiles.length < 14) return false; // ツモ後のみ
  return countYaochuTypes(tiles) >= 9;
}
function declareKyuushu(seat) { abort("九種九牌"); }

// 暗槓・加槓の候補（手牌＋ツモ牌から）
function selfKanOptions() {
  const combined = state.hands[0].concat(state.drawn ? [state.drawn] : []);
  const counts = {};
  combined.forEach((t) => { const k = t.suit + t.rank; counts[k] = (counts[k] || 0) + 1; });
  const res = [];
  Object.keys(counts).forEach((k) => {
    if (counts[k] === 4) { const t = combined.find((x) => x.suit + x.rank === k); res.push({ type: "ankan", suit: t.suit, rank: t.rank }); }
  });
  state.melds[0].forEach((m) => {
    if (m.type === "pon") {
      const mt = m.tiles[0];
      if (combined.some((x) => x.suit === mt.suit && x.rank === mt.rank)) res.push({ type: "kakan", suit: mt.suit, rank: mt.rank });
    }
  });
  return res;
}

function execSelfKan(opt) {
  hideCallBar();
  if (state.drawn) { state.hands[0].push(state.drawn); state.drawn = null; }
  if (opt.type === "ankan") {
    const used = takeFromHand(0, opt.suit, opt.rank, 4);
    state.melds[0].push({ type: "ankan", from: 0, tiles: used, calledIndex: -1 });
  } else { // kakan：既存のポンに4枚目を加える
    const used = takeFromHand(0, opt.suit, opt.rank, 1)[0];
    const m = state.melds[0].find((x) => x.type === "pon" && x.tiles.some((tt) => tt.suit === opt.suit && tt.rank === opt.rank));
    m.type = "kakan";
    m.added = used;
  }
  state.hands[0].sort((a, b) => tileOrder(a) - tileOrder(b));
  // 嶺上牌を補充して打牌へ
  state.drawn = state.deadWall.length ? state.deadWall.pop() : (state.wall.length ? state.wall.pop() : null);
  render();
  showHumanTurnBar(); // 連続カン等にも対応
}

// 自分の番に出すボタン（ツモ/リーチ/九種九牌/カン）。打牌すれば自動で消える
function showHumanTurnBar() {
  const bar = document.getElementById("call-bar");
  bar.innerHTML = "";
  const add = (label, cls, fn) => { const b = document.createElement("button"); b.textContent = label; if (cls) b.className = cls; b.addEventListener("click", fn); bar.appendChild(b); };
  let any = false;
  // ツモ
  if (state.pendingTsumo) { add("ツモ", "", () => { hideCallBar(); declareTsumo(0, state.drawn, state.pendingTsumo); }); any = true; }
  // リーチ（門前・テンパイ可・未リーチ・残り山4以上）
  if (!state.riichi[0] && isMenzen(0) && state.wall.length >= 4 && canDeclareRiichi()) {
    add("リーチ", "", () => { state.riichiPending = true; hideCallBar(); render(); }); any = true;
  }
  if (canKyuushu(0)) { add("九種九牌", "skip", () => { hideCallBar(); declareKyuushu(0); }); any = true; }
  selfKanOptions().forEach((o) => { add("カン", "", () => execSelfKan(o)); any = true; });
  bar.style.display = any ? "" : "none";
}

// 14枚から1枚切ってテンパイにできるか（リーチ可能判定）
function canDeclareRiichi() {
  const hand = state.hands[0].concat(state.drawn ? [state.drawn] : []);
  const melds = state.melds[0].map((m) => ({ type: m.type, tiles: m.tiles }));
  for (let i = 0; i < hand.length; i++) {
    const rest = hand.slice(0, i).concat(hand.slice(i + 1));
    if (window.IJScore.waitTiles(rest, melds).length > 0) return true;
  }
  return false;
}

function declareRiichi(seat) {
  state.riichi[seat] = true;
  state.ippatsu[seat] = true;
  state.scores[seat] -= 1000;
  state.riichiSticks += 1;
  riichiFlashShow(); // リーチ演出
}

function declareTsumo(seat, drew, result) {
  const r = result || evalWin(seat, drew, true, { haitei: state.wall.length === 0, rinshan: state.rinshan });
  applyWin(seat, r, null, drew, true);
}

// ===== 途中流局（連荘・本場+1） =====
function abort(reason) {
  state.phase = "abort";
  state.abortReason = reason;
  state.drawn = null;
  state.busy = false;
  state.afterCall = false;
  state.nextAction = "redo";
  hideCallBar();
  render();
  document.getElementById("btn-next").style.display = "";
}
function redoKyoku() { state.honba += 1; beginKyoku(); } // 同じ局・親でやり直し

// ===== CPU思考（向聴数＋受け入れ＋ドラ・役牌の価値） =====
function doraIndexSet() {
  const set = new Set();
  state.doraIndicators.forEach((ind) => {
    const next = ind.suit === "z"
      ? (ind.rank <= 4 ? { suit: "z", rank: (ind.rank % 4) + 1 } : { suit: "z", rank: ind.rank === 7 ? 5 : ind.rank + 1 })
      : { suit: ind.suit, rank: ind.rank === 9 ? 1 : ind.rank + 1 };
    set.add(window.IJScore.tIdx(next));
  });
  return set;
}
function isPlainYaochu(t) { return (t.suit === "z" && t.rank <= 4) || (t.suit !== "z" && (t.rank === 1 || t.rank === 9)); }

// 14枚から1枚切る。残り手の向聴を最小化、受け入れ最大、ドラ・役牌は温存。
function cpuChooseDiscard(seat) {
  const hand = state.hands[seat];
  const openMelds = state.melds[seat].length;
  const dora = doraIndexSet();
  const swRank = seatWindRank(seat);
  let bestIdx = 0, bestScore = -Infinity, seen = new Set();
  for (let i = 0; i < hand.length; i++) {
    const t = hand[i];
    const key = t.suit + t.rank;
    if (seen.has(key)) continue; // 同種牌は1回だけ評価
    seen.add(key);
    const rest = hand.slice(0, i).concat(hand.slice(i + 1));
    const sh = window.IJScore.shanten(rest, openMelds);
    const uke = window.IJScore.ukeire(rest, openMelds);
    // 切る牌の価値（高いほど切りたくない＝コスト）
    let cost = 0;
    if (dora.has(window.IJScore.tIdx(t))) cost += 60;          // ドラは温存
    const cnt = hand.filter((x) => sameTile(x, t)).length;
    if (t.suit === "z" && (t.rank >= 5 || t.rank === 1 || t.rank === swRank) && cnt >= 2) cost += 50; // 役牌対子以上は温存
    let bonus = isPlainYaochu(t) && cnt === 1 ? 3 : 0;          // 孤立么九は優先的に切る
    const score = -sh * 100000 + uke * 1000 - cost + bonus;
    if (score > bestScore) { bestScore = score; bestIdx = i; }
  }
  return bestIdx;
}

// ===== 流局・局送り・終局 =====
// ===== 和了処理 =====
function applyWin(winner, result, from, winTile, isTsumo) {
  state.phase = "win";
  state.drawn = null;
  state.busy = false;
  hideCallBar();
  if (result.isTsumo) {
    if (result.payments.all != null) { // 親ツモ
      for (let s = 0; s < 4; s++) if (s !== winner) { const pay = result.payments.all + state.honba * 100; state.scores[s] -= pay; state.scores[winner] += pay; }
    } else { // 子ツモ
      for (let s = 0; s < 4; s++) if (s !== winner) { const pay = (s === state.dealer ? result.payments.oya : result.payments.ko) + state.honba * 100; state.scores[s] -= pay; state.scores[winner] += pay; }
    }
  } else { // ロン
    const pay = result.payments.ron + state.honba * 300;
    state.scores[from] -= pay; state.scores[winner] += pay;
  }
  // 供託リーチ棒を回収
  state.scores[winner] += state.riichiSticks * 1000; state.riichiSticks = 0;
  state.winResult = { winner, result, from, isTsumo: result.isTsumo, winTile };
  render();
  showResult();
}

function showResult() {
  const { winner, result, isTsumo, winTile } = state.winResult;
  const seatName = ["あなた", "下家（CPU1）", "対面（CPU2）", "上家（CPU3）"][winner];
  document.getElementById("result-title").textContent = "🏆 " + seatName + " " + (isTsumo ? "ツモ和了" : "ロン和了");

  // 和了手を表示（鳴き→手牌→和了牌）
  const hb = document.getElementById("result-hand");
  hb.innerHTML = "";
  state.melds[winner].forEach((m) => {
    m.tiles.forEach((t, i) => hb.appendChild(makeTileEl(t, { size: "small", faceDown: m.type === "ankan" && (i === 0 || i === 3) })));
  });
  state.hands[winner].slice().sort((a, b) => tileOrder(a) - tileOrder(b)).forEach((t) => hb.appendChild(makeTileEl(t, { size: "small" })));
  if (winTile) { const w = makeTileEl(winTile, { size: "small" }); w.classList.add("win-tile"); hb.appendChild(w); }

  // ドラ表示（裏ドラはリーチ和了時のみ）
  const db = document.getElementById("result-dora");
  db.innerHTML = "";
  const doraRow = (label, inds) => {
    const row = document.createElement("div"); row.className = "dora-row";
    const lab = document.createElement("span"); lab.className = "dora-row-label"; lab.textContent = label;
    row.appendChild(lab);
    inds.forEach((t) => row.appendChild(makeTileEl(t, { size: "small" })));
    db.appendChild(row);
  };
  doraRow("ドラ表示", state.doraIndicators);
  if (state.riichi[winner]) doraRow("裏ドラ表示", state.uraIndicators);

  const yk = document.getElementById("result-yaku");
  yk.innerHTML = "";
  result.yaku.forEach((y) => {
    const d = document.createElement("div"); d.className = "yk";
    d.innerHTML = `<span>${y.name}</span><span>${y.han}翻</span>`;
    yk.appendChild(d);
  });
  const sc = document.getElementById("result-score");
  const label = result.yakuman ? "役満" : result.han + "翻 " + result.fu + "符";
  sc.textContent = label + " / " + result.points + "点";
  document.getElementById("result-overlay").style.display = "";
}

function afterWinContinue() {
  document.getElementById("result-overlay").style.display = "none";
  const dealerWon = state.winResult.winner === state.dealer;
  if (dealerWon) { state.honba += 1; beginKyoku(); }          // 連荘
  else if (state.round >= state.totalKyoku) { endGame(); }
  else { nextKyoku(); }
}

// ===== 流局 =====
function ryuukyoku() {
  state.phase = "ryuukyoku";
  state.drawn = null;
  state.busy = false;
  state.afterCall = false;
  hideCallBar();
  // 聴牌料（3000点を聴牌者で山分け）
  const tenpaiSeats = [0, 1, 2, 3].filter((s) => isTenpai(s));
  const n = tenpaiSeats.length;
  if (n > 0 && n < 4) {
    const get = Math.floor(3000 / n), pay = Math.floor(3000 / (4 - n));
    for (let s = 0; s < 4; s++) state.scores[s] += isTenpai(s) ? get : -pay;
  }
  const dealerKeeps = tenpaiSeats.includes(state.dealer);
  state.nextAction = dealerKeeps ? "redo" : "next";
  state.ryuukyokuTenpai = tenpaiSeats;
  render();
  if (state.round >= state.totalKyoku && !dealerKeeps) {
    endGame();
  } else {
    document.getElementById("btn-next").style.display = "";
  }
}

function nextKyoku() {
  state.round += 1;
  state.dealer = (state.round - 1) % 4; // 親流れ
  state.honba = 0;
  beginKyoku();
}

function endGame() {
  state.phase = "end";
  render();
  document.getElementById("turn-label").textContent =
    "終局（" + (state.gameType === "hanchan" ? "半荘戦" : "東風戦") + "終了）";
}

// ===== 起動 =====
document.getElementById("btn-new").addEventListener("click", showTitle);
document.getElementById("btn-naki").addEventListener("click", () => {
  if (!state) return;
  state.nakiOn = !state.nakiOn;
  document.getElementById("btn-naki").textContent = "鳴き: " + (state.nakiOn ? "ON" : "OFF");
});
document.getElementById("btn-title-tonpuu").addEventListener("click", () => startGame("tonpuu"));
document.getElementById("btn-title-hanchan").addEventListener("click", () => startGame("hanchan"));
document.getElementById("btn-next").addEventListener("click", () => {
  if (state.nextAction === "redo") redoKyoku(); // 連荘/途中流局 → 同じ局をやり直し
  else nextKyoku();                              // 親流れ → 次の局へ
});
document.getElementById("result-next").addEventListener("click", afterWinContinue);
showTitle(); // 起動時はタイトル画面（東風/半荘を選ぶ）

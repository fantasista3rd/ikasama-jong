/* いかさまーじゃん イカサマ機能 (cheat.js)
 * game.js の後に読み込み。グローバルの state / render / IJScore 等を利用。
 * 7+1種のイカサマ技、ゲージ消費＋ヒート上昇＋バレ判定（確率）。
 */

const S = () => window.IJScore;
function tt(suit, rank) { return { suit, rank }; }

// ドラ表示牌の逆（この牌の「次」が指定牌になる表示牌）
function prevIndicator(t) {
  if (t.suit === "z") {
    if (t.rank <= 4) return tt("z", t.rank === 1 ? 4 : t.rank - 1);
    return tt("z", t.rank === 5 ? 7 : t.rank - 1);
  }
  return tt(t.suit, t.rank === 1 ? 9 : t.rank - 1);
}
function meldsOf(s) { return state.melds[s].map((m) => ({ type: m.type, tiles: m.tiles })); }

// 13枚の手に「加えると最も向聴が進む」牌
function bestImproveTile(hand, melds) {
  const cur = S().shanten(hand, melds.length);
  let best = null, bestSh = 99, bestUke = -1;
  for (let i = 0; i < 34; i++) {
    const cnt = hand.filter((t) => S().tIdx(t) === i).length;
    if (cnt >= 4) continue;
    const cand = S().idxToTile(i);
    const sh = S().shanten(hand.concat([cand]), melds.length);
    const uke = S().ukeire(hand.concat([cand]), melds.length);
    if (sh < bestSh || (sh === bestSh && uke > bestUke)) { bestSh = sh; bestUke = uke; best = cand; }
  }
  return best || S().idxToTile(0);
}
// 手から「抜いても一番痛くない」牌のindex
function worstTileIndex(hand, melds) {
  let idx = 0, bestSh = 99, seen = new Set();
  for (let i = 0; i < hand.length; i++) {
    const k = hand[i].suit + hand[i].rank; if (seen.has(k)) continue; seen.add(k);
    const rest = hand.slice(0, i).concat(hand.slice(i + 1));
    const sh = S().shanten(rest, melds.length);
    if (sh < bestSh) { bestSh = sh; idx = i; }
  }
  return idx;
}

// ===== 各イカサマの効果 =====
const CHEATS = [
  {
    id: "dora", name: "ドラ仕込み", desc: "自分の持ち牌がドラになるよう表示牌を差し替え", cost: 25, risk: 0.18,
    usable: () => state.phase === "play",
    run: () => {
      const counts = {};
      state.hands[0].forEach((t) => { const k = t.suit + t.rank; counts[k] = (counts[k] || 0) + 1; });
      let bestT = state.hands[0][0], bestN = 0;
      state.hands[0].forEach((t) => { const n = counts[t.suit + t.rank]; if (n > bestN) { bestN = n; bestT = t; } });
      state.doraIndicators = [prevIndicator(bestT)];
    },
  },
  {
    id: "tsumo", name: "ツモ仕込み", desc: "今のツモ牌（無ければ次のツモ）を最善牌に", cost: 30, risk: 0.22,
    usable: () => state.phase === "play" && state.turn === 0,
    run: () => {
      const t = bestImproveTile(state.hands[0], state.melds[0]);
      if (state.drawn) state.drawn = t;
      else if (state.wall.length) state.wall[state.wall.length - 1] = t;
    },
  },
  {
    id: "swap", name: "手牌すり替え", desc: "捨てる牌と入れる牌を選んで交換", cost: 25, risk: 0.20,
    usable: () => state.phase === "play" && state.turn === 0,
    pick: (done) => {
      // 1. 手牌（＋ツモ牌）から抜く牌を選ぶ
      const hand = state.hands[0].concat(state.drawn ? [state.drawn] : []);
      showTilePicker("抜く牌を選ぶ", uniqueTiles(hand), (rem) => {
        // 2. 入れる牌を全種から選ぶ
        showTilePicker("入れる牌を選ぶ", allTileTypes(), (add) => {
          done(() => {
            const h = state.hands[0];
            let i = h.findIndex((t) => sameTile(t, rem));
            if (i < 0 && state.drawn && sameTile(state.drawn, rem)) { state.drawn = null; }
            else if (i >= 0) h.splice(i, 1);
            h.push(add);
            h.sort((a, b) => tileOrder(a) - tileOrder(b));
          });
        });
      });
    },
  },
  {
    id: "stack", name: "積み込み（好配牌）", desc: "配牌直後限定。手牌を好配牌に積み替える", cost: 40, risk: 0.30,
    usable: () => state.phase === "play" && state.discards[0].length === 0 && state.melds.every((m) => !m.length),
    run: () => {
      state.hands[0] = [tt("m", 2), tt("m", 3), tt("m", 4), tt("m", 5), tt("m", 6), tt("m", 7), tt("p", 2), tt("p", 3), tt("p", 4), tt("s", 6), tt("s", 7), tt("p", 9), tt("p", 9)];
      state.hands[0].sort((a, b) => tileOrder(a) - tileOrder(b));
    },
  },
  {
    id: "tsubame", name: "燕返し（全交換）", desc: "手牌をまるごと聴牌の好手に入れ替える一発逆転", cost: 60, risk: 0.42,
    usable: () => state.phase === "play" && state.turn === 0,
    run: () => {
      // タンヤオ・両面待ちの聴牌（4s/7s待ち）
      state.hands[0] = [tt("m", 2), tt("m", 3), tt("m", 4), tt("m", 5), tt("m", 6), tt("m", 7), tt("p", 3), tt("p", 4), tt("p", 5), tt("s", 5), tt("s", 6), tt("s", 8), tt("s", 8)];
      state.hands[0].sort((a, b) => tileOrder(a) - tileOrder(b));
      // ツモ牌は残す（これを切れば聴牌キープ＝そのままリーチ可能）。無ければ山から補充
      if (!state.drawn) state.drawn = state.wall.length ? state.wall.pop() : tt("z", 1);
    },
  },
  {
    id: "sink", name: "沈め", desc: "選んだ牌を山からすべて抜き取る", cost: 30, risk: 0.22,
    usable: () => state.phase === "play",
    pick: (done) => {
      showTilePicker("沈める牌を選ぶ", allTileTypes(), (t) => {
        done(() => {
          const idx = S().tIdx(t);
          for (let i = state.wall.length - 1; i >= 0; i--) {
            if (S().tIdx(state.wall[i]) === idx) state.deadWall.push(state.wall.splice(i, 1)[0]);
          }
        });
      });
    },
  },
  {
    id: "steal", name: "ぶっこ抜き", desc: "一番テンパイに近い相手から急所牌を1枚奪う", cost: 35, risk: 0.28,
    usable: () => state.phase === "play",
    run: () => {
      // 最も向聴が低い相手
      let target = 1, ts = 99;
      for (let s = 1; s <= 3; s++) { const sh = S().shanten(state.hands[s], meldsOf(s).length); if (sh < ts) { ts = sh; target = s; } }
      // 相手の急所＝抜くと一番向聴が悪化する牌
      const oh = state.hands[target];
      let pick = 0, worst = -99, seen = new Set();
      for (let i = 0; i < oh.length; i++) {
        const k = oh[i].suit + oh[i].rank; if (seen.has(k)) continue; seen.add(k);
        const rest = oh.slice(0, i).concat(oh.slice(i + 1));
        const inc = S().shanten(rest, meldsOf(target).length);
        if (inc > worst) { worst = inc; pick = i; }
      }
      const stolen = oh.splice(pick, 1)[0];
      // 自分の不要牌を相手へ渡す（枚数を保つ）
      const junkIdx = worstTileIndex(state.hands[0], state.melds[0]);
      const junk = state.hands[0].splice(junkIdx, 1)[0];
      oh.push(junk); oh.sort((a, b) => tileOrder(a) - tileOrder(b));
      state.hands[0].push(stolen); state.hands[0].sort((a, b) => tileOrder(a) - tileOrder(b));
    },
  },
];

// ===== 発動・バレ判定 =====
function detectionProb(c) { return Math.min(0.92, c.risk + (state.heat || 0)); }

function tryCheat(c) {
  if (!c.usable() || state.busy) return;
  if ((state.meter || 0) < c.cost) return;
  closeCheatMenu();
  if (c.pick) c.pick((applyFn) => finishCheat(c, applyFn)); // 牌選択あり
  else finishCheat(c, c.run);
}

function finishCheat(c, applyFn) {
  state.meter -= c.cost;
  const caught = Math.random() < detectionProb(c);
  state.heat = (state.heat || 0) + (caught ? 0.15 : 0.05);
  if (caught) {
    // ペナルティ：各家へ2000支払い → その局チャラ
    for (let s = 1; s < 4; s++) { state.scores[0] -= 2000; state.scores[s] += 2000; }
    cheatFlash("イカサマ発覚！ −6000", false);
    render();
    setTimeout(() => { if (state) abort("イカサマ発覚"); }, 950);
  } else {
    try { applyFn(); } catch (e) { console.error("cheat error", e); }
    // 手牌が変わったので、ツモ/リーチ/カンの判定をやり直して再表示
    if (state.phase === "play" && state.turn === 0 && state.drawn) {
      state.pendingTsumo = evalWin(0, state.drawn, true, { haitei: state.wall.length === 0, rinshan: state.rinshan });
    }
    cheatFlash(c.name + " 成功♡", true);
    render();
    if (state.phase === "play" && state.turn === 0 && state.drawn && typeof showHumanTurnBar === "function") showHumanTurnBar();
  }
}

// 牌選択用ヘルパー
function uniqueTiles(tiles) {
  const seen = new Set(), out = [];
  tiles.forEach((t) => { const k = t.suit + t.rank; if (!seen.has(k)) { seen.add(k); out.push(t); } });
  return out.sort((a, b) => tileOrder(a) - tileOrder(b));
}
function allTileTypes() {
  const out = [];
  ["m", "p", "s"].forEach((su) => { for (let r = 1; r <= 9; r++) out.push(tt(su, r)); });
  for (let r = 1; r <= 7; r++) out.push(tt("z", r));
  return out;
}

// 牌ピッカー（モーダル）
function showTilePicker(title, tiles, onPick) {
  const ov = document.getElementById("tile-picker");
  document.getElementById("picker-title").textContent = title;
  const grid = document.getElementById("picker-grid");
  grid.innerHTML = "";
  tiles.forEach((t) => {
    const cell = document.createElement("div");
    cell.className = "picker-cell";
    cell.appendChild(makeTileEl(t, { size: "small" }));
    cell.addEventListener("click", () => { ov.style.display = "none"; onPick(t); });
    grid.appendChild(cell);
  });
  ov.style.display = "flex";
}

function cheatFlash(text, ok) {
  const f = document.getElementById("cheat-flash");
  document.getElementById("cheat-flash-text").textContent = text;
  f.className = "cheat-flash " + (ok ? "ok" : "ng");
  f.style.display = "flex";
  setTimeout(() => { f.style.display = "none"; }, 900);
}

// ===== メニュー＆メーターUI =====
function updateCheatUI() {
  const m = state.meter || 0;
  const fill = document.getElementById("meter-fill");
  if (fill) fill.style.width = m + "%";
  const mv = document.getElementById("meter-val"); if (mv) mv.textContent = Math.round(m);
  const hv = document.getElementById("heat-val"); if (hv) hv.textContent = "警戒度 " + Math.round((state.heat || 0) * 100) + "%";
  const btn = document.getElementById("btn-cheat");
  if (btn) btn.disabled = !(state.phase === "play" && !state.busy);
}

function openCheatMenu() {
  if (!state || !(state.phase === "play" && !state.busy)) return;
  const list = document.getElementById("cheat-list");
  list.innerHTML = "";
  document.getElementById("cheat-meter-info").textContent = "ゲージ " + Math.round(state.meter || 0) + " ／ 警戒度 " + Math.round((state.heat || 0) * 100) + "%";
  CHEATS.forEach((c) => {
    const ok = c.usable() && (state.meter || 0) >= c.cost;
    const b = document.createElement("button");
    b.className = "cheat-item";
    b.disabled = !ok;
    const prob = Math.round(detectionProb(c) * 100);
    b.innerHTML = `<span><div class="ci-name">${c.name}</div><div class="ci-desc">${c.desc}</div></span>`
      + `<span class="ci-cost">消費 <b>${c.cost}</b><br><span class="risk">バレ ${prob}%</span></span>`;
    b.addEventListener("click", () => tryCheat(c));
    list.appendChild(b);
  });
  document.getElementById("cheat-menu").style.display = "flex";
}
function closeCheatMenu() { const el = document.getElementById("cheat-menu"); if (el) el.style.display = "none"; }

document.getElementById("btn-cheat").addEventListener("click", openCheatMenu);
document.getElementById("cheat-close").addEventListener("click", closeCheatMenu);
document.getElementById("cheat-menu").addEventListener("click", (e) => { if (e.target.id === "cheat-menu") closeCheatMenu(); });
document.getElementById("picker-cancel").addEventListener("click", () => { document.getElementById("tile-picker").style.display = "none"; });
document.getElementById("tile-picker").addEventListener("click", (e) => { if (e.target.id === "tile-picker") e.currentTarget.style.display = "none"; });

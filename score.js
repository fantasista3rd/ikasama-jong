/* いかさまーじゃん 役判定・点数計算エンジン (score.js)
 * 純粋関数のみ（DOM/状態に依存しない）。game.js から呼ぶ。
 * ※主要な役・点数は網羅。複合役満はダブルにせず単一役満として扱う簡略化あり。
 */

const SUIT_BASE = { m: 0, p: 9, s: 18, z: 27 };
function tIdx(t) { return SUIT_BASE[t.suit] + t.rank - 1; }
function idxToTile(i) {
  if (i < 9) return { suit: "m", rank: i + 1 };
  if (i < 18) return { suit: "p", rank: i - 9 + 1 };
  if (i < 27) return { suit: "s", rank: i - 18 + 1 };
  return { suit: "z", rank: i - 27 + 1 };
}
function isYaochuIdx(i) { const t = idxToTile(i); return t.suit === "z" || t.rank === 1 || t.rank === 9; }
function isHonorIdx(i) { return i >= 27; }
function isTerminalIdx(i) { const t = idxToTile(i); return t.suit !== "z" && (t.rank === 1 || t.rank === 9); }
function countsFrom(tiles) { const c = new Array(34).fill(0); tiles.forEach((t) => c[tIdx(t)]++); return c; }
function doraNextIdx(indTile) {
  const t = indTile;
  if (t.suit === "z") {
    if (t.rank <= 4) return tIdx({ suit: "z", rank: (t.rank % 4) + 1 });
    return tIdx({ suit: "z", rank: t.rank === 7 ? 5 : t.rank + 1 });
  }
  return tIdx({ suit: t.suit, rank: t.rank === 9 ? 1 : t.rank + 1 });
}

// ===== 面子分解（標準形） =====
function decompSets(counts, n) {
  if (n === 0) return counts.every((x) => x === 0) ? [[]] : [];
  let i = 0; while (i < 34 && counts[i] === 0) i++;
  if (i === 34) return [];
  const out = [];
  if (counts[i] >= 3) {
    const c = counts.slice(); c[i] -= 3;
    decompSets(c, n - 1).forEach((rest) => out.push([{ kind: "kotsu", idx: i }, ...rest]));
  }
  const t = idxToTile(i);
  if (t.suit !== "z" && t.rank <= 7 && counts[i + 1] > 0 && counts[i + 2] > 0) {
    const c = counts.slice(); c[i]--; c[i + 1]--; c[i + 2]--;
    decompSets(c, n - 1).forEach((rest) => out.push([{ kind: "shuntsu", idx: i }, ...rest]));
  }
  return out;
}
function decompStandard(counts, needSets) {
  const res = [];
  for (let p = 0; p < 34; p++) {
    if (counts[p] >= 2) {
      const c = counts.slice(); c[p] -= 2;
      decompSets(c, needSets).forEach((sets) => res.push({ pair: p, sets }));
    }
  }
  return res;
}

// ===== 七対子・国士 =====
function isChiitoi(counts) {
  let pairs = 0;
  for (let i = 0; i < 34; i++) { if (counts[i] === 2) pairs++; else if (counts[i] !== 0) return false; }
  return pairs === 7;
}
function kokushiInfo(counts) {
  const yc = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  let types = 0, hasPair = false;
  for (let i = 0; i < 34; i++) {
    if (counts[i] === 0) continue;
    if (!yc.includes(i)) return null;
    types++; if (counts[i] >= 2) hasPair = true;
  }
  return (types === 13 && hasPair) ? { thirteenWait: false } : null;
}

// ===== メイン評価 =====
// opts: { concealed:[tile](和了牌込み), melds:[{type,tiles}], winTile, isTsumo,
//         seatWind, roundWind(数 1=東), riichi, ippatsu, doraInd:[tile], uraInd:[tile],
//         haitei, houtei, rinshan, chankan }
function evaluateHand(opts) {
  const counts = countsFrom(opts.concealed);
  const numMelds = opts.melds.length;
  const menzen = opts.melds.every((m) => m.type === "ankan");
  const wIdx = tIdx(opts.winTile);

  // ドラ枚数
  const allTiles = opts.concealed.concat(...opts.melds.map((m) => m.tiles));
  function countDora(inds) {
    if (!inds || !inds.length) return 0;
    const doraIdx = inds.map(doraNextIdx);
    let n = 0;
    allTiles.forEach((t) => { const i = tIdx(t); doraIdx.forEach((d) => { if (i === d) n++; }); });
    return n;
  }
  const doraCount = countDora(opts.doraInd);
  const uraCount = opts.riichi ? countDora(opts.uraInd) : 0;

  let best = null;
  const consider = (r) => { if (r && (!best || r.points > best.points || (r.points === best.points && r.han > best.han))) best = r; };

  // --- 国士無双 ---
  if (numMelds === 0 && kokushiInfo(counts)) {
    consider(scoreYakuman(["国士無双"], opts, menzen));
  }
  // --- 七対子 ---
  if (numMelds === 0 && isChiitoi(counts)) {
    const yaku = [{ name: "七対子", han: 2 }];
    addCommonYaku(yaku, opts, menzen, { chiitoi: true, counts });
    consider(finalize(yaku, 25, opts, doraCount, uraCount, menzen));
  }
  // --- 標準形 ---
  const decomps = decompStandard(counts, 4 - numMelds);
  decomps.forEach((dec) => {
    // 副露を面子化
    const meldSets = opts.melds.map((m) => meldToSet(m));
    const concSets = dec.sets.map((s) => ({ ...s, open: false, concealed: true }));
    const allSets = meldSets.concat(concSets);
    // 和了牌の役割（待ち）を場合分けして最大点を採用
    const winGroups = winTileVariants(dec, wIdx);
    winGroups.forEach((wv) => {
      const sets = allSets.map((s) => ({ ...s }));
      // ロンで完成した暗刻は明刻扱い（三暗刻判定/符）
      if (wv.kind === "kotsu" && !opts.isTsumo) {
        const s = concSets.findIndex((cs) => cs.kind === "kotsu" && cs.idx === wv.idx);
        // concSets は allSets の後半
        const si = meldSets.length + dec.sets.findIndex((ds) => ds.kind === "kotsu" && ds.idx === wv.idx);
        if (si >= meldSets.length) sets[si].ronMinkou = true;
      }
      const parsed = {
        sets, pair: dec.pair, menzen, isTsumo: opts.isTsumo,
        seatWind: opts.seatWind, roundWind: opts.roundWind, waitType: wv.waitType,
      };
      const yaku = standardYaku(parsed, opts);
      addCommonYaku(yaku, opts, menzen, { counts });
      if (!yaku.length && doraCount + uraCount > 0) return; // 役無し（ドラのみ）は不可
      if (!yaku.length) return;
      // pinfu 判定済みフラグ
      parsed.pinfu = yaku.some((y) => y.name === "平和");
      const fu = calcFu(parsed);
      consider(finalize(yaku, fu, opts, doraCount, uraCount, menzen, parsed));
    });
  });

  return best; // null = 役無し or 不和了
}

function meldToSet(m) {
  const base = m.tiles.reduce((a, t) => Math.min(a, tIdx(t)), 99);
  if (m.type === "chi") return { kind: "shuntsu", idx: base, open: true, concealed: false };
  if (m.type === "ankan") return { kind: "kantsu", idx: tIdx(m.tiles[0]), open: false, concealed: true };
  if (m.type === "kan" || m.type === "kakan") return { kind: "kantsu", idx: tIdx(m.tiles[0]), open: true, concealed: false };
  return { kind: "kotsu", idx: tIdx(m.tiles[0]), open: true, concealed: false }; // pon
}

// 和了牌がどの面子/雀頭を完成させたか（待ちの種類）
function winTileVariants(dec, wIdx) {
  const out = [];
  if (dec.pair === wIdx) out.push({ kind: "pair", waitType: "tanki" });
  dec.sets.forEach((s) => {
    if (s.kind === "kotsu" && s.idx === wIdx) out.push({ kind: "kotsu", idx: wIdx, waitType: "shanpon" });
    if (s.kind === "shuntsu") {
      if (s.idx === wIdx) out.push({ kind: "shuntsu", idx: s.idx, waitType: idxToTile(s.idx).rank === 7 ? "penchan" : "ryanmen" }); // _.. 下端
      else if (s.idx + 1 === wIdx) out.push({ kind: "shuntsu", idx: s.idx, waitType: "kanchan" });
      else if (s.idx + 2 === wIdx) out.push({ kind: "shuntsu", idx: s.idx, waitType: idxToTile(s.idx).rank === 1 ? "penchan" : "ryanmen" }); // ..123 上端
    }
  });
  return out.length ? out : [{ kind: "none", waitType: "ryanmen" }];
}

// ===== 標準形の役 =====
function setTiles(s) { return s.kind === "shuntsu" ? [s.idx, s.idx + 1, s.idx + 2] : [s.idx]; }
function standardYaku(p, opts) {
  const yaku = [];
  const sets = p.sets, pair = p.pair;
  const allIdx = sets.flatMap(setTiles).concat([pair]);
  const allTilesIdx = sets.flatMap((s) => s.kind === "shuntsu" ? [s.idx, s.idx + 1, s.idx + 2] : [s.idx, s.idx, s.idx]).concat([pair, pair]);

  // タンヤオ
  if (allIdx.every((i) => !isYaochuIdx(i))) yaku.push({ name: "断么九", han: 1 });

  // 役牌
  sets.forEach((s) => {
    if (s.kind !== "shuntsu") {
      const t = idxToTile(s.idx);
      if (t.suit === "z") {
        if (t.rank >= 5) yaku.push({ name: "役牌（" + ["白", "發", "中"][t.rank - 5] + "）", han: 1 });
        else { if (t.rank === p.roundWind) yaku.push({ name: "場風", han: 1 }); if (t.rank === p.seatWind) yaku.push({ name: "自風", han: 1 }); }
      }
    }
  });

  // 平和：門前・全順子・雀頭非役牌・両面待ち
  if (p.menzen && sets.every((s) => s.kind === "shuntsu")) {
    const pt = idxToTile(pair);
    const pairYakuhai = pt.suit === "z" && (pt.rank >= 5 || pt.rank === p.roundWind || pt.rank === p.seatWind);
    if (!pairYakuhai && p.waitType === "ryanmen") yaku.push({ name: "平和", han: 1 });
  }

  // 一盃口/二盃口（門前）
  if (p.menzen) {
    const shun = sets.filter((s) => s.kind === "shuntsu").map((s) => s.idx).sort((a, b) => a - b);
    let pairsOfSeq = 0;
    for (let i = 0; i < shun.length - 1; i++) { if (shun[i] === shun[i + 1]) { pairsOfSeq++; i++; } }
    if (pairsOfSeq === 2) yaku.push({ name: "二盃口", han: 3 });
    else if (pairsOfSeq === 1) yaku.push({ name: "一盃口", han: 1 });
  }

  // 三色同順
  const shunIdx = sets.filter((s) => s.kind === "shuntsu").map((s) => s.idx);
  for (const base of shunIdx) {
    const t = idxToTile(base);
    if (t.suit === "m" && t.rank <= 7) {
      const need = [base, base + 9, base + 18];
      if (need.every((n) => shunIdx.includes(n))) { yaku.push({ name: "三色同順", han: p.menzen ? 2 : 1 }); break; }
    }
  }
  // 三色同刻
  const kouIdx = sets.filter((s) => s.kind !== "shuntsu").map((s) => s.idx);
  for (const base of kouIdx) {
    const t = idxToTile(base);
    if (t.suit === "m") { const need = [base, base + 9, base + 18]; if (need.every((n) => kouIdx.includes(n))) { yaku.push({ name: "三色同刻", han: 2 }); break; } }
  }
  // 一気通貫
  for (const suit of ["m", "p", "s"]) {
    const b = SUIT_BASE[suit];
    if (shunIdx.includes(b) && shunIdx.includes(b + 3) && shunIdx.includes(b + 6)) { yaku.push({ name: "一気通貫", han: p.menzen ? 2 : 1 }); break; }
  }

  // 対々和・三暗刻・四暗刻
  const kous = sets.filter((s) => s.kind !== "shuntsu");
  if (kous.length === 4) {
    yaku.push({ name: "対々和", han: 2 });
    const ankou = kous.filter((s) => s.concealed && !s.ronMinkou).length;
    if (ankou === 4) return [{ name: "四暗刻", han: 13, yakuman: true }];
    if (ankou === 3) yaku.push({ name: "三暗刻", han: 2 });
  } else {
    const ankou = kous.filter((s) => s.concealed && !s.ronMinkou).length;
    if (ankou === 3) yaku.push({ name: "三暗刻", han: 2 });
  }

  // チャンタ/純チャン
  const groups = sets.map(setTiles).concat([[pair]]);
  const everyHasYaochu = groups.every((g) => g.some((i) => isYaochuIdx(i)));
  if (everyHasYaochu) {
    const anyHonor = groups.some((g) => g.some((i) => isHonorIdx(i)));
    const hasShuntsu = sets.some((s) => s.kind === "shuntsu");
    if (!anyHonor) yaku.push({ name: "純全帯么九", han: p.menzen ? 3 : 2 });
    else if (hasShuntsu) yaku.push({ name: "混全帯么九", han: p.menzen ? 2 : 1 });
    // 順子が無く字牌入り＝混老頭（下で処理）
  }

  // 混老頭（全て么九＝刻子のみ＋字牌あり）
  if (allIdx.every((i) => isYaochuIdx(i)) && sets.every((s) => s.kind !== "shuntsu")) {
    if (allIdx.some((i) => !isHonorIdx(i)) && allIdx.some((i) => isHonorIdx(i))) yaku.push({ name: "混老頭", han: 2 });
  }

  // 小三元・大三元
  const dragonKou = kous.filter((s) => { const t = idxToTile(s.idx); return t.suit === "z" && t.rank >= 5; }).length;
  const pairT = idxToTile(pair);
  const dragonPair = pairT.suit === "z" && pairT.rank >= 5;
  if (dragonKou === 3) return [{ name: "大三元", han: 13, yakuman: true }];
  if (dragonKou === 2 && dragonPair) yaku.push({ name: "小三元", han: 2 });

  // 風役満
  const windKou = kous.filter((s) => { const t = idxToTile(s.idx); return t.suit === "z" && t.rank <= 4; }).length;
  const windPair = pairT.suit === "z" && pairT.rank <= 4;
  if (windKou === 4) return [{ name: "大四喜", han: 13, yakuman: true }];
  if (windKou === 3 && windPair) return [{ name: "小四喜", han: 13, yakuman: true }];

  // 字一色・清老頭・緑一色
  if (allIdx.every((i) => isHonorIdx(i))) return [{ name: "字一色", han: 13, yakuman: true }];
  if (allIdx.every((i) => isTerminalIdx(i))) return [{ name: "清老頭", han: 13, yakuman: true }];
  const greens = [19, 20, 21, 23, 25, 32]; // s2,3,4,6,8,發
  if (allIdx.every((i) => greens.includes(i))) return [{ name: "緑一色", han: 13, yakuman: true }];

  // 一色（混一・清一）
  const suitsUsed = new Set(allIdx.filter((i) => i < 27).map((i) => Math.floor(i / 9)));
  const hasHonor = allIdx.some((i) => isHonorIdx(i));
  if (suitsUsed.size === 1) {
    if (!hasHonor) yaku.push({ name: "清一色", han: p.menzen ? 6 : 5 });
    else yaku.push({ name: "混一色", han: p.menzen ? 3 : 2 });
  }

  return yaku;
}

// 七対子等にも付く共通役（リーチ/ツモ/海底など）
function addCommonYaku(yaku, opts, menzen, ctx) {
  if (opts.riichi) yaku.push({ name: "立直", han: 1 });
  if (opts.ippatsu) yaku.push({ name: "一発", han: 1 });
  if (opts.isTsumo && menzen) yaku.push({ name: "門前清自摸和", han: 1 });
  if (opts.haitei && opts.isTsumo) yaku.push({ name: "海底摸月", han: 1 });
  if (opts.houtei && !opts.isTsumo) yaku.push({ name: "河底撈魚", han: 1 });
  if (opts.rinshan) yaku.push({ name: "嶺上開花", han: 1 });
  if (opts.chankan) yaku.push({ name: "槍槓", han: 1 });
  // 七対子のタンヤオ/混一/清一/字一色など
  if (ctx && ctx.chiitoi) {
    const idxs = []; for (let i = 0; i < 34; i++) if (ctx.counts[i] === 2) idxs.push(i);
    if (idxs.every((i) => !isYaochuIdx(i))) yaku.push({ name: "断么九", han: 1 });
    if (idxs.every((i) => isHonorIdx(i))) { yaku.length = 0; yaku.push({ name: "字一色", han: 13, yakuman: true }); return; }
    const suits = new Set(idxs.filter((i) => i < 27).map((i) => Math.floor(i / 9)));
    const hasHonor = idxs.some((i) => isHonorIdx(i));
    if (suits.size === 1 && !hasHonor) yaku.push({ name: "清一色", han: menzen ? 6 : 5 });
    else if (suits.size === 1 && hasHonor) yaku.push({ name: "混一色", han: menzen ? 3 : 2 });
  }
}

// ===== 符計算 =====
function calcFu(p) {
  let fu = 20;
  if (p.menzen && !p.isTsumo) fu += 10;
  p.sets.forEach((s) => {
    if (s.kind === "shuntsu") return;
    const th = isYaochuIdx(s.idx);
    if (s.kind === "kotsu") {
      let v = th ? 8 : 4;
      if (s.open || s.ronMinkou) v = th ? 4 : 2;
      fu += v;
    } else { let v = th ? 32 : 16; if (s.open) v = th ? 16 : 8; fu += v; }
  });
  const pt = idxToTile(p.pair);
  if (pt.suit === "z") {
    if (pt.rank >= 5) fu += 2;
    if (pt.rank === p.roundWind) fu += 2;
    if (pt.rank === p.seatWind) fu += 2;
  }
  if (["kanchan", "penchan", "tanki"].includes(p.waitType)) fu += 2;
  if (p.isTsumo && !p.pinfu) fu += 2;
  if (p.pinfu && p.isTsumo) return 20;
  if (p.pinfu && !p.isTsumo) return 30;
  return Math.max(30, Math.ceil(fu / 10) * 10); // 喰いタン20符などは稀なので最低30に丸め
}

// ===== 点数算出 =====
function finalize(yaku, fu, opts, doraCount, uraCount, menzen, parsed) {
  let han = yaku.reduce((a, y) => a + y.han, 0);
  const yakuman = yaku.some((y) => y.yakuman);
  const list = yaku.slice();
  if (!yakuman) {
    if (doraCount) { list.push({ name: "ドラ" + doraCount, han: doraCount }); han += doraCount; }
    if (uraCount) { list.push({ name: "裏ドラ" + uraCount, han: uraCount }); han += uraCount; }
  }
  const isDealer = opts.seatWind === 1 && opts.roundWind === 1 ? false : false; // 親判定は呼び出し側で渡す
  return makeResult(list, han, fu, opts, yakuman);
}
function scoreYakuman(names, opts, menzen) {
  const list = names.map((n) => ({ name: n, han: 13, yakuman: true }));
  return makeResult(list, 13, 0, opts, true);
}

function basePoints(han, fu, yakuman) {
  if (yakuman) return 8000;
  if (han >= 13) return 8000;
  if (han >= 11) return 6000;
  if (han >= 8) return 4000;
  if (han >= 6) return 3000;
  if (han >= 5) return 2000;
  const b = fu * Math.pow(2, 2 + han);
  return Math.min(b, 2000);
}
function ceil100(x) { return Math.ceil(x / 100) * 100; }
function makeResult(list, han, fu, opts, yakuman) {
  const isDealer = opts.isDealer;
  const base = basePoints(han, fu, yakuman);
  let points, payments;
  if (opts.isTsumo) {
    if (isDealer) { const each = ceil100(base * 2); points = each * 3; payments = { all: each }; }
    else { const ko = ceil100(base), oya = ceil100(base * 2); points = ko * 2 + oya; payments = { ko, oya }; }
  } else {
    points = isDealer ? ceil100(base * 6) : ceil100(base * 4); payments = { ron: points };
  }
  return { yaku: list, han, fu, points, payments, isTsumo: opts.isTsumo, isDealer, yakuman };
}

// ===== テンパイ判定（和了牌の集合） =====
// concealed13（13枚相当）に対し、加えると和了になる牌のidx配列
function waitTiles(concealedTiles, melds) {
  const counts = countsFrom(concealedTiles);
  const waits = [];
  for (let i = 0; i < 34; i++) {
    if (counts[i] >= 4) continue;
    counts[i]++;
    if (isWinShape(counts, melds.length)) waits.push(i);
    counts[i]--;
  }
  return waits;
}
function isWinShape(counts, numMelds) {
  if (numMelds === 0) { if (isChiitoi(counts)) return true; if (kokushiInfo(counts)) return true; }
  return decompStandard(counts, 4 - numMelds).length > 0;
}

// ===== 向聴数（シャンテン） =====
function standardShanten(counts, openMelds) {
  let min = 8;
  const c = counts.slice();
  function rec(i, sets, partials, pairs) {
    if (i >= 34) {
      let m = sets + openMelds;
      let blocks = partials + pairs;
      if (m + blocks > 5) blocks = 5 - m;
      let sh = 8 - 2 * m - blocks;
      if (m + blocks === 5 && pairs === 0) sh += 1; // 雀頭が無い
      if (sh < min) min = sh;
      return;
    }
    if (c[i] === 0) { rec(i + 1, sets, partials, pairs); return; }
    const t = idxToTile(i);
    if (c[i] >= 3) { c[i] -= 3; rec(i, sets + 1, partials, pairs); c[i] += 3; }
    if (t.suit !== "z" && t.rank <= 7 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--; c[i + 1]--; c[i + 2]--; rec(i, sets + 1, partials, pairs); c[i]++; c[i + 1]++; c[i + 2]++;
    }
    if (c[i] >= 2) { c[i] -= 2; rec(i, sets, partials, pairs + 1); c[i] += 2; }
    if (t.suit !== "z") {
      if (t.rank <= 8 && c[i + 1] > 0) { c[i]--; c[i + 1]--; rec(i, sets, partials + 1, pairs); c[i]++; c[i + 1]++; }
      if (t.rank <= 7 && c[i + 2] > 0) { c[i]--; c[i + 2]--; rec(i, sets, partials + 1, pairs); c[i]++; c[i + 2]++; }
    }
    c[i]--; rec(i, sets, partials, pairs); c[i]++; // 1枚浮かす
  }
  rec(0, 0, 0, 0);
  return min;
}
function chiitoiShanten(counts) {
  let pairs = 0, kinds = 0;
  for (let i = 0; i < 34; i++) { if (counts[i] >= 1) kinds++; if (counts[i] >= 2) pairs++; }
  return 6 - pairs + Math.max(0, 7 - kinds);
}
function kokushiShanten(counts) {
  const yc = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  let kinds = 0, hasPair = false;
  yc.forEach((i) => { if (counts[i] >= 1) kinds++; if (counts[i] >= 2) hasPair = true; });
  return 13 - kinds - (hasPair ? 1 : 0);
}
function shanten(tiles, openMelds) {
  const c = countsFrom(tiles);
  let s = standardShanten(c, openMelds);
  if (openMelds === 0) { s = Math.min(s, chiitoiShanten(c), kokushiShanten(c)); }
  return s;
}
// 受け入れ（向聴を進める牌の種類数）
function ukeire(tiles, openMelds) {
  const cur = shanten(tiles, openMelds);
  const c = countsFrom(tiles);
  let n = 0;
  for (let i = 0; i < 34; i++) {
    if (c[i] >= 4) continue;
    const t2 = tiles.concat([idxToTile(i)]);
    if (shanten(t2, openMelds) < cur) n++;
  }
  return n;
}

if (typeof window !== "undefined") {
  window.IJScore = { evaluateHand, waitTiles, isWinShape, countsFrom, tIdx, idxToTile, shanten, ukeire };
}

// 麻雀のルール部分(画面とは無関係)。Node からも読めるのでテストできる。
// 牌の種類 k: 0-8 萬子 / 9-17 筒子 / 18-26 索子 / 27-30 東南西北 / 31-33 白發中
// 牌の id: 0-135。種類は id>>2。赤ドラは 16(五萬) 52(五筒) 88(五索)
const MJ = (() => {
  const K = id => id >> 2;
  const RED = new Set([16, 52, 88]);
  const yao = k => k >= 27 || k % 9 === 0 || k % 9 === 8;
  const countOf = ids => { const c = new Array(34).fill(0); for (const i of ids) c[i >> 2]++; return c; };
  const doraNext = k => k < 27 ? (k % 9 === 8 ? k - 8 : k + 1) : k < 31 ? (k === 30 ? 27 : k + 1) : (k === 33 ? 31 : k + 1);
  const ceil100 = n => Math.ceil(n / 100) * 100;

  // ---------- 向聴数 ----------
  const memo = new Map();
  function suitBest(c, from, honor) {
    const len = honor ? 7 : 9;
    let key = honor ? 1 : 2;
    for (let i = 0; i < len; i++) key = key * 5 + c[from + i];
    const hit = memo.get(key);
    if (hit) return hit;
    const a = c.slice(from, from + len), best = new Int8Array(10).fill(-1);
    const rec = (i, m, p, t) => {
      while (i < len && !a[i]) i++;
      if (i >= len) { const x = m * 2 + p; if (t > best[x]) best[x] = t; return; }
      if (a[i] >= 3 && m < 4) { a[i] -= 3; rec(i, m + 1, p, t); a[i] += 3; }
      if (a[i] >= 2) { a[i] -= 2; if (!p) rec(i, m, 1, t); rec(i, m, p, t + 1); a[i] += 2; }
      if (!honor) {
        if (i < 7 && a[i + 1] && a[i + 2] && m < 4) { a[i]--; a[i + 1]--; a[i + 2]--; rec(i, m + 1, p, t); a[i]++; a[i + 1]++; a[i + 2]++; }
        if (i < 8 && a[i + 1]) { a[i]--; a[i + 1]--; rec(i, m, p, t + 1); a[i]++; a[i + 1]++; }
        if (i < 7 && a[i + 2]) { a[i]--; a[i + 2]--; rec(i, m, p, t + 1); a[i]++; a[i + 2]++; }
      }
      const s = a[i]; a[i] = 0; rec(i + 1, m, p, t); a[i] = s;
    };
    rec(0, 0, 0, 0);
    memo.set(key, best);
    return best;
  }
  function shanten(c, open = 0) {
    let dp = new Int8Array(10).fill(-1); dp[0] = 0;
    for (let s = 0; s < 4; s++) {
      const b = suitBest(c, s * 9, s === 3), n = new Int8Array(10).fill(-1);
      for (let x = 0; x < 10; x++) if (dp[x] >= 0) for (let y = 0; y < 10; y++) if (b[y] >= 0) {
        const m = (x >> 1) + (y >> 1), p = (x & 1) + (y & 1);
        if (m > 4 || p > 1) continue;
        const z = m * 2 + p, t = dp[x] + b[y];
        if (t > n[z]) n[z] = t;
      }
      dp = n;
    }
    let best = 9;
    for (let x = 0; x < 10; x++) if (dp[x] >= 0) {
      const m = (x >> 1) + open; if (m > 4) continue;
      best = Math.min(best, 8 - 2 * m - Math.min(dp[x], 4 - m) - (x & 1));
    }
    if (!open) {
      let pairs = 0, kinds = 0, yk = 0, yp = 0;
      for (let k = 0; k < 34; k++) if (c[k]) {
        kinds++; if (c[k] > 1) pairs++;
        if (yao(k)) { yk++; if (c[k] > 1) yp = 1; }
      }
      best = Math.min(best, 6 - pairs + Math.max(0, 7 - kinds), 13 - yk - yp);
    }
    return best;
  }
  // 13枚(+副露)の待ち。full = 副露も含めた自分の全枚数(5枚目待ちを除くため)
  function waits(c, open, full = c) {
    const out = [];
    if (shanten(c, open) !== 0) return out;
    for (let k = 0; k < 34; k++) if (full[k] < 4) { c[k]++; if (shanten(c, open) === -1) out.push(k); c[k]--; }
    return out;
  }

  // ---------- 役と点数 ----------
  function decompose(c) {
    const out = [];
    const strip = (i, head, sets) => {
      while (i < 34 && !c[i]) i++;
      if (i === 34) { out.push({ head, sets: sets.slice() }); return; }
      if (c[i] >= 3) { c[i] -= 3; sets.push({ t: 'k', k: i }); strip(i, head, sets); sets.pop(); c[i] += 3; }
      if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) {
        c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ t: 's', k: i }); strip(i, head, sets); sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
      }
    };
    for (let h = 0; h < 34; h++) if (c[h] >= 2) { c[h] -= 2; strip(0, h, []); c[h] += 2; }
    return out;
  }
  function basePoints(han, fu, ym) {
    if (ym) return 8000 * ym;
    if (han >= 13) return 8000;
    if (han >= 11) return 6000;
    if (han >= 8) return 4000;
    if (han >= 6) return 3000;
    if (han >= 5) return 2000;
    return Math.min(2000, fu * 2 ** (han + 2));
  }
  function limitName(han, fu, ym) {
    if (ym) return ym > 1 ? ym + '倍役満' : '役満';
    const b = basePoints(han, fu, 0);
    return { 8000: '数え役満', 6000: '三倍満', 4000: '倍満', 3000: '跳満', 2000: '満貫' }[b] || '';
  }
  // x: {c:手の内(和了牌込み), melds:[{t:'s'|'k'|'q',k,open}], win, tsumo, riichi:0-2, ippatsu, rinshan, chankan, last, first, seat, round, dora:[k], ura:[k], reds}
  function evaluate(x) {
    const menzen = !x.melds.some(m => m.open);
    const all = x.c.slice();
    for (const m of x.melds) { if (m.t === 's') { all[m.k]++; all[m.k + 1]++; all[m.k + 2]++; } else all[m.k] += m.t === 'q' ? 4 : 3; }
    const kinds = []; for (let k = 0; k < 34; k++) if (all[k]) kinds.push(k);
    const suits = new Set(kinds.filter(k => k < 27).map(k => k / 9 | 0)), honors = kinds.some(k => k >= 27);
    const common = [], ymCommon = [];
    if (x.first) ymCommon.push(x.seat === 27 ? '天和' : '地和');
    if (kinds.every(k => k >= 27)) ymCommon.push('字一色');
    if (kinds.every(k => [19, 20, 21, 23, 25, 32].includes(k))) ymCommon.push('緑一色');
    if (kinds.every(k => k < 27 && yao(k))) ymCommon.push('清老頭');
    if (x.riichi === 2) common.push(['ダブル立直', 2]); else if (x.riichi) common.push(['立直', 1]);
    if (x.ippatsu) common.push(['一発', 1]);
    if (menzen && x.tsumo) common.push(['門前清自摸和', 1]);
    if (x.rinshan) common.push(['嶺上開花', 1]);
    if (x.chankan) common.push(['槍槓', 1]);
    if (x.last && !x.rinshan) common.push([x.tsumo ? '海底摸月' : '河底撈魚', 1]);
    if (kinds.every(k => !yao(k))) common.push(['断么九', 1]);
    if (suits.size === 1) common.push(honors ? ['混一色', menzen ? 3 : 2] : ['清一色', menzen ? 6 : 5]);
    const allYao = kinds.every(yao);
    if (allYao) common.push(['混老頭', 2]);
    const cands = [];

    if (!x.melds.length) {
      if (kinds.length === 13 && kinds.every(yao)) cands.push({ ym: [...ymCommon.filter(n => n !== '字一色'), '国士無双'], yaku: [], fu: 30 });
      if (kinds.length === 7 && kinds.every(k => all[k] === 2)) cands.push({ ym: ymCommon.slice(), yaku: [...common, ['七対子', 2]], fu: 25 });
    }
    const need = 4 - x.melds.length;
    for (const d of decompose(x.c)) {
      if (d.sets.length !== need) continue;
      const spots = [];
      if (d.head === x.win) spots.push(-1);
      d.sets.forEach((s, i) => { if (s.t === 's' ? x.win >= s.k && x.win <= s.k + 2 : x.win === s.k) spots.push(i); });
      for (const at of spots) {
        const sets = [
          ...d.sets.map((s, i) => ({ ...s, con: !(s.t === 'k' && i === at && !x.tsumo) })),
          ...x.melds.map(m => ({ ...m, con: !m.open })),
        ];
        const seqs = sets.filter(s => s.t === 's'), trips = sets.filter(s => s.t !== 's');
        const yaku = common.slice(), ym = ymCommon.slice();
        const tk = trips.map(s => s.k), sk = seqs.map(s => s.k);
        const isYakuhai = k => k >= 31 || k === x.seat || k === x.round;
        const w = at >= 0 ? d.sets[at] : null;
        const ryanmen = w && w.t === 's' && ((x.win === w.k && w.k % 9 !== 6) || (x.win === w.k + 2 && w.k % 9 !== 0));
        const badWait = !w || (w.t === 's' && !ryanmen);
        const pinfu = menzen && seqs.length === 4 && !isYakuhai(d.head) && ryanmen;
        if (pinfu) yaku.push(['平和', 1]);
        const nm = ['東', '南', '西', '北', '白', '發', '中'];
        for (const k of tk) {
          if (k >= 31) yaku.push(['役牌 ' + nm[k - 27], 1]);
          if (k === x.round) yaku.push(['場風 ' + nm[k - 27], 1]);
          if (k === x.seat) yaku.push(['自風 ' + nm[k - 27], 1]);
        }
        if (menzen) {
          const cnt = {}; sk.forEach(k => cnt[k] = (cnt[k] || 0) + 1);
          const pairs = Object.values(cnt).reduce((a, n) => a + (n >> 1), 0);
          if (pairs === 2) yaku.push(['二盃口', 3]); else if (pairs === 1) yaku.push(['一盃口', 1]);
        }
        for (let n = 0; n < 9; n++) {
          if (n < 7 && [n, n + 9, n + 18].every(k => sk.includes(k))) yaku.push(['三色同順', menzen ? 2 : 1]);
          if ([n, n + 9, n + 18].every(k => tk.includes(k))) yaku.push(['三色同刻', 2]);
        }
        for (const b of [0, 9, 18]) if ([b, b + 3, b + 6].every(k => sk.includes(k))) yaku.push(['一気通貫', menzen ? 2 : 1]);
        if (seqs.length && yao(d.head) && trips.every(s => yao(s.k)) && seqs.every(s => s.k % 9 === 0 || s.k % 9 === 6))
          yaku.push(honors ? ['混全帯么九', menzen ? 2 : 1] : ['純全帯么九', menzen ? 3 : 2]);
        if (trips.length === 4) yaku.push(['対々和', 2]);
        const conc = trips.filter(s => s.con).length;
        if (conc === 4) ym.push('四暗刻'); else if (conc === 3) yaku.push(['三暗刻', 2]);
        const quads = trips.filter(s => s.t === 'q').length;
        if (quads === 4) ym.push('四槓子'); else if (quads === 3) yaku.push(['三槓子', 2]);
        const dr = tk.filter(k => k >= 31).length, wi = tk.filter(k => k >= 27 && k < 31).length;
        if (dr === 3) ym.push('大三元'); else if (dr === 2 && d.head >= 31) yaku.push(['小三元', 2]);
        if (wi === 4) ym.push('大四喜'); else if (wi === 3 && d.head >= 27 && d.head < 31) ym.push('小四喜');
        if (!x.melds.length && suits.size === 1 && !honors) {
          const b = [...suits][0] * 9;
          if (all.slice(b, b + 9).every((n, i) => n >= (i === 0 || i === 8 ? 3 : 1))) ym.push('九蓮宝燈');
        }
        let fu;
        if (pinfu && x.tsumo) fu = 20;
        else {
          fu = 20 + (menzen && !x.tsumo ? 10 : 0) + (x.tsumo ? 2 : 0) + (badWait ? 2 : 0);
          fu += (d.head >= 31 ? 2 : 0) + (d.head === x.seat ? 2 : 0) + (d.head === x.round ? 2 : 0);
          for (const s of trips) fu += 2 * (yao(s.k) ? 2 : 1) * (s.con ? 2 : 1) * (s.t === 'q' ? 4 : 1);
          fu = Math.max(30, Math.ceil(fu / 10) * 10);
        }
        cands.push({ yaku, ym, fu });
      }
    }
    let best = null;
    for (const r of cands) {
      if (r.ym.length) { r.yaku = r.ym.map(n => [n, '役満']); r.han = 13; }
      else {
        if (!r.yaku.length) continue;
        const cnt = l => l.reduce((a, k) => a + all[k], 0);
        const d = cnt(x.dora), u = x.riichi ? cnt(x.ura) : 0;
        if (d) r.yaku.push(['ドラ', d]);
        if (x.reds) r.yaku.push(['赤ドラ', x.reds]);
        if (u) r.yaku.push(['裏ドラ', u]);
        r.han = r.yaku.reduce((a, y) => a + y[1], 0);
      }
      r.base = basePoints(r.han, r.fu, r.ym.length);
      r.limit = limitName(r.han, r.fu, r.ym.length);
      if (!best || r.base > best.base || (r.base === best.base && r.han > best.han)) best = r;
    }
    return best;
  }

  // ---------- 対局進行 ----------
  class Game {
    // o: {length:1|4|8 (1 は誰かが和了したら終わり。流局なら次の局へ), reds:bool, resume?, rng?}
    constructor(o, agents, emit = async () => {}) {
      this.o = o; this.agents = agents; this.emit = emit; this.rng = o.rng || Math.random;
      const r = o.resume;
      this.scores = r ? r.scores.slice() : [25000, 25000, 25000, 25000];
      this.round = r ? r.round : 0; this.honba = r ? r.honba : 0; this.sticks = r ? r.sticks : 0;
      this.firstDealer = r ? r.firstDealer : Math.floor(this.rng() * 4);
      this.P = [];
    }
    save() { return { scores: this.scores.slice(), round: this.round, honba: this.honba, sticks: this.sticks, firstDealer: this.firstDealer, length: this.o.length }; }
    get dealer() { return (this.round + this.firstDealer) % 4; }
    get roundWind() { return 27 + (this.o.length === 1 ? 0 : this.round / 4 | 0); }
    seatWind(s) { return 27 + (s - this.dealer + 4) % 4; }
    get doraKinds() { return this.dora.slice(0, this.nDora).map(i => doraNext(K(i))); }
    async play() {
      for (;;) {
        const wasDealer = this.dealer, r = await this.hand();
        let stay = false, honba = 0;
        if (r.type === 'win') { stay = r.wins.some(w => w.seat === wasDealer); honba = stay ? this.honba + 1 : 0; }
        else { stay = r.type === 'abort' || r.tenpai[wasDealer]; honba = this.honba + 1; }
        const lastHand = this.round >= this.o.length - 1;
        const top = this.scores.indexOf(Math.max(...this.scores));
        const over = this.scores.some(p => p < 0) || (this.o.length === 1 ? r.type === 'win' : (lastHand && !stay) || (lastHand && stay && r.type !== 'abort' && top === wasDealer));
        await this.emit('result', { ...r, over, dealer: wasDealer });
        if (!stay) this.round++;
        this.honba = honba;
        if (over) break;
      }
      const order = [0, 1, 2, 3].sort((a, b) => this.scores[b] - this.scores[a] || (a - this.firstDealer + 4) % 4 - (b - this.firstDealer + 4) % 4);
      this.scores[order[0]] += this.sticks * 1000; this.sticks = 0;
      await this.emit('end', { order });
      return order;
    }
    counts(s) { return countOf(this.P[s].hand); }
    fullCounts(s) { return countOf([...this.P[s].hand, ...this.P[s].melds.flatMap(m => m.tiles)]); }
    waitsOf(s, without) {
      const p = this.P[s], h = without == null ? p.hand : p.hand.filter(i => i !== without);
      if (h.length % 3 !== 1) return [];
      return waits(countOf(h), p.melds.length, countOf([...h, ...p.melds.flatMap(m => m.tiles)]));
    }
    furiten(s, w = this.waitsOf(s)) { const p = this.P[s]; return p.tmpFuriten || p.riichiFuriten || w.some(k => p.discards.has(k)); }
    win(s, id, tsumo, f = {}) {
      const p = this.P[s], ids = tsumo ? p.hand : [...p.hand, id], c = countOf(ids);
      if (shanten(c, p.melds.length) !== -1) return null;
      const every = [...ids, ...p.melds.flatMap(m => m.tiles)];
      return evaluate({
        c, melds: p.melds.map(m => ({ t: m.type === 'chi' ? 's' : m.type === 'pon' ? 'k' : 'q', k: Math.min(...m.tiles.map(K)), open: m.type !== 'ankan' })),
        win: K(id), tsumo, riichi: p.riichi, ippatsu: p.ippatsu, rinshan: f.rinshan, chankan: f.chankan,
        last: !this.live.length && !f.chankan, first: tsumo && !this.called && !p.river.length,
        seat: this.seatWind(s), round: this.roundWind, dora: this.doraKinds,
        ura: this.ura.slice(0, this.nDora).map(i => doraNext(K(i))),
        reds: this.o.reds ? every.filter(i => RED.has(i)).length : 0,
      });
    }
    turnOptions(s, drawn, rinshan, forbid) {
      const p = this.P[s], o = { drawn, discards: p.riichi ? [drawn] : p.hand.filter(i => !forbid.includes(K(i))), tsumo: null, riichi: [], kan: [], kyuushu: false };
      if (drawn == null) return o;
      o.tsumo = this.win(s, drawn, true, { rinshan });
      const closed = p.melds.every(m => m.type === 'ankan'), c = this.counts(s), full = this.fullCounts(s);
      if (closed && !p.riichi && this.scores[s] >= 1000 && this.live.length >= 4 && shanten(c, p.melds.length) <= 0) {
        const seen = {};
        for (const i of p.hand) { const k = K(i); if (seen[k] == null) seen[k] = this.waitsOf(s, i).length > 0; if (seen[k]) o.riichi.push(i); }
      }
      if (this.kans < 4 && this.live.length) for (let k = 0; k < 34; k++) {
        if (c[k] === 4) {
          if (p.riichi) {
            if (K(drawn) !== k) continue;
            const before = this.waitsOf(s, drawn).join(), c2 = c.slice(); c2[k] = 0;
            if (waits(c2, p.melds.length + 1, full).join() !== before) continue;
          }
          o.kan.push(k);
        } else if (c[k] && !p.riichi && p.melds.some(m => m.type === 'pon' && K(m.tiles[0]) === k)) o.kan.push(k);
      }
      o.kyuushu = !this.called && !p.river.length && c.filter((n, k) => n && yao(k)).length >= 9;
      return o;
    }
    forbidAfterChi(k, a, b) {
      const lo = Math.min(k, a, b), f = [k];
      if (k === lo && lo % 9 < 6) f.push(k + 3);
      if (k === lo + 2 && lo % 9 > 0) f.push(k - 3);
      return f;
    }
    reactOptions(s, from, id) {
      const p = this.P[s], k = K(id), o = { ron: null, pon: null, kan: null, chi: [], id, from };
      const w = this.waitsOf(s); o.isWait = w.includes(k);
      if (o.isWait && !this.furiten(s, w)) o.ron = this.win(s, id, false);
      if (p.riichi || !this.live.length) return o;
      const same = p.hand.filter(i => K(i) === k);
      if (same.length >= 2 && p.hand.some(i => K(i) !== k)) o.pon = [same.slice().sort((a, b) => RED.has(b) - RED.has(a)).slice(0, 2)];
      if (same.length === 3 && same.some(i => RED.has(i))) o.pon.push(same.filter(i => !RED.has(i)));
      if (same.length === 3 && this.kans < 4) o.kan = same;
      if (k < 27 && s === (from + 1) % 4) for (const [d, e] of [[-2, -1], [-1, 1], [1, 2]]) {
        const n = k % 9; if (n + d < 0 || n + e > 8) continue;
        const A = this.variants(p.hand, k + d), B = this.variants(p.hand, k + e);
        const f = this.forbidAfterChi(k, k + d, k + e);
        for (const a of A) for (const b of B) if (p.hand.some(i => i !== a && i !== b && !f.includes(K(i)))) o.chi.push([a, b]);
      }
      return o;
    }
    variants(hand, k) { // 赤と普通を別候補として返す
      const t = hand.filter(i => K(i) === k), r = t.find(i => RED.has(i)), n = t.find(i => !RED.has(i));
      return this.o.reds ? [n, r].filter(i => i != null) : t.slice(0, 1);
    }
    breakIppatsu() { this.called = true; for (const p of this.P) p.ippatsu = false; }
    async hand() {
      const w = Array.from({ length: 136 }, (_, i) => i);
      for (let i = 135; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [w[i], w[j]] = [w[j], w[i]]; }
      this.rinshan = w.splice(0, 4); this.dora = w.splice(0, 5); this.ura = w.splice(0, 5);
      this.nDora = 1; this.kans = 0; this.called = false; this.last = null;
      this.P = [0, 1, 2, 3].map(() => ({ hand: w.splice(0, 13).sort((a, b) => a - b), melds: [], river: [], discards: new Set(), riichi: 0, ippatsu: false, tmpFuriten: false, riichiFuriten: false, drawn: null }));
      this.live = w;
      let s = this.turn = this.dealer, draw = 'live', forbid = [];
      await this.emit('deal', {});
      for (;;) {
        const p = this.P[s]; this.turn = s; p.drawn = null;
        const rin = draw === 'rinshan';
        if (draw) {
          if (!rin && !this.live.length) return this.exhaust();
          p.drawn = rin ? this.rinshan.shift() : this.live.shift();
          if (rin) this.live.pop();
          p.hand.push(p.drawn);
          await this.emit('draw', { seat: s });
        }
        const o = this.turnOptions(s, p.drawn, rin, forbid);
        const auto = p.riichi && !o.tsumo && !o.kan.length;
        const a = auto ? { type: 'discard', id: p.drawn } : await this.agents[s].turn(this, s, o);
        if (auto) await this.emit('auto', { seat: s });
        if (a.type === 'tsumo' && o.tsumo) return this.settle([{ seat: s, from: s, id: p.drawn, r: o.tsumo }]);
        if (a.type === 'kyuushu' && o.kyuushu) return { type: 'abort', name: '九種九牌', seat: s, tenpai: [], delta: [0, 0, 0, 0] };
        if (a.type === 'kan' && o.kan.includes(a.k)) {
          const pon = p.melds.find(m => m.type === 'pon' && K(m.tiles[0]) === a.k), used = p.hand.filter(i => K(i) === a.k);
          p.hand = p.hand.filter(i => K(i) !== a.k).sort((x, y) => x - y); p.drawn = null;
          if (pon) { pon.type = 'kakan'; pon.tiles.push(used[0]); } else p.melds.push({ type: 'ankan', tiles: used });
          await this.emit('call', { seat: s, name: 'カン' });
          if (pon) {
            const wins = await this.askRon(s, used[0], true);
            if (wins.length) return this.settle(wins);
          }
          this.breakIppatsu(); this.kans++; this.nDora++; draw = 'rinshan'; forbid = [];
          continue;
        }
        // 打牌
        let id = a.id; if (!o.discards.includes(id)) id = o.discards[o.discards.length - 1];
        const declare = !!a.riichi && o.riichi.includes(id);
        const fromDraw = id === p.drawn;
        p.hand = p.hand.filter(i => i !== id).sort((x, y) => x - y); p.drawn = null;
        p.tmpFuriten = false; p.ippatsu = false;
        const firstTurn = !this.called && !p.river.length;
        const tile = { id, riichi: declare, called: false, tsumogiri: fromDraw };
        p.river.push(tile); p.discards.add(K(id)); this.last = { seat: s, id };
        if (declare) p.riichi = firstTurn ? 2 : 1;
        await this.emit('discard', { seat: s, id, riichi: declare });
        const opts = [1, 2, 3].map(d => (s + d) % 4).map(t => ({ t, o: this.reactOptions(t, s, id) }));
        const res = await Promise.all(opts.map(async ({ t, o }) => ({ t, o, a: o.ron || o.pon || o.kan || o.chi.length ? await this.agents[t].react(this, t, o) : { type: 'pass' } })));
        const rons = res.filter(r => r.a.type === 'ron' && r.o.ron);
        if (rons.length) {
          if (declare) { p.riichi = 0; }
          return this.settle(rons.map(r => ({ seat: r.t, from: s, id, r: r.o.ron })));
        }
        for (const r of res) if (r.o.isWait) { this.P[r.t].tmpFuriten = true; if (this.P[r.t].riichi) this.P[r.t].riichiFuriten = true; }
        if (declare) { this.scores[s] -= 1000; this.sticks++; p.ippatsu = true; await this.emit('stick', { seat: s }); }
        const c = res.find(r => r.a.type === 'pon' && r.o.pon) || res.find(r => r.a.type === 'kan' && r.o.kan) || res.find(r => r.a.type === 'chi' && r.o.chi.length);
        if (!c) { s = (s + 1) % 4; draw = 'live'; forbid = []; continue; }
        const q = this.P[c.t], list = c.a.type === 'chi' ? c.o.chi : c.o.pon;
        const use = c.a.type === 'kan' ? c.o.kan : list[c.a.n || 0] || list[0];
        q.hand = q.hand.filter(i => !use.includes(i));
        q.melds.push({ type: c.a.type === 'kan' ? 'minkan' : c.a.type, tiles: [...use, id], calledId: id, from: s });
        tile.called = true; this.breakIppatsu(); this.last = null; this.turn = c.t;
        await this.emit('call', { seat: c.t, name: { pon: 'ポン', chi: 'チー', kan: 'カン' }[c.a.type] });
        forbid = c.a.type === 'chi' ? this.forbidAfterChi(K(id), K(use[0]), K(use[1])) : c.a.type === 'pon' ? [K(id)] : [];
        if (c.a.type === 'kan') { this.kans++; this.nDora++; draw = 'rinshan'; } else draw = null;
        s = c.t;
      }
    }
    async askRon(from, id, chankan) {
      const out = [];
      for (const d of [1, 2, 3]) {
        const t = (from + d) % 4, w = this.waitsOf(t);
        if (!w.includes(K(id))) continue;
        const r = this.furiten(t, w) ? null : this.win(t, id, false, { chankan });
        const a = r ? await this.agents[t].react(this, t, { ron: r, pon: null, kan: null, chi: [], id, from, isWait: true }) : { type: 'pass' };
        if (a.type === 'ron') out.push({ seat: t, from, id, r });
        else { this.P[t].tmpFuriten = true; if (this.P[t].riichi) this.P[t].riichiFuriten = true; }
      }
      return out;
    }
    settle(wins) {
      const delta = [0, 0, 0, 0], dl = this.dealer;
      wins.forEach((w, i) => {
        const b = w.r.base, h = i ? 0 : this.honba, before = delta[w.seat];
        if (w.from === w.seat) {
          for (let t = 0; t < 4; t++) if (t !== w.seat) {
            const pay = ceil100(b * (w.seat === dl || t === dl ? 2 : 1)) + 100 * h;
            delta[t] -= pay; delta[w.seat] += pay;
          }
          const c = ceil100(b), d = ceil100(b * 2);
          w.text = w.seat === dl ? `${d}点オール` : `${c}・${d}点`;
        } else {
          const pay = ceil100(b * (w.seat === dl ? 6 : 4));
          delta[w.from] -= pay + 300 * h; delta[w.seat] += pay + 300 * h; w.text = `${pay}点`;
        }
        if (!i) { delta[w.seat] += this.sticks * 1000; }
        w.gain = delta[w.seat] - before;
        w.hand = this.P[w.seat].hand.filter(x => x !== w.id); w.melds = this.P[w.seat].melds; w.riichi = this.P[w.seat].riichi;
      });
      const before = this.scores.slice();
      this.sticks = 0; delta.forEach((d, i) => this.scores[i] += d);
      return { type: 'win', wins, delta, before, tenpai: [] };
    }
    exhaust() {
      const tenpai = [0, 1, 2, 3].map(s => this.waitsOf(s).length > 0), delta = [0, 0, 0, 0], before = this.scores.slice();
      const ng = [0, 1, 2, 3].filter(s => this.P[s].river.every(t => !t.called && yao(K(t.id))));
      let name = '流局';
      if (ng.length) {
        name = '流し満貫';
        for (const s of ng) for (let t = 0; t < 4; t++) if (t !== s) { const pay = s === this.dealer || t === this.dealer ? 4000 : 2000; delta[t] -= pay; delta[s] += pay; }
      } else {
        const n = tenpai.filter(Boolean).length;
        if (n && n < 4) tenpai.forEach((x, i) => delta[i] = x ? 3000 / n : -3000 / (4 - n));
      }
      delta.forEach((d, i) => this.scores[i] += d);
      return { type: 'draw', name, tenpai, delta, before, nagashi: ng };
    }
  }

  // ---------- CPU ----------
  // level 0:よわい 1:ふつう 2:つよい
  function unseen(g, s) {
    const c = new Array(34).fill(4), sub = i => c[K(i)]--;
    g.P[s].hand.forEach(sub);
    g.P.forEach(p => { p.melds.forEach(m => m.tiles.forEach(sub)); p.river.forEach(t => t.called || sub(t.id)); });
    g.dora.slice(0, g.nDora).forEach(sub);
    return c;
  }
  function danger(g, k, left, t) {
    const p = g.P[t];
    if (p.discards.has(k)) return 0;
    if (k >= 27) return left[k] >= 2 ? 6 : left[k] === 1 ? 2 : 0.5;
    const n = k % 9, has = d => p.discards.has(k + d);
    const suji = n < 3 ? has(3) : n > 5 ? has(-3) : has(3) && has(-3);
    if (suji) return yao(k) ? 1.5 : 3;
    return yao(k) ? 6 : n === 1 || n === 7 ? 8 : 10;
  }
  function pickDiscard(g, s, allowed, level) {
    const p = g.P[s], c = g.counts(s), open = p.melds.length, left = unseen(g, s), dora = g.doraKinds;
    const isYh = k => k >= 31 || k === g.seatWind(s) || k === g.roundWind;
    const called = p.melds.some(m => m.type !== 'ankan');
    const hasYh = p.melds.some(m => m.type !== 'chi' && isYh(K(m.tiles[0]))) || c.some((n, k) => n >= 3 && isYh(k));
    const kinds = [...new Set(allowed.map(K))];
    const sh = {}; let min = 9;
    for (const k of kinds) { c[k]--; sh[k] = shanten(c, open); c[k]++; min = Math.min(min, sh[k]); }
    const threats = [0, 1, 2, 3].filter(t => t !== s && (g.P[t].riichi || (level === 2 && g.P[t].melds.filter(m => m.type !== 'ankan').length >= 3)));
    const fold = level > 0 && threats.length && min >= (level === 2 ? (g.live.length < 24 ? 1 : 2) : 2);
    let best = null;
    for (const k of kinds) {
      let v = -sh[k] * 1000, uke = 0;
      if (sh[k] === min) {
        c[k]--;
        for (let j = 0; j < 34; j++) if (left[j] > 0 && c[j] < 4) { c[j]++; if (shanten(c, open) < min) uke += left[j]; c[j]--; }
        c[k]++;
      }
      v += uke * 12;
      v -= dora.filter(d => d === k).length * 40;
      if (isYh(k)) v -= c[k] >= 2 ? 60 : left[k] >= 2 ? 8 : 0;
      else if (k >= 27) v += 12;
      else v -= [0, 3, 6, 8, 8, 8, 6, 3, 0][k % 9];
      if (called && !hasYh && yao(k) && !(isYh(k) && c[k] >= 2)) v += 1500;
      const dg = threats.reduce((a, t) => Math.max(a, danger(g, k, left, t)), 0);
      if (fold) v = -dg * 5000 + v; else if (level > 0) v -= dg * (min === 0 ? 2 : 12);
      if (level === 0) v += Math.random() * 260;
      if (!best || v > best.v) best = { v, k, sh: sh[k], uke };
    }
    const ids = allowed.filter(i => K(i) === best.k);
    best.id = ids.find(i => !RED.has(i)) ?? ids[0];
    best.threats = threats.length; best.fold = fold;
    return best;
  }
  const cpu = level => ({
    async turn(g, s, o) {
      if (o.tsumo) return { type: 'tsumo' };
      const p = g.P[s];
      if (o.kyuushu && shanten(g.counts(s), 0) > 3) return { type: 'kyuushu' };
      const best = pickDiscard(g, s, o.discards, level);
      for (const k of o.kan) {
        const c = g.counts(s), before = shanten(c, p.melds.length), quad = c[k] === 4; c[k] = 0;
        const after = shanten(c, p.melds.length + (quad ? 1 : 0));
        if ((p.riichi || after <= before) && (p.riichi || !best.threats || before <= 1)) return { type: 'kan', k };
      }
      if (p.riichi) return { type: 'discard', id: o.drawn };
      if (o.riichi.includes(best.id)) {
        const left = unseen(g, s), n = g.waitsOf(s, best.id).reduce((a, k) => a + left[k], 0);
        if (n > 0 && (level === 0 ? Math.random() < .7 : true)) return { type: 'discard', id: best.id, riichi: true };
      }
      return { type: 'discard', id: best.id };
    },
    async react(g, s, o) {
      if (o.ron) return { type: 'ron' };
      const p = g.P[s], k = K(o.id), c = g.counts(s), open = p.melds.length, now = shanten(c, open);
      if (now <= 0 && !p.melds.length) return { type: 'pass' };
      if (level > 0 && now >= 2 && g.P.some((q, t) => t !== s && q.riichi)) return { type: 'pass' };
      const isYh = j => j >= 31 || j === g.seatWind(s) || j === g.roundWind;
      const opened = p.melds.some(m => m.type !== 'ankan');
      const hasYh = p.melds.some(m => m.type !== 'chi' && isYh(K(m.tiles[0]))) || c.some((n, j) => n >= 3 && isYh(j));
      const after = use => { const d = c.slice(); use.forEach(i => d[K(i)]--); return shanten(d, open + 1); };
      if (o.pon && isYh(k) && after(o.pon[0]) <= now && (now <= 3 || level === 0)) return { type: 'pon', n: 0 };
      const tanyaoOk = p.melds.every(m => m.tiles.every(i => !yao(K(i)))) && c.reduce((a, n, j) => a + (yao(j) ? n : 0), 0) <= (level === 2 ? 1 : 2) && now <= (level === 2 ? 2 : 3);
      const ok = hasYh || (tanyaoOk && !yao(k));
      if (!ok || (level === 0 && !opened && Math.random() < .5)) return { type: 'pass' };
      if (o.pon && after(o.pon[0]) < now) return { type: 'pon', n: 0 };
      let bn = -1, bs = now;
      o.chi.forEach((u, n) => { if (!hasYh && u.some(i => yao(K(i)))) return; const a = after(u); if (a < bs) { bs = a; bn = n; } });
      return bn >= 0 ? { type: 'chi', n: bn } : { type: 'pass' };
    },
  });

  return { K, RED, yao, countOf, doraNext, shanten, waits, evaluate, basePoints, Game, cpu, pickDiscard, unseen };
})();
if (typeof module !== 'undefined') module.exports = MJ;

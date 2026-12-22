// 牌を描く部分。1枚を 100×136 の座標で考えて canvas に描く。
const TILES = (() => {
  const W = 100, H = 136;
  const NUM = { kanji: '一二三四五六七八九', daiji: '壱弐参肆伍陸漆捌玖', arabic: '123456789' };
  const FONTS = [
    ['Yuji Boku', '筆', 400], ['Shippori Mincho B1', '明朝', 800], ['Zen Antique', '古風', 400], ['Kaisei Decol', '飾り', 700],
    ['Dela Gothic One', '極太', 400], ['Potta One', '太筆', 400], ['Reggae One', '荒文字', 400], ['Mochiy Pop One', 'ポップ', 400],
    ['Yusei Magic', 'マジック', 400], ['Hachi Maru Pop', 'まる文字', 400], ['Rampart One', '立体', 400], ['DotGothic16', 'ドット', 400], ['Stick', '棒', 400],
  ];
  const MATS = [
    ['gloss', 'つや樹脂', '#f7f1e1'], ['lacquer', '黒漆', '#17110f'], ['gold', '純金', '#dcb044'], ['raden', '螺鈿', '#141d2b'], ['noir', '黒大理石', '#1b1a1f'], ['kintsugi', '金継ぎ', '#f1ede4'], ['pearl', '真珠', '#f5eff1'],
    ['matte', 'マット', '#f4efe6'], ['bone', '牛骨', '#efe3c6'], ['porcelain', '白磁', '#f5f8fa'],
    ['crackle', 'ひび焼き', '#dfe8e0'], ['wood', '木', '#dcb27c'], ['marble', '大理石', '#eeecec'], ['jade', '翡翠', '#a9d8b8'],
    ['washi', '和紙', '#f5ecd8'], ['granite', '御影石', '#c9c7c9'], ['metal', '金属', '#cfd4da'], ['galaxy', '星空', '#231c4a'], ['glass', 'ガラス', '#cfeaf2'],
  ];
  const PINS = [['classic', '伝統'], ['ring', '二重丸'], ['sakura', '桜'], ['coin', '古銭'], ['gem', '宝石'], ['candy', 'あめ玉'], ['citrus', 'みかん'], ['paw', '肉球'], ['star', '星'], ['wheel', '歯車']];
  const SOUS = [['bamboo', '伝統'], ['real', '青竹'], ['capsule', '丸棒'], ['leaf', '葉っぱ'], ['feather', '羽根'], ['katana', '刀'], ['pencil', 'えんぴつ'], ['crystal', '水晶']];
  const BIRDS = [['peacock', '孔雀'], ['crane', '鶴'], ['owl', 'ふくろう'], ['chick', 'ひよこ'], ['rooster', 'にわとり'], ['penguin', 'ペンギン']];
  const MANS = [['classic', '伝統'], ['big', '数字大'], ['disc', '丸印'], ['stamp', '角印'], ['band', '帯'], ['side', '横ならび']];
  const DECOS = [['plain', '文字だけ'], ['circle', '丸わく'], ['disc', '丸印'], ['square', '角わく'], ['stamp', '角印'], ['flower', '花わく']];
  const HAKUS = [['blank', '無地'], ['frame', 'わく'], ['double', '二重わく'], ['ornate', '飾りわく'], ['char', '白の字'], ['mirror', '鏡']];
  const FRAMES = [['none', 'なし'], ['line', '線'], ['double', '二重線'], ['corner', '四すみ'], ['dots', '点々'], ['deco', 'くぼみ'], ['lux', '豪華わく']];
  const BACKS = [['plain', '無地'], ['wave', '青海波'], ['check', '市松'], ['stripe', 'しま'], ['asanoha', '麻の葉'], ['dot', '水玉'], ['flower', '花'], ['lattice', '菱格子'], ['karakusa', '唐草']];

  // ---------- 色 ----------
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  // 牌の地色に埋もれる色は、見分けられる濃さまで自動で寄せる
  function safe(c, body, min = 2.6) {
    if (contrast(c, body) >= min) return c;
    const to = lum(body) > .2 ? '#000000' : '#ffffff';
    for (let t = .06; t < 1; t += .06) { const m = mix(c, to, t); if (contrast(m, body) >= min) return m; }
    return to;
  }
  // 箔(金・銀・赤銅): 帯状に光るグラデーションで塗る。[暗い地色用, 明るい地色用]
  const FOILS = { gold: ['金', '#e6bd55', '#94660c'], silver: ['銀', '#cdd3dc', '#646c78'], rose: ['赤銅', '#e8a58c', '#9a4a34'] };
  const isFoil = c => Object.hasOwn(FOILS, c);
  const foilCSS = c => { const b = FOILS[c][1]; return `linear-gradient(135deg,${mix(b, '#000000', .3)},${b} 30%,${mix(b, '#ffffff', .75)} 48%,${b} 62%,${mix(b, '#000000', .35)})`; };
  // canvas の塗り色を差し替える。箔の代表色が指定されたらグラデーションで塗る
  function foilCtx(g) {
    if (g._foil) { g._foil.clear(); return; }
    g._foil = new Map();
    for (const p of ['fillStyle', 'strokeStyle']) { const q = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, p); Object.defineProperty(g, p, { get() { return q.get.call(g); }, set(v) { q.set.call(g, g._foil.get(v) || v); } }); }
  }
  function ink(g, c, body, min) {
    if (!isFoil(c)) return safe(c, body, min);
    const dark = lum(body) < .2, b = safe(FOILS[c][dark ? 1 : 2], body, min), q = g.createLinearGradient(-150, -150, 250, 250), n = 9;
    const lo = mix(b, '#000000', dark ? .28 : .25), hi = mix(b, '#ffffff', dark ? .78 : .42);
    for (let i = 0; i < n; i++) [[0, lo], [.3, b], [.46, hi], [.54, hi], [.7, b]].forEach(([o, v]) => q.addColorStop((i + o) / n, v));
    q.addColorStop(1, lo); g._foil.set(b, q); return b;
  }
  const rngOf = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // ---------- 質感 ----------
  const texCache = new Map();
  function texture(mat, col, w, h) {
    const key = [mat, col, w, h].join();
    if (texCache.has(key)) return texCache.get(key);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'); g.scale(w / W, h / H);
    const R = rngOf(7), dk = mix(col, '#000000', .35), lt = mix(col, '#ffffff', .6);
    g.fillStyle = col; g.fillRect(0, 0, W, H);
    const grad = (x0, y0, x1, y1, stops) => { const q = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => q.addColorStop(o, c)); g.fillStyle = q; g.fillRect(0, 0, W, H); };
    const wavy = (n, a, lw, c, amp) => {
      g.strokeStyle = c; g.globalAlpha = a;
      for (let i = 0; i < n; i++) { let x = R() * W, y = -5; g.lineWidth = lw * (.4 + R()); g.beginPath(); g.moveTo(x, y); while (y < H + 10) { x += (R() - .5) * amp; y += 9; g.lineTo(x, y); } g.stroke(); }
      g.globalAlpha = 1;
    };
    const specks = (n, a, r, cs) => { g.globalAlpha = a; for (let i = 0; i < n; i++) { g.fillStyle = cs[i % cs.length]; g.beginPath(); g.arc(R() * W, R() * H, r * (.3 + R()), 0, 7); g.fill(); } g.globalAlpha = 1; };
    const clouds = (n, a, cs, r = 40) => { for (let i = 0; i < n; i++) { const x = R() * W, y = R() * H, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, cs[i % cs.length]); q.addColorStop(1, cs[i % cs.length] + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(0, 0, W, H); } g.globalAlpha = 1; };
    if (mat === 'gloss') { grad(0, 0, W, H, [[0, lt], [.45, col], [1, mix(col, dk, .22)]]); g.globalAlpha = .5; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(62, 0); g.quadraticCurveTo(30, 26, 0, 72); g.fill(); g.globalAlpha = 1; }
    if (mat === 'matte') { grad(0, 0, 0, H, [[0, mix(col, '#ffffff', .15)], [1, mix(col, dk, .08)]]); specks(500, .06, .6, ['#000000', '#ffffff']); }
    if (mat === 'bone') { grad(0, 0, W, 0, [[0, mix(col, dk, .12)], [.5, lt], [1, mix(col, dk, .15)]]); wavy(46, .22, .7, dk, 1.6); }
    if (mat === 'porcelain') { grad(0, 0, W, H, [[0, '#ffffff'], [.5, col], [1, mix(col, dk, .15)]]); clouds(3, .25, [mix(col, '#6fa5d8', .4)], 60); }
    if (mat === 'crackle') {
      clouds(4, .5, [lt, mix(col, dk, .2)]); g.strokeStyle = dk; g.lineWidth = .6; g.globalAlpha = .42;
      const pt = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) pt.push([(x + R()) * 20 - 10, (y + R()) * 20 - 10]);
      pt.forEach(([x, y], i) => [i + 1, i + 6].forEach(j => { if (pt[j] && Math.abs(pt[j][0] - x) < 40) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + pt[j][0]) / 2 + R() * 5, (y + pt[j][1]) / 2 + R() * 5, ...pt[j]); g.stroke(); } })); g.globalAlpha = 1;
    }
    if (mat === 'wood') {
      grad(0, 0, W, 0, [[0, mix(col, dk, .15)], [.4, mix(col, '#ffffff', .15)], [1, mix(col, dk, .2)]]); wavy(34, .24, 1.1, dk, 2.2);
      g.strokeStyle = dk; g.globalAlpha = .2; g.lineWidth = 1; for (let r = 3; r < 22; r += 4) { g.beginPath(); g.ellipse(74, 104, r * .7, r * 1.7, .1, 0, 7); g.stroke(); } g.globalAlpha = 1;
    }
    if (mat === 'marble') { clouds(5, .35, [lt, mix(col, '#777788', .45)], 45); g.save(); g.rotate(.5); g.translate(20, -40); wavy(7, .3, 1.6, mix(col, '#333344', .6), 17); wavy(9, .22, .6, mix(col, '#333344', .7), 22); g.restore(); }
    if (mat === 'jade') { clouds(9, .5, [lt, mix(col, dk, .55), mix(col, '#ffffff', .4)], 36); wavy(5, .2, 2.5, '#ffffff', 14); grad(0, 0, W, H, [[0, '#ffffff66'], [.4, '#ffffff00'], [1, dk + '33']]); }
    if (mat === 'washi') {
      specks(260, .12, .8, [dk, '#ffffff']); for (let i = 0; i < 60; i++) { const x = R() * W, y = R() * H, a = R() * 7, l = 6 + R() * 14; g.strokeStyle = i % 3 ? '#ffffff' : dk; g.globalAlpha = i % 3 ? .7 : .22; g.lineWidth = .6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 1) * l, y + Math.sin(a + 1) * l); g.stroke(); } g.globalAlpha = 1;
    }
    if (mat === 'granite') specks(1500, .3, 1, [dk, '#ffffff', mix(col, '#000000', .5), lt]);
    if (mat === 'metal') { grad(0, 0, W, H, [[0, lt], [.3, mix(col, dk, .15)], [.5, mix(col, '#ffffff', .75)], [.72, mix(col, dk, .2)], [1, lt]]); g.lineWidth = .4; for (let y = 0; y < H; y += .9) { g.strokeStyle = R() > .5 ? '#ffffff' : '#000000'; g.globalAlpha = R() * .1; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.globalAlpha = 1; }
    if (mat === 'galaxy') { clouds(6, .4, [mix(col, '#c04bd0', .45), mix(col, '#2a7de0', .4), mix(col, '#000000', .4)], 50); specks(90, .75, .75, ['#ffffff', '#ffe9b0', '#bfe3ff']); }
    if (mat === 'glass') { grad(0, 0, W, H, [[0, '#ffffff'], [.35, col], [.7, mix(col, '#ffffff', .3)], [1, mix(col, dk, .25)]]); g.fillStyle = '#ffffff'; g.globalAlpha = .4; g.beginPath(); g.moveTo(58, 0); g.lineTo(82, 0); g.lineTo(18, H); g.lineTo(-6, H); g.fill(); g.beginPath(); g.moveTo(90, 0); g.lineTo(96, 0); g.lineTo(32, H); g.lineTo(26, H); g.fill(); g.globalAlpha = 1; }
    const goldG = () => { const q = g.createLinearGradient(0, 0, W, H); [[0, '#8a5c10'], [.25, '#f3d98a'], [.45, '#b98422'], [.65, '#ffe9a8'], [1, '#94660c']].forEach(([o, c]) => q.addColorStop(o, c)); return q; };
    const crack = (pts, lw) => { g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke(); };
    if (mat === 'lacquer') { grad(0, 0, W, H, [[0, mix(col, '#ffffff', .2)], [.4, col], [1, mix(col, '#000000', .4)]]); g.globalAlpha = .16; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(70, 0); g.quadraticCurveTo(34, 30, 0, 84); g.fill(); g.globalAlpha = 1; specks(110, .5, .5, ['#e6bd55', '#b98422']); }
    if (mat === 'gold') { grad(0, 0, W, H, [[0, mix(col, '#ffffff', .55)], [.25, col], [.45, mix(col, '#ffffff', .6)], [.7, mix(col, '#6b4300', .22)], [1, mix(col, '#ffffff', .35)]]); g.lineWidth = .5; for (let y = 0; y < H; y += 1.1) { g.strokeStyle = R() > .5 ? '#ffffff' : '#6b4300'; g.globalAlpha = R() * .1; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.globalAlpha = 1; }
    if (mat === 'raden') { grad(0, 0, W, H, [[0, mix(col, '#ffffff', .12)], [1, mix(col, '#000000', .3)]]); const cs = ['#5fe0c8', '#8f9bff', '#f08fd0', '#7fd0ff', '#b8f0a0']; for (let i = 0; i < 90; i++) { const x = R() * W, y = R() * H, s = 1 + R() * 3.4, a = R() * 6; g.globalAlpha = .18 + R() * .28; g.fillStyle = cs[i % 5]; g.beginPath(); for (let j = 0; j < 4; j++) g.lineTo(x + Math.cos(a + j * 1.6) * s, y + Math.sin(a + j * 1.6) * s); g.fill(); } g.globalAlpha = 1; }
    if (mat === 'noir') { clouds(5, .5, [mix(col, '#ffffff', .16), mix(col, '#000000', .5)], 45); g.strokeStyle = goldG(); g.globalAlpha = .5; crack([[-5, 22], [18, 30], [30, 12], [52, -5]], 1); crack([[105, 92], [84, 100], [70, 122], [50, 140]], 1.1); crack([[84, 100], [92, 118], [105, 124]], .6); crack([[18, 30], [12, 52], [-5, 66]], .5); g.globalAlpha = 1; }
    if (mat === 'kintsugi') { grad(0, 0, W, H, [[0, '#ffffff'], [.5, col], [1, mix(col, dk, .15)]]); g.strokeStyle = goldG(); g.globalAlpha = .75; crack([[-5, 30], [14, 26], [26, 10], [30, -5]], 2); crack([[105, 84], [90, 94], [84, 112], [66, 122], [60, 140]], 2.3); crack([[84, 112], [96, 120], [105, 118]], 1.5); crack([[14, 26], [9, 44], [-5, 52]], 1.3); g.globalAlpha = 1; }
    if (mat === 'pearl') { grad(0, 0, W, H, [[0, '#ffffff'], [.3, mix(col, '#ffc6dc', .28)], [.5, mix(col, '#ffffff', .8)], [.7, mix(col, '#bfe0ff', .35)], [1, mix(col, '#d8c8ff', .3)]]); clouds(5, .35, ['#ffffff', '#ffe6d0', '#d6f2ea'], 38); }
    if (texCache.size > 40) texCache.clear();
    texCache.set(key, cv);
    return cv;
  }

  // ---------- 部品 ----------
  const circ = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const ring = (g, x, y, r, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };
  const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const around = (n, f, off = 0) => { for (let i = 0; i < n; i++) f(i / n * Math.PI * 2 + off, i); };
  const fontMetric = new Map();
  function glyph(g, ch, font, cx, cy, size, col) { // size = 漢字の見た目の高さ
    const w = (FONTS.find(f => f[0] === font) || FONTS[0])[2], f = px => `${w} ${px}px "${font}", "Zen Kaku Gothic New", serif`;
    if (!fontMetric.has(font)) { g.font = f(100); const m = g.measureText('南'); fontMetric.set(font, [m.actualBoundingBoxAscent, m.actualBoundingBoxDescent, m.actualBoundingBoxRight, m.actualBoundingBoxLeft]); }
    const [a, d] = fontMetric.get(font), px = size / Math.max(60, a + d) * 100;
    g.font = f(px); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = col;
    g.fillText(ch, cx, cy + (a - d) / 200 * px);
  }
  const petals = (g, x, y, r, n, c, notch) => around(n, a => {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(-r * .62, -r * .45, -r * .42, -r * 1.02, notch ? -r * .1 : 0, -r); if (notch) { g.lineTo(0, -r * .84); g.lineTo(r * .1, -r); }
    g.bezierCurveTo(r * .42, -r * 1.02, r * .62, -r * .45, 0, 0); g.fill(); g.restore();
  });

  // 筒子の丸1個
  function pin(g, st, x, y, r, c, c2, body, big) {
    const inn = big ? c2 : c;
    if (st === 'classic') {
      ring(g, x, y, r * .9, c, r * .19); around(big ? 12 : 8, a => circ(g, x + Math.cos(a) * r * .56, y + Math.sin(a) * r * .56, r * (big ? .12 : .13), inn));
      circ(g, x, y, r * .3, inn); circ(g, x, y, r * .11, body);
      if (big) { ring(g, x, y, r * .74, c2, r * .05); petals(g, x, y, r * .3, 6, body); circ(g, x, y, r * .1, c); }
    }
    if (st === 'ring') { ring(g, x, y, r * .86, c, r * .26); circ(g, x, y, r * .42, inn); if (big) ring(g, x, y, r * .58, c2, r * .08); }
    if (st === 'sakura') { petals(g, x, y, r * 1.02, 5, c, true); around(5, a => { g.strokeStyle = body; g.lineWidth = r * .06; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * r * .5, y - Math.cos(a) * r * .5); g.stroke(); circ(g, x + Math.sin(a) * r * .5, y - Math.cos(a) * r * .5, r * .08, body); }); circ(g, x, y, r * .17, big ? c2 : body); }
    if (st === 'coin') { circ(g, x, y, r, c); ring(g, x, y, r * .8, body, r * .08); const s = r * .3; g.fillStyle = body; g.fillRect(x - s, y - s, s * 2, s * 2); around(4, a => circ(g, x + Math.cos(a) * r * .56, y + Math.sin(a) * r * .56, r * .1, body)); if (big) { g.strokeStyle = c2; g.lineWidth = r * .1; g.strokeRect(x - s, y - s, s * 2, s * 2); } }
    if (st === 'gem') {
      const P = (q, n = 8) => Array.from({ length: n }, (_, i) => [x + Math.cos((i + .5) / n * 6.2832) * r * q, y + Math.sin((i + .5) / n * 6.2832) * r * q]);
      const o = P(1.02), n = P(.55); o.forEach((p, i) => { const j = (i + 1) % 8; poly(g, [p, o[j], n[j], n[i]], mix(c, i > 3 ? '#ffffff' : '#000000', [.1, .28, .2, .05, .12, .3, .38, .18][i])); });
      poly(g, n, inn); poly(g, [n[4], n[5], n[6]], mix(inn, '#ffffff', .45));
    }
    if (st === 'candy') { circ(g, x, y, r, c); around(6, a => { g.fillStyle = body; g.globalAlpha = .85; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + .5) * r * .6, y + Math.sin(a + .5) * r * .6, x + Math.cos(a) * r * .9, y + Math.sin(a) * r * .9); g.arc(x, y, r * .9, a, a + .45); g.quadraticCurveTo(x + Math.cos(a + .95) * r * .6, y + Math.sin(a + .95) * r * .6, x, y); g.fill(); g.globalAlpha = 1; }); if (big) circ(g, x, y, r * .28, c2); }
    if (st === 'citrus') { circ(g, x, y, r, c); circ(g, x, y, r * .84, body); around(8, a => { g.fillStyle = inn; g.beginPath(); g.moveTo(x + Math.cos(a) * r * .1, y + Math.sin(a) * r * .1); g.arc(x, y, r * .74, a - .32, a + .32); g.closePath(); g.fill(); }); }
    if (st === 'paw') { ring(g, x, y, r * .95, c, r * .1); g.fillStyle = inn; g.beginPath(); g.ellipse(x, y + r * .26, r * .42, r * .34, 0, 0, 7); g.fill(); [[-.5, -.08], [-.2, -.44], [.2, -.44], [.5, -.08]].forEach(([a, b]) => { g.fillStyle = inn; g.beginPath(); g.ellipse(x + a * r, y + b * r, r * .15, r * .2, a * .5, 0, 7); g.fill(); }); }
    if (st === 'star') { circ(g, x, y, r, c); const p = []; around(10, (a, i) => p.push([x + Math.sin(a) * r * (i % 2 ? .36 : .84), y - Math.cos(a) * r * (i % 2 ? .36 : .84)])); poly(g, p, body); if (big) circ(g, x, y, r * .24, c2); }
    if (st === 'wheel') { around(8, a => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.fillRect(-r * .17, -r * 1.02, r * .34, r * .3); g.restore(); }); circ(g, x, y, r * .82, c); circ(g, x, y, r * .5, body); circ(g, x, y, r * .28, inn); }
  }
  const PINPOS = {
    1: [[50, 68, 36, 2]], 2: [[50, 37, 23, 3], [50, 99, 23, 1]], 3: [[25, 27, 18, 1], [50, 68, 18, 2], [75, 109, 18, 3]],
    4: [[28, 38, 20, 1], [72, 38, 20, 3], [28, 98, 20, 3], [72, 98, 20, 1]], 5: [[25, 30, 17, 1], [75, 30, 17, 3], [50, 68, 17, 2], [25, 106, 17, 3], [75, 106, 17, 1]],
    6: [[29, 27, 16, 3], [71, 27, 16, 3], [29, 72, 16, 2], [71, 72, 16, 2], [29, 110, 16, 2], [71, 110, 16, 2]],
    7: [[21, 19, 13, 3], [50, 32, 13, 3], [79, 45, 13, 3], [31, 80, 15, 2], [69, 80, 15, 2], [31, 114, 15, 2], [69, 114, 15, 2]],
    8: [21, 52, 84, 115].flatMap(y => [[31, y, 14, 1], [69, y, 14, 1]]),
    9: [26, 68, 110].flatMap((y, i) => [20, 50, 80].map(x => [x, y, 14, i + 1])),
  };

  // 索子の棒1本(中心 x,y 長さ h 角度 a)
  function stick(g, st, x, y, h, c, a, body, thin) {
    g.save(); g.translate(x, y); g.rotate(a || 0); const t = -h / 2, w = h * (thin ? .23 : .34), dk = mix(c, '#000000', .3), lt = mix(c, '#ffffff', .45);
    if (st === 'bamboo') { g.fillStyle = c; for (const s of [-1, 1]) { rr(g, -w / 2, s < 0 ? t : 1, w, h / 2 - 1, [w * .45, w * .45, w * .45, w * .45]); g.fill(); } rr(g, -w * .62, -h * .055, w * 1.24, h * .11, 2); g.fill(); g.fillStyle = body; g.globalAlpha = .9; rr(g, -w * .11, t + h * .1, w * .22, h * .26, 2); g.fill(); rr(g, -w * .11, h * .14, w * .22, h * .26, 2); g.fill(); }
    if (st === 'real') { for (let i = 0; i < 3; i++) { const q = t + i * h / 3; g.fillStyle = c; rr(g, -w * .4, q + .6, w * .8, h / 3 - 1.2, 2); g.fill(); g.fillStyle = lt; g.fillRect(-w * .22, q + 2.5, w * .16, h / 3 - 5); g.fillStyle = dk; rr(g, -w * .5, q + h / 3 - 2, w, 2.4, 1); g.fill(); } g.fillStyle = c; g.beginPath(); g.moveTo(w * .35, -h * .16); g.quadraticCurveTo(w * .95, -h * .36, w * .95, -h * .42); g.quadraticCurveTo(w * .4, -h * .36, w * .35, -h * .16); g.fill(); }
    if (st === 'capsule') { g.fillStyle = c; rr(g, -w * .42, t, w * .84, h, w); g.fill(); g.fillStyle = lt; rr(g, -w * .24, t + h * .12, w * .18, h * .5, w); g.fill(); }
    if (st === 'leaf') { g.fillStyle = c; g.beginPath(); g.moveTo(0, t); g.bezierCurveTo(w * .95, -h * .2, w * .75, h * .25, 0, h * .42); g.bezierCurveTo(-w * .75, h * .25, -w * .95, -h * .2, 0, t); g.fill(); g.strokeStyle = body; g.lineWidth = 1.3; g.beginPath(); g.moveTo(0, t + h * .16); g.lineTo(0, h * .36); for (const q of [-.12, .06]) { g.moveTo(-w * .4, h * (q - .07)); g.lineTo(0, h * (q + .05)); g.lineTo(w * .4, h * (q - .07)); } g.stroke(); g.strokeStyle = c; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, h * .36); g.lineTo(0, h / 2); g.stroke(); }
    if (st === 'feather') { g.fillStyle = c; g.beginPath(); g.moveTo(w * .2, t); g.bezierCurveTo(w * .95, -h * .25, w * .6, h * .1, w * .3, h * .3); g.lineTo(-w * .3, h * .3); g.bezierCurveTo(-w * .85, h * .05, -w * .6, -h * .35, w * .2, t); g.fill(); g.strokeStyle = body; g.lineWidth = 1.2; g.beginPath(); g.moveTo(w * .1, t + h * .12); g.lineTo(0, h * .3); g.moveTo(w * .7, -h * .02); g.lineTo(w * .1, h * .08); g.moveTo(-w * .7, -h * .1); g.lineTo(0, h * .02); g.stroke(); g.fillStyle = dk; g.fillRect(-1.1, h * .28, 2.2, h * .22); }
    if (st === 'katana') { g.fillStyle = c; g.beginPath(); g.moveTo(-w * .22, h * .2); g.lineTo(-w * .22, t + h * .12); g.lineTo(w * .26, t); g.lineTo(w * .26, h * .2); g.fill(); g.fillStyle = body; g.globalAlpha = .75; g.fillRect(-w * .04, t + h * .13, w * .1, h * .54); g.globalAlpha = 1; g.fillStyle = dk; rr(g, -w * .6, h * .19, w * 1.2, h * .07, 2); g.fill(); g.fillStyle = c; rr(g, -w * .27, h * .27, w * .54, h * .23, 2); g.fill(); g.fillStyle = body; for (const q of [.31, .39]) poly(g, [[0, h * q], [w * .16, h * (q + .03)], [0, h * (q + .06)], [-w * .16, h * (q + .03)]], body); }
    if (st === 'pencil') { poly(g, [[-w * .42, t + h * .22], [0, t], [w * .42, t + h * .22]], lt); poly(g, [[-w * .14, t + h * .075], [0, t], [w * .14, t + h * .075]], dk); g.fillStyle = c; g.fillRect(-w * .42, t + h * .22, w * .84, h * .6); g.fillStyle = lt; g.fillRect(-w * .1, t + h * .22, w * .2, h * .6); g.fillStyle = dk; rr(g, -w * .42, h * .34, w * .84, h * .16, 2); g.fill(); }
    if (st === 'crystal') { const q = w * .5; poly(g, [[0, t], [q, t + h * .2], [q, h * .3], [0, h / 2], [-q, h * .3], [-q, t + h * .2]], c); poly(g, [[0, t], [q, t + h * .2], [q * .25, t + h * .28]], lt); poly(g, [[-q, t + h * .2], [0, t], [q * .25, t + h * .28], [q * .1, h * .28], [-q, h * .3]], mix(c, '#ffffff', .2)); poly(g, [[-q, h * .3], [q * .1, h * .28], [0, h / 2]], dk); }
    g.restore();
  }
  const SOUPOS = {
    2: [[50, 37, 52, 1], [50, 99, 52, 3]], 3: [[50, 37, 52, 3], [28, 99, 52, 1], [72, 99, 52, 1]],
    4: [[28, 37, 52, 3], [72, 37, 52, 1], [28, 99, 52, 1], [72, 99, 52, 3]], 5: [[23, 37, 52, 1], [77, 37, 52, 3], [50, 68, 54, 2], [23, 99, 52, 3], [77, 99, 52, 1]],
    6: [37, 99].flatMap((y, i) => [22, 50, 78].map(x => [x, y, 52, i ? 3 : 1])),
    7: [[50, 26, 36, 2], ...[69, 111].flatMap(y => [22, 50, 78].map(x => [x, y, 37, x === 50 ? 3 : 1]))],
    8: [[15, 38, 48, 1], [85, 38, 48, 1], [37, 38, 46, 3, -.42], [63, 38, 46, 3, .42], [15, 98, 48, 1], [85, 98, 48, 1], [37, 98, 46, 3, .42], [63, 98, 46, 3, -.42]],
    9: [26, 68, 110].flatMap(y => [[22, y, 37, 1], [50, y, 37, 2], [78, y, 37, 3]]),
  };
  function bird(g, st, c, c2, c3, body) {
    const F = (d, col) => { g.fillStyle = col; g.fill(new Path2D(d)); }, S = (d, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(d)); };
    const eye = (x, y, r) => { circ(g, x, y, r, body); circ(g, x, y, r * .5, '#111111'); };
    if (st === 'peacock') {
      for (let i = 0; i < 9; i++) { const a = -2.75 + i * .275, L = 58 - Math.abs(i - 4) * 1.5, x = 50 + Math.cos(a) * L * .72, y = 84 + Math.sin(a) * L * 1.12; S(`M50 88L${x} ${y}`, c, 3); g.save(); g.translate(x, y); g.rotate(a + 1.57); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 7.4, 10.5, 0, 0, 7); g.fill(); g.fillStyle = body; g.beginPath(); g.ellipse(0, -1, 4.6, 6.4, 0, 0, 7); g.fill(); g.restore(); circ(g, x, y, 3.3, i % 2 ? c2 : c3); }
      F('M50 48C60 48 60 60 58 68C74 82 68 112 50 114C32 112 26 82 42 68C40 60 40 48 50 48Z', body); F('M50 51C57 51 58 60 55 69C70 82 65 109 50 111C35 109 30 82 45 69C42 60 43 51 50 51Z', c3);
      F('M50 78C59 84 58 102 50 107C42 102 41 84 50 78Z', c); S('M50 50L50 42M50 50L44 43M50 50L56 43', c2, 2); circ(g, 50, 41, 2, c2); circ(g, 43, 42, 2, c2); circ(g, 57, 42, 2, c2); eye(46.4, 58, 2.2); eye(53.6, 58, 2.2); F('M47.5 62L52.5 62L50 67Z', c2); S('M44 111L43 122M43 122L38 124M43 122L47 124M56 111L57 122M57 122L53 124M57 122L62 124', c2, 2.6);
    }
    if (st === 'crane') { F('M22 78C32 58 60 56 78 74C86 82 92 80 94 78C90 96 66 104 48 100C32 98 24 90 22 78Z', c); F('M36 78C50 68 68 70 80 82C70 92 48 94 36 78Z', body); S('M42 80C54 74 66 76 74 82M46 86C56 82 64 82 70 86', c, 2); F('M78 74C90 70 96 78 95 92C88 92 80 88 74 82Z', c3); S('M30 80C14 66 40 48 28 28', c, 8); S('M29 40C31 34 30 30 28 27', body, 3); circ(g, 28, 24, 8.5, c); F('M20 20C24 12 33 12 36 20C31 18 25 18 20 20Z', c2); F('M21 23L3 29L22 30Z', c2); eye(26, 24, 2.2); S('M50 100L48 126M48 126L41 128M48 126L55 128M62 99L66 114L58 118', c2, 3); }
    if (st === 'owl') { F('M20 30C28 34 38 28 50 28C62 28 72 34 80 30C88 56 90 112 50 120C10 112 12 56 20 30Z', c); F('M50 70C68 70 72 88 68 104C62 112 38 112 32 104C28 88 32 70 50 70Z', body); for (const [x, y] of [[41, 80], [50, 80], [59, 80], [45.5, 90], [54.5, 90], [41, 100], [50, 100], [59, 100]]) S(`M${x - 3.5} ${y}Q${x} ${y + 6} ${x + 3.5} ${y}`, c3, 2.4); for (const x of [36, 64]) { circ(g, x, 52, 14, body); ring(g, x, 52, 13, c3, 3); circ(g, x, 52, 7, '#111111'); circ(g, x - 2, 49.5, 2.2, '#ffffff'); } F('M44 60L56 60L50 72Z', c2); S('M38 119L38 125M44 119L44 125M56 119L56 125M62 119L62 125', c2, 4); }
    if (st === 'chick') { F('M50 26C70 26 76 42 74 54C92 70 86 112 50 114C14 112 8 70 26 54C24 42 30 26 50 26Z', c); S('M50 27C48 20 52 17 56 16M50 27C46 22 43 21 40 21', c, 3); F('M14 78C22 70 34 76 34 88C28 98 16 96 14 78Z', c3); F('M86 78C78 70 66 76 66 88C72 98 84 96 86 78Z', c3); F('M50 82C62 82 66 94 60 104C54 108 46 108 40 104C34 94 38 82 50 82Z', body); eye(39, 47, 5); eye(61, 47, 5); F('M42 56L58 56L50 67Z', c2); S('M40 114L38 124M38 124L32 125M38 124L43 126M60 114L62 124M62 124L57 126M62 124L68 125', c2, 3.4); }
    if (st === 'rooster') { F('M68 78C68 46 80 28 97 33C90 39 92 46 98 52C92 55 93 63 95 70C87 72 85 84 78 92Z', c3); F('M22 44C22 30 44 30 44 46C46 62 56 70 70 66C78 63 82 58 85 52C94 76 86 104 60 108C36 111 20 98 21 76C21 64 24 56 22 44Z', c); for (const [x, y, r] of [[24, 29, 5.5], [33, 25, 6.5], [42, 30, 5.5]]) circ(g, x, y, r, c2); F('M23 41L8 47L23 52Z', c2); F('M23 53C30 55 30 66 25 68C19 66 19 57 23 53Z', c2); F('M40 80C52 70 68 74 74 84C68 99 46 98 40 80Z', body); S('M50 86C58 84 62 86 66 90', c, 2.4); eye(32, 42, 3.6); S('M46 109L44 123M44 123L37 125M44 123L50 125M60 108L61 123M61 123L54 125M61 123L67 125', c2, 3); }
    if (st === 'penguin') { F('M50 18C72 18 78 40 78 68C80 104 70 120 50 120C30 120 20 104 22 68C22 40 28 18 50 18Z', c); F('M23 62C12 72 8 86 9 98C18 94 24 84 25 76ZM77 62C88 72 92 86 91 98C82 94 76 84 75 76Z', c); F('M50 50C56 38 70 38 68 54C74 74 70 112 50 112C30 112 26 74 32 54C30 38 44 38 50 50Z', body); circ(g, 41, 51, 4, '#111111'); circ(g, 59, 51, 4, '#111111'); circ(g, 40, 49.6, 1.3, '#fff'); circ(g, 58, 49.6, 1.3, '#fff'); F('M43 58L57 58L50 67Z', c2); F('M34 73C44 79 56 79 66 73L66 80C56 86 44 86 34 80Z', c3); F('M56 80L64 79L65 95L57 95Z', c3); F('M30 118C36 112 46 114 47 122L28 122ZM70 118C64 112 54 114 53 122L72 122Z', c2); }
  }

  // ---------- 牌1枚 ----------
  // 絵柄のグループ
  const groupOf = k => k < 9 ? 'man' : k < 18 ? 'pin' : k < 27 ? 'sou' : k < 31 ? 'wind' : 'dragon';
  const partOf = (cfg, k) => ({ ...cfg[groupOf(k)], ...(cfg.over && cfg.over[k]) });
  function deco(g, st, ch, font, c, body, size) {
    const s = size || 1;
    if (st === 'plain') return glyph(g, ch, font, 50, 68, 78 * s, c);
    if (st === 'circle') { ring(g, 50, 68, 41, c, 4); ring(g, 50, 68, 36, c, 1.3); return glyph(g, ch, font, 50, 68, 50 * s, c); }
    if (st === 'disc') { circ(g, 50, 68, 43, c); ring(g, 50, 68, 38, body, 1.5); return glyph(g, ch, font, 50, 68, 54 * s, body); }
    if (st === 'square') { g.strokeStyle = c; g.lineWidth = 4.5; rr(g, 11, 26, 78, 84, 6); g.stroke(); g.lineWidth = 1.3; rr(g, 16.5, 31.5, 67, 73, 3); g.stroke(); return glyph(g, ch, font, 50, 68, 56 * s, c); }
    if (st === 'stamp') { g.fillStyle = c; rr(g, 9, 24, 82, 88, 10); g.fill(); g.strokeStyle = body; g.lineWidth = 2; rr(g, 14, 29, 72, 78, 6); g.stroke(); return glyph(g, ch, font, 50, 68, 60 * s, body); }
    if (st === 'flower') { around(12, a => circ(g, 50 + Math.cos(a) * 37, 68 + Math.sin(a) * 37, 9.5, c)); circ(g, 50, 68, 37, body); ring(g, 50, 68, 34, c, 1.4); return glyph(g, ch, font, 50, 68, 48 * s, c); }
  }
  function frame(g, st, c) {
    g.strokeStyle = g.fillStyle = c;
    if (st === 'line') { g.lineWidth = 1.6; rr(g, 4.5, 4.5, 91, 127, 7); g.stroke(); }
    if (st === 'double') { g.lineWidth = 2; rr(g, 3.5, 3.5, 93, 129, 8); g.stroke(); g.lineWidth = .9; rr(g, 6.8, 6.8, 86.4, 122.4, 5); g.stroke(); }
    if (st === 'corner') { g.lineWidth = 2.2; for (const [x, y, a, b] of [[5, 5, 1, 1], [95, 5, -1, 1], [5, 131, 1, -1], [95, 131, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 14, y); g.lineTo(x, y); g.lineTo(x, y + b * 14); g.stroke(); } }
    if (st === 'dots') { for (let x = 6; x <= 94; x += 8) for (const y of [5, 131]) circ(g, x, y, 1.4, c); for (let y = 13; y <= 123; y += 7.9) for (const x of [6, 94]) circ(g, x, y, 1.4, c); }
    if (st === 'lux') { g.lineWidth = 2.6; rr(g, 3.5, 3.5, 93, 129, 8); g.stroke(); g.lineWidth = .9; rr(g, 7.5, 7.5, 85, 121, 4); g.stroke(); for (const [x, y, a, b] of [[7.5, 7.5, 1, 1], [92.5, 7.5, -1, 1], [7.5, 128.5, 1, -1], [92.5, 128.5, -1, -1]]) { poly(g, [[x, y], [x + a * 12, y], [x, y + b * 12]], c); circ(g, x + a * 8.5, y + b * 8.5, 1.7, c); } for (const y of [5.5, 130.5]) poly(g, [[44, y], [50, y - 3.2], [56, y], [50, y + 3.2]], c); }
    if (st === 'deco') { g.lineWidth = 1.8; g.beginPath(); g.moveTo(14, 4.5); g.lineTo(86, 4.5); g.arc(95, 5, 9, Math.PI, Math.PI / 2, true); g.lineTo(95.5, 122); g.arc(95, 131, 9, -Math.PI / 2, Math.PI, true); g.lineTo(14, 131.5); g.arc(5, 131, 9, 0, -Math.PI / 2, true); g.lineTo(4.5, 14); g.arc(5, 5, 9, Math.PI / 2, 0, true); g.stroke(); }
  }
  // opt: {red:赤ドラ, back:裏}
  function draw(cv, cfg, k, opt = {}) {
    const g = cv.getContext('2d'), w = cv.width, h = cv.height, b = cfg.body;
    foilCtx(g); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    if (opt.back) return drawBack(g, cfg, w, h);
    g.drawImage(texture(b.mat, b.col, w, h), 0, 0);
    g.setTransform(w / W, 0, 0, h / H, 0, 0);
    const body = b.col, red = safe(cfg.red || '#d61f2c', body), S = c => opt.red ? red : ink(g, c, body);
    if (b.frame !== 'none') { g.globalAlpha = .8; frame(g, b.frame, ink(g, b.fcol, body, 1.7)); g.globalAlpha = 1; }
    const p = partOf(cfg, k), n = k % 9;
    const q = b.frame === 'none' ? 1 : .92; g.translate(50, 68); g.scale(q, q); g.translate(-50, -68);
    if (k < 9) {
      const c1 = S(p.c1), c2 = S(p.c2), num = NUM[p.num][n], m = p.old ? '萬' : '万';
      if (p.st === 'classic') { glyph(g, num, p.font, 50, 38, 48, c1); glyph(g, m, p.font, 50, 98, 50, c2); }
      if (p.st === 'big') { glyph(g, num, p.font, 50, 52, 76, c1); glyph(g, m, p.font, 50, 114, 28, c2); }
      if (p.st === 'disc') { glyph(g, num, p.font, 50, 36, 50, c1); circ(g, 50, 98, 29, c2); glyph(g, m, p.font, 50, 98, 36, body); }
      if (p.st === 'stamp') { glyph(g, num, p.font, 50, 36, 50, c1); g.fillStyle = c2; rr(g, 22, 70, 56, 56, 8); g.fill(); g.strokeStyle = body; g.lineWidth = 1.6; rr(g, 25.5, 73.5, 49, 49, 5); g.stroke(); glyph(g, m, p.font, 50, 98, 38, body); }
      if (p.st === 'band') { glyph(g, num, p.font, 50, 42, 60, c1); poly(g, [[4, 88], [96, 88], [88, 106], [96, 124], [4, 124], [12, 106]], c2); glyph(g, m, p.font, 50, 106, 29, body); }
      if (p.st === 'side') { glyph(g, num, p.font, 36, 68, 62, c1); g.fillStyle = c2; g.fillRect(70, 26, 2, 84); glyph(g, m, p.font, 84, 68, 24, c2); }
    } else if (k < 18) { const cs = [0, S(p.c1), S(p.c2), S(p.c3)]; for (const [x, y, r, c] of PINPOS[n + 1]) pin(g, p.st, x, y, r, cs[c], cs[n === 0 ? 3 : 2], body, n === 0); }
    else if (k < 27) { const cs = [0, S(p.c1), S(p.c2), S(p.c3)]; if (n === 0) bird(g, p.bird, cs[1], cs[2], cs[3], body); else for (const [x, y, l, c, a] of SOUPOS[n + 1]) stick(g, p.st, x, y, l, cs[c], a, body, n === 7); }
    else if (k < 31) deco(g, p.st, '東南西北'[k - 27], p.font, S(p.c1), body);
    else if (k === 31) {
      const c = S(p.c1), R2 = (i, lw) => { g.strokeStyle = c; g.lineWidth = lw; rr(g, i, i + 6, 100 - i * 2, 124 - i * 2, 5); g.stroke(); };
      if (p.haku === 'frame') R2(16, 5); if (p.haku === 'double') { R2(13, 4.5); R2(21, 1.8); }
      if (p.haku === 'ornate') { R2(13, 3.5); for (const [x, y] of [[13, 19], [87, 19], [13, 117], [87, 117]]) { circ(g, x, y, 7, body); ring(g, x, y, 6, c, 2.5); circ(g, x, y, 2.2, c); } for (const [x, y] of [[50, 19], [50, 117], [13, 68], [87, 68]]) poly(g, [[x, y - 6], [x + 6, y], [x, y + 6], [x - 6, y]], c); }
      if (p.haku === 'char') deco(g, p.st, '白', p.font, c, body); if (p.haku === 'mirror') { ring(g, 50, 68, 37, c, 5); ring(g, 50, 68, 29, c, 1.5); around(8, a => circ(g, 50 + Math.cos(a) * 33, 68 + Math.sin(a) * 33, 1.7, c)); g.strokeStyle = c; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(38, 72); g.lineTo(54, 54); g.moveTo(46, 80); g.lineTo(62, 62); g.stroke(); }
    } else if (k === 32) deco(g, p.st, p.old ? '發' : '発', p.font, S(p.c2), body);
    else deco(g, p.st, '中', p.font, S(p.c3), body);
    g.setTransform(w / W, 0, 0, h / H, 0, 0);
    if (opt.red) { poly(g, [[91, 5], [97, 12], [91, 19], [85, 12]], red); }
    if (cfg.index) { const t = k < 27 ? String(n + 1) : 'ESWNPFC'[k - 27]; g.font = '900 17px "Zen Kaku Gothic New", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = body; g.strokeText(t, 5, 4); g.fillStyle = opt.red ? red : safe('#222222', body, 5); g.fillText(t, 5, 4); }
  }
  function drawBack(g, cfg, w, h) {
    const { col, st } = cfg.back, col2 = isFoil(cfg.back.col2) ? ink(g, cfg.back.col2, col, 1.8) : cfg.back.col2; g.fillStyle = col; g.fillRect(0, 0, w, h); g.setTransform(w / W, 0, 0, h / H, 0, 0);
    g.strokeStyle = g.fillStyle = col2; g.lineWidth = 1.8;
    if (st === 'wave') for (let y = 0; y < 13; y++) for (let x = -1; x < 6; x++) { const X = x * 24 + (y % 2) * 12, Y = y * 12 + 6; circ(g, X, Y, 13, col); for (const r of [12, 8, 4]) ring(g, X, Y, r, col2, 1.6); }
    if (st === 'check') for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if ((x + y) % 2) { g.fillStyle = col2; g.fillRect(x * 20, y * 20 - 2, 20, 20); }
    if (st === 'stripe') for (let i = -7; i < 8; i++) poly(g, [[i * 20, 0], [i * 20 + 9, 0], [i * 20 + 109, 136], [i * 20 + 100, 136]], col2);
    if (st === 'asanoha') { g.lineWidth = 1.5; for (let y = -1; y < 5; y++) for (let x = -1; x < 4; x++) { const X = x * 34 + (y % 2 ? 17 : 0), Y = y * 30 + 8; around(6, a => { const P = (q, r) => [X + Math.sin(q) * r, Y - Math.cos(q) * r]; g.beginPath(); g.moveTo(X, Y); g.lineTo(...P(a, 34)); g.moveTo(X, Y); g.lineTo(...P(a + .5236, 19.6)); g.stroke(); }); } }
    if (st === 'lattice') { g.lineWidth = 1.7; for (let i = -8; i < 9; i++) { g.beginPath(); g.moveTo(i * 20, 0); g.lineTo(i * 20 + 80, 136); g.moveTo(i * 20 + 80, 0); g.lineTo(i * 20, 136); g.stroke(); } for (let y = 0; y < 9; y++) for (let x = 0; x < 6; x++) circ(g, x * 20 + (y % 2) * 10, y * 17, 2.6, col2); }
    if (st === 'karakusa') { g.lineCap = 'round'; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) { const X = x * 40 + (y % 2) * 20, Y = y * 38 + 12, m = (x + y) % 2 ? 1 : -1; g.lineWidth = 3; g.beginPath(); for (let a = 0; a < 9.5; a += .25) g.lineTo(X + Math.cos(a) * m * (15 - a * 1.4), Y + Math.sin(a) * (15 - a * 1.4)); g.stroke(); circ(g, X, Y, 3, col2); g.beginPath(); g.moveTo(X + m * 15, Y); g.quadraticCurveTo(X + m * 20, Y - 16, X + m * 28, Y - 14); g.stroke(); } }
    if (st === 'dot') for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) circ(g, x * 20 + (y % 2) * 10, y * 18 + 5, 4.5, col2);
    if (st === 'flower') { petals(g, 50, 68, 32, 5, col2, true); circ(g, 50, 68, 5, col); for (const [x, y] of [[15, 16], [85, 16], [15, 120], [85, 120]]) petals(g, x, y, 12, 5, col2, true); }
    g.setTransform(w / W, 0, 0, h / H, 0, 0); const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, '#ffffff55'); q.addColorStop(.5, '#ffffff00'); q.addColorStop(1, '#00000033'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  }

  // ---------- 初期デザイン ----------
  const base = {
    name: '王道', red: '#d61f2c', index: 0, table: '#0f5f63', over: {},
    body: { mat: 'gloss', col: '#f7f1e1', frame: 'none', fcol: '#b08a3c', round: 12 }, back: { col: '#e0862a', st: 'plain', col2: '#f6c27a' },
    man: { st: 'classic', font: 'Yuji Boku', num: 'kanji', old: 1, c1: '#1c1c22', c2: '#c9202c' },
    pin: { st: 'classic', c1: '#1d3f8f', c2: '#c9202c', c3: '#1c7a45' }, sou: { st: 'bamboo', bird: 'peacock', c1: '#1c7a45', c2: '#c9202c', c3: '#1d4f9a' },
    wind: { st: 'plain', font: 'Yuji Boku', c1: '#1c1c22' }, dragon: { st: 'plain', font: 'Yuji Boku', old: 1, haku: 'blank', c1: '#1d3f8f', c2: '#1c7a45', c3: '#c9202c' },
  };
  const mk = o => { const c = JSON.parse(JSON.stringify(base)); for (const k in o) c[k] = typeof o[k] === 'object' ? { ...c[k], ...o[k] } : o[k]; return c; };
  const cols = (a, b, c) => ({ c1: a, c2: b, c3: c });
  const PRESETS = [
    base,
    mk({ name: '黒漆に金', table: '#5a1420', red: '#ff4d4d', body: { mat: 'lacquer', col: '#17110f', frame: 'lux', fcol: 'gold', round: 10 }, back: { col: '#7a1020', st: 'lattice', col2: 'gold' }, man: { st: 'classic', font: 'Shippori Mincho B1', c1: 'gold', c2: '#e8604c' }, pin: { st: 'coin', ...cols('gold', '#e8604c', 'silver') }, sou: { st: 'bamboo', bird: 'peacock', ...cols('gold', '#e8604c', 'silver') }, wind: { st: 'plain', font: 'Shippori Mincho B1', c1: 'gold' }, dragon: { st: 'plain', font: 'Shippori Mincho B1', haku: 'ornate', ...cols('silver', '#63c48a', '#f0604c') } }),
    mk({ name: '白銀', table: '#2c3848', red: '#d0182c', body: { mat: 'pearl', col: '#f5eff1', frame: 'lux', fcol: 'silver', round: 12 }, back: { col: '#2c3a52', st: 'asanoha', col2: 'silver' }, man: { st: 'disc', font: 'Kaisei Decol', c1: 'silver', c2: '#9c2440' }, pin: { st: 'gem', ...cols('#2c4f86', '#9c2440', 'silver') }, sou: { st: 'crystal', bird: 'crane', ...cols('silver', '#9c2440', '#2c4f86') }, wind: { st: 'circle', font: 'Kaisei Decol', c1: 'silver' }, dragon: { st: 'circle', font: 'Kaisei Decol', haku: 'ornate', ...cols('silver', '#1f6b52', '#9c2440') } }),
    mk({ name: '純金', table: '#3a1230', red: '#c8001e', body: { mat: 'gold', col: '#dcb044', frame: 'lux', fcol: '#5a1a10', round: 10 }, back: { col: '#4a0f24', st: 'karakusa', col2: 'gold' }, man: { st: 'classic', font: 'Zen Antique', num: 'daiji', c1: '#24130c', c2: '#8a0f1c' }, pin: { st: 'gem', ...cols('#173a7a', '#96101f', '#0d5238') }, sou: { st: 'real', bird: 'peacock', ...cols('#0d5238', '#96101f', '#173a7a') }, wind: { st: 'square', font: 'Zen Antique', c1: '#24130c' }, dragon: { st: 'square', font: 'Zen Antique', haku: 'ornate', ...cols('#173a7a', '#0d5238', '#96101f') } }),
    mk({ name: '螺鈿の夜', table: '#1f3a4a', red: '#ff5a78', body: { mat: 'raden', col: '#141d2b', frame: 'double', fcol: 'silver', round: 12 }, back: { col: '#141d2b', st: 'wave', col2: 'silver' }, man: { st: 'big', font: 'Yuji Boku', c1: 'silver', c2: '#5fe0c8' }, pin: { st: 'sakura', ...cols('#7fd0ff', '#f08fd0', '#5fe0c8') }, sou: { st: 'feather', bird: 'crane', ...cols('#5fe0c8', '#f08fd0', '#a9b2ff') }, wind: { st: 'flower', font: 'Yuji Boku', c1: 'silver' }, dragon: { st: 'flower', font: 'Yuji Boku', haku: 'mirror', ...cols('silver', '#7fe0a0', '#f08fd0') } }),
    mk({ name: '金継ぎ', table: '#3d4a45', red: '#c22b1e', body: { mat: 'kintsugi', col: '#f1ede4', frame: 'none', fcol: 'gold', round: 14 }, back: { col: '#2b3a4a', st: 'flower', col2: 'gold' }, man: { st: 'stamp', font: 'Yuji Boku', c1: '#1c1c22', c2: 'gold' }, pin: { st: 'classic', ...cols('#23456b', 'gold', '#4b6a4a') }, sou: { st: 'leaf', bird: 'crane', ...cols('#3f6146', 'gold', '#23456b') }, wind: { st: 'disc', font: 'Yuji Boku', c1: '#23456b' }, dragon: { st: 'disc', font: 'Yuji Boku', haku: 'double', ...cols('gold', '#3f6146', '#a3341f') } }),
    mk({ name: '黒大理石', table: '#4a3a34', red: '#ff5548', body: { mat: 'noir', col: '#1b1a1f', frame: 'line', fcol: 'rose', round: 8 }, back: { col: '#1b1a1f', st: 'stripe', col2: 'rose' }, man: { st: 'side', font: 'Shippori Mincho B1', c1: 'rose', c2: 'silver' }, pin: { st: 'ring', ...cols('rose', '#f2f2f2', 'silver') }, sou: { st: 'katana', bird: 'owl', ...cols('silver', 'rose', '#f2f2f2') }, wind: { st: 'stamp', font: 'Shippori Mincho B1', c1: 'rose' }, dragon: { st: 'stamp', font: 'Shippori Mincho B1', haku: 'frame', ...cols('silver', '#7cc49a', 'rose') } }),
    mk({ name: '桜もち', table: '#8e3f5c', red: '#e0004d', body: { mat: 'washi', col: '#ffeef0', frame: 'dots', fcol: '#e58ba4', round: 18 }, back: { col: '#e88aa6', st: 'flower', col2: '#ffe3ea' }, man: { st: 'disc', font: 'Kaisei Decol', c1: '#5a2b3c', c2: '#d1466f' }, pin: { st: 'sakura', ...cols('#d1466f', '#b3214b', '#5b8c3e') }, sou: { st: 'leaf', bird: 'rooster', ...cols('#4f8a3c', '#d1466f', '#2f6d62') }, wind: { st: 'flower', font: 'Kaisei Decol', c1: '#a13359' }, dragon: { st: 'flower', font: 'Kaisei Decol', haku: 'ornate', ...cols('#a13359', '#4f8a3c', '#d1466f') } }),
    mk({ name: '星の海', table: '#2b2350', red: '#ff5470', body: { mat: 'galaxy', col: '#231c4a', frame: 'corner', fcol: '#ffd76a', round: 14 }, back: { col: '#46359c', st: 'dot', col2: '#ffd76a' }, man: { st: 'big', font: 'Reggae One', c1: '#ffffff', c2: '#ffd76a' }, pin: { st: 'star', ...cols('#ffd76a', '#ff8fb8', '#7fe0ff') }, sou: { st: 'crystal', bird: 'owl', ...cols('#7fe0ff', '#ff8fb8', '#b79bff') }, wind: { st: 'circle', font: 'Reggae One', c1: '#bfe9ff' }, dragon: { st: 'circle', font: 'Reggae One', haku: 'mirror', ...cols('#ffffff', '#8af0b0', '#ff8fb8') } }),
    mk({ name: 'おやつ', table: '#d9674a', red: '#f0263f', body: { mat: 'matte', col: '#fff8e6', frame: 'none', round: 24 }, back: { col: '#38b6a6', st: 'stripe', col2: '#c9f3e8' }, man: { st: 'band', font: 'Mochiy Pop One', num: 'arabic', old: 0, c1: '#5a3424', c2: '#ef6a4e' }, pin: { st: 'candy', ...cols('#2a9d8f', '#ef5a5a', '#f08a1d') }, sou: { st: 'pencil', bird: 'chick', ...cols('#f0a015', '#ef5a5a', '#2a9d8f') }, wind: { st: 'disc', font: 'Mochiy Pop One', c1: '#2a9d8f' }, dragon: { st: 'disc', font: 'Mochiy Pop One', old: 0, haku: 'char', ...cols('#6b8fc9', '#4ca64c', '#ef5a5a') } }),
    mk({ name: '竹林', table: '#5c4632', red: '#c22b1e', body: { mat: 'wood', col: '#dcb27c', frame: 'line', fcol: '#6b4423', round: 8 }, back: { col: '#3f6b3a', st: 'asanoha', col2: '#a9c98a' }, man: { st: 'stamp', font: 'Shippori Mincho B1', c1: '#33200f', c2: '#a02818' }, pin: { st: 'coin', ...cols('#4a2f1a', '#a02818', '#2f5a2f') }, sou: { st: 'real', bird: 'crane', ...cols('#2f6b35', '#a02818', '#22524a') }, wind: { st: 'stamp', font: 'Shippori Mincho B1', c1: '#3b2616' }, dragon: { st: 'stamp', font: 'Shippori Mincho B1', haku: 'double', ...cols('#3b2616', '#2f5a2f', '#a02818') } }),
    mk({ name: '玉座', table: '#5a1f33', red: '#d1122a', body: { mat: 'jade', col: '#a9d8b8', frame: 'deco', fcol: '#7a5a10', round: 14 }, back: { col: '#7a1f33', st: 'wave', col2: '#e3b95a' }, man: { st: 'classic', font: 'Zen Antique', num: 'daiji', c1: '#123528', c2: '#8f1328' }, pin: { st: 'gem', ...cols('#1c4f9a', '#a3142e', '#0f6b4a') }, sou: { st: 'feather', bird: 'peacock', ...cols('#0f5c40', '#a3142e', '#1c4f9a') }, wind: { st: 'square', font: 'Zen Antique', c1: '#123528' }, dragon: { st: 'square', font: 'Zen Antique', haku: 'ornate', ...cols('#1c4f9a', '#0b5a3a', '#a3142e') } }),
    mk({ name: '侍', table: '#3a3a40', red: '#e01b24', body: { mat: 'metal', col: '#cfd4da', frame: 'double', fcol: '#33363c', round: 6 }, back: { col: '#1d1d22', st: 'check', col2: '#8c1a20' }, man: { st: 'side', font: 'Potta One', c1: '#17171b', c2: '#a3141c' }, pin: { st: 'wheel', ...cols('#26262c', '#a3141c', '#2c4a6e') }, sou: { st: 'katana', bird: 'crane', ...cols('#26262c', '#a3141c', '#2c4a6e') }, wind: { st: 'plain', font: 'Potta One', c1: '#17171b' }, dragon: { st: 'plain', font: 'Potta One', haku: 'frame', ...cols('#26262c', '#1e5a3a', '#a3141c') } }),
    mk({ name: 'レトロゲーム', table: '#36508f', red: '#ff3b3b', index: 1, body: { mat: 'glass', col: '#d3f0ea', frame: 'line', fcol: '#2a5f9e', round: 10 }, back: { col: '#ea4b6b', st: 'check', col2: '#f78ca2' }, man: { st: 'big', font: 'DotGothic16', num: 'arabic', c1: '#20304f', c2: '#d8264c' }, pin: { st: 'ring', ...cols('#2258c4', '#d8264c', '#128a5c') }, sou: { st: 'capsule', bird: 'penguin', ...cols('#128a5c', '#e88a00', '#2258c4') }, wind: { st: 'square', font: 'DotGothic16', c1: '#20304f' }, dragon: { st: 'square', font: 'DotGothic16', haku: 'frame', ...cols('#2258c4', '#128a5c', '#d8264c') } }),
  ];
  const TEXT = [...new Set(NUM.kanji + NUM.daiji + NUM.arabic + '萬万東南西北白發発中じぶん牌')].join('');
  const fontURL = 'https://fonts.googleapis.com/css2?' + FONTS.map(f => 'family=' + f[0].replace(/ /g, '+') + (f[2] !== 400 ? ':wght@' + f[2] : '')).join('&') + '&text=' + encodeURIComponent(TEXT) + '&display=swap';
  const NAMES = k => k < 27 ? '一二三四五六七八九'[k % 9] + ['萬', '筒', '索'][k / 9 | 0] : '東南西北白發中'[k - 27];
  return { FOILS, isFoil, foilCSS, draw, FONTS, MATS, PINS, SOUS, BIRDS, MANS, DECOS, HAKUS, FRAMES, BACKS, PRESETS, TEXT, fontURL, fontMetric, groupOf, partOf, mix, lum, contrast, safe, NAMES };
})();

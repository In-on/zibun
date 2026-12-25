// 音: 効果音・BGM・声。音声ファイルは使わず、木や弦や皮の響きを計算して作る。
const SOUND = (() => {
  let ac = null, out, sfx, music, duck, hall, on = { sfx: 1, bgm: 2, voice: 1 }, track = null, want = null, timer = 0, made = {}, step = 0, unlocked = false, err = '';
  const R = Math.random, r = (a, b) => a + R() * (b - a), TAU = Math.PI * 2;

  function start() {
    if (ac) { if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => { }); return true; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 5; lim.attack.value = .002; lim.release.value = .18;
      out = ac.createGain(); out.gain.value = .9; out.connect(lim).connect(ac.destination);
      sfx = ac.createGain(); music = ac.createGain(); duck = ac.createGain(); sfx.connect(out); music.connect(duck).connect(out);
      // 広い座敷のような残響
      const n = ac.sampleRate * 2.1 | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n, k = .25 + .6 * t; l = l * k + (R() * 2 - 1) * (1 - k); d[i] = l * (1 - t) ** 3.2 * (i < 400 ? i / 400 : 1); } }
      hall = ac.createConvolver(); hall.buffer = b; const hg = ac.createGain(); hg.gain.value = .9; hall.connect(hg).connect(out);
      levels(); return true;
    } catch { ac = null; return false; }
  }
  function levels() { if (!ac) return; const t = ac.currentTime; sfx.gain.setTargetAtTime(on.sfx ? 1 : 0, t, .02); music.gain.setTargetAtTime([0, .24, .5][on.bgm], t, .12); }

  // ---------- 波形づくり ----------
  function wave(name, sec, fn) {
    if (made[name]) return made[name];
    const n = ac.sampleRate * sec | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); fn(d, ac.sampleRate, n); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); if (m) for (let i = 0; i < n; i++) d[i] *= .95 / m;
    for (let i = 0, f = Math.min(n, 300); i < f; i++) d[n - 1 - i] *= i / f; return made[name] = b;
  }
  // 叩いた物の響き。[高さ, 強さ, 減衰(秒)] を重ねる
  const ring = (d, sr, modes, at = 0, k = 1) => { const o = at * sr | 0; for (const [f, a, q] of modes) { const w = TAU * f / sr, e = Math.exp(-1 / (q * sr)), ph = r(0, .6); let g = a * k; for (let i = o; i < d.length && g > 1e-4; i++) { d[i] += Math.sin(w * (i - o) + ph) * g; g *= e; } } };
  const hiss = (d, sr, a, q, lp = 1, at = 0) => { const o = at * sr | 0, e = Math.exp(-1 / (q * sr)); let g = a, l = 0; for (let i = o; i < d.length && g > 1e-4; i++) { l += (R() * 2 - 1 - l) * lp; d[i] += l * g; g *= e; } };
  const drop = (d, sr, f0, f1, a, q, bend = .05) => { let ph = 0; const e = Math.exp(-1 / (q * sr)); let g = a; for (let i = 0; i < d.length && g > 1e-4; i++) { ph += TAU * (f1 + (f0 - f1) * Math.exp(-i / (bend * sr))) / sr; d[i] += Math.sin(ph) * g; g *= e; } };
  // 牌が卓に当たる音: 樹脂の高い響き + 木の胴鳴り + 小さな跳ね返り
  function tileHit(d, sr, hard) {
    const f = r(1750, 2150) * (hard ? .86 : 1), m = [[f, .8, .011], [f * 1.53, .62, .009], [f * 2.27, .5, .006], [f * 3.18, .36, .004], [f * 4.3, .2, .003]];
    ring(d, sr, m); hiss(d, sr, .7, .0016, .8); ring(d, sr, [[r(190, 230), hard ? 1.1 : .5, .03], [r(400, 470), .42, .018], [r(760, 860), .3, .011]]); if (hard) drop(d, sr, 150, 62, 1.3, .1, .02);
    ring(d, sr, m, r(.026, .036), hard ? .3 : .2);
  }
  const pluck = (midi, sec = 2.2, bright = .55) => wave(`k${midi}_${bright}`, sec, (d, sr, n) => { // 弦をはじく音
    const f = 440 * 2 ** ((midi - 69) / 12), P = sr / f - .5, N = P | 0, fr = P - N, c = (1 - fr) / (1 + fr), buf = new Float32Array(N); let l = 0; for (let i = 0; i < N; i++) { l += (R() * 2 - 1 - l) * bright; buf[i] = l; }
    for (let i = N - 1, s = N * .13 | 0; i >= s; i--) buf[i] -= buf[i - s] * .8; // はじく位置
    let p = 0, x1 = 0, y1 = 0, g = Math.exp(-6.2 / (sec * f)); for (let i = 0; i < n; i++) { const q = (p + 1) % N, a = (buf[p] * .55 + buf[q] * .45) * g, y = c * a + x1 - c * y1; x1 = a; y1 = y; d[i] = buf[p]; buf[p] = y; p = q; }
  });
  const MAKE = {
    tile: i => wave('tile' + i, .16, (d, sr) => tileHit(d, sr)),
    slam: i => wave('slam' + i, .5, (d, sr) => tileHit(d, sr, 1)),
    pick: i => wave('pick' + i, .06, (d, sr) => { const f = r(2600, 3300); ring(d, sr, [[f, .6, .004], [f * 1.7, .4, .003], [620, .25, .007]]); hiss(d, sr, .3, .002, .6); }),
    slide: i => wave('slide' + i, .15, (d, sr, n) => { let l = 0, h = 0; for (let j = 0; j < n; j++) { const x = R() * 2 - 1; l += (x - l) * .35; h += (l - h) * .06; d[j] = (l - h) * Math.sin(Math.PI * j / n) ** 2 * .5; } ring(d, sr, [[2900, .5, .004], [4300, .3, .003]], .1); }),
    shuffle: () => wave('shuffle', 1.5, (d, sr) => { for (let j = 0; j < 95; j++) { const t = r(0, 1.32), f = r(1700, 3600), a = r(.1, .55) * Math.sin(Math.PI * Math.min(1, t / 1.35 + .12)); ring(d, sr, [[f, a, .007], [f * 1.6, a * .6, .005], [r(300, 700), a * .4, .012]], t); } }),
    taiko: i => wave('taiko' + i, 1.3, (d, sr) => { drop(d, sr, 190, 64 + i * 7, 1, .26, .022); drop(d, sr, 330, 128 + i * 12, .35, .09, .012); hiss(d, sr, .5, .008, .22); }),
    odaiko: () => wave('odaiko', 2.4, (d, sr) => { drop(d, sr, 140, 42, 1.2, .55, .04); drop(d, sr, 250, 84, .5, .2, .02); hiss(d, sr, .7, .014, .16); }),
    rim: i => wave('rim' + i, .1, (d, sr) => { const f = r(900, 1050); ring(d, sr, [[f, .8, .014], [f * 2.4, .4, .007]]); hiss(d, sr, .3, .002, .6); }),
    ki: () => wave('ki', .5, (d, sr) => { ring(d, sr, [[1480, 1, .05], [2920, .7, .032], [4710, .4, .018], [740, .3, .03]]); hiss(d, sr, .4, .0015); }), // 拍子木
    tsuzumi: () => wave('tsuzumi', .6, (d, sr, n) => { let ph = 0; for (let j = 0; j < n; j++) { const t = j / sr; ph += TAU * (260 + 130 * Math.min(1, t / .09)) / sr; d[j] = (Math.sin(ph) + .3 * Math.sin(ph * 2.1)) * Math.exp(-t / .1); } hiss(d, sr, .4, .003, .4); }),
    rin: () => wave('rin', 3.6, (d, sr) => ring(d, sr, [[1046, .8, 1.1], [1049, .5, 1.2], [2810, .5, .6], [5290, .28, .28], [8300, .12, .12]])),
    gong: () => wave('gong', 4.2, (d, sr) => { ring(d, sr, [98, 147, 211, 263, 338, 421, 517, 640, 811, 1033, 1390, 1800].map((f, j) => [f * r(.99, 1.01), .9 / (1 + j * .35), 1.5 / (1 + j * .28)])); hiss(d, sr, .3, .09, .12); }),
    whoosh: () => wave('whoosh', .55, (d, sr, n) => { let a = 0, b = 0; for (let j = 0; j < n; j++) { const t = j / n, k = .03 + .4 * Math.sin(Math.PI * t) ** 2; a += (R() * 2 - 1 - a) * k; b += (a - b) * .03; d[j] = (a - b) * Math.sin(Math.PI * t) ** 1.6; } }),
    slash: () => wave('slash', .9, (d, sr, n) => { let l = 0; for (let j = 0; j < n; j++) { const t = j / sr, x = R() * 2 - 1; l += (x - l) * .3; d[j] = (x - l) * Math.exp(-t / .055) * Math.min(1, t / .004); } ring(d, sr, [[3150, .3, .22], [4720, .24, .17], [6480, .16, .11], [7900, .1, .08]], .02); }),
    rise: () => wave('rise', .9, (d, sr, n) => { let ph = 0, l = 0; for (let j = 0; j < n; j++) { const t = j / n; ph += TAU * (110 * 2 ** (t * 2.6)) / sr; l += (R() * 2 - 1 - l) * (.05 + t * .5); d[j] = (Math.sin(ph) * .35 + l * .7) * t ** 2.2 * Math.min(1, (1 - t) * 30); } }),
    boom: () => wave('boom', 2.6, (d, sr) => { drop(d, sr, 118, 30, 1.4, .6, .1); hiss(d, sr, 1, .16, .07); hiss(d, sr, .5, .012, .5); }),
    thunder: () => wave('thunder', 2.6, (d, sr) => { hiss(d, sr, 1.1, .03, .7); for (let j = 0; j < 14; j++) hiss(d, sr, r(.3, .9), r(.05, .3), r(.03, .16), r(0, 1)); }),
    beam: () => wave('beam', 1.8, (d, sr, n) => { [523, 784, 1046, 1568, 2093, 3136].forEach((f, i) => { for (let j = i * sr * .045 | 0; j < n; j++) { const t = j / sr - i * .045; d[j] += Math.sin(TAU * f * t + Math.sin(t * 37) * .3) * Math.min(1, t / .03) * Math.exp(-t / .42) / (1 + i * .4); } }); }),
    coin: () => wave('coin', .16, (d, sr) => ring(d, sr, [[2093, .5, .028], [4186, .35, .018], [6270, .2, .01]])),
    // ボタン: 木の札を押し込む「コトッ」と、丸い低音
    wood: () => wave('wood', .3, (d, sr) => { ring(d, sr, [[640, .9, .03], [1010, .6, .022], [1720, .4, .012], [2950, .25, .006]]); drop(d, sr, 210, 105, .8, .06, .015); hiss(d, sr, .35, .002, .5); ring(d, sr, [[900, .3, .014], [2100, .16, .007]], .052); }),
    drip: () => wave('drip', .22, (d, sr, n) => { let ph = 0; for (let j = 0; j < n; j++) { const t = j / sr; ph += TAU * (620 + 900 * Math.min(1, t / .035)) / sr; d[j] = Math.sin(ph) * Math.exp(-t / .032) * Math.min(1, t / .002); } ring(d, sr, [[1240, .3, .02], [2480, .15, .01]]); }),
    ui: () => wave('ui', .12, (d, sr) => { ring(d, sr, [[1180, .7, .018], [2360, .3, .01]]); hiss(d, sr, .2, .0015); }),
  };
  function shot(b, { v = 1, at = 0, rate = 1, pan = 0, wet = 0, to = sfx } = {}) {
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; let e = s.connect(g); if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; e = e.connect(p); }
    e.connect(to); if (wet) { const w = ac.createGain(); w.gain.value = wet; e.connect(w); w.connect(hall); } s.start(Math.max(ac.currentTime, at)); return s;
  }
  // 効果音の組み合わせ。p は席ごとの左右
  const FX = {
    tile: p => shot(MAKE.tile(R() * 7 | 0), { v: r(.62, .8), rate: r(.95, 1.06), pan: p, wet: .07 }),
    slam: p => { shot(MAKE.slam(R() * 3 | 0), { v: 1.15, pan: p, wet: .28 }); shot(MAKE.taiko(0), { v: .75, wet: .3 }); },
    pick: () => shot(MAKE.pick(R() * 4 | 0), { v: .4 }), draw: p => shot(MAKE.slide(R() * 4 | 0), { v: .34, pan: p }), ui: () => shot(MAKE.ui(), { v: .4 }),
    // 大きなボタン: 木の音に琴の上昇と鈴を重ねる
    press: () => { const t = ac.currentTime; shot(MAKE.wood(), { v: .85, wet: .12 }); shot(MAKE.taiko(1), { v: .34, wet: .2 }); [74, 81, 86, 90].forEach((n, i) => shot(pluck(n), { v: .42 - i * .05, at: t + .02 + i * .045, wet: .35 })); shot(MAKE.rin(), { v: .1, at: t + .16, wet: .4 }); },
    // 選ぶボタン: 押すたびに音階が少しずつ変わる
    pickup: () => { const t = ac.currentTime, n = [74, 76, 78, 81, 83, 81, 78, 76][step++ % 8]; shot(MAKE.drip(), { v: .3, rate: r(.97, 1.04) }); shot(MAKE.wood(), { v: .3, rate: 1.35 }); shot(pluck(n), { v: .36, at: t + .012, wet: .25 }); },
    tab: () => { shot(MAKE.wood(), { v: .42, rate: r(1.18, 1.26) }); shot(MAKE.slide(0), { v: .16 }); },
    back: () => { const t = ac.currentTime; shot(MAKE.wood(), { v: .55, rate: .86, wet: .08 }); [81, 74].forEach((n, i) => shot(pluck(n), { v: .28, at: t + .015 + i * .06, wet: .25 })); },
    done: () => { const t = ac.currentTime; shot(MAKE.wood(), { v: .7 }); [78, 81, 86, 90, 93].forEach((n, i) => shot(pluck(n), { v: .4, at: t + .03 + i * .055, wet: .4 })); shot(MAKE.rin(), { v: .3, at: t + .3, wet: .4 }); },
    shuffle: () => shot(MAKE.shuffle(), { v: .7, wet: .12 }),
    ask: () => { shot(MAKE.tsuzumi(), { v: .6, wet: .2 }); shot(pluck(81, 1.4), { v: .4, at: ac.currentTime + .07, wet: .25 }); },
    ready: () => [74, 77, 81, 86].forEach((n, i) => shot(pluck(n), { v: .5, at: ac.currentTime + i * .06, wet: .3 })),
    call: p => { shot(MAKE.slam(R() * 3 | 0), { v: .9, pan: p, wet: .15 }); shot(MAKE.tsuzumi(), { v: .8, wet: .3 }); shot(MAKE.ki(), { v: .3, at: ac.currentTime + .05, wet: .3 }); },
    kan: p => { FX.call(p); shot(MAKE.odaiko(), { v: .9, at: ac.currentTime + .08, wet: .35 }); shot(MAKE.gong(), { v: .3, at: ac.currentTime + .1 }); },
    start: () => { const t = ac.currentTime; [0, .42, .7, .88, 1, 1.08, 1.15, 1.21].forEach((x, i) => shot(MAKE.ki(), { v: .5 + i * .04, at: t + x, wet: .3 })); shot(MAKE.odaiko(), { v: 1, at: t + 1.42, wet: .4 }); shot(MAKE.gong(), { v: .35, at: t + 1.42 }); },
    hand: () => { shot(MAKE.odaiko(), { v: .8, wet: .3 }); shot(MAKE.ki(), { v: .4, at: ac.currentTime + .16, wet: .3 }); },
    whoosh: () => shot(MAKE.whoosh(), { v: .8 }), slash: () => shot(MAKE.slash(), { v: .8, wet: .4 }), rise: () => shot(MAKE.rise(), { v: .6 }), boom: () => { shot(MAKE.boom(), { v: 1, wet: .3 }); shot(MAKE.odaiko(), { v: .9, wet: .4 }); },
    taiko: () => shot(MAKE.taiko(R() * 2 | 0), { v: .8, wet: .22 }), thunder: () => shot(MAKE.thunder(), { v: .9, wet: .3 }), beam: () => shot(MAKE.beam(), { v: .5, wet: .5 }), gong: () => shot(MAKE.gong(), { v: .7, wet: .2 }), rin: () => shot(MAKE.rin(), { v: .4, wet: .4 }), coin: () => shot(MAKE.coin(), { v: .22 }),
    win: () => { const t = ac.currentTime;[62, 69, 74, 77, 81, 86, 89, 93].forEach((n, i) => shot(pluck(n), { v: .5, at: t + i * .055, wet: .35 })); shot(MAKE.gong(), { v: .4, at: t + .45 }); shot(MAKE.rin(), { v: .3, at: t + .5, wet: .4 }); },
    lose: () => { const t = ac.currentTime;[74, 70, 69, 62].forEach((n, i) => shot(pluck(n), { v: .5, at: t + i * .2, wet: .4 })); shot(MAKE.taiko(0), { v: .5, at: t + .6, wet: .4 }); },
  };
  function play(name, pan = 0) { if (!on.sfx || !start() || ac.state === 'closed') return; try { FX[name](pan); } catch (e) { err = name + e; } }

  // ---------- BGM ----------
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function flute(m, t, len, v) { // 尺八: 息の音と、あとからかかるゆらぎ
    const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), f = hz(m); o.type = 'sine'; o2.type = 'triangle'; for (const x of [o, o2]) { x.frequency.setValueAtTime(f * .955, t); x.frequency.exponentialRampToValueAtTime(f, t + .09); }
    l.frequency.value = 5.1; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .011, t + Math.min(len, .7)); l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); g2.gain.value = .3; o.connect(g); o2.connect(g2).connect(g);
    const e = t + len; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .07); g.gain.setTargetAtTime(v * .7, t + .1, .3); g.gain.setTargetAtTime(0, e - .06, .06); g.connect(track.g); const w = ac.createGain(); w.gain.value = .5; g.connect(w); w.connect(track.wet);
    const b = ac.createBufferSource(), q = ac.createBiquadFilter(), bg = ac.createGain(); b.buffer = wave('air', 1.2, d => { for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }); b.loop = true; q.type = 'bandpass'; q.frequency.value = f * 2; q.Q.value = 3; bg.gain.setValueAtTime(v * .5, t); bg.gain.setTargetAtTime(v * .1, t + .03, .07); bg.gain.setTargetAtTime(0, e - .06, .05); b.connect(q).connect(bg).connect(track.g);
    for (const x of [o, o2, l, b]) { x.start(t); x.stop(e + .4); }
  }
  function pad(ms, t, len, v, type = 'triangle', cut = 900) { const g = ac.createGain(), q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = cut; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .3); g.gain.linearRampToValueAtTime(0, t + len * 1.12); q.connect(g).connect(track.g); for (const m of ms) for (const c of [-5, 5]) { const o = ac.createOscillator(); o.type = type; o.frequency.value = hz(m); o.detune.value = c; o.connect(q); o.start(t); o.stop(t + len * 1.15); } }
  const note = (m, t, v, br, wet = .2) => shot(pluck(m, 2.2, br), { v, at: t, to: track.g, wet: 0 }) && wet && shot(pluck(m, 2.2, br), { v: v * wet, at: t, to: track.wet });
  const hit = (b, t, v) => shot(b, { v, at: t, to: track.g });
  const _ = 0;
  // 8小節の旋律(8分音符)。ヨナ抜き短音階でまとめる
  const SONG = [[74, _, 76, 77, 81, _, _, _], [82, 81, 77, 76, 77, _, _, _], [74, 76, 77, 74, 70, _, 69, _], [69, _, 74, 76, 76, _, _, _], [81, _, 82, 81, 86, _, _, _], [82, 81, 77, _, 81, _, _, _], [77, 76, 74, 70, 74, _, 76, _], [76, _, 73, _, 74, _, _, _]];
  const CHORD = [[50, 57, 62, 65], [46, 53, 58, 62], [43, 50, 58, 62], [45, 52, 57, 61], [50, 57, 62, 65], [53, 57, 60, 65], [43, 50, 58, 62], [45, 52, 57, 61]];
  const FIRE = [[74, _, 74, 77, 76, _, 74, _], [81, _, 77, 81, 82, _, 81, _], [77, 76, 74, _, 70, 74, 77, _], [76, _, 77, 76, 73, _, 69, _], [86, _, 84, 86, 81, _, 77, _], [82, _, 81, 82, 77, _, 74, _], [70, 74, 77, 82, 81, _, 77, _], [76, 77, 76, 73, 74, _, _, _]];
  // 最初の画面: 明るい五音音階で、ゆったりと
  const HOME = [[81, _, 78, 76, 78, _, 74, _], [76, _, _, _, 71, 74, 76, _], [78, _, 81, 83, 81, _, 78, _], [76, _, _, _, _, _, _, _], [83, _, 81, 78, 81, _, _, _], [78, 76, 74, _, 78, _, 81, _], [83, _, 81, 78, 76, _, 78, _], [74, _, _, _, _, _, _, _]];
  const SOFT = [[50, 57, 62, 66], [52, 59, 64, 67], [47, 54, 59, 66], [45, 52, 57, 64], [43, 50, 59, 62], [42, 50, 57, 62], [45, 52, 57, 61], [50, 57, 62, 66]];
  const TRACKS = {
    home: { bpm: 74, bar(n, t, q) {
      const c = SOFT[n % 8], m = HOME[n % 8], e = q / 2, turn = (n / 8 | 0) % 4; pad(c, t, q * 4, .03); note(c[0], t, .4, .22, .2);
      [0, 1, 2, 3, 2, 3, 1, 2].forEach((i, k) => note(c[i] + 12, t + k * e + r(0, .014), k % 4 ? .15 : .22, .38, .3));
      if (n > 3 || turn) m.forEach((x, k) => { if (!x) return; let len = 1; while (k + len < 8 && !m[k + len]) len++; if (turn % 2) flute(x, t + k * e, len * e, .12); else { note(x, t + k * e, .32, .55, .45); if (len > 2) note(x + 12, t + (k + 1) * e, .1, .5, .5); } });
      if (n % 4 === 0) { hit(MAKE.rin(), t, .07); hit(MAKE.taiko(0), t, .16); } if (turn > 1) { hit(MAKE.taiko(1), t + q * 2, .1); hit(MAKE.rim(1), t + q * 3, .06); } if (n % 8 === 7) [74, 76, 78, 81, 83, 86, 88, 90].forEach((x, i) => note(x, t + q * 2 + i * q / 8, .12 + i * .012, .6, .5));
    } },
    play: { bpm: 88, bar(n, t, q) {
      const c = CHORD[n % 8], turn = (n / 8 | 0) % 4, m = SONG[n % 8], e = q / 2; pad(c.slice(1), t, q * 4, .035);
      [0, 2, 3, 1, 2, 3, 2, 1].forEach((i, k) => R() < .93 && note(c[i] + (k > 2 && i === 0 ? 12 : 0) + 12, t + k * e + r(0, .012), k % 4 ? .19 : .26, .4)); note(c[0], t, .42, .25, .1); note(c[0], t + q * 2.5, .25, .25, .1);
      m.forEach((x, k) => { if (!x) return; let len = 1; while (k + len < 8 && !m[k + len]) len++; if (turn % 2) flute(x, t + k * e, len * e, .15); else if (turn === 2 || n % 8 > 3) { note(x + 12, t + k * e, .3, .6, .4); } });
      hit(MAKE.taiko(1), t, .26); if (n % 2) { hit(MAKE.taiko(1), t + q * 3, .16); hit(MAKE.taiko(1), t + q * 3.5, .2); } for (const k of [1, 3]) hit(MAKE.rim(k), t + q * k, .1); if (n % 8 === 7) hit(MAKE.rin(), t + q * 2, .1);
    } },
    riichi: { bpm: 146, bar(n, t, q) {
      const c = CHORD[n % 8], s = q / 4, e = q / 2, m = FIRE[n % 8], full = n > 3; pad(c.slice(1), t, q * 4, .03, 'sawtooth', 700);
      'x..x..x.x..xx.xx'.split('').forEach((x, i) => x === 'x' && hit(MAKE.taiko(i % 3 ? 1 : 0), t + i * s, i % 8 ? .3 : .55)); if (n % 4 === 0) hit(MAKE.odaiko(), t, .6); if (n % 4 === 3) [12, 13, 14, 15].forEach(i => hit(MAKE.taiko(1), t + i * s, .25 + (i - 12) * .08)); for (let k = 0; k < 8; k++) hit(MAKE.rim(k % 4), t + k * e, k % 2 ? .13 : .07);
      const L = [c[0], c[0], c[1], c[0], c[2], c[0], c[1], c[0]]; for (let i = 0; i < 16; i++) note(L[i % 8] + (i % 16 > 7 && i % 2 ? 12 : 0), t + i * s, i % 4 ? .19 : .33, .7, .05);
      m.forEach((x, k) => { if (!x) return; note(x, t + k * e, .4, .85, .3); if (full) note(x + 12, t + k * e + .01, .25, .7, .3); if (n % 16 > 7) { let len = 1; while (k + len < 8 && !m[k + len]) len++; flute(x + (n % 8 < 4 ? 0 : 12), t + k * e, len * e, .1); } });
    } },
  };
  function bgm(name) { want = name; if (!name) return fade(); if (!on.bgm || !unlocked || !start() || track?.name === name) return; fade(); const g = ac.createGain(), wet = ac.createGain(), wg = ac.createGain(); g.gain.value = 1; wet.connect(hall2()); g.connect(music); track = { name, g, wet, n: 0, t: ac.currentTime + .12 }; clearInterval(timer); timer = setInterval(tick, 110); tick(); }
  let h2 = null; function hall2() { if (h2) return h2; h2 = ac.createConvolver(); h2.buffer = hall.buffer; const g = ac.createGain(); g.gain.value = 1.1; h2.connect(g).connect(music); return h2; }
  function fade() { clearInterval(timer); if (!track) return; const o = track; track = null; o.g.gain.setTargetAtTime(0, ac.currentTime, .16); o.wet.gain.setTargetAtTime(0, ac.currentTime, .1); setTimeout(() => { o.g.disconnect(); o.wet.disconnect(); }, 1600); }
  function tick() { if (!track || ac.state !== 'running') return; const T = TRACKS[track.name], q = 60 / T.bpm; if (track.t < ac.currentTime - .3) track.t = ac.currentTime + .08; while (track && track.t < ac.currentTime + .7) { try { T.bar(track.n++, track.t, q); } catch (e) { err = track?.name + e; } track.t += q * 4; } }

  // ---------- 声 ----------
  const VOICE = [{ pitch: 1.05, rate: 1.12, like: /Otoya|Keita|Nanami|Google/i }, { pitch: 1.45, rate: 1.15, like: /Nanami|Kyoko|O-ren|Haruka|Ayumi/i }, { pitch: .45, rate: .98, like: /Hattori|Keita|Otoya|Ichiro/i }, { pitch: 1.85, rate: 1.28, like: /Kyoko|Ayumi|Google|Haruka/i }];
  const synth = window.speechSynthesis, voices = () => { try { return synth.getVoices().filter(v => /^ja/i.test(v.lang)); } catch { return []; } };
  voices();
  function say(text, seat = 0, { cut = true, rate = 1 } = {}) {
    if (!on.voice || !synth || (synth.getVoices().length && !voices().length)) return;
    try {
      if (cut && (synth.speaking || synth.pending)) synth.cancel();
      const u = new SpeechSynthesisUtterance(text), p = VOICE[seat], v = voices(); u.lang = 'ja-JP'; u.pitch = p.pitch; u.rate = p.rate * rate; u.volume = 1; const x = v.find(a => p.like.test(a.name)) || v[seat % Math.max(1, v.length)]; if (x) u.voice = x;
      if (ac) { const t = ac.currentTime; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(.35, t, .04); const back = () => duck.gain.setTargetAtTime(1, ac.currentTime, .3); u.onend = u.onerror = back; setTimeout(back, 1500 + text.length * 220); }
      say.last = u; synth.speak(u);
    } catch { }
  }
  const hush = () => { try { synth?.cancel(); } catch { } };
  // スマホでは、最初に画面へ触れたときにだけ音を出せるようになる
  function unlock() { if (!start()) return; if (!unlocked) { unlocked = true; try { if (synth && on.voice) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ja-JP'; synth.speak(u); } } catch { } } if (want && !track) bgm(want); }
  for (const e of ['pointerup', 'touchend', 'keydown']) document.addEventListener(e, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) { ac.suspend().catch(() => { }); hush(); } else ac.resume().catch(() => { }); });
  return { play, bgm, say, hush, set(o) { on = { ...on, ...o }; levels(); if (!on.bgm) { const w = want; fade(); want = w; } else if (want && !track && unlocked) bgm(want); if (!on.voice) hush(); }, get names() { return Object.keys(FX); }, get state() { return { err, ac: ac?.state, track: track?.name, bars: track?.n, on, voices: voices().length }; }, _: { MAKE, pluck, start, TRACKS } };
})();

// 音: 効果音・BGM・声。音声ファイルは使わず、木や弦や皮の響きを計算して作る。
const SOUND = (() => {
  let ac = null, out, sfx, music, duck, hall, on = { sfx: 1, bgm: 2, voice: 1 }, track = null, want = null, timer = 0, made = {}, step = 0, vol = 1, unlocked = false, err = '';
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
  function levels() { if (!ac) return; const t = ac.currentTime; sfx.gain.setTargetAtTime(on.sfx ? 1 : 0, t, .02); music.gain.setTargetAtTime([0, .07, .15][on.bgm], t, .12); }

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
    const f = 440 * 2 ** ((midi - 69) / 12), P = sr / f + .45, N = P - .1 | 0, fr = P - N, c = (1 - fr) / (1 + fr), buf = new Float32Array(N); let l = 0; for (let i = 0; i < N; i++) { l += (R() * 2 - 1 - l) * bright; buf[i] = l; }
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
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v * vol; let e = s.connect(g); if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; e = e.connect(p); }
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
  const BUTTON = { press: .5, pickup: .5, tab: .5, back: .5, done: .5, ui: .5 }; // ボタンの音は控えめに
  function play(name, pan = 0) { if (!on.sfx || !start() || ac.state === 'closed') return; vol = BUTTON[name] || 1; try { FX[name](pan); } catch (e) { err = name + e; } vol = 1; }

  // ---------- BGM ----------
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  // フルート: ひと息ぶんの旋律を1本の息でつなげて吹く。強く吹くほど明るく、長い音にはあとからゆらぎがかかる
  const tone = {}, reed = (k, a) => tone[k] ||= ac.createPeriodicWave(new Float32Array(a.length + 1), new Float32Array([0, ...a]));
  function flute(notes, t0, q, v, grace) { // notes: [高さ, 始まる拍, 長さ(拍)]
    const N = notes.map(([m, b, l]) => ({ m, t: t0 + b * q + r(0, .014), d: l * q })), z = N[N.length - 1], end = z.t + z.d;
    const soft = ac.createOscillator(), full = ac.createOscillator(), sg = ac.createGain(), fg = ac.createGain(), amp = ac.createGain(), vib = ac.createOscillator(), vp = ac.createGain(), va = ac.createGain(), trem = ac.createGain(), lp = ac.createBiquadFilter();
    soft.setPeriodicWave(reed('soft', [1, .17, .07, .018, .006])); full.setPeriodicWave(reed('full', [1, .5, .27, .12, .06, .03, .012])); sg.gain.value = .8; fg.gain.value = 0; amp.gain.value = 0; vib.frequency.value = r(4.5, 4.9); vp.gain.value = va.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 3400; lp.Q.value = .3;
    const air = ac.createBufferSource(), bp = ac.createBiquadFilter(), ag = ac.createGain(); air.buffer = wave('air', 2.7, d => { for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; }); air.loop = true; bp.type = 'bandpass'; bp.Q.value = 1.6; ag.gain.value = 0;
    vib.connect(vp); vp.connect(soft.detune); vp.connect(full.detune); vib.connect(va); va.connect(trem.gain); soft.connect(sg).connect(amp); full.connect(fg).connect(amp); amp.connect(trem).connect(lp); air.connect(bp).connect(ag).connect(trem);
    lp.connect(track.g); const w = ac.createGain(); w.gain.value = .62; lp.connect(w).connect(track.wet);
    N.forEach((n, i) => {
      const f = hz(n.m), p = N[i - 1], long = n.d > .85, breath = !p || p.d > 2.2, a = v * (.78 + .3 * Math.max(0, Math.min(1, (n.m - 69) / 17))) * (n.d < .5 ? .86 : 1);
      for (const o of [soft, full]) {
        if (!p) { o.frequency.setValueAtTime(f * .982, n.t); o.frequency.setTargetAtTime(f, n.t, .035); }
        else if (grace && long && n.m < p.m && i % 2) { o.frequency.setTargetAtTime(hz(n.m + 2), n.t - .01, .008); o.frequency.setTargetAtTime(f, n.t + .075, .014); } // 和笛のような小さな打ち指
        else o.frequency.setTargetAtTime(f, n.t - .012, .016);
      }
      const g = amp.gain; if (p) g.setTargetAtTime(a * (breath ? .12 : p.m === n.m ? .35 : .66), n.t - (breath ? .2 : .045), breath ? .05 : .018);
      g.setTargetAtTime(a * (long ? .84 : .95), n.t + .004, breath ? .06 : .032); if (long) { g.setTargetAtTime(a, n.t + .22, n.d * .22); g.setTargetAtTime(a * .72, n.t + n.d * .62, n.d * .22); }
      fg.gain.setTargetAtTime(long ? .2 : .13, n.t, .05); if (long) { fg.gain.setTargetAtTime(.34, n.t + .25, n.d * .25); fg.gain.setTargetAtTime(.1, n.t + n.d * .6, n.d * .2); }
      vp.gain.setTargetAtTime(0, n.t - .02, .03); va.gain.setTargetAtTime(0, n.t - .02, .03); if (long) { vp.gain.setTargetAtTime(9, n.t + .42, .35); va.gain.setTargetAtTime(.075, n.t + .36, .35); }
      bp.frequency.setTargetAtTime(Math.min(5200, f * 3), n.t, .02); ag.gain.setTargetAtTime(a * (breath ? .16 : .08), n.t - .02, .02); ag.gain.setTargetAtTime(a * .035, n.t + .07, .07);
    });
    amp.gain.setTargetAtTime(0, end - .16, .13); ag.gain.setTargetAtTime(0, end - .16, .1); for (const x of [soft, full, vib, air]) { x.start(Math.max(ac.currentTime, t0 - .02)); x.stop(end + .9); }
  }
  // 伴奏: やわらかい和音のもや、低い支え、指の腹ではじく弦
  function pad(ms, t, len, v, cut = 620) { const g = ac.createGain(), q = ac.createBiquadFilter(), w = ac.createGain(); q.type = 'lowpass'; q.Q.value = .2; q.frequency.setValueAtTime(cut * .7, t); q.frequency.linearRampToValueAtTime(cut, t + len * .5); q.frequency.linearRampToValueAtTime(cut * .7, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .36); g.gain.setValueAtTime(v, t + len * .8); g.gain.linearRampToValueAtTime(0, t + len * 1.3); w.gain.value = .6; q.connect(g).connect(track.g); g.connect(w).connect(track.wet); ms.forEach((m, i) => { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = i % 2 ? 4 : -4; o.connect(q); o.start(t); o.stop(t + len * 1.32); }); }
  function bass(m, t, len, v) { const o = ac.createOscillator(), g = ac.createGain(); o.setPeriodicWave(reed('bass', [1, .22, .08, .02])); o.frequency.value = hz(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .05); g.gain.setTargetAtTime(v * .45, t + .06, len * .3); g.gain.setTargetAtTime(0, t + len * .86, .12); o.connect(g).connect(track.g); o.start(t); o.stop(t + len + .7); }
  const note = (m, t, v, wet = .5, br = .2) => { const b = pluck(m, 3.2, br); shot(b, { v, at: t, to: track.g }); shot(b, { v: v * wet, at: t, to: track.wet }); };
  const hit = (b, t, v) => { shot(b, { v, at: t, to: track.g }); shot(b, { v: v * .5, at: t, to: track.wet }); };
  // 旋律は [高さ, 拍数, ...] で4拍×8小節。0 は息つぎ。和音は [低音, 弦と和音の4音]
  const SONGS = {
    // 最初の画面: 低音が一段ずつ降りていく、明るく静かな曲
    home: {
      bpm: 62, form: '-ABCB', intro: 4, v: .2,
      A: [[78, 3, 76, .5, 74, .5, 76, 3, 69, 1, 74, 1.5, 76, .5, 78, 2, 76, 3, 0, 1, 83, 2, 81, 1, 78, 1, 81, 2.5, 78, .5, 74, 1, 76, 1.5, 78, .5, 79, 1, 78, 1, 76, 3, 0, 1],
        [[50, 57, 62, 64, 66], [49, 57, 61, 64, 69], [47, 57, 62, 66, 69], [45, 57, 61, 64, 66], [43, 55, 59, 62, 66], [42, 57, 62, 64, 69], [40, 55, 59, 62, 66], [45, 55, 59, 62, 64]]],
      B: [[78, 3, 76, .5, 74, .5, 76, 3, 69, 1, 74, 1.5, 76, .5, 78, 2, 76, 3, 0, 1, 83, 2, 81, 1, 78, 1, 81, 2, 86, 2, 83, 1, 81, 1, 78, 1, 76, 1, 74, 3, 0, 1],
        [[50, 57, 62, 64, 66], [49, 57, 61, 64, 69], [47, 57, 62, 66, 69], [45, 57, 61, 64, 66], [43, 55, 59, 62, 66], [42, 57, 62, 64, 69], [40, 55, 59, 62, 67], [38, 57, 62, 64, 66]]],
      C: [[71, 1, 74, 1, 78, 2, 76, 3, 73, 1, 81, 2, 76, 1, 78, 1, 74, 3, 0, 1, 71, 1, 76, 1, 79, 2, 78, 2, 81, 2, 83, 2.5, 81, .5, 78, 1, 81, 3, 0, 1],
        [[43, 55, 59, 62, 66], [45, 57, 61, 64, 69], [42, 57, 61, 64, 66], [47, 57, 62, 66, 69], [40, 55, 59, 62, 67], [42, 57, 61, 64, 69], [43, 55, 59, 62, 66], [45, 57, 62, 64, 69]]],
    },
    // 対局: 月夜のような短調。考えるじゃまをしない、すき間の多い曲
    play: {
      bpm: 66, form: '-ABCB', intro: 4, v: .18, grace: true, pulse: true,
      A: [[81, 3, 79, .5, 77, .5, 79, 3, 72, 1, 74, 1.5, 77, .5, 81, 2, 79, 1, 77, 2, 0, 1, 82, 2, 81, 1, 79, 1, 81, 2, 77, 1, 74, 1, 77, 1.5, 79, .5, 77, 1, 74, 1, 76, 3, 0, 1],
        [[50, 57, 62, 64, 65], [48, 55, 60, 64, 67], [46, 57, 62, 65, 69], [45, 57, 60, 65, 67], [43, 55, 58, 62, 65], [41, 57, 62, 65, 69], [46, 57, 62, 65, 69], [45, 55, 60, 64, 67]]],
      B: [[81, 3, 79, .5, 77, .5, 79, 3, 72, 1, 74, 1.5, 77, .5, 81, 2, 79, 1, 77, 2, 0, 1, 82, 2, 81, 1, 79, 1, 81, 2, 86, 2, 79, 1.5, 77, .5, 76, 2, 74, 3, 0, 1],
        [[50, 57, 62, 64, 65], [48, 55, 60, 64, 67], [46, 57, 62, 65, 69], [45, 57, 60, 65, 67], [43, 55, 58, 62, 65], [41, 57, 62, 65, 69], [48, 55, 60, 64, 67], [50, 57, 62, 64, 65]]],
      C: [[72, 1, 77, 1, 81, 2, 79, 3, 76, 1, 77, 1, 81, 1, 84, 2, 81, 3, 0, 1, 82, 1.5, 81, .5, 79, 2, 79, 1, 76, 3, 74, 1, 77, 1, 81, 2, 79, 3, 0, 1],
        [[41, 57, 60, 64, 67], [40, 55, 60, 64, 67], [50, 57, 60, 65, 69], [46, 57, 62, 65, 69], [43, 55, 58, 62, 65], [45, 55, 60, 64, 67], [46, 57, 62, 65, 69], [48, 55, 60, 62, 67]]],
    },
    // リーチ中: 同じ調のまま、遠い太鼓の鼓動で静かに張りつめる
    riichi: {
      bpm: 84, form: 'AB', intro: 0, v: .19, grace: true, beat: true,
      A: [[74, 1.5, 76, .5, 77, 2, 81, 3, 77, 1, 82, 1.5, 81, .5, 77, 2, 79, 3, 0, 1, 82, 1, 81, 1, 79, 1, 77, 1, 81, 2, 86, 2, 82, 1.5, 81, .5, 77, 1, 74, 1, 76, 3, 0, 1],
        [[50, 57, 62, 65, 69], [48, 57, 62, 65, 69], [46, 58, 62, 65, 69], [48, 55, 60, 64, 67], [43, 55, 58, 62, 65], [41, 57, 62, 65, 69], [46, 57, 62, 65, 69], [45, 57, 62, 64, 69]]],
      B: [[86, 3, 84, 1, 81, 3, 77, 1, 82, 1.5, 81, .5, 79, 2, 81, 3, 0, 1, 77, 1, 79, 1, 81, 1, 82, 1, 81, 2, 77, 2, 79, 1.5, 77, .5, 76, 1, 73, 1, 74, 3, 0, 1],
        [[50, 57, 62, 65, 69], [48, 57, 62, 65, 69], [43, 55, 58, 62, 65], [45, 57, 60, 64, 69], [46, 57, 62, 65, 69], [41, 57, 62, 65, 69], [45, 57, 61, 64, 67], [50, 57, 62, 65, 69]]],
    },
  };
  // 息つぎで区切り、フレーズごとに「何小節目の何拍から」を求める
  const phrases = a => { const out = []; let b = 0, p = null; for (let i = 0; i < a.length; i += 2) { const [m, l] = [a[i], a[i + 1]]; if (!m) p = null; else { if (!p) out.push(p = { bar: b / 4 | 0, at: b % 4, b, n: [] }); p.n.push([m, b - p.b, l]); } b += l; } return out; };
  const TRACKS = {};
  for (const [k, S] of Object.entries(SONGS)) {
    const P = {}, len = x => x === '-' ? S.intro : 8, total = [...S.form].reduce((a, x) => a + len(x), 0); for (const x of new Set(S.form.replace('-', ''))) P[x] = phrases(S[x][0]);
    TRACKS[k] = { bpm: S.bpm, total, P, bar(n, t, q) {
      let i = n % total, x = 0; while (i >= len(S.form[x])) i -= len(S.form[x++]); const sec = S.form[x], solo = sec === '-', C = S[solo ? 'A' : sec][1], c = C[solo ? i + 4 : i], up = c.slice(1), e = q / 2, last = i === len(sec) - 1, air = solo && n < 2;
      pad(up, t, q * 4, S.beat ? .02 : .024, S.beat ? 520 : 620); if (!air) bass(c[0], t, q * 4, .13);
      // 分散和音。小節の頭を少し置き、残りはそっと
      const seq = S.beat ? [0, 2, 3, 2, 4, 2, 3, 2] : [[0, 1, 2, 3, 4, 3, 2, 3], [0, 2, 3, 4, 3, 2, 1, 2]][i % 2]; seq.forEach((y, b) => { if (S.pulse && (b === 1 || b === 5) || last && b > 5) return; note(c[y] + (y ? 0 : 12), t + b * e + r(0, .018), (b ? b % 2 ? .1 : .13 : .17) * r(.88, 1.06)); });
      if (solo) [[81, 0], [78, 1.5], [76, 2]].forEach(([m, b], h) => i % 2 === 0 && note(k === 'play' ? [81, 77, 74][h] : m, t + b * q, .11, .9, .3)); // 前奏は弦だけでそっと
      else for (const p of P[sec]) if (p.bar === i) flute(p.n, t + p.at * q, q, S.v, S.grace);
      if (last && !S.beat) up.forEach((m, h) => note(m + 12, t + q * (3 + h * .22), .07 + h * .008, .9, .3)); if (i === 0 && !S.beat) hit(MAKE.rin(), t, .028);
      if (S.pulse && !solo && i % 2 === 0) hit(MAKE.odaiko(), t, .07); if (S.beat) { hit(MAKE.odaiko(), t, .2); hit(MAKE.odaiko(), t + e, .1); hit(MAKE.taiko(1), t + q * 2, .08); if (last) [3, 3.5].forEach((b, h) => hit(MAKE.taiko(1), t + b * q, .07 + h * .03)); }
    } };
  }
  function bgm(name) { want = name; if (!name) return fade(); if (!on.bgm || !unlocked || !start() || track?.name === name) return; fade(); const g = ac.createGain(), wet = ac.createGain(), wg = ac.createGain(); g.gain.value = 1; wet.connect(hall2()); g.connect(music); track = { name, g, wet, n: 0, t: ac.currentTime + .12 }; clearInterval(timer); timer = setInterval(tick, 110); tick(); }
  // BGM用の響き: 高い音から先に消える、長くなめらかな残響
  let h2 = null; function hall2() {
    if (h2) return h2; const sr = ac.sampleRate, n = sr * 3.2 | 0, b = ac.createBuffer(2, n, sr), pre = sr * .028 | 0; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0, h = 0; for (let i = pre; i < n; i++) { const t = (i - pre) / sr, k = .5 * Math.exp(-t * 1.1) + .06; l += (R() * 2 - 1 - l) * k; h += (l - h) * .012; d[i] = (l - h) * Math.exp(-t * 1.9) * Math.min(1, t / .04) * Math.min(1, (n - i) / 4000); } }
    h2 = ac.createConvolver(); h2.buffer = b; const g = ac.createGain(); g.gain.value = .8; h2.connect(g).connect(music); return h2;
  }
  function fade() { clearInterval(timer); if (!track) return; const o = track; track = null; o.g.gain.setTargetAtTime(0, ac.currentTime, .4); o.wet.gain.setTargetAtTime(0, ac.currentTime, .3); setTimeout(() => { o.g.disconnect(); o.wet.disconnect(); }, 3500); }
  function tick() { if (!track || ac.state !== 'running') return; const T = TRACKS[track.name], q = 60 / T.bpm; if (track.t < ac.currentTime - .3) track.t = ac.currentTime + .08; while (track && track.t < ac.currentTime + 1.1) { try { T.bar(track.n++, track.t, q); } catch (e) { err = track?.name + e; } track.t += q * 4; } }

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
  return { play, bgm, say, hush, set(o) { on = { ...on, ...o }; levels(); if (!on.bgm) { const w = want; fade(); want = w; } else if (want && !track && unlocked) bgm(want); if (!on.voice) hush(); }, get names() { return Object.keys(FX); }, get state() { return { err, ac: ac?.state, track: track?.name, bars: track?.n, on, voices: voices().length }; }, _: { MAKE, pluck, start, TRACKS, SONGS, get track() { return track; } } };
})();

// 画面: ホーム / 牌の工房 / 対局
{
  const $ = id => document.getElementById(id), T = TILES, K = MJ.K;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const copy = o => JSON.parse(JSON.stringify(o));
  const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem('jb.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('jb.' + k, JSON.stringify(v)); } catch { } } };
  const setHTML = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };

  // ---------- 牌デザインの項目 ----------
  const L = {
    man: { st: T.MANS, font: T.FONTS, num: [['kanji', '漢数字'], ['daiji', '大字'], ['arabic', '算用数字']], old: [[1, '萬'], [0, '万']] },
    pin: { st: T.PINS }, sou: { st: T.SOUS, bird: T.BIRDS }, wind: { st: T.DECOS, font: T.FONTS },
    dragon: { st: T.DECOS, font: T.FONTS, old: [[1, '發'], [0, '発']], haku: T.HAKUS },
    body: { mat: T.MATS, frame: T.FRAMES }, back: { st: T.BACKS },
  };
  // 保存データを安全な形に整える(知らない値は初期値に戻す)
  const okCol = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
  const foilOK = k => ['c1', 'c2', 'c3', 'fcol', 'col2'].includes(k);
  function norm(c) {
    const b = copy(T.PRESETS[0]); if (!c || typeof c !== 'object') return b;
    const part = (g, src, dst) => { for (const k in b[g]) { const v = src?.[k]; if (v === undefined) continue; if (L[g][k] ? L[g][k].some(o => o[0] === v) : typeof b[g][k] === 'number' ? Number.isFinite(v) : okCol(v) || (foilOK(k) && typeof v === 'string' && T.isFoil(v))) dst[k] = v; } return dst; };
    for (const g in L) part(g, c[g], b[g]);
    b.body.round = Math.max(2, Math.min(32, b.body.round));
    for (const k of ['red', 'table']) if (okCol(c[k])) b[k] = c[k];
    b.name = String(c.name || 'じぶんの牌').slice(0, 16); b.index = c.index ? 1 : 0; b.over = {};
    for (const k in c.over || {}) if (k >= 0 && k < 34) { const o = part(T.groupOf(+k), c.over[k], {}); if (Object.keys(o).length) b.over[k] = o; }
    return b;
  }
  let cfg = norm(LS.get('cfg')), cfgAt = LS.get('cfgAt', 0), decks = LS.get('decks', []).map(d => ({ ...d, cfg: norm(d.cfg) }));
  const opts = { length: 1, level: 1, reds: 1, fast: 0, one: 0, sound: 1, ...LS.get('opts', {}) };
  if (!opts.v) { opts.v = 2; opts.length = 1; } // 一局戦ができる前の設定は、一局戦に切り替える
  let view = 'home';

  // ---------- 牌の画像 ----------
  const sheetEl = document.head.appendChild(document.createElement('style')), pic = document.createElement('canvas');
  pic.width = 116; pic.height = 158;
  const reds = [4, 13, 22];
  function applyVars() {
    const r = document.documentElement.style, b = cfg.body;
    r.setProperty('--table', T.contrast(cfg.table, '#ffffff') < 4 ? darkTable(cfg.table) : cfg.table);
    r.setProperty('--rd', b.round / 100); r.setProperty('--side', T.lum(b.col) < .15 ? T.mix(b.col, '#ffffff', .45) : T.mix(b.col, '#000000', .16)); r.setProperty('--backc', cfg.back.col);
  }
  const darkTable = c => { for (let t = .08; t < 1; t += .08) { const m = T.mix(c, '#000000', t); if (T.contrast(m, '#ffffff') >= 4) return m; } return '#333333'; };
  function applyDeck() {
    const url = (k, o) => { T.draw(pic, cfg, k, o); return pic.toDataURL('image/webp', .92); };
    let css = ''; for (let k = 0; k < 34; k++) css += `.k${k}{background-image:url(${url(k)})}`;
    for (const k of reds) css += `.k${k}.r{background-image:url(${url(k, { red: 1 })})}`;
    sheetEl.textContent = css + `.bk{background-image:url(${url(0, { back: 1 })})}`; applyVars();
  }
  const cls = id => 'k' + K(id) + (opts.reds && MJ.RED.has(id) ? ' r' : '');
  const tile = (id, c = '') => `<i class="t ${cls(id)} ${c}"></i>`, kindTile = k => `<i class="t k${k}"></i>`, BK = '<i class="t bk"></i>';
  const name = id => (opts.reds && MJ.RED.has(id) ? '赤' : '') + T.NAMES(K(id));

  function go(v) {
    if (view === 'work' && v !== 'work') { applyDeck(); pushCurrent(); }
    view = v; document.body.dataset.view = v; if (v === 'game') wideScreen(); else if (locked) { locked = false; quiet(document.exitFullscreen?.()); } orient();
    if (v === 'home') drawHome(); if (v === 'work') drawWork(); if (v === 'gallery') openGallery(); else VIEW3D.close(); if (v === 'game') { layout(); render(); }
  }

  // ---------- ホーム ----------
  const seg = (id, label, list, val) => `<div class="row"><span>${label}</span><div class="seg" role="group" aria-label="${label}">${list.map(([v, t]) => `<button data-o="${id}" data-v="${v}" aria-pressed="${String(v) === String(val)}">${t}</button>`).join('')}</div></div>`;
  function drawHome() {
    $('show').innerHTML = '<div class="fan">' + [[21, 10, 12, 1, 3, 4, 8, 9, 13, 17, 18, 19, 5, 16, 23, 7], [20, 0, 14, 6, 27, 28, 29, 30, 31, 32, 33, 25, 12, 1, 9, 18], [3, 16, 7, 31, 2, 6, 11, 15, 22, 24, 26, 14, 0, 30, 19, 5]].map(r => `<div>${r.map(kindTile).join('')}</div>`).join('') + '</div>';
    $('opts').innerHTML = seg('length', '長さ', [[1, '一局戦'], [4, '東風戦'], [8, '半荘戦']], opts.length) + seg('level', '相手', [[0, 'よわい'], [1, 'ふつう'], [2, 'つよい']], opts.level) + seg('reds', '赤ドラ', [[1, 'あり'], [0, 'なし']], opts.reds);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-o]'); if (!b) return;
    opts[b.dataset.o] = +b.dataset.v; LS.set('opts', opts);
    b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    if (view === 'game') render();
  });
  $('start').onclick = () => {
    if (!game && !LS.get('game')) return startGame();
    sheet(`<h2>途中の対局があります</h2><button class="big hot" data-a="on">途中から打つ</button><button class="big" data-a="yes">新しく始める</button><button class="big" data-a="no">やめる</button>`, a => { closeSheet(); if (a === 'yes') startGame(); if (a === 'on') game ? go('game') : startGame(LS.get('game')); });
  };
  $('toWork').onclick = () => go('work');
  $('toView').onclick = () => { shown = null; go('gallery'); };
  $('help').onclick = showHelp;

  // ---------- シート ----------
  let sheetFn = null;
  function sheet(html, fn) { $('sheet').innerHTML = html; $('veil').hidden = false; $('sheet').scrollTop = 0; sheetFn = fn; $('sheet').querySelector('button,input')?.focus({ preventScroll: true }); }
  function closeSheet() { $('veil').hidden = true; sheetFn = null; }
  $('sheet').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && sheetFn) sheetFn(b.dataset.a); });
  const YAKU = [
    ['立直', '門前でテンパイして宣言', '1翻'], ['一発', 'リーチ後1巡以内に和了', '1翻'], ['門前清自摸和', '鳴かずにツモ和了', '1翻'], ['断么九', '2〜8の数牌だけ', '1翻'], ['平和', '順子4つ+両面待ち、役牌以外の頭(門前)', '1翻'], ['役牌', '白發中・場風・自風を3枚', '1翻'], ['一盃口', '同じ順子2組(門前)', '1翻'], ['海底・河底', '最後の1枚で和了', '1翻'], ['嶺上開花・槍槓', 'カンに関わる和了', '1翻'],
    ['ダブル立直', '最初の打牌でリーチ', '2翻'], ['三色同順', '3種で同じ数の順子', '2翻(鳴き1)'], ['一気通貫', '同じ種類で123・456・789', '2翻(鳴き1)'], ['混全帯么九', 'すべての組に1・9・字牌', '2翻(鳴き1)'], ['七対子', '対子7組', '2翻'], ['対々和', '刻子4つ', '2翻'], ['三暗刻', '自分で引いた刻子3つ', '2翻'], ['三色同刻', '3種で同じ数の刻子', '2翻'], ['三槓子', 'カン3回', '2翻'], ['小三元', '白發中のうち2つ刻子+1つ頭', '2翻'], ['混老頭', '1・9・字牌だけ', '2翻'],
    ['混一色', '1種の数牌+字牌', '3翻(鳴き2)'], ['純全帯么九', 'すべての組に1か9', '3翻(鳴き2)'], ['二盃口', '一盃口が2つ(門前)', '3翻'], ['清一色', '1種の数牌だけ', '6翻(鳴き5)'], ['流し満貫', '捨て牌が全部1・9・字牌で流局', '満貫'],
    ['国士無双', '1・9・字牌を全13種', '役満'], ['四暗刻', '自分で引いた刻子4つ', '役満'], ['大三元', '白發中すべて刻子', '役満'], ['字一色', '字牌だけ', '役満'], ['小四喜・大四喜', '風牌4種をそろえる', '役満'], ['緑一色', '索子23468と發だけ', '役満'], ['清老頭', '1・9だけ', '役満'], ['九蓮宝燈', '1種で1112345678999+1枚(門前)', '役満'], ['四槓子', 'カン4回', '役満'], ['天和・地和', '最初のツモで和了', '役満']];
  function showHelp() {
    sheet(`<h2>役と操作のしかた</h2><h3>操作</h3><p>手牌を1回タップで選び、もう1回タップで捨てます。鳴きや和了ができるときは、手牌の上にボタンが出ます。迷ったら「ヒント」を押すと、おすすめの捨て牌に黄色い印がつきます。</p><h3>ルール</h3><p>一局戦は、誰かがツモかロンをしたら終わりです。流局したときは、和了が出るまで次の局へ進みます。</p><p>25,000点持ち。喰いタン・後付けあり、ダブロンあり、赤ドラは五萬・五筒・五索に1枚ずつ。0点を下回ると終了です。親が和了するか、テンパイで流局すると親が続きます。</p><h3>役</h3><table>${YAKU.map(y => `<tr>${y.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table><button class="big hot" data-a="x">とじる</button>`, closeSheet);
    $('sheet').scrollTop = 0;
  }

  // ---------- 工房 ----------
  const COLS = ['#1c1c22', '#ffffff', '#c9202c', '#ef6a4e', '#f08a1d', '#f2c230', '#7fb540', '#1c7a45', '#17a398', '#4fb3e8', '#1d4f9a', '#5b3fb8', '#d1466f', '#ff9fc0', '#7a4a26', '#8d8f99'];
  const BODY = ['#f7f1e1', '#ffffff', '#f4efe6', '#ffeef0', '#fff3c4', '#d8f0dc', '#cfeaf2', '#e2dcf5', '#dcb27c', '#a9d8b8', '#cfd4da', '#f2a7b8', '#8a5a3a', '#7a1f33', '#1f4a3a', '#231c4a', '#26262c'];
  const o = (g, key, label, k, show) => ({ g, key, label, k, show }), c = (g, key, label, show, pal) => ({ g, key, label, col: pal || COLS, show });
  const TABS = {
    deck: { label: 'ひな形', ks: [0, 4, 9, 13, 18, 22, 27, 31, 32, 33] },
    body: { label: '牌の質感', ks: [0, 6, 11, 18, 24, 27, 33], f: [o('body', 'mat', '表面の質感', 27), c('body', 'col', '牌の色', null, BODY), { g: 'body', key: 'round', label: '角の丸み', range: [2, 32] }, o('body', 'frame', 'ふちの飾り', 4), c('body', 'fcol', 'ふちの色'), o('', 'index', '左上の数字(見分けやすくなります)', 25), c('', 'red', '赤ドラの色')] },
    man: { label: '萬子', ks: [0, 1, 2, 3, 4, 5, 6, 7, 8], f: [o('man', 'st', 'レイアウト', 4), o('man', 'font', 'フォント', 7), o('man', 'num', '数字の種類', 2), o('man', 'old', '「まん」の字', 0), c('man', 'c1', '数字の色'), c('man', 'c2', '萬の色')] },
    pin: { label: '筒子', ks: [9, 10, 11, 12, 13, 14, 15, 16, 17], f: [o('pin', 'st', '絵柄', 13), c('pin', 'c1', '色 1'), c('pin', 'c2', '色 2'), c('pin', 'c3', '色 3')] },
    sou: { label: '索子', ks: [18, 19, 20, 21, 22, 23, 24, 25, 26], f: [o('sou', 'st', '絵柄', 22, k => k !== 18), o('sou', 'bird', '一索の鳥', 18, k => k == null || k === 18), c('sou', 'c1', '色 1'), c('sou', 'c2', '色 2'), c('sou', 'c3', '色 3')] },
    wind: { label: '風牌', ks: [27, 28, 29, 30], f: [o('wind', 'st', '飾り', 27), o('wind', 'font', 'フォント', 28), c('wind', 'c1', '文字の色')] },
    dragon: { label: '三元牌', ks: [31, 32, 33], f: [o('dragon', 'haku', '白のデザイン', 31, k => k == null || k === 31), o('dragon', 'st', '飾り', 33), o('dragon', 'font', 'フォント', 32), o('dragon', 'old', '「はつ」の字', 32, k => k == null || k === 32), c('dragon', 'c1', '白の色', k => k == null || k === 31), c('dragon', 'c2', '發の色', k => k == null || k === 32), c('dragon', 'c3', '中の色', k => k == null || k === 33)] },
    back: { label: '裏と卓', ks: [-1, -1, -1, 0, 9], f: [o('back', 'st', '裏の模様', -1), c('back', 'col', '裏の色'), c('back', 'col2', '模様の色'), c('', 'table', '卓の色', null, ['#0f5f63', '#1f6b3f', '#1d4f7a', '#2b2350', '#5a1f33', '#8e3f5c', '#a8412f', '#5c4632', '#3a3a40', '#36508f', '#6b3fa0', '#8a6a10'])] },
  };
  let tab = 'deck', sel = null, undo = [];
  const PX = Math.min(3, Math.ceil(devicePixelRatio || 1));
  function canvas(conf, k, w, red) { const v = document.createElement('canvas'); v.width = w * PX; v.height = Math.round(w * 1.36) * PX; T.draw(v, conf, Math.max(0, k), { back: k < 0, red }); return v; }
  const read = (conf, f) => f.g ? (sel != null && conf.over[sel]?.[f.key] !== undefined ? conf.over[sel] : conf[f.g])[f.key] : conf[f.key];
  function write(conf, f, v) {
    if (!f.g) conf[f.key] = v;
    else if (sel != null) (conf.over[sel] ||= {})[f.key] = v;
    else {
      if (f.key === 'mat') { const was = T.MATS.find(m => m[0] === conf.body.mat)[2], now = T.MATS.find(m => m[0] === v)[2]; if (conf.body.col === was) conf.body.col = now; }
      conf[f.g][f.key] = v;
    }
    return conf;
  }
  function saveCfg() { cfgAt = Date.now(); LS.set('cfg', cfg); LS.set('cfgAt', cfgAt); applyVars(); }
  function remember() { undo.push(JSON.stringify(cfg)); if (undo.length > 60) undo.shift(); }
  function change(fn, keepPanel) { remember(); fn(); saveCfg(); drawStage(); if (!keepPanel) drawPanel(); }

  function drawStage() {
    $('wName').textContent = cfg.name; $('wUndo').disabled = !undo.length;
    const t = TABS[tab], single = ['man', 'pin', 'sou', 'wind', 'dragon'].includes(tab), W = Math.min(innerWidth, 760) - 24;
    const n = t.ks.length, per = n > 7 && W < 560 ? Math.ceil(n / 2) : n, w = Math.floor(Math.min(innerHeight * (per < n ? .092 : .13), 84, W / per - 7));
    const P = $('prev'); P.style.setProperty('--w', w + 'px'); P.style.maxWidth = per * (w * 1.1 + 2) + 'px'; P.textContent = '';
    t.ks.forEach(k => {
      const b = document.createElement(single ? 'button' : 'span'), v = canvas(cfg, k, w);
      b.className = 't' + (k < 0 ? ' bk' : ''); b.style.backgroundImage = 'none'; v.style.cssText = 'width:100%;height:100%;display:block'; b.append(v);
      if (single) { b.setAttribute('aria-pressed', sel === k); b.setAttribute('aria-label', T.NAMES(k)); b.onclick = () => { sel = sel === k ? null : k; drawStage(); drawPanel(); }; }
      P.append(b);
    });
    const S = $('scope'); S.textContent = '';
    if (single) {
      S.append(sel == null ? '牌をタップすると、1枚だけ変えられます' : `${T.NAMES(sel)}だけ変更中`);
      const btn = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; S.append(b); };
      if (sel != null) { btn('全部に戻る', () => { sel = null; drawStage(); drawPanel(); }); if (cfg.over[sel]) btn('変更を消す', () => change(() => delete cfg.over[sel])); }
    } else S.append(tab === 'deck' ? '好きなひな形から始めて、細かく変えられます' : '');
  }
  function drawPanel(keepScroll = true) {
    const P = $('panel'), top = P.scrollTop, xs = {}; P.querySelectorAll('[data-f]').forEach(e => xs[e.dataset.f] = e.scrollLeft); P.textContent = '';
    if (tab === 'deck') return drawDecks(P);
    for (const f of TABS[tab].f) {
      if (f.show && !f.show(sel)) continue;
      const box = document.createElement('div'); box.className = 'f'; const h = document.createElement('h3'); h.textContent = f.label; box.append(h); P.append(box);
      const cur = read(cfg, f), id = f.g + f.key;
      if (f.range) {
        const r = document.createElement('input'); r.type = 'range'; r.id = 'r-' + id; [r.min, r.max] = f.range; r.value = cur; r.setAttribute('aria-label', f.label);
        r.onpointerdown = remember; r.oninput = () => { write(cfg, f, +r.value); saveCfg(); drawStage(); }; box.append(r); continue;
      }
      const row = document.createElement('div'); row.dataset.f = id; box.append(row);
      if (f.col) {
        row.className = 'pal';
        const lab = document.createElement('label'), inp = document.createElement('input'); inp.type = 'color'; inp.value = T.isFoil(cur) ? T.FOILS[cur][1] : cur; inp.id = 'c-' + id; lab.append(inp, '自由に選ぶ'); let first = true;
        const warn = document.createElement('p'), check = () => { warn.textContent = !['fcol', 'col', 'col2', 'table'].includes(f.key) && !T.isFoil(read(cfg, f)) && T.contrast(read(cfg, f), cfg.body.col) < 2.6 ? '牌の色に近いので、見分けられる濃さに自動で調整しています。' : ''; };
        inp.oninput = () => { if (first) { remember(); first = false; } write(cfg, f, inp.value); saveCfg(); drawStage(); check(); }; inp.onchange = () => { first = true; drawPanel(); };
        if (foilOK(f.key)) for (const v in T.FOILS) { const b = document.createElement('button'); b.className = 'foil'; b.style.background = T.foilCSS(v); b.textContent = T.FOILS[v][0]; b.setAttribute('aria-pressed', v === cur); b.onclick = () => change(() => write(cfg, f, v)); row.append(b); }
        for (const v of f.col) { const b = document.createElement('button'); b.style.background = v; b.setAttribute('aria-label', '色 ' + v); b.setAttribute('aria-pressed', v === cur); b.onclick = () => change(() => write(cfg, f, v)); row.append(b); }
        row.prepend(lab); check(); box.append(warn);
      } else {
        const list = f.key === 'index' ? [[0, 'なし'], [1, 'あり']] : L[f.g][f.key], groups = f.key === 'mat' ? T.MATGROUPS.map(([t, m]) => [t, m.map(x => list.find(y => y[0] === x))]) : [['', list]];
        row.remove();
        groups.forEach(([title, items], i) => {
          const r = document.createElement('div'); r.className = 'sw'; r.dataset.f = id + i; if (title) { const h = document.createElement('h4'); h.textContent = title; box.append(h); } box.append(r);
          for (const [v, t] of items) {
            const b = document.createElement('button'), conf = write(copy(cfg), f, v), k = sel != null && f.g !== 'body' ? sel : f.k;
            b.append(canvas(conf, k, 56), t); b.setAttribute('aria-pressed', v === cur); b.onclick = () => change(() => write(cfg, f, v)); r.append(b);
          }
        });
      }
    }
    if (keepScroll) { P.scrollTop = top; P.querySelectorAll('[data-f]').forEach(e => e.scrollLeft = xs[e.dataset.f] || 0); } else P.scrollTop = 0;
  }
  function drawDecks(P) {
    const card = (d, cf, mine) => {
      const e = document.createElement('div'); e.className = 'dk' + (cf.name === cfg.name && JSON.stringify(cf) === JSON.stringify(cfg) ? ' on' : ''); e.style.background = T.contrast(cf.table, '#ffffff') < 4 ? darkTable(cf.table) : cf.table;
      const b = document.createElement('button'), m = document.createElement('span'); m.className = 'mini'; [4, 13, 22, 27, 33].forEach(k => m.append(canvas(cf, k, 27))); b.append(m, cf.name);
      b.onclick = () => change(() => { cfg = copy(cf); sel = null; }); e.append(b);
      if (mine) { const x = document.createElement('button'); x.className = 'del'; x.textContent = '消す'; x.onclick = () => { if (x.dataset.sure) { decks = decks.filter(y => y !== d); LS.set('decks', decks); cloudDel(d.id); drawPanel(); } else { x.dataset.sure = 1; x.textContent = 'もう一度押すと消えます'; } }; e.append(x); }
      return e;
    };
    const sec = (title, list) => { const f = document.createElement('div'); f.className = 'f'; const h = document.createElement('h3'); h.textContent = title; const g = document.createElement('div'); g.className = 'decks'; g.append(...list); f.append(h, g); P.append(f); };
    if (decks.length) sec('保存した牌', decks.map(d => card(d, d.cfg, true)));
    for (const t of ['定番', ...T.MATGROUPS.slice(1).map(m => m[0])]) sec(t, T.PRESETS.filter(p => (p.group || '定番') === t).map(p => card(null, norm(p))));
  }
  function drawWork() {
    $('tabs').innerHTML = Object.entries(TABS).map(([k, t]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${t.label}</button>`).join('');
    drawStage(); drawPanel(false);
  }
  $('tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; sel = null; const x = $('tabs').scrollLeft; drawWork(); $('tabs').scrollLeft = x; $('tabs').querySelector('[aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' }); };
  $('wBack').onclick = () => go(game ? 'game' : 'home');
  $('wUndo').onclick = () => { if (undo.length) { cfg = JSON.parse(undo.pop()); saveCfg(); drawStage(); drawPanel(); } };
  $('wDice').onclick = () => change(() => {
    const any = a => a[Math.floor(Math.random() * a.length)], v = a => any(a)[0], m = any(T.MATS), dark = T.lum(m[2]) < .2;
    const p = any(dark ? [['#ffd76a', '#ff8fb8', '#7fe0ff'], ['#ffffff', '#ff9a6b', '#8af0b0'], ['#ffe9b0', '#ff7f9e', '#b79bff']] : [['#1d4f9a', '#c9202c', '#1c7a45'], ['#17807a', '#d1466f', '#b8650c'], ['#5b3fb8', '#c2333f', '#1f7a5c'], ['#26262c', '#a3141c', '#2c4a6e'], ['#7a4a26', '#c4441f', '#4f7a2c'], ['#b3214b', '#7a3fa8', '#1d6f8a']]);
    const f = v(T.FONTS), P = { c1: p[0], c2: p[1], c3: p[2] };
    cfg = norm({
      name: 'おまかせ', red: dark ? '#ff5470' : '#d61f2c', index: cfg.index, table: any(TABS.back.f[3].col),
      body: { mat: m[0], col: m[2], frame: v(T.FRAMES), fcol: p[1], round: any([6, 10, 14, 20, 26]) }, back: { col: p[1], st: v(T.BACKS), col2: T.mix(p[1], '#ffffff', .6) },
      man: { st: v(T.MANS), font: f, num: any(['kanji', 'kanji', 'daiji', 'arabic']), old: 1, c1: dark ? '#ffffff' : p[0], c2: p[1] }, pin: { st: v(T.PINS), ...P }, sou: { st: v(T.SOUS), bird: v(T.BIRDS), ...P },
      wind: { st: v(T.DECOS), font: f, c1: p[0] }, dragon: { st: v(T.DECOS), font: f, haku: v(T.HAKUS), c1: p[0], c2: dark ? '#8af0b0' : '#1c7a45', c3: p[1] },
    });
    if (Math.random() < .4) { const x = v(Object.entries(T.FOILS)); cfg.man.c1 = cfg.wind.c1 = cfg.body.fcol = cfg.back.col2 = x; }
    sel = null;
  });
  $('wSave').onclick = () => {
    const same = decks.find(d => d.cfg.name === cfg.name);
    sheet(`<h2>牌を保存</h2><p><label for="dName">名前</label></p><input type="text" id="dName" maxlength="16" value="${esc(T.PRESETS.some(p => p.name === cfg.name) ? 'じぶんの牌' + (decks.length + 1) : cfg.name)}"><p>${same ? '同じ名前で保存すると上書きします。' : ''}</p><button class="big hot" data-a="ok">保存する</button><button class="big" data-a="no">やめる</button>`, a => {
      if (a === 'ok') {
        cfg.name = $('dName').value.trim().slice(0, 16) || 'じぶんの牌'; const at = Date.now(), old = decks.find(d => d.cfg.name === cfg.name);
        const d = { id: old?.id || 'd' + at.toString(36) + Math.random().toString(36).slice(2, 6), at, cfg: copy(cfg) };
        decks = [d, ...decks.filter(x => x !== old)]; LS.set('decks', decks); saveCfg(); cloudSet(d); tab = 'deck'; sel = null; drawWork();
        return sheet(`<h2>「${esc(cfg.name)}」を保存しました</h2><button class="big hot" data-a="see">3Dで鑑賞する</button><button class="big" data-a="play">この牌で打つ</button><button class="big" data-a="x">続けて作る</button>`, b => { closeSheet(); if (b === 'see') { shown = d.id; go('gallery'); } if (b === 'play') { go('home'); $('start').click(); } });
      } closeSheet();
    });
  };

  // ---------- 鑑賞 ----------
  // shown: 見ている保存牌の id('' は保存していない今の牌)
  let shown = null, gId = '4', gMode = 'one';
  const PICK = [...Array(34).keys()].flatMap(k => reds.includes(k) ? [String(k), 'r' + k] : [String(k)]);
  const shelfList = () => [...(decks.some(d => JSON.stringify(d.cfg) === JSON.stringify(cfg)) ? [] : [{ id: '', cfg }]), ...decks];
  const shownDeck = () => { const l = shelfList(); return l.find(d => d.id === shown) || l.find(d => JSON.stringify(d.cfg) === JSON.stringify(cfg)) || l[0]; };
  function openGallery() { drawGallery(); show3D(); }
  function show3D() {
    const c = shownDeck().cfg; $('gMsg').textContent = '3Dの牌を用意しています…';
    const fail = () => { $('gMsg').textContent = '3Dを表示できませんでした。通信できる場所で開き直すか、別のブラウザで試してください。'; };
    VIEW3D.open($('g3'), c, { id: gId, mode: gMode, fail, pick: id => { gId = id; setMode('one'); } }).then(() => { if (view === 'gallery') $('gMsg').textContent = ''; else VIEW3D.close(); }, fail);
  }
  function setMode(m) { gMode = m; VIEW3D.mode(m, gId); drawGallery(); }
  function drawGallery() {
    const now = shownDeck(), c = now.cfg; $('gName').textContent = c.name; $('gTile').textContent = gMode === 'one' ? (gId[0] === 'r' ? '赤' : '') + T.NAMES(parseInt(gId.replace('r', ''))) : '';
    $('gMode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === gMode));
    const P = $('gPick'), x = P.scrollLeft; P.textContent = ''; P.style.setProperty('--r', c.body.round / 100);
    for (const id of PICK) { const b = document.createElement('button'), k = parseInt(id.replace('r', '')); b.append(canvas(c, k, 34, id[0] === 'r')); b.setAttribute('aria-label', (id[0] === 'r' ? '赤' : '') + T.NAMES(k)); b.setAttribute('aria-pressed', gMode === 'one' && id === gId); b.onclick = () => { gId = id; gMode === 'one' ? VIEW3D.show(id) : VIEW3D.mode(gMode = 'one', id); P.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', y === b)); drawLabel(); }; P.append(b); }
    P.scrollLeft = x;
    const S = $('shelf'), y = S.scrollLeft; S.textContent = '';
    for (const d of shelfList()) {
      const b = document.createElement('button'), m = document.createElement('span'); m.className = 'mini'; m.style.setProperty('--r', d.cfg.body.round / 100); [4, 13, 22, 27, 33].forEach(k => m.append(canvas(d.cfg, k, 26)));
      b.append(m, d.id ? d.cfg.name : `今の牌(${d.cfg.name})`); b.style.background = T.contrast(d.cfg.table, '#ffffff') < 4 ? darkTable(d.cfg.table) : d.cfg.table; b.setAttribute('aria-pressed', d === now || d.id === now.id); b.onclick = () => { shown = d.id; drawGallery(); show3D(); }; S.append(b);
    }
    if (!decks.length) { const p = document.createElement('p'); p.textContent = '「麻雀牌を作る」で保存した牌が、ここに並びます。'; S.append(p); }
    S.scrollLeft = y;
  }
  function drawLabel() { $('gTile').textContent = (gId[0] === 'r' ? '赤' : '') + T.NAMES(parseInt(gId.replace('r', ''))); $('gMode').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === gMode)); }
  const wear = () => { const c = shownDeck().cfg; if (JSON.stringify(c) !== JSON.stringify(cfg)) { remember(); cfg = copy(c); saveCfg(); applyDeck(); pushCurrent(); } };
  $('gMode').onclick = e => { const b = e.target.closest('[data-m]'); if (b && b.dataset.m !== gMode) setMode(b.dataset.m); };
  $('gFront').onclick = () => VIEW3D.face(false); $('gRear').onclick = () => VIEW3D.face(true);
  $('gBack').onclick = () => go('home');
  $('gEdit').onclick = () => { wear(); go('work'); };
  $('gPlay').onclick = () => { wear(); go('home'); $('start').click(); };

  // ---------- 端末をまたぐ保存(使えるときだけ) ----------
  let col = null;
  const quiet = p => p?.catch?.(() => { });
  function cloudSet(d) { if (col) quiet(col.doc(d.id).set({ at: d.at, cfg: JSON.stringify(d.cfg) }).then(() => { d.synced = 1; LS.set('decks', decks); })); }
  function cloudDel(id) { if (col) quiet(col.doc(id).delete()); }
  let sentAt = 0;
  function pushCurrent() { if (col && cfgAt > sentAt) { sentAt = cfgAt; quiet(col.doc('current').set({ at: cfgAt, cfg: JSON.stringify(cfg) })); } }
  async function cloud() {
    try {
      const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]); const id = db && user && await user.id(); if (!id) return;
      const c = db.collection('data/users/' + id), snap = await c.get(); if (snap.metadata?.fromCache) return;
      const parse = d => { try { return { id: d.id, at: +d.data().at || 0, cfg: norm(JSON.parse(d.data().cfg)), synced: 1 }; } catch { return null; } };
      const all = snap.docs.map(parse).filter(Boolean), remote = all.filter(d => d.id !== 'current'), cur = all.find(d => d.id === 'current'); col = c;
      const keep = decks.filter(d => { const r = remote.find(x => x.id === d.id); return r ? d.at > r.at : !d.synced; });
      decks = [...keep, ...remote.filter(r => !keep.some(k => k.id === r.id))].sort((a, b) => b.at - a.at); LS.set('decks', decks); keep.forEach(cloudSet);
      if (cur && cur.at > cfgAt && view !== 'work') { cfg = cur.cfg; cfgAt = sentAt = cur.at; LS.set('cfg', cfg); LS.set('cfgAt', cfgAt); applyDeck(); if (view === 'home') drawHome(); } else pushCurrent();
      if (view === 'work' && tab === 'deck') drawPanel();
    } catch { }
  }

  // ---------- 音 ----------
  let ac = null;
  function clack(f = 1800, v = .25, len = .05) {
    if (!opts.sound) return;
    try {
      ac ||= new AudioContext(); if (ac.state !== 'running') { ac.resume(); }
      const n = ac.sampleRate * len | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
      const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 2.5; g.gain.value = v * 3; s.connect(q).connect(g).connect(ac.destination); s.start();
    } catch { }
  }
  function chime(fs) { if (!opts.sound || !ac) return; try { fs.forEach((f, i) => { const s = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .1; s.type = 'triangle'; s.frequency.value = f; g.gain.setValueAtTime(.14, t); g.gain.exponentialRampToValueAtTime(.001, t + .4); s.connect(g).connect(ac.destination); s.start(t); s.stop(t + .4); }); } catch { } }

  // ---------- 対局 ----------
  const NAME = ['あなた', 'みさき', 'げんぞう', 'ポン太'];
  let game = null, ask = null, picked = null, riichiMode = false, noCall = false, tip = null, open = {}, shoutEl = null;
  // 工房やホームを見ている間、メニューを開いている間は対局を止める
  const nap = (g, ms) => new Promise(r => { const f = () => { if (g !== game) return; view === 'game' && $('veil').hidden ? r() : setTimeout(f, 200); }; setTimeout(f, ms * (opts.fast ? .45 : 1)); });
  function startGame(resume) {
    ask = null; picked = tip = lift = fresh = null; thinking = -1; riichiMode = noCall = false; open = {};
    if (resume && resume.length) opts.length = resume.length;
    const ai = human(MJ.cpu(opts.level)), me = {
      turn: (g, s, o) => new Promise(res => { ask = { type: 'turn', o, res }; render(); }),
      react: (g, s, o) => noCall && !o.ron ? Promise.resolve({ type: 'pass' }) : new Promise(res => { ask = { type: 'react', o, res }; chime([660]); render(); }),
    };
    const g = game = new MJ.Game({ length: opts.length, reds: !!opts.reds, resume }, [me, ai, ai, ai], (e, d) => g === game ? onEvent(g, e, d) : new Promise(() => { }));
    clack(1200, .01); go('game'); g.play();
  }
  // CPU に人間らしい間を持たせる。考える → 牌を持ち上げる → 捨てる
  const rnd = (a, b) => a + Math.random() * (b - a), PACE = [1, 1, 1.35, .78]; // みさきは普通、げんぞうは長考ぎみ、ポン太は早打ち
  let lift = null, fresh = null, thinking = -1;
  const human = ai => ({
    async turn(g, s, o) {
      thinking = s; render(); const a = await ai.turn(g, s, o), p = g.P[s], cut = a.type === 'discard' && a.id === p.drawn, danger = g.P.some((q, i) => i !== s && q.riichi);
      let ms = cut ? rnd(420, 900) : rnd(750, 1600); // ツモ切りは早く、手から出すときは少し迷う
      if (p.river.length < 3) ms *= .8; if (danger) ms *= 1.3; if (!cut && Math.random() < .14) ms += rnd(800, 1900); if (a.riichi) ms += 700; if (a.type !== 'discard') ms += 500;
      await nap(g, Math.min(3800, ms * PACE[s])); thinking = -1;
      if (a.type === 'discard') { lift = { s, i: cut || p.drawn == null ? p.hand.length - 1 : Math.floor(Math.random() * (p.hand.length - 1)) }; render(); await nap(g, rnd(220, 380)); }
      return a;
    },
    async react(g, s, o) { const a = await ai.react(g, s, o); if (a.type !== 'pass') await nap(g, rnd(450, 1000) * PACE[s]); return a; },
  });
  function answer(a) { if (!ask) return; const r = ask.res; ask = null; picked = tip = null; riichiMode = false; render(); r(a); }
  async function onEvent(g, e, d) {
    if (e === 'deal') { LS.set('game', g.save()); open = {}; noCall = false; picked = null; render(); await nap(g, 700); }
    if (e === 'draw') { fresh = null; render(); await nap(g, d.seat ? 260 : 180); }
    if (e === 'auto') { if (d.seat) lift = { s: d.seat, i: g.P[d.seat].hand.length - 1 }; render(); await nap(g, d.seat ? rnd(450, 800) : 420); }
    if (e === 'discard') { lift = null; fresh = d.id; clack(d.riichi ? 1300 : 1900, d.riichi ? .5 : .28); render(); if (d.riichi) { chime([523, 784]); await shout(g, d.seat, 'リーチ'); } else await nap(g, rnd(320, 480)); }
    if (e === 'stick') render();
    if (e === 'call') { lift = null; clack(1000, .5, .08); render(); await shout(g, d.seat, d.name); }
    if (e === 'result') { if (d.over) LS.set('game', null); await result(g, d); }
    if (e === 'end') { await ending(g, d); }
  }
  async function shout(g, s, text) {
    shoutEl?.remove(); const b = document.createElement('div'); b.className = 'shout'; b.textContent = text;
    b.style.left = [50, 80, 50, 20][s] + '%'; b.style.top = [80, 56, 24, 56][s] + '%'; $('board').append(b); shoutEl = b; await nap(g, 750); b.remove();
  }
  // 対局中は横画面にする。向きを固定できない端末(iPhone など)では、縦のままなら画面のほうを回して描く
  let locked = false;
  function orient() {
    const b = document.body, { clientWidth: W, clientHeight: H } = document.documentElement, rot = view === 'game' && H > W && (matchMedia('(pointer:coarse)').matches || W < 600);
    b.classList.toggle('rot', rot); b.style.width = rot ? H + 'px' : ''; b.style.height = rot ? W + 'px' : ''; b.style.left = rot ? W + 'px' : '';
  }
  async function wideScreen() {
    if (locked || !matchMedia('(pointer:coarse)').matches || !screen.orientation?.lock || !document.documentElement.requestFullscreen || document.fullscreenElement) return;
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); locked = true; if (view !== 'game') { locked = false; return quiet(document.exitFullscreen()); } await screen.orientation.lock('landscape'); } catch { }
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) locked = false; });
  function layout() {
    const W = $('game').clientWidth || innerWidth, H = $('game').clientHeight || innerHeight, st = $('game').style;
    const tw = Math.min(76, (W - 28) / 14.9, H * .215 / 1.36 * 1.05), bw = Math.min((H - tw * 1.5 - 24) / 14.4, (W - 2 * Math.max(118, Math.min(230, W * .2))) / 19.2);
    st.setProperty('--tw', Math.floor(tw) + 'px'); st.setProperty('--bw', Math.max(8, bw).toFixed(2) + 'px');
  }
  addEventListener('resize', () => { orient(); if (view === 'game') layout(); if (view === 'work') drawStage(); });

  function meldHTML(m, s) {
    if (m.type === 'ankan') return `<div class="meld">${BK}${tile(m.tiles[1])}${tile(m.tiles.find(i => MJ.RED.has(i)) ?? m.tiles[2])}${BK}</div>`;
    const d = (m.from - s + 4) % 4, own = m.tiles.filter(i => i !== m.calledId).sort((a, b) => a - b).map(i => tile(i)), at = d === 3 ? 0 : d === 2 ? 1 : own.length;
    own.splice(at, 0, tile(m.calledId, 'side')); return `<div class="meld">${own.join('')}</div>`;
  }
  function render() {
    const g = game; if (!g || !g.P.length || view !== 'game') return;
    const selK = picked != null ? K(picked) : -1, B = $('board');
    if (!B.querySelector('.seat')) B.innerHTML = '<div class="mid"></div>' + [0, 1, 2, 3].map(s => `<div class="seat s${s}"><div class="river"></div><div class="plate"></div><div class="rs"></div><div class="strip"></div></div>`).join('');
    const wn = '東南西北';
    setHTML(B.querySelector('.mid'), `<div>${g.o.length === 1 ? '一局戦' : `${wn[g.round / 4 | 0]}${g.round % 4 + 1}局`}${g.honba ? `<br><small>${g.honba}本場</small>` : ''}<br><small>残り ${g.live.length}</small></div>`);
    g.P.forEach((p, s) => {
      const E = B.querySelector('.s' + s), riv = p.river.filter(t => !t.called), n = s % 2 ? 6 : 10, rows = s % 2 ? [[], [], []] : [[], []];
      let side = false; // リーチ宣言牌が鳴かれたら次の牌を横向きに
      p.river.forEach(t => { if (t.riichi) side = true; if (t.called) return; const last = g.last && g.last.id === t.id; rows[Math.min(rows.length - 1, riv.indexOf(t) / n | 0)].push(tile(t.id, (side ? 'side ' : '') + (last ? 'last ' : '') + (t.id === fresh ? 'drop ' : '') + (K(t.id) === selK ? 'same' : ''))); side = false; });
      setHTML(E.querySelector('.river'), rows.map(r => `<div>${r.join('')}</div>`).join(''));
      const pl = E.querySelector('.plate'); pl.className = 'plate' + (g.turn === s ? ' on' : '') + (thinking === s ? ' think' : '');
      setHTML(pl, `<b class="${g.dealer === s ? 'oya' : ''}">${wn[g.seatWind(s) - 27]}</b><span>${g.scores[s]}</span>`);
      const rs = E.querySelector('.rs'); rs.className = 'rs' + (p.riichi ? ' stick' : '');
      if (s) setHTML(E.querySelector('.strip'), (open[s] ? p.hand.map(i => tile(i)).join('') : p.hand.map((_, i) => `<i class="t bk${lift?.s === s && lift.i === i ? ' up' : ''}${p.drawn != null && i === p.hand.length - 1 ? ' new' : ''}"></i>`).join('')) + `<div class="melds">${p.melds.map(m => meldHTML(m, s)).join('')}</div>`);
      else setHTML($('melds'), p.melds.map(m => meldHTML(m, s)).join(''));
    });
    setHTML($('dora'), g.dora.map((i, n) => n < g.nDora ? tile(i) : BK).join(''));
    setHTML($('pot'), g.sticks ? `供託<br>${g.sticks * 1000}点` : `CPU<br>${['よわい', 'ふつう', 'つよい'][opts.level]}`);
    renderMine(g);
  }
  function renderMine(g) {
    const p = g.P[0], a = ask, turn = a?.type === 'turn' ? a.o : null;
    const can = i => !turn ? false : riichiMode ? turn.riichi.includes(i) : turn.discards.includes(i);
    const order = p.hand.filter(i => i !== p.drawn).sort((x, y) => x - y); if (p.drawn != null) order.push(p.drawn);
    setHTML($('hand'), order.map(i => `<button class="t ${cls(i)} ${i === picked ? 'up' : ''} ${i === p.drawn ? 'new' : ''} ${turn && !can(i) ? 'off' : ''} ${i === tip ? 'tip' : ''}" data-i="${i}" aria-label="${name(i)}"></button>`).join(''));
    // 待ち表示
    let w = [], pre = '待ち';
    if (picked != null && turn) { w = g.waitsOf(0, picked); pre = `${T.NAMES(K(picked))}切りの待ち`; } else if (p.hand.length % 3 === 1) w = g.waitsOf(0);
    let html = '';
    if (w.length) {
      const left = MJ.unseen(g, 0), fu = picked != null ? w.includes(K(picked)) || w.some(k => p.discards.has(k)) : g.furiten(0, w);
      html = `<span>${pre}</span>${w.map(kindTile).join('')}<span>残り${w.reduce((s, k) => s + left[k], 0)}枚${fu ? '・フリテン' : ''}</span>`;
    } else if (riichiMode) html = '<span>リーチで捨てる牌を選んでください</span>';
    else if (turn) html = picked != null ? '<span>もう一度タップで捨てます</span>' : '<span>あなたの番です</span>';
    setHTML($('info'), html);
    // ボタン
    const b = [], add = (act, label, c = '') => b.push(`<button data-act="${act}" class="${c}">${label}</button>`);
    if (turn) {
      if (turn.tsumo) add('tsumo', 'ツモ', 'hot');
      if (turn.riichi.length) add('riichi', riichiMode ? 'リーチをやめる' : 'リーチ', riichiMode ? '' : 'hot');
      turn.kan.forEach(k => add('kan:' + k, 'カン' + kindTile(k)));
      if (turn.kyuushu) add('kyuushu', '九種九牌で流す');
      if (p.riichi) add('cut', 'ツモ切り');
    } else if (a) {
      if (a.o.ron) add('ron', 'ロン', 'hot');
      a.o.pon?.forEach((u, n) => add('pon:' + n, 'ポン' + (a.o.pon.length > 1 ? u.map(i => tile(i)).join('') : '')));
      if (a.o.kan) add('minkan', 'カン');
      a.o.chi.forEach((u, n) => add('chi:' + n, 'チー' + (a.o.chi.length > 1 ? u.map(i => tile(i)).join('') : '')));
      add('pass', 'パス');
    }
    if (turn && !p.riichi && !riichiMode) add('tip', 'ヒント', 'sub');
    if (!a || turn) b.push(`<button data-act="nocall" class="sub" aria-pressed="${noCall}">鳴きなし</button>`);
    setHTML($('acts'), b.join(''));
  }
  $('hand').onclick = e => {
    const b = e.target.closest('[data-i]'); if (!b || !game) return; const i = +b.dataset.i, t = ask?.type === 'turn' ? ask.o : null;
    const ok = t && (riichiMode ? t.riichi : t.discards).includes(i);
    if (ok && (picked === i || opts.one)) return answer({ type: 'discard', id: i, riichi: riichiMode });
    picked = picked === i || (t && !ok) ? null : i; clack(2600, .06, .03); render();
  };
  $('acts').onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return; const [a, n] = b.dataset.act.split(':'), t = ask?.o;
    if (a === 'nocall') { noCall = !noCall; return render(); }
    if (!ask) return;
    if (a === 'riichi') { riichiMode = !riichiMode; picked = tip = null; if (riichiMode && new Set(t.riichi.map(K)).size === 1) picked = t.riichi[0]; return render(); }
    if (a === 'tip') { tip = MJ.pickDiscard(game, 0, t.discards, 2).id; return render(); }
    if (a === 'cut') return answer({ type: 'discard', id: t.drawn });
    if (a === 'kan') return answer({ type: 'kan', k: +n });
    if (a === 'minkan') return answer({ type: 'kan' });
    answer({ type: a, n: +n || 0 });
  };
  $('gMenu').onclick = () => sheet(`<h2>メニュー</h2>${seg('fast', '速さ', [[0, 'ふつう'], [1, 'はやい']], opts.fast)}${seg('one', '捨て方', [[0, '2回タップ'], [1, '1回タップ']], opts.one)}${seg('sound', '音', [[1, 'あり'], [0, 'なし']], opts.sound)}<button class="big" data-a="work">牌のデザインを変える</button><button class="big" data-a="help">役と操作のしかた</button><button class="big" data-a="home">ホームへ(対局は残ります)</button><button class="big hot" data-a="x">対局にもどる</button>`, a => { if (a === 'help') return showHelp(); closeSheet(); if (a === 'work' || a === 'home') go(a); });

  const scoreRows = (g, d) => `<div class="sc">${[0, 1, 2, 3].map(s => `<span>${'東南西北'[(s - d.dealer + 4) % 4]}</span><span>${NAME[s]}</span><span class="${d.delta[s] > 0 ? 'plus' : d.delta[s] < 0 ? 'minus' : ''}">${d.delta[s] ? (d.delta[s] > 0 ? '+' : '−') + Math.abs(d.delta[s]) : ''}</span><span>${g.scores[s]}</span>`).join('')}</div>`;
  const wait = (html, g) => new Promise(r => { const show = () => { if (g !== game) return; if (view !== 'game' || !$('veil').hidden) return setTimeout(show, 200); sheet(html, a => { closeSheet(); r(a); }); }; show(); });
  async function result(g, d) {
    if (d.type === 'win') {
      d.wins.forEach(w => open[w.seat] = 1); render(); chime([523, 659, 784, 1046]); await shout(g, d.wins[0].seat, d.wins[0].from === d.wins[0].seat ? 'ツモ' : 'ロン');
      for (const [n, w] of d.wins.entries()) {
        const r = w.r, ym = r.yaku[0][1] === '役満', T1 = w.hand.slice().sort((a, b) => a - b).map(i => tile(i)).join('') + '<span class="gap"></span>' + tile(w.id) + (w.melds.length ? '<span class="gap"></span>' + w.melds.map(m => meldHTML(m, w.seat)).join('<span class="gap"></span>') : '');
        const ind = a => a.slice(0, g.nDora).map(i => tile(i)).join('');
        const fin = n === d.wins.length - 1 && d.over && g.o.length === 1;
        const a = await wait(`<h2>${NAME[w.seat]}の${w.from === w.seat ? 'ツモ' : 'ロン'}</h2>${w.from !== w.seat ? `<p>${NAME[w.from]}が放銃</p>` : ''}<div class="tiles">${T1}</div><div class="yk">${r.yaku.map(y => `<span>${y[0]}</span><span>${y[1] === '役満' ? '役満' : y[1] + '翻'}</span>`).join('')}</div><p class="pts"><small>${ym ? r.limit : `${r.han}翻${r.han < 5 ? r.fu + '符' : ''} ${r.limit}`}</small>${w.text}</p><div class="tiles" style="--w:20px;align-items:center"><span>ドラ表示</span>${ind(g.dora)}${w.riichi ? `<span>裏</span>${ind(g.ura)}` : ''}</div>${n === d.wins.length - 1 ? scoreRows(g, d) : ''}${fin ? AGAIN : `<button class="big hot" data-a="x">${d.over && n === d.wins.length - 1 ? '結果を見る' : '次へ'}</button>`}`, g);
        if (fin) g.next = a; // 一局戦は順位の画面をはさまずに終わる
      }
    } else {
      if (d.type === 'draw') d.tenpai.forEach((t, s) => { if (t) open[s] = 1; }); render(); await nap(g, 700);
      await wait(`<h2>${d.name}</h2><p>${d.type === 'abort' ? `${NAME[d.seat]}が流しました。` : d.nagashi.length ? d.nagashi.map(s => NAME[s]).join('と') + 'が達成。' : 'テンパイ: ' + ([0, 1, 2, 3].filter(s => d.tenpai[s]).map(s => NAME[s]).join('、') || 'なし')}</p>${scoreRows(g, d)}<button class="big hot" data-a="x">${d.over ? '結果を見る' : '次へ'}</button>`, g);
    }
  }
  const AGAIN = '<div class="ends"><button class="big hot" data-a="again">もう一回打つ</button><button class="big" data-a="work">牌をつくり直す</button><button class="big" data-a="home">ホームへ</button></div>';
  async function ending(g, d) {
    if (g.next) { game = null; return g.next === 'again' ? startGame() : go(g.next); }
    const me = d.order.indexOf(0); if (!me) chime([523, 659, 784, 1046, 1318]);
    const a = await wait(`<h2>${['1位、おめでとう!', '2位でした', '3位でした', '4位でした'][me]}</h2><div class="tiles" style="--w:34px">${[4, 13, 22, 27, 31, 32, 33].map(kindTile).join('')}</div><div class="sc">${d.order.map((s, i) => `<span>${i + 1}位</span><span>${NAME[s]}</span><span></span><span>${g.scores[s]}</span>`).join('')}</div>${AGAIN}`, g);
    game = null; if (a === 'again') startGame(); else go(a);
  }

  // ---------- 起動 ----------
  applyDeck(); go('home');
  const fl = document.createElement('link'); fl.rel = 'stylesheet'; fl.href = T.fontURL;
  fl.onload = async () => { await Promise.allSettled([...T.FONTS.map(f => document.fonts.load(`${f[2]} 40px "${f[0]}"`, T.TEXT)), document.fonts.load('900 17px "Zen Kaku Gothic New"', '123456789ESWNPFC')]); T.fontMetric.clear(); applyDeck(); if (view === 'work') drawWork(); };
  document.head.append(fl); cloud();
  const hot = window.claude?.hot; hot?.snapshot?.(() => ({ view })); const boot = d => { if (d?.view === 'work' || d?.view === 'gallery') go(d.view); if (d?.view === 'game' && LS.get('game')) startGame(LS.get('game')); }; hot?.ready ? hot.ready(boot) : boot(hot?.data);
  if (location.hostname === 'localhost') window.__t = { get game() { return game; }, get ask() { return ask; }, answer, opts, get cfg() { return cfg; } };
}

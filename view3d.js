// 牌を3Dで鑑賞する部分。Three.js は鑑賞画面を開いたときにだけ読み込む。
const VIEW3D = (() => {
  const SRC = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/0.169.0/three.module.min.js', 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js'];
  const T = TILES, D = .8, SPLIT = -.1; // 厚みと、表と裏の境目
  // 質感ごとの見え方: [粗さ, 金属, つや塗り, そのほか]
  const LOOK = {
    gloss: [.3, 0, 1], matte: [.85, 0, 0], bone: [.5, 0, .35], porcelain: [.2, 0, 1], glass: [.06, 0, 1, { transmission: .5 }], metal: [.32, 1, 0],
    jelly: [.1, 0, 1, { transmission: .42, fat: 1 }], soda: [.05, 0, 1, { transmission: .5, fat: 1 }], gummy: [.55, 0, .2, { transmission: .25, fat: 1, grain: .5 }], choco: [.38, 0, .5], cookie: [.9, 0, 0, { grain: .5 }],
    yuzen: [.7, 0, 0, { sheen: .5 }], kinpaku: [.55, 0, .3], shu: [.18, 0, 1], nishiki: [.6, .15, 0, { sheen: 1, grain: .5 }], aizome: [.85, 0, 0, { sheen: .6, grain: .3 }], sumi: [.85, 0, 0], tatami: [.8, 0, 0, { grain: .7 }], washi: [.9, 0, 0, { grain: .4 }], crackle: [.25, 0, 1],
    lacquer: [.14, 0, 1], gold: [.24, 1, .3], raden: [.2, .2, 1, { iridescence: 1 }], noir: [.16, 0, 1], kintsugi: [.24, 0, 1], pearl: [.22, 0, 1, { iridescence: 1 }], marble: [.2, 0, 1], jade: [.16, 0, 1, { transmission: .3 }],
    ice: [.12, 0, 1, { transmission: .5 }], sky: [.4, 0, 1], aurora: [.12, .35, 1, { iridescence: 1 }], galaxy: [.18, 0, 1], lava: [.7, 0, .2, { grain: .6 }], stained: [.15, 0, 1], circuit: [.42, 0, .6], wood: [.5, 0, .4, { grain: .4 }], granite: [.35, 0, .7],
    denim: [.95, 0, 0, { sheen: .7, grain: .7 }], knit: [1, 0, 0, { sheen: 1, grain: 1 }], leather: [.55, 0, .25, { grain: .7 }],
  };
  let G, R, scene, cam, holder, mirror, floor, ringM, light, canvas, onPick, onFail, cfg, mode = 'one', cur = '4', alive = false, raf = 0, queue = [], trash = [], shared = {};
  let zoom = 1, vx = 0, vy = 0, px = 0, py = 0, idle = 0, goal = null, last = 0, ready = null, turn = 0, fine = 1, slow = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const keep = x => (trash.push(x), x);

  async function load() {
    for (const s of SRC) try { return await import(s); } catch { }
    throw new Error('3D library unavailable');
  }
  async function init(cv) {
    G = await load(); canvas = cv;
    R = new G.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    R.toneMapping = G.NeutralToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = G.PCFSoftShadowMap;
    scene = new G.Scene(); cam = new G.PerspectiveCamera(26, 1, .1, 80); holder = new G.Group(); mirror = new G.Group(); mirror.scale.y = -1; scene.add(holder, mirror);
    // 撮影スタジオのような照明を反射用に作る
    const st = new G.Scene(), box = (w, h, x, y, z, v, c = '#ffffff') => { const m = new G.Mesh(new G.PlaneGeometry(w, h), new G.MeshBasicMaterial({ color: new G.Color(c).multiplyScalar(v), side: G.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m); };
    st.add(new G.Mesh(new G.SphereGeometry(20, 24, 16), new G.MeshBasicMaterial({ color: '#4a4650', side: G.BackSide })));
    box(9, 5, 0, 9, 3, 6); box(2, 9, -8, 1, 4, 7); box(1.4, 8, 8, 2, 2, 8, '#ffe2b8'); box(7, 1.2, 1, 3, 10, 4); box(6, 4, 0, 2, -10, 3, '#cfe0ff'); box(10, 6, 0, -9, 2, .5);
    const pm = new G.PMREMGenerator(R); scene.environment = pm.fromScene(st, .02).texture; pm.dispose();
    light = new G.DirectionalLight('#fff4e2', 1.6); light.position.set(-2.4, 5, 4.2); light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.radius = 6; light.shadow.bias = -.0006; light.shadow.normalBias = .02;
    Object.assign(light.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 }); scene.add(light, new G.HemisphereLight('#ffffff', '#8a8078', .7));
    floor = new G.Mesh(new G.CylinderGeometry(1.3, 1.3, .1, 96), new G.MeshStandardMaterial({ color: '#0a090c', roughness: .2, metalness: 0, envMapIntensity: .22, transparent: true, opacity: .84 })); floor.position.y = -.9; floor.receiveShadow = true;
    ringM = new G.Mesh(new G.TorusGeometry(1.3, .018, 16, 128), new G.MeshStandardMaterial({ color: '#e6bd55', roughness: .22, metalness: 1 })); ringM.rotation.x = Math.PI / 2; ringM.position.y = -.85; floor.material.envMap = scene.environment;
    // 映り込みは台の上だけに出す(型抜き用の見えない円)
    const cut = new G.Mesh(new G.CircleGeometry(1.29, 96), new G.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: G.ReplaceStencilOp })); cut.rotation.x = -Math.PI / 2; cut.position.y = -.85; cut.renderOrder = -2; scene.add(cut); scene.add(floor, ringM);
    bind(); new ResizeObserver(size).observe(canvas.parentNode);
  }

  // ---------- 形 ----------
  // 角丸の輪郭を、縁のまるみに沿って重ねて立体にする
  function loft(front, r, b) {
    const seg = 12, bev = 7, base = [], hw = .5, hh = .68, pos = [], nor = [], uv = [], idx = [];
    for (let c = 0; c < 4; c++) for (let i = 0; i <= seg; i++) { const a = (c + i / seg) * Math.PI / 2, sx = c === 0 || c === 3 ? 1 : -1, sy = c < 2 ? 1 : -1; base.push([sx * (hw - r), sy * (hh - r), Math.cos(a), Math.sin(a)]); }
    const z1 = front ? D / 2 : -D / 2, s = front ? 1 : -1, rings = [];
    for (let i = 0; i <= bev; i++) { const a = i / bev * Math.PI / 2; rings.push([b * (1 - Math.sin(a)), z1 - s * b * (1 - Math.cos(a)), Math.sin(a), s * Math.cos(a)]); }
    rings.push([0, SPLIT, 1, 0]);
    const put = (x, y, z, nx, ny, nz) => { pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(front ? x + .5 : .5 - x, y / 1.36 + .5); }, n = base.length;
    for (const [ins, z, k, nz] of rings) for (const [cx, cy, nx, ny] of base) put(cx + nx * (r - ins), cy + ny * (r - ins), z, nx * k, ny * k, nz);
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, d = j * n + (i + 1) % n, e = a + n, f = d + n; front ? idx.push(a, e, d, d, e, f) : idx.push(a, d, e, d, f, e); }
    const m = pos.length / 3; put(0, 0, z1, 0, 0, s); for (const [cx, cy, nx, ny] of base) put(cx + nx * (r - b), cy + ny * (r - b), z1, 0, 0, s);
    for (let i = 0; i < n; i++) front ? idx.push(m, m + 1 + i, m + 1 + (i + 1) % n) : idx.push(m, m + 1 + (i + 1) % n, m + 1 + i);
    const g = keep(new G.BufferGeometry()); g.setAttribute('position', new G.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new G.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new G.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }

  // ---------- 表面 ----------
  const paint = (w, k, o) => { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * 1.36); T.draw(c, cfg, k, o); return c; };
  function tex(c, srgb) { const t = keep(new G.CanvasTexture(c)); if (srgb) t.colorSpace = G.SRGBColorSpace; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); return t; }
  // 1枚の画像に、透け具合(R)・粗さ(G)・金属らしさ(B)を入れる
  function surface(w, k, o, rough, metal) {
    const ink = paint(w, k, { ...o, mask: 'ink' }), foil = paint(w, k, { ...o, mask: 'foil' }), g = foil.getContext('2d'), d = g.getImageData(0, 0, foil.width, foil.height), q = ink.getContext('2d').getImageData(0, 0, ink.width, ink.height).data, p = d.data;
    for (let i = 0; i < p.length; i += 4) { const f = p[i] / 255; p[i] = 255 - q[i]; p[i + 1] = 255 * (rough + (.27 - rough) * f); p[i + 2] = 255 * (metal + (.86 - metal) * f * (metal < .86 ? 1 : 0)); }
    g.putImageData(d, 0, 0); return [ink, foil];
  }
  // 彫りの深さ: 絵柄の部分をへこませ、布や木は地の凹凸も足す
  function relief(ink, map, grain) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = ink.width; c.height = ink.height; g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    if (grain) { g.globalAlpha = grain; g.drawImage(map, 0, 0, c.width, c.height); }
    const s = document.createElement('canvas'), h = s.getContext('2d'); s.width = ink.width / 1.6 | 0; s.height = ink.height / 1.6 | 0; h.drawImage(ink, 0, 0, s.width, s.height); const d = h.getImageData(0, 0, s.width, s.height); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i] * .75; d.data[i] = d.data[i + 1] = d.data[i + 2] = 0; } h.putImageData(d, 0, 0);
    g.globalAlpha = 1; g.drawImage(s, 0, 0, c.width, c.height); return c;
  }
  function material(id, w, clear) {
    const back = id === 'back', k = back ? 0 : parseInt(id.replace('r', '')), o = { flat: 1, back, red: id[0] === 'r' };
    const [ro, me, coat, ex = {}] = back ? [.32, 0, 1] : LOOK[cfg.body.mat] || LOOK.gloss, map = paint(w, k, o), [ink, mr] = surface(w / 2 | 0, k, o, ro, me), mrT = tex(mr);
    const m = keep(new G.MeshPhysicalMaterial({ map: tex(map, 1), roughness: 1, metalness: 1, roughnessMap: mrT, metalnessMap: mrT, clearcoat: coat, clearcoatRoughness: .06, bumpMap: tex(relief(ink, map, ex.grain)), bumpScale: back ? .6 : 2.4, envMapIntensity: 1 }));
    if (ex.sheen) { m.sheen = ex.sheen; m.sheenRoughness = .5; m.sheenColor = new G.Color(T.mix(cfg.body.col, '#ffffff', .5)); }
    if (ex.iridescence) { m.iridescence = 1; m.iridescenceMap = mrT; m.iridescenceIOR = 1.6; m.iridescenceThicknessRange = [180, 520]; }
    if (ex.transmission) {
      if (clear) { m.transmission = ex.transmission; m.transmissionMap = mrT; m.thickness = .55; m.ior = 1.34; m.attenuationColor = new G.Color(cfg.body.col); m.attenuationDistance = 1.3; }
      m.emissive = new G.Color(cfg.body.col); m.emissiveMap = m.map; m.emissive.set('#ffffff'); m.emissiveIntensity = .3; // 光が中で回っているように少しだけ明るくする
    }
    return m;
  }
  function body(id, w, clear) {
    const g = new G.Group(); for (const [geo, mat] of [[shared.front, material(id, w, clear)], [shared.back, shared.backMat]]) { const m = new G.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; g.add(m); }
    g.userData.id = id; return g;
  }

  // ---------- 並べる ----------
  function clear() { holder.clear(); mirror.clear(); trash.forEach(x => x.dispose()); trash = []; queue = []; }
  const KINDS = [...Array(34).keys()].map(String);
  function build() {
    clear(); if (!cfg) return;
    const ex = (LOOK[cfg.body.mat] || [])[3] || {}, b = ex.fat ? .085 : .045, r = Math.max(b + .005, Math.min(.32, cfg.body.round / 100));
    shared.front = loft(true, r, b); shared.back = loft(false, r, ex.fat ? .07 : .045);
    const c = document.createElement('canvas'), g = c.getContext('2d'), t = T.mix(cfg.table, '#000000', .45); c.width = 64; c.height = 256; const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, T.mix(t, '#000000', .55)); q.addColorStop(.55, T.mix(t, '#ffffff', .08)); q.addColorStop(1, T.mix(t, '#000000', .75)); g.fillStyle = q; g.fillRect(0, 0, 64, 256); scene.background = tex(c, 1);
    const one = mode === 'one', big = Math.min(900, Math.max(560, Math.round(canvas.clientHeight * R.getPixelRatio() * .7)));
    shared.backMat = material('back', one ? big : 256, false); floor.visible = ringM.visible = one;
    if (one) { const m = body(cur, big, true); holder.add(m); const n = m.clone(); n.children.forEach(c => { c.material = keep(c.material.clone()); Object.assign(c.material, { transmission: 0, stencilWrite: true, stencilRef: 1, stencilFunc: G.EqualStencilFunc }); c.castShadow = c.receiveShadow = false; c.renderOrder = -1; }); mirror.add(n); }
    else {
      const far = n => Math.max((n * 1.14 + .3) / cam.aspect, (Math.ceil(34 / n) * 1.52 + .3) / (1 - 128 / Math.max(300, canvas.clientHeight))), cols = [5, 6, 7, 8, 9, 10, 12].reduce((a, b) => far(b) < far(a) ? b : a), rows = Math.ceil(34 / cols); // 画面にいちばん大きく収まる列数
      holder.userData.size = [cols * 1.14 + .3, rows * 1.52 + .3];
      queue = KINDS.map((id, i) => () => { const m = body(id, 288, false), y = i / cols | 0, inRow = y === rows - 1 ? 34 - cols * y : cols; m.position.set((i % cols - (inRow - 1) / 2) * 1.14, ((rows - 1) / 2 - y) * 1.52, 0); m.userData.born = performance.now(); holder.add(m); });
    }
    size(); wake();
  }
  function size() {
    if (!R) return; const w = canvas.parentNode.clientWidth, h = canvas.parentNode.clientHeight; if (!w || !h) return;
    R.setPixelRatio(Math.min(devicePixelRatio || 1, mode === 'one' ? 2.5 : 2) * fine); R.setSize(w, h, false); cam.aspect = w / h; place(); wake();
  }
  function place() {
    const k = 2 * Math.tan(13 * Math.PI / 180), [w, h] = mode === 'one' ? [1.8, 2.75] : (([a, b]) => [a, b / (1 - 128 / Math.max(300, canvas.clientHeight))])(holder.userData.size || [6, 11]), d = Math.max(w / (k * cam.aspect), h / k) * zoom + (mode === 'one' ? 0 : .5);
    cam.position.set(0, mode === 'one' ? d * .19 : 0, d * (mode === 'one' ? .98 : 1)); cam.lookAt(0, mode === 'one' ? -.17 : 0, 0); cam.updateProjectionMatrix();
  }

  // ---------- 動き ----------
  const front = () => new G.Quaternion().setFromEuler(mode === 'one' ? new G.Euler(-.06, -.42, 0) : new G.Euler(0, 0, 0));
  function spin(dx, dy) { const q = new G.Quaternion().setFromEuler(new G.Euler(dy, dx, 0, 'YXZ')); holder.quaternion.premultiply(q); }
  function frame(now) {
    raf = 0; if (!alive || document.hidden) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    // 動きが遅い端末では、解像度を少しずつ下げる
    if (!queue.length) { slow = dt > .036 ? slow + 1 : Math.max(0, slow - 1); if (slow > 40 && fine > .5) { fine *= .8; slow = 0; size(); } }
    for (let i = 0; i < 2 && queue.length; i++) queue.shift()();
    if (goal) { goal.t = Math.min(1, goal.t + dt / 1.5); const t = goal.t, e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; holder.quaternion.slerpQuaternions(goal.from, goal.to, e); if (t === 1) { goal = null; idle = 0; } }
    else { // 重い牌: 指の動き(px, py)を少し遅れて追いかけ、離すとゆっくり止まる
      if (!ptr.size) idle += dt; const auto = mode === 'one' && !ptr.size && idle > 2.2 && !calm.matches ? .2 * Math.min(1, (idle - 2.2) / 2) : 0, soft = 1 - Math.exp(-dt * 11), cap = v => Math.max(-2.6, Math.min(2.6, v));
      vx += (cap(px * 3.6) + auto - vx) * soft; vy += (cap(py * 3.6) - vy) * soft; spin(vx * dt, vy * dt); px -= (vx - auto) * dt; py -= vy * dt;
    }
    for (const m of holder.children) if (m.userData.born) { const t = Math.min(1, (now - m.userData.born) / 380); m.scale.setScalar(calm.matches ? 1 : 1 - (1 - t) ** 3 * .6); if (t === 1) m.userData.born = 0; }
    if (mode === 'one' && mirror.children[0]) { // 床への映り込み
      mirror.position.y = -1.7; mirror.children[0].quaternion.copy(holder.quaternion);
    }
    R.render(scene, cam); wake();
  }
  function wake() { if (alive && !raf) raf = requestAnimationFrame(frame); }
  const ptr = new Map();
  function bind() {
    let moved = 0, gap = 0;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; goal = null; px *= .3; py *= .3; idle = 0; gap = 0; });
    canvas.addEventListener('pointermove', e => {
      const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (ptr.size === 2) { const [a, b] = [...ptr.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) setZoom(zoom * gap / g); gap = g; return; }
      const k = Math.PI / Math.max(260, Math.min(canvas.clientWidth, 520)) * (mode === 'one' ? .8 : .55), cap = v => Math.max(-2.2, Math.min(2.2, v)); px = cap(px + dx * k); py = cap(py + dy * k); // ためすぎないので、強くはじいても回り続けない
    });
    const up = e => { if (!ptr.delete(e.pointerId)) return; gap = 0; if (e.type === 'pointerup' && moved < 8 && mode === 'all') { const r = canvas.getBoundingClientRect(), ray = new G.Raycaster(); ray.setFromCamera(new G.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); const h = ray.intersectObjects(holder.children, true)[0]; if (h) onPick(h.object.parent.userData.id); } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); setZoom(zoom * Math.exp(e.deltaY * .001)); }, { passive: false });
    canvas.addEventListener('keydown', e => { const m = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, -.2], ArrowDown: [0, .2] }[e.key]; if (m) { e.preventDefault(); goal = null; idle = 0; px += m[0] * 1.5; py += m[1] * 1.5; } });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); alive = false; onFail(); });
    document.addEventListener('visibilitychange', wake);
  }
  function setZoom(z) { zoom = Math.max(.42, Math.min(1.5, z)); place(); }

  return {
    // 初回だけ準備に時間がかかる。失敗したら例外を投げる
    async open(cv, conf, opt) { onPick = opt.pick; onFail = opt.fail; cfg = conf; mode = opt.mode; cur = opt.id; const my = ++turn; ready ||= init(cv).catch(e => { ready = null; R = null; throw e; }); await ready; if (my !== turn) return; alive = true; zoom = 1; size(); build(); holder.quaternion.copy(front()); vx = vy = px = py = 0; goal = null; },
    show(id) { cur = id; if (alive && mode === 'one') build(); },
    mode(m, id) { if (id) cur = id; mode = m; if (!alive) return; zoom = 1; size(); build(); holder.quaternion.copy(front()); goal = null; vx = vy = px = py = 0; },
    face(back) { if (!alive) return; const q = front(); if (back) q.premultiply(new G.Quaternion().setFromAxisAngle(new G.Vector3(0, 1, 0), Math.PI)); goal = { from: holder.quaternion.clone(), to: q, t: 0 }; vx = vy = px = py = 0; },
    close() { turn++; alive = false; if (raf) cancelAnimationFrame(raf); raf = 0; if (R) clear(); ptr.clear(); },
    get busy() { return queue.length; },
  };
})();

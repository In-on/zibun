// 牌を3Dで鑑賞する部分。Three.js は鑑賞画面を開いたときにだけ読み込む。
const VIEW3D = (() => {
  const SRC = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/0.169.0/three.module.min.js', 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js'];
  const T = TILES, D = .8, SPLIT = -.1, BASE = 1.06; // 厚みと、表と裏の境目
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
  let spot, rims = [], amb, drum, led, plate, beam, dust, lit = 0; // 展示台と照明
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
    Object.assign(light.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 14 }); amb = new G.HemisphereLight('#ffffff', '#8a8078', .7); scene.add(light, amb);
    floor = new G.Mesh(new G.CylinderGeometry(BASE, BASE, .1, 96), new G.MeshStandardMaterial({ color: '#0a090c', roughness: .2, metalness: 0, envMapIntensity: .12, transparent: true, opacity: .84 })); floor.position.y = -.9; floor.receiveShadow = true;
    ringM = new G.Mesh(new G.TorusGeometry(BASE, .016, 16, 128), new G.MeshStandardMaterial({ color: '#e6bd55', roughness: .22, metalness: 1 })); ringM.rotation.x = Math.PI / 2; ringM.position.y = -.85; floor.material.envMap = scene.environment;
    // 映り込みは台の上だけに出す(型抜き用の見えない円)
    const cut = new G.Mesh(new G.CircleGeometry(BASE - .01, 96), new G.MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: G.ReplaceStencilOp })); cut.rotation.x = -Math.PI / 2; cut.position.y = -.85; cut.renderOrder = -2; scene.add(cut); scene.add(floor, ringM); stage();
    bind(); new ResizeObserver(size).observe(canvas.parentNode);
  }

  // ---------- 展示台 ----------
  function stage() {
    const add = (l, x, y, z, ty) => { l.position.set(x, y, z); l.target.position.set(0, ty, 0); scene.add(l, l.target); return l; };
    // 天井からのスポットライトと、輪郭を光らせる後ろからの2灯
    spot = add(new G.SpotLight('#ffe9c8', 0, 14, .3, .75, 2), -1.5, 5.6, 4, -.2); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024); spot.shadow.radius = 7; spot.shadow.bias = -.0006; spot.shadow.normalBias = .02; spot.shadow.camera.near = 2; spot.shadow.camera.far = 12;
    rims = [add(new G.SpotLight('#a9c8ff', 0, 12, .4, .8, 2), -3.4, 2.2, -3, 0), add(new G.SpotLight('#ffb765', 0, 12, .4, .8, 2), 3.4, 1.8, -2.8, 0)];
    // 台の胴。上の縁に仕込んだ照明が、下へ向かって薄れる
    const c = document.createElement('canvas'), g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 128); c.width = 4; c.height = 128; q.addColorStop(0, '#ffcf8a'); q.addColorStop(.12, '#a86f33'); q.addColorStop(.4, '#2c1a0b'); q.addColorStop(.8, '#000000'); g.fillStyle = q; g.fillRect(0, 0, 4, 128); const glow = new G.CanvasTexture(c); glow.colorSpace = G.SRGBColorSpace;
    drum = new G.Mesh(new G.CylinderGeometry(BASE - .08, BASE - .08, 1.3, 96, 1, true), new G.MeshStandardMaterial({ color: '#15131a', roughness: .6, emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 0, envMapIntensity: .3 })); drum.position.y = -1.6;
    led = new G.Mesh(new G.TorusGeometry(BASE - .05, .012, 10, 128), new G.MeshBasicMaterial({ color: '#ffe2ae' })); led.rotation.x = Math.PI / 2; led.position.y = -.962;
    plate = new G.Mesh(new G.CylinderGeometry(BASE - .06, BASE - .06, .24, 40, 1, true, -.42, .84), new G.MeshStandardMaterial({ roughness: .4, metalness: .5, emissive: '#ffffff', emissiveIntensity: 0 })); plate.position.y = -1.16;
    // 光の筋(奥の面だけを描くので、牌の絵柄にはかぶらない)
    beam = new G.Mesh(new G.CylinderGeometry(.22, 1.25, 4.4, 64, 1, true), new G.ShaderMaterial({ transparent: true, depthWrite: false, side: G.BackSide, blending: G.AdditiveBlending, uniforms: { k: { value: 0 } },
      vertexShader: 'varying vec3 n,v;varying float h;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);h=uv.y;gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform float k;varying vec3 n,v;varying float h;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(vec3(1.,.86,.64)*k*e*smoothstep(0.,.35,h)*(.25+.75*h),1.);}' })); beam.position.y = 1.35;
    // 光の中に浮かぶ細かなほこり
    const d = document.createElement('canvas'), x = d.getContext('2d'), o = x.createRadialGradient(16, 16, 0, 16, 16, 16); d.width = d.height = 32; o.addColorStop(0, '#ffffff'); o.addColorStop(1, '#ffffff00'); x.fillStyle = o; x.fillRect(0, 0, 32, 32);
    const p = []; for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, b = .75 + Math.random() * .45; p.push(Math.cos(a) * b, Math.random() * 2.6 - .8, Math.sin(a) * b); }
    const pg = new G.BufferGeometry(); pg.setAttribute('position', new G.Float32BufferAttribute(p, 3)); dust = new G.Points(pg, new G.PointsMaterial({ map: new G.CanvasTexture(d), size: .026, color: '#ffe6bd', transparent: true, opacity: 0, depthWrite: false, blending: G.AdditiveBlending }));
    scene.add(drum, led, plate, beam, dust);
  }
  // 明かりの強さ。鑑賞を始めるとき、ゆっくり点灯する
  function glowTo(v) {
    lit = v; const one = mode === 'one', e = one ? v * v * (3 - 2 * v) : 1;
    spot.intensity = 118 * e; rims[0].intensity = 95 * e; rims[1].intensity = 80 * e; drum.material.emissiveIntensity = .42 * e; plate.material.emissiveIntensity = .55 * e; led.material.color.set('#ffe2ae').multiplyScalar(.15 + 1.6 * e); beam.material.uniforms.k.value = .62 * e; dust.material.opacity = .55 * e;
    amb.intensity = one ? .15 + .2 * e : .7; scene.environmentIntensity = one ? .3 + .42 * e : 1; scene.backgroundIntensity = .25 + .75 * e;
  }
  // 台の正面につける真ちゅうの銘板
  function nameplate() {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 256; const q = g.createLinearGradient(0, 0, 1024, 256); [['0', '#b98a3c'], ['.35', '#f0d38c'], ['.6', '#cfa251'], ['1', '#a87a30']].forEach(([o, k]) => q.addColorStop(+o, k)); g.fillStyle = q; g.fillRect(0, 0, 1024, 256);
    g.strokeStyle = '#4a3210'; g.lineWidth = 5; g.strokeRect(18, 18, 988, 220); g.fillStyle = '#4a3210'; for (const x of [46, 978]) { g.beginPath(); g.arc(x, 128, 9, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1a05'; const [a, b] = [(cur[0] === 'r' ? '赤' : '') + T.NAMES(parseInt(cur.replace('r', ''))), cfg.name || '']; g.font = '900 112px serif'; g.fillText(a, 512, b ? 98 : 132, 860); if (b) { g.font = '700 58px serif'; g.fillText(b, 512, 188, 860); }
    plate.material.map = plate.material.emissiveMap = tex(c, 1); plate.material.needsUpdate = true;
  }
  // 背景: 1枚のときは壁に落ちる丸い光、全部のときは壁を上から照らす3つの光
  function wall(one) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), t = cfg.table; c.width = c.height = 512; g.fillStyle = T.mix(t, '#000000', one ? .86 : .74); g.fillRect(0, 0, 512, 512);
    const pool = (x, y, r, k, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, k + a); q.addColorStop(.5, k + '38'); q.addColorStop(1, k + '00'); g.fillStyle = q; g.fillRect(0, 0, 512, 512); }, warm = T.mix(t, '#ffd9a0', .45);
    if (one) pool(256, 215, 300, warm, 'a0'); else for (const x of [86, 256, 426]) pool(x, 0, 330, warm, '90');
    return tex(c, 1);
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
    const one = mode === 'one', big = Math.min(900, Math.max(560, Math.round(canvas.clientHeight * R.getPixelRatio() * .7)));
    shared.backMat = material('back', one ? big : 256, false); for (const x of [floor, ringM, drum, led, plate, beam, dust, spot, ...rims]) x.visible = one; light.visible = !one;
    scene.background = wall(one); if (one) nameplate(); glowTo(lit);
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
    const k = 2 * Math.tan(13 * Math.PI / 180), [w, h] = mode === 'one' ? [2.05, 3.1] : (([a, b]) => [a, b / (1 - 128 / Math.max(300, canvas.clientHeight))])(holder.userData.size || [6, 11]), d = Math.max(w / (k * cam.aspect), h / k) * zoom + (mode === 'one' ? 0 : .5);
    cam.position.set(0, mode === 'one' ? d * .19 : 0, d * (mode === 'one' ? .98 : 1)); cam.lookAt(0, mode === 'one' ? -.3 : 0, 0); cam.updateProjectionMatrix();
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
      if (!ptr.size) idle += dt; const auto = mode === 'one' && !ptr.size && idle > 2.2 && !calm.matches ? .2 * Math.min(1, (idle - 2.2) / 2) : 0, soft = 1 - Math.exp(-dt * 12), cap = v => Math.max(-5.5, Math.min(5.5, v));
      vx += (cap(px * 4.4) + auto - vx) * soft; vy += (cap(py * 4.4) - vy) * soft; spin(vx * dt, vy * dt); px -= (vx - auto) * dt; py -= vy * dt;
    }
    if (lit < 1) glowTo(calm.matches ? 1 : Math.min(1, lit + dt / 1.8));
    if (dust.visible && !calm.matches) dust.rotation.y = now * .00004, dust.position.y = Math.sin(now * .0003) * .08;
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
      const k = Math.PI / Math.max(260, Math.min(canvas.clientWidth, 520)) * (mode === 'one' ? 1.05 : .72), cap = v => Math.max(-4, Math.min(4, v)); px = cap(px + dx * k); py = cap(py + dy * k); // ためすぎないので、強くはじいても回り続けない
    });
    const up = e => { if (!ptr.delete(e.pointerId)) return; gap = 0; if (!ptr.size && moved > 8) { px += vx * .17; py += vy * .17; } if (e.type === 'pointerup' && moved < 8 && mode === 'all') { const r = canvas.getBoundingClientRect(), ray = new G.Raycaster(); ray.setFromCamera(new G.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); const h = ray.intersectObjects(holder.children, true)[0]; if (h) onPick(h.object.parent.userData.id); } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); setZoom(zoom * Math.exp(e.deltaY * .001)); }, { passive: false });
    canvas.addEventListener('keydown', e => { const m = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, -.2], ArrowDown: [0, .2] }[e.key]; if (m) { e.preventDefault(); goal = null; idle = 0; px += m[0] * 1.5; py += m[1] * 1.5; } });
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); alive = false; onFail(); });
    document.addEventListener('visibilitychange', wake);
  }
  function setZoom(z) { zoom = Math.max(.42, Math.min(1.5, z)); place(); }

  return {
    // 初回だけ準備に時間がかかる。失敗したら例外を投げる
    async open(cv, conf, opt) { onPick = opt.pick; onFail = opt.fail; cfg = conf; mode = opt.mode; cur = opt.id; const my = ++turn; ready ||= init(cv).catch(e => { ready = null; R = null; throw e; }); await ready; if (my !== turn) return; alive = true; zoom = 1; lit = 0; size(); build(); holder.quaternion.copy(front()); vx = vy = px = py = 0; goal = null; },
    show(id) { cur = id; if (alive && mode === 'one') build(); },
    mode(m, id) { if (id) cur = id; mode = m; if (!alive) return; zoom = 1; lit = 0; size(); build(); holder.quaternion.copy(front()); goal = null; vx = vy = px = py = 0; },
    face(back) { if (!alive) return; const q = front(); if (back) q.premultiply(new G.Quaternion().setFromAxisAngle(new G.Vector3(0, 1, 0), Math.PI)); goal = { from: holder.quaternion.clone(), to: q, t: 0 }; vx = vy = px = py = 0; },
    close() { turn++; alive = false; if (raf) cancelAnimationFrame(raf); raf = 0; if (R) clear(); ptr.clear(); },
    get busy() { return queue.length; },
  };
})();

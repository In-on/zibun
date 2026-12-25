// ホームの和風の飾り。題字、桜、雲、金の流れをSVGで描く。
const DECOR = (() => {
  const rnd = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(77);
  const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="gT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".38" stop-color="#f3cd76"/><stop offset=".62" stop-color="#d79b3a"/><stop offset="1" stop-color="#f7d98d"/></linearGradient>
    <linearGradient id="gC" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc98"/><stop offset=".5" stop-color="#d3a14a"/><stop offset="1" stop-color="#9c6a26"/></linearGradient>
    <linearGradient id="gS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e2a94a" stop-opacity="0"/><stop offset=".45" stop-color="#f1c469"/><stop offset=".62" stop-color="#fff2c6"/><stop offset="1" stop-color="#c98a34" stop-opacity=".25"/></linearGradient>
    <radialGradient id="gP" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="40"><stop offset="0" stop-color="#d9476a"/><stop offset=".35" stop-color="#f48fa4"/><stop offset="1" stop-color="#ffd3d8"/></radialGradient>
    <radialGradient id="gF"><stop offset="0" stop-color="#fffbe6"/><stop offset=".25" stop-color="#ffdf8f" stop-opacity=".8"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
    <path id="petal" d="M0 0C-15-9-17-30-5-39L0-33 5-39C17-30 15-9 0 0Z" fill="url(#gP)" stroke="#fff" stroke-opacity=".35" stroke-width=".8"/>
    <g id="sakura">${[0, 72, 144, 216, 288].map(a => `<use href="#petal" transform="rotate(${a})"/>`).join('')}${[...Array(10)].map((_, i) => `<g transform="rotate(${i * 36 + 10})"><path d="M0 0V-${i % 2 ? 13 : 17}" stroke="#c22f50" stroke-width="1"/><circle cy="-${i % 2 ? 13 : 17}" r="1.7" fill="#ffd97a"/></g>`).join('')}<circle r="3" fill="#ffe9a8"/></g>
    <g id="spark"><circle r="26" fill="url(#gF)"/><path d="M-46 0Q0-1.6 46 0 0 1.6-46 0ZM0-30Q1.4 0 0 30-1.4 0 0-30Z" fill="#fff6d2"/></g></defs></svg>`;
  const svg = (c, w, h, s) => `<svg class="${c}" viewBox="0 0 ${w} ${h}" fill="none">${s}</svg>`;
  // 横に長い丸棒を重ねた雲。輪郭が一つながりに見えるよう、線を先に引いてから塗る
  const cloud = (bars, x, y, k = 1) => { const r = a => bars.map(([l, t, w]) => `<rect x="${l}" y="${t}" width="${w}" height="20" rx="10" ${a}/>`).join(''); return `<g transform="translate(${x} ${y}) scale(${k})">${r('fill="#0006" stroke="#0004" stroke-width="5" transform="translate(0 5)"')}${r('stroke="#ffeab2" stroke-width="3"')}${r('fill="url(#gC)"')}</g>`; };
  const flow = (n, f) => [...Array(n)].map((_, i) => `<path d="${f(i / (n - 1))}" stroke="url(#gS)" stroke-width="${(.5 + rnd() * (i % 4 ? 1.1 : 3)).toFixed(2)}" opacity="${(.35 + rnd() * .6).toFixed(2)}"/>`).join('');

  const art = document.createElement('div'); art.id = 'art'; art.setAttribute('aria-hidden', 'true');
  document.body.insertAdjacentHTML('afterbegin', defs); art.innerHTML = '<div class="wave"></div>'
    + svg('a-top', 400, 150, flow(9, t => `M60 ${60 + t * 34}C150 ${70 - t * 30} 230 ${-14 + t * 26} 410 ${-20 + t * 60}`) + '<use href="#spark" transform="translate(132 48) scale(.7)"/>')
    + svg('a-cl', 150, 130, cloud([[-30, 10, 92], [-30, 28, 150], [-30, 46, 110], [-30, 64, 74]], 0, 10, .8))
    + svg('a-cr', 150, 130, cloud([[70, 8, 120], [36, 26, 150], [0, 44, 160], [58, 62, 120]], 12, 14, .8))
    + svg('a-br', 260, 260, flow(16, t => `M-10 ${250 - t * 26}C90 ${255 - t * 60} 150 ${190 - t * 60} 280 ${40 + t * 70}`) + cloud([[120, 0, 90], [80, 18, 160], [110, 36, 130]], 60, 150, .9) + cloud([[60, 0, 120], [20, 18, 200]], 80, 214, .9) + '<use href="#spark" transform="translate(196 104) scale(.8)"/>')
    + svg('a-bl', 130, 90, cloud([[-30, 6, 70], [-30, 24, 112], [-30, 42, 84]], 0, 10, .85))
    + svg('a-f1', 100, 100, '<use href="#sakura" transform="translate(50 52) rotate(14) scale(1.2)"/>') + svg('a-f2', 130, 130, '<use href="#sakura" transform="translate(84 44) rotate(-20) scale(1.05)"/><use href="#sakura" transform="translate(42 82) rotate(24) scale(.85)"/>') + svg('a-f3', 100, 100, '<use href="#sakura" transform="translate(50 52) rotate(-8) scale(1.2)"/>')
    + [...Array(9)].map((_, i) => `<svg class="fall" viewBox="-20 -42 40 44" style="left:${(rnd() * 96).toFixed()}%;width:${(12 + rnd() * 10).toFixed()}px;--t:${(13 + rnd() * 10).toFixed(1)}s;--o:-${(rnd() * 22).toFixed(1)}s;--r:${(rnd() * 360).toFixed()}deg;--p:${(6 + i * 11)}vh"><use href="#petal"/></svg>`).join('');
  document.getElementById('home').prepend(art);

  // 題字。かすれた筆の輪は、細い弧を何本も重ねて描く
  const arcs = [...Array(34)].map((_, i) => { const r = 40 + i * .62 + rnd() * .5, a = -.95 - rnd() * .45, b = -5.1 + rnd() * .7 + Math.abs(i - 17) * .02, p = t => `${(66 + r * Math.cos(t)).toFixed(1)} ${(72 + r * Math.sin(t) * .98).toFixed(1)}`; return `<path d="M${p(a)}A${r} ${r * .98} 0 1 0 ${p(b)}" stroke="${['#f6d88f', '#d9a24a', '#a96f28', '#ffeebb'][i % 4]}" stroke-width="${(.5 + rnd() * .75).toFixed(2)}" opacity="${(.45 + rnd() * .55).toFixed(2)}"/>`; }).join('');
  let x = 50; const glyph = [['カ', 80, 99], ['ス', 66, 95], ['タ', 68, 94], ['ム', 64, 93], ['麻', 74, 92], ['雀', 74, 91]].map(([c, s, y]) => { const e = `<text x="${x}" y="${y}" font-size="${s}">${c}</text>`; x += s * .825; return e; }).join('');
  document.querySelector('.title h1').innerHTML = `<span class="sr">カスタム麻雀</span><svg viewBox="0 0 420 126" fill="none" aria-hidden="true">${arcs}<g class="logo" transform="rotate(-2 210 70) translate(13 6) scale(.95) skewX(-6)"><g fill="#2a0508" stroke="#2a0508" stroke-width="8" opacity=".75" transform="translate(1 5)">${glyph}</g><g fill="#8b5417" stroke="#8b5417" stroke-width="3.6" transform="translate(.6 1.8)">${glyph}</g><g fill="url(#gT)" stroke="url(#gT)" stroke-width="1.3">${glyph}</g></g><use href="#spark" transform="translate(150 14) scale(.45)"/></svg>`;
  return { svg, cloud, flow };
})();

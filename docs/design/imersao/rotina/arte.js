/* O desenho: chão, paredes, móveis, portas, gente e luz. Tudo por código, medido em casas. */
(function () {
  'use strict';
  const { L, A, PAREDE } = window.Forte;
  const C = window.Contas;
  const TAU = Math.PI * 2;
  const CREME = '#ddd5c2', LATAO = '#f3ba66', BRASA = '#e2645a';

  const nova = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function sorteio(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function tom(hex, d) { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v + d))); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
  const caixa = (g, x, y, l, a, r) => { g.beginPath(); g.roundRect(x, y, l, a, r); };
  const bola = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };

  // ------------------------------------------------------------------ chão
  const PISOS = {
    pedra(g, r, rnd) {
      g.fillStyle = '#4a4c4d'; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
      for (let y = r[1]; y < r[3]; y++) for (let x = r[0]; x < r[2]; x++) { const c = rnd(); g.fillStyle = tom('#5b5d5c', (rnd() - 0.5) * 15); if (c < 0.3) { caixa(g, x + 0.03, y + 0.03, 0.94, 0.45, 0.06); g.fill(); g.fillStyle = tom('#5b5d5c', (rnd() - 0.5) * 15); caixa(g, x + 0.03, y + 0.52, 0.94, 0.45, 0.06); g.fill(); } else { caixa(g, x + 0.03, y + 0.03, 0.94, 0.94, 0.08); g.fill(); } }
    },
    pedra2(g, r, rnd) {
      g.fillStyle = '#3c3a3b'; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
      for (let y = r[1]; y < r[3]; y += 0.5) for (let x = r[0] - ((y * 2) % 2) * 0.5; x < r[2]; x++) { const x0 = Math.max(r[0], x), x1 = Math.min(r[2], x + 1); g.fillStyle = tom('#6b665f', (rnd() - 0.5) * 16); caixa(g, x0 + 0.02, y + 0.02, x1 - x0 - 0.04, 0.46, 0.05); g.fill(); }
    },
    tabua(g, r, rnd, cor) {
      g.fillStyle = '#4c3726'; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
      for (let y = r[1]; y < r[3] - 0.01; y += 1 / 3) { let x = r[0] - rnd() * 1.6; while (x < r[2]) { const l = 1.6 + rnd() * 1.4, x0 = Math.max(r[0], x), x1 = Math.min(r[2], x + l); g.fillStyle = tom(cor || '#7d5d3f', (rnd() - 0.5) * 17); if (x1 > x0) g.fillRect(x0 + 0.015, y + 0.015, x1 - x0 - 0.03, 1 / 3 - 0.03); x += l; } }
    },
    tabua2: (g, r, rnd) => PISOS.tabua(g, r, rnd, '#6d5440'),
    terra(g, r, rnd) { g.fillStyle = '#4b3f34'; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); for (let i = 0; i < 80; i++) { g.fillStyle = tom('#4b3f34', (rnd() - 0.5) * 24); g.beginPath(); g.ellipse(r[0] + rnd() * (r[2] - r[0]), r[1] + rnd() * (r[3] - r[1]), 0.08 + rnd() * 0.2, 0.05 + rnd() * 0.1, rnd() * 3, 0, TAU); g.fill(); } },
    grama(g, r, rnd) {
      g.fillStyle = '#39452f'; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
      for (let i = 0; i < 420; i++) { g.fillStyle = tom('#39452f', (rnd() - 0.45) * 22); g.beginPath(); g.ellipse(r[0] + rnd() * (r[2] - r[0]), r[1] + rnd() * (r[3] - r[1]), 0.12 + rnd() * 0.3, 0.06 + rnd() * 0.14, rnd() * 3, 0, TAU); g.fill(); }
      g.fillStyle = '#6d5e49'; g.fillRect(r[0], r[1] + 0.85, r[2] - r[0], 1.35); g.fillRect(13, r[1], 3, 1.2);
      for (let i = 0; i < 150; i++) { g.fillStyle = tom('#6d5e49', (rnd() - 0.5) * 20); g.beginPath(); g.ellipse(r[0] + rnd() * (r[2] - r[0]), r[1] + 0.95 + rnd() * 1.15, 0.06 + rnd() * 0.2, 0.04 + rnd() * 0.08, rnd() * 3, 0, TAU); g.fill(); }
    },
    funda(g, r, rnd) {
      PISOS.pedra2(g, r, rnd); g.fillStyle = 'rgba(26,40,48,.45)'; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]);
      const q = [11, 38, 18, 43]; g.fillStyle = '#20282c'; g.fillRect(q[0] - 0.14, q[1] - 0.14, 7.28, 5.28); g.fillStyle = '#2c5a69'; g.fillRect(q[0], q[1], 7, 5); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(q[0], q[1], 7, 0.24);
      g.strokeStyle = 'rgba(180,222,236,.25)'; g.lineWidth = 0.05; for (let i = 0; i < 26; i++) { const x = q[0] + 0.4 + rnd() * 6.2, y = q[1] + 0.5 + rnd() * 4.2; g.beginPath(); g.moveTo(x - 0.25, y); g.quadraticCurveTo(x, y - 0.12, x + 0.25, y); g.stroke(); }
    },
  };

  // ------------------------------------------------------------------ móveis
  function peca(g, x, y, l, a, r, cor, semSombra) {
    g.save();
    if (!semSombra) { const e = g.getTransform().a; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = e * 0.16; g.shadowOffsetY = e * 0.07; }
    g.fillStyle = cor; caixa(g, x, y, l, a, r); g.fill(); g.restore();
    g.strokeStyle = 'rgba(20,14,8,.72)'; g.lineWidth = 0.05; caixa(g, x, y, l, a, r); g.stroke();
  }
  const risco = (g, x0, y0, x1, y1, cor, w) => { g.strokeStyle = cor; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const cama = (cor) => (g, o) => { peca(g, o.x + 0.08, o.y + 0.06, 0.84, 1.88, 0.1, '#5b4430'); caixa(g, o.x + 0.14, o.y + 0.12, 0.72, 1.76, 0.07); g.fillStyle = '#cfc6b2'; g.fill(); caixa(g, o.x + 0.14, o.y + 0.66, 0.72, 1.22, 0.07); g.fillStyle = cor; g.fill(); caixa(g, o.x + 0.24, o.y + 0.17, 0.52, 0.34, 0.1); g.fillStyle = '#efe9da'; g.fill(); risco(g, o.x + 0.14, o.y + 0.8, o.x + 0.86, o.y + 0.8, 'rgba(255,255,255,.2)', 0.05); };
  const MOVEIS = {
    catre: cama('#6a7180'), cama: cama('#8a4f4a'),
    armario(g, o) { peca(g, o.x + 0.06, o.y + 0.08, 0.88, 0.84, 0.06, '#5d432d'); risco(g, o.x + 0.5, o.y + 0.12, o.x + 0.5, o.y + 0.88, '#33231a', 0.05); g.fillStyle = '#d7a950'; bola(g, o.x + 0.4, o.y + 0.55, 0.045); g.fill(); bola(g, o.x + 0.6, o.y + 0.55, 0.045); g.fill(); },
    estante(g, o) { peca(g, o.x + 0.04, o.y + 0.08, o.w - 0.08, 0.7, 0.04, '#573d29'); const r = sorteio(o.x * 7 + 3), c = ['#8a4a44', '#4b6a80', '#7c7440', '#5a7a5c', '#80608a']; for (let x = o.x + 0.14; x < o.x + o.w - 0.2; x += 0.13) { g.fillStyle = c[Math.floor(r() * 5)]; g.fillRect(x, o.y + 0.17 + r() * 0.08, 0.1, 0.44); } },
    mesa(g, o) { peca(g, o.x + 0.06, o.y + 0.06, o.w - 0.12, o.h - 0.12, 0.08, '#7a5836'); risco(g, o.x + 0.16, o.y + o.h / 2, o.x + o.w - 0.16, o.y + o.h / 2, 'rgba(40,26,14,.35)', 0.04); if (o.id === 'mesa-mapa') { g.save(); g.translate(o.x + o.w / 2, o.y + o.h / 2); g.rotate(-0.07); g.fillStyle = '#d8caa3'; g.fillRect(-1, -0.6, 2, 1.2); g.strokeStyle = '#8a6b43'; g.lineWidth = 0.05; g.strokeRect(-0.6, -0.35, 0.7, 0.5); g.beginPath(); g.moveTo(-0.9, 0.4); g.quadraticCurveTo(0.1, 0.1, 0.8, 0.45); g.stroke(); g.restore(); } else { g.fillStyle = '#d9d0ba'; bola(g, o.x + 0.55, o.y + 0.5, 0.16); g.fill(); bola(g, o.x + o.w - 0.55, o.y + 0.5, 0.16); g.fill(); g.fillStyle = '#9b6a3a'; bola(g, o.x + 0.55, o.y + 0.5, 0.08); g.fill(); } },
    bau(g, o) { peca(g, o.x + 0.1, o.y + 0.18, 0.8, 0.62, 0.08, '#744f2c'); risco(g, o.x + 0.1, o.y + 0.44, o.x + 0.9, o.y + 0.44, '#c99c48', 0.07); g.fillStyle = '#f0c869'; g.fillRect(o.x + 0.43, o.y + 0.37, 0.14, 0.17); },
    fornalha(g, o) { peca(g, o.x + 0.04, o.y + 0.04, o.w - 0.08, 0.9, 0.08, '#57504d'); caixa(g, o.x + 0.35, o.y + 0.3, o.w - 0.7, 0.5, 0.08); g.fillStyle = '#1c1310'; g.fill(); const q = g.createRadialGradient(o.x + o.w / 2, o.y + 0.62, 0, o.x + o.w / 2, o.y + 0.62, 0.7); q.addColorStop(0, '#ffd27a'); q.addColorStop(0.35, '#ee7b32'); q.addColorStop(1, 'rgba(180,50,20,0)'); g.fillStyle = q; caixa(g, o.x + 0.35, o.y + 0.3, o.w - 0.7, 0.5, 0.08); g.fill(); },
    bigorna(g, o) { peca(g, o.x + 0.24, o.y + 0.34, 0.52, 0.5, 0.06, '#6b4c30'); g.fillStyle = '#39404a'; g.beginPath(); g.moveTo(o.x + 0.02, o.y + 0.44); g.lineTo(o.x + 0.3, o.y + 0.3); g.lineTo(o.x + 0.92, o.y + 0.3); g.lineTo(o.x + 0.92, o.y + 0.62); g.lineTo(o.x + 0.3, o.y + 0.62); g.closePath(); g.fill(); risco(g, o.x + 0.3, o.y + 0.36, o.x + 0.9, o.y + 0.36, '#7d8794', 0.06); },
    bancada(g, o) { peca(g, o.x + 0.06, o.y + 0.06, o.w - 0.12, o.h - 0.12, 0.06, '#8a6742'); g.save(); g.translate(o.x + o.w / 2, o.y + o.h / 2); g.rotate(o.h > o.w ? 1.35 : 0.2); g.fillStyle = '#bfc4c8'; g.fillRect(-0.4, -0.08, 0.5, 0.13); g.fillStyle = '#5a3b22'; g.fillRect(0.1, -0.06, 0.3, 0.09); g.restore(); },
    caixote(g, o) { peca(g, o.x + 0.08, o.y + 0.08, 0.84, 0.84, 0.04, '#8d6a42'); risco(g, o.x + 0.14, o.y + 0.14, o.x + 0.86, o.y + 0.86, '#5c4127', 0.07); risco(g, o.x + 0.86, o.y + 0.14, o.x + 0.14, o.y + 0.86, '#5c4127', 0.07); },
    barril(g, o) { g.save(); const e = g.getTransform().a; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = e * 0.16; g.shadowOffsetY = e * 0.07; g.fillStyle = '#775230'; const r = o.id === 'barrilao' ? 0.48 : 0.4; bola(g, o.x + 0.5, o.y + 0.5, r); g.fill(); g.restore(); g.strokeStyle = '#33261a'; g.lineWidth = 0.06; bola(g, o.x + 0.5, o.y + 0.5, r); g.stroke(); g.strokeStyle = '#a7783f'; g.lineWidth = 0.05; bola(g, o.x + 0.5, o.y + 0.5, r - 0.13); g.stroke(); },
    escada(g, o) { g.fillStyle = '#1a130d'; g.fillRect(o.x, o.y, o.w, o.h); for (let i = 0; i < 7; i++) { g.fillStyle = tom('#8f7551', -i * 11); g.fillRect(o.x + 0.06, o.y + 0.06 + i * 0.275, 0.88, 0.235); } g.strokeStyle = '#1a130d'; g.lineWidth = 0.08; g.strokeRect(o.x + 0.03, o.y + 0.03, o.w - 0.06, o.h - 0.06); },
    palco(g, o) { peca(g, o.x + 0.04, o.y + 0.04, o.w - 0.08, o.h - 0.08, 0.05, '#82603f'); for (let x = 0.5; x < o.w; x += 0.5) risco(g, o.x + x, o.y + 0.08, o.x + x, o.y + o.h - 0.08, 'rgba(40,26,14,.4)', 0.04); g.fillStyle = '#8e3f3a'; g.fillRect(o.x + 0.1, o.y + 0.08, o.w - 0.2, 0.28); for (let x = 0.3; x < o.w - 0.2; x += 0.4) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(o.x + x, o.y + 0.08, 0.12, 0.28); } },
    balcao(g, o) { peca(g, o.x + 0.04, o.y + 0.08, o.w - 0.08, 0.8, 0.06, '#7f5d3a'); for (let i = 0; i < o.w * 2; i++) { g.fillStyle = i % 2 ? '#e3dac5' : o.cor; g.fillRect(o.x + 0.06 + i * ((o.w - 0.12) / (o.w * 2)), o.y + 0.5, (o.w - 0.12) / (o.w * 2), 0.36); } const r = sorteio(o.y * 3); for (let i = 0; i < 9; i++) { g.fillStyle = o.id === 'balcao1' ? ['#c9503f', '#e0a44a', '#7fa14e'][i % 3] : ['#7c8fb5', '#b58a6a', '#8f6f9f'][i % 3]; bola(g, o.x + 0.3 + i * 0.3, o.y + 0.26 + r() * 0.1, 0.1); g.fill(); } },
    poco(g, o) { const x = o.x + o.w / 2, y = o.y + o.h / 2; g.save(); const e = g.getTransform().a; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = e * 0.2; g.shadowOffsetY = e * 0.1; g.fillStyle = '#8b877d'; bola(g, x, y, 0.95); g.fill(); g.restore(); g.strokeStyle = 'rgba(30,26,22,.6)'; g.lineWidth = 0.05; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; risco(g, x + Math.cos(a) * 0.64, y + Math.sin(a) * 0.64, x + Math.cos(a) * 0.95, y + Math.sin(a) * 0.95, 'rgba(30,26,22,.5)', 0.05); } g.fillStyle = '#182a33'; bola(g, x, y, 0.62); g.fill(); g.fillStyle = 'rgba(120,180,200,.3)'; g.beginPath(); g.ellipse(x - 0.12, y - 0.1, 0.3, 0.16, -0.4, 0, TAU); g.fill(); risco(g, x - 1, y, x + 1, y, '#5e4429', 0.12); },
    banco(g, o) { peca(g, o.x + (o.h > o.w ? 0.2 : 0.06), o.y + (o.h > o.w ? 0.06 : 0.2), o.h > o.w ? 0.6 : o.w - 0.12, o.h > o.w ? o.h - 0.12 : 0.6, 0.08, '#806041'); },
    carroca(g, o) { for (const [x, y] of [[0.2, 0.02], [1.8, 0.02], [0.2, 0.98], [1.8, 0.98]]) { g.fillStyle = '#2c2018'; caixa(g, o.x + x - 0.22, o.y + y - 0.09, 0.44, 0.18, 0.05); g.fill(); } peca(g, o.x + 0.04, o.y + 0.1, o.w - 0.08, 0.8, 0.14, '#b9ab8c'); for (let x = 0.45; x < o.w; x += 0.4) risco(g, o.x + x, o.y + 0.14, o.x + x, o.y + 0.86, 'rgba(90,74,50,.5)', 0.05); },
    feno(g, o) { const r = sorteio(o.x * 13 + o.y); peca(g, o.x + 0.05, o.y + 0.1, 0.9, 0.82, 0.3, '#b48f45'); for (let i = 0; i < 26; i++) { const x = o.x + 0.2 + r() * 0.6, y = o.y + 0.25 + r() * 0.5, a = r() * 3; risco(g, x, y, x + Math.cos(a) * 0.17, y + Math.sin(a) * 0.12, r() < 0.5 ? '#d9b866' : '#8a6a2e', 0.04); } },
    sino(g, o) { peca(g, o.x + 0.12, o.y + 0.12, 0.76, 0.76, 0.08, '#5d442e'); g.fillStyle = '#c99638'; bola(g, o.x + 0.5, o.y + 0.5, 0.28); g.fill(); g.strokeStyle = '#6f4f1c'; g.lineWidth = 0.06; bola(g, o.x + 0.5, o.y + 0.5, 0.28); g.stroke(); g.fillStyle = '#f2cf83'; bola(g, o.x + 0.42, o.y + 0.41, 0.08); g.fill(); },
    sirene(g, o) { peca(g, o.x + 0.22, o.y + 0.22, 0.56, 0.56, 0.1, '#3a3230'); g.fillStyle = '#c1473f'; bola(g, o.x + 0.5, o.y + 0.5, 0.19); g.fill(); g.fillStyle = 'rgba(255,220,210,.75)'; bola(g, o.x + 0.44, o.y + 0.43, 0.06); g.fill(); },
    guarita(g, o) { peca(g, o.x + 0.02, o.y + 0.02, 0.96, 0.96, 0.08, '#6d573e'); g.strokeStyle = '#3a2b1c'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(o.x + 0.02, o.y + 0.02); g.lineTo(o.x + 0.98, o.y + 0.98); g.moveTo(o.x + 0.98, o.y + 0.02); g.lineTo(o.x + 0.02, o.y + 0.98); g.stroke(); },
    lampiao(g, o) { g.fillStyle = '#2a2420'; bola(g, o.x + 0.5, o.y + 0.5, 0.22); g.fill(); g.strokeStyle = '#8f7a50'; g.lineWidth = 0.05; bola(g, o.x + 0.5, o.y + 0.5, 0.22); g.stroke(); g.fillStyle = '#ffdf9c'; bola(g, o.x + 0.5, o.y + 0.5, 0.11); g.fill(); },
    arvore(g, o) { const r = sorteio(o.x * 5 + 1); g.fillStyle = 'rgba(0,0,0,.35)'; bola(g, o.x + 0.6, o.y + 0.65, 0.85); g.fill(); for (let i = 0; i < 9; i++) { g.fillStyle = tom('#3f5f3a', (r() - 0.5) * 26); const a = r() * TAU, d = r() * 0.45; bola(g, o.x + 0.5 + Math.cos(a) * d, o.y + 0.5 + Math.sin(a) * d, 0.34 + r() * 0.2); g.fill(); } },
    bomba(g, o) { peca(g, o.x + 0.1, o.y + 0.14, 0.8, 0.72, 0.1, '#49625a'); g.fillStyle = '#b0743c'; bola(g, o.x + 0.36, o.y + 0.5, 0.18); g.fill(); risco(g, o.x + 0.62, o.y + 0.3, o.x + 0.62, o.y + 0.7, '#d0c7b0', 0.08); },
  };

  // ------------------------------------------------------------------ o mapa parado (uma vez por tamanho)
  function trechos(mapa) {
    const s = [];
    for (let y = 0; y <= A; y++) { let i = -1; for (let x = 0; x <= L; x++) { const b = x < L && mapa.ph[y * (L + 1) + x] === PAREDE; if (b && i < 0) i = x; if (!b && i >= 0) { s.push([i, y, x, y]); i = -1; } } }
    for (let x = 0; x <= L; x++) { let i = -1; for (let y = 0; y <= A; y++) { const b = y < A && mapa.pv[y * (L + 1) + x] === PAREDE; if (b && i < 0) i = y; if (!b && i >= 0) { s.push([x, i, x, y]); i = -1; } } }
    return s;
  }
  const parede = (g, s) => { g.lineCap = 'square'; for (const [cor, w, dy] of [['rgba(0,0,0,.4)', 0.5, 0.12], ['#191614', 0.32, 0], ['#b3aa97', 0.17, 0], ['rgba(255,250,235,.28)', 0.06, -0.04]]) { g.strokeStyle = cor; g.lineWidth = w; g.beginPath(); for (const [x0, y0, x1, y1] of s) { g.moveTo(x0, y0 + dy); g.lineTo(x1, y1 + dy); } g.stroke(); } };
  function mapaParado(mapa, esc, doMestre) {
    const c = nova(L * esc, A * esc), g = c.getContext('2d');
    g.scale(esc, esc);
    const rnd = sorteio(5);
    const salas = [...mapa.salas].sort((a, b) => (a.id === 'patio' ? -1 : b.id === 'patio' ? 1 : 0));
    for (const s of salas) { g.save(); g.beginPath(); g.rect(s.r[0], s.r[1], s.r[2] - s.r[0], s.r[3] - s.r[1]); g.clip(); PISOS[s.piso](g, s.r, rnd); g.restore(); }
    for (const o of mapa.moveis) MOVEIS[o.tipo](g, o);
    const s = trechos(mapa);
    if (!doMestre) for (const p of mapa.portas) if (p.secreta) s.push([p.x, p.y, p.x + (p.dir === 'h' ? 1 : 0), p.y + (p.dir === 'v' ? 1 : 0)]);
    parede(g, s);
    return c;
  }

  /** Porta como no programa: creme com contorno, vermelha se trancada. */
  function porta(g, p, op) {
    g.save(); g.translate(p.x, p.y); if (p.dir === 'v') g.rotate(Math.PI / 2), g.scale(1, -1);
    g.lineCap = 'butt';
    if (p.secreta) { g.strokeStyle = '#c9a5ff'; g.lineWidth = 0.16; g.setLineDash([0.18, 0.12]); g.beginPath(); g.moveTo(0, 0); g.lineTo(1, 0); g.stroke(); g.restore(); return; }
    const k = op && op.quanto !== undefined ? op.quanto : p.aberta ? 1 : 0;
    if (k > 0.02) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, -0.1, 1, 0.2); }
    if (p.quebrada) { g.fillStyle = CREME; g.strokeStyle = '#1b1510'; g.lineWidth = 0.05; for (const [x, y, r] of [[0.1, -0.25, -0.5], [0.55, 0.2, 0.4]]) { g.save(); g.translate(x, y); g.rotate(r); g.fillRect(0, 0, 0.42, 0.14); g.strokeRect(0, 0, 0.42, 0.14); g.restore(); } g.restore(); return; }
    g.rotate(-k * 1.4);
    g.fillStyle = p.trancada && k < 0.5 ? '#cf5148' : CREME; g.strokeStyle = '#1b1510'; g.lineWidth = 0.07;
    caixa(g, 0.02, -0.1, 0.96, 0.2, 0.04); g.fill(); g.stroke();
    g.fillStyle = '#6d5128'; bola(g, 0.82, 0, 0.05); g.fill();
    g.restore();
  }

  // ------------------------------------------------------------------ a luz do período, em baixa resolução (amacia sozinha)
  function escuro(mapa, luz, periodo, forca) {
    const c = nova(L * 2, A * 2), g = c.getContext('2d'), img = g.createImageData(L * 2, A * 2);
    const cor = periodo === 'N' ? [10, 14, 34] : periodo === 'T' ? [120, 58, 18] : [0, 0, 0];
    for (let y = 0; y < A * 2; y++) for (let x = 0; x < L * 2; x++) {
      const k = (y >> 1) * L + (x >> 1), s = mapa.salas[mapa.sala[k] - 1], i = (y * L * 2 + x) * 4;
      let a = 0;
      if (s) { if (periodo === 'N') a = luz[k] ? (s.fora ? 0.12 : 0.2) : 0.66; else if (periodo === 'T') a = s.fora ? 0.24 : 0.07; if (s.id === 'cisterna') a = luz[k] ? 0.2 : 0.6; }
      img.data[i] = s && s.id === 'cisterna' ? 8 : cor[0]; img.data[i + 1] = s && s.id === 'cisterna' ? 16 : cor[1]; img.data[i + 2] = s && s.id === 'cisterna' ? 26 : cor[2]; img.data[i + 3] = a * 255 * forca;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  let halo = null;
  /** Bola de luz quente, pronta para carimbar. */
  function brilho(g, x, y, r, a) {
    if (!halo) { halo = nova(128, 128); const h = halo.getContext('2d'), q = h.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,196,112,1)'); q.addColorStop(0.4, 'rgba(255,170,80,.34)'); q.addColorStop(1, 'rgba(255,150,60,0)'); h.fillStyle = q; h.fillRect(0, 0, 128, 128); }
    g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.drawImage(halo, x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ gente
  /** Letra no tamanho de pixel da tela, para não sair encavalada. */
  function escrever(g, txt, x, y, px, cor, borda, peso) {
    const t = g.getTransform();
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = (peso || 600) + ' ' + Math.round(px) + "px 'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    const X = x * t.a + t.e, Y = y * t.d + t.f;
    if (borda) { g.lineJoin = 'round'; g.lineWidth = px * 0.3; g.strokeStyle = borda; g.strokeText(txt, X, Y); }
    g.fillStyle = cor; g.fillText(txt, X, Y); g.restore();
  }
  const carimbos = new Map();
  function carimbo(chave, tam, fn) { let c = carimbos.get(chave); if (!c) { if (carimbos.size > 400) carimbos.clear(); c = nova(tam, tam); fn(c.getContext('2d'), tam); carimbos.set(chave, c); } return c; }

  function ficha(g, f, x, y, esc, op) {
    const r = f.animal ? 0.3 : 0.42;
    if (f.deitado) {
      g.save(); g.translate(x, y); g.globalAlpha = op && op.apagado ? 0.5 : 0.92;
      g.fillStyle = 'rgba(0,0,0,.35)'; bola(g, 0, -0.42, r * 0.82); g.fill();
      g.fillStyle = f.cor; bola(g, 0, -0.45, r * 0.74); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.06; g.stroke();
      g.restore(); escrever(g, f.letra, x, y - 0.45, esc * 0.42, '#12100d'); escrever(g, 'z', x + 0.4, y - 0.85, esc * 0.42, '#e8e2d4', 'rgba(0,0,0,.7)', 700);
      return;
    }
    const tam = Math.max(16, Math.round(esc * 1.3)), chave = f.cor + f.letra + tam + (f.animal ? 'b' : '') + (op && op.apagado ? 'x' : '');
    const c = carimbo(chave, tam, (q) => {
      q.scale(tam / 1.3, tam / 1.3); q.translate(0.65, 0.65);
      if (op && op.apagado) q.globalAlpha = 0.6;
      q.shadowColor = 'rgba(0,0,0,.6)'; q.shadowBlur = tam * 0.07; q.shadowOffsetY = tam * 0.04; q.fillStyle = '#fff'; bola(q, 0, 0, r); q.fill(); q.shadowColor = 'transparent';
      q.fillStyle = f.cor; bola(q, 0, 0, r - 0.06); q.fill(); const l = q.createLinearGradient(0, -r, 0, r); l.addColorStop(0, 'rgba(255,255,255,.28)'); l.addColorStop(0.55, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(0,0,0,.22)'); q.fillStyle = l; q.fill();
    });
    g.save(); g.translate(x, y); g.rotate(f.ang); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(r + 0.17, 0); g.lineTo(r - 0.05, -0.17); g.lineTo(r - 0.05, 0.17); g.closePath(); g.fill(); g.restore();
    g.drawImage(c, x - 0.65, y - 0.65, 1.3, 1.3);
    escrever(g, f.letra, x, y + 0.01, esc * (f.animal ? 0.36 : 0.5), '#12100d', null, 700);
  }
  /**
   * Figurante: gente de fundo, desenhada como gente (cabeça, cabelo e ombros), sem anel nem letra. Ficha tem nome; figurante, não.
   * Não gira: o boneco de pé lê como pessoa até em 10 pixels. Andando, balança um pouco o corpo.
   */
  const PELE = ['#e6bf98', '#c99a6d', '#a8744d', '#7d5236', '#f1d2b3'];
  function figurante(g, f, x, y, esc, t) {
    // a pele sai da roupa e do cabelo: as mesmas 48 caras de sempre, e o carimbo não se multiplica
    const tam = Math.max(12, Math.round(esc * 0.9)), pele = PELE[(f.roupa.charCodeAt(2) + f.cabelo.charCodeAt(3) * 3) % PELE.length];
    const c = carimbo('f' + f.roupa + f.cabelo + tam, tam, (q) => {
      q.scale(tam / 0.9, tam / 0.9); q.translate(0.45, 0.47);
      q.fillStyle = 'rgba(0,0,0,.38)'; q.beginPath(); q.ellipse(0, 0.31, 0.25, 0.07, 0, 0, TAU); q.fill();
      // ombros e peito
      q.beginPath(); q.moveTo(-0.26, 0.32); q.bezierCurveTo(-0.27, 0.06, -0.17, -0.03, 0, -0.03); q.bezierCurveTo(0.17, -0.03, 0.27, 0.06, 0.26, 0.32); q.closePath();
      q.fillStyle = f.roupa; q.fill(); const l = q.createLinearGradient(0, -0.03, 0, 0.32); l.addColorStop(0, 'rgba(255,255,255,.22)'); l.addColorStop(1, 'rgba(0,0,0,.18)'); q.fillStyle = l; q.fill();
      q.strokeStyle = 'rgba(12,10,8,.85)'; q.lineWidth = 0.045; q.stroke();
      // cabeça, com o cabelo por cima
      q.fillStyle = pele; bola(q, 0, -0.18, 0.13); q.fill();
      q.fillStyle = f.cabelo; q.beginPath(); q.arc(0, -0.18, 0.135, Math.PI * 0.92, Math.PI * 2.08); q.quadraticCurveTo(0, -0.22, -0.125, -0.15); q.closePath(); q.fill();
      q.strokeStyle = 'rgba(12,10,8,.85)'; q.lineWidth = 0.04; bola(q, 0, -0.18, 0.135); q.stroke();
    });
    const balanco = f.anda ? Math.sin(t * 9 + (f.n || f.id || 0)) : 0, k = f.baixo ? 0.8 : 1;
    g.save(); g.translate(x, y + (f.baixo ? 0.06 : 0)); g.rotate(balanco * 0.07); g.globalAlpha = 0.94; g.drawImage(c, -0.45 * k, -0.47 * k - Math.abs(balanco) * 0.03, 0.9 * k, 0.9 * k); g.restore();
  }

  /** "?" ou "!" sobre a cabeça: entra crescendo um pouco, e fica parado. */
  function marca(g, s, x, y, esc, idade, calmo) {
    const k = calmo ? 1 : idade < 0.16 ? 0.8 + 0.2 * (1 - Math.pow(1 - idade / 0.16, 3)) : 1;
    const cor = s === '!' ? BRASA : LATAO, r = 0.36 * k;
    g.save(); g.globalAlpha = Math.min(1, idade / 0.1); g.fillStyle = cor; g.strokeStyle = '#15110c'; g.lineWidth = 0.07;
    g.beginPath(); g.moveTo(x - 0.13, y - 0.72); g.lineTo(x, y - 0.5); g.lineTo(x + 0.13, y - 0.72); g.closePath(); g.fill(); bola(g, x, y - 0.98, r); g.fill(); g.stroke(); g.restore();
    escrever(g, s, x, y - 0.97, Math.max(11, esc * 0.6 * k), '#15110c', null, 800);
  }
  /** Com alguém logo em cima de quem fala, o balão nasce embaixo, para não tampar a outra ficha. O lado não muda no meio da frase. */
  const ladoDe = new Map();
  function balaoEmbaixo(f, txt, lista) {
    const k = f.nome + txt; let v = ladoDe.get(k);
    if (v === undefined) { if (ladoDe.size > 60) ladoDe.clear(); v = lista.some((b) => b !== f && !b.deitado && Math.abs(b.vx - f.vx) < 1.7 && b.vy < f.vy - 0.3 && b.vy > f.vy - 1.9) && !lista.some((b) => b !== f && !b.deitado && Math.abs(b.vx - f.vx) < 1.7 && b.vy > f.vy + 0.3 && b.vy < f.vy + 1.9); ladoDe.set(k, v); }
    return v;
  }
  function medidaDoBalao(g, txt, x, y, esc, baixo) {
    const t = g.getTransform(), px = Math.max(11, Math.min(15 * devicePixelRatio, esc * 0.5)), curto = txt === '...', tam = Math.round(px);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const w = (curto ? px * 1.1 : medir(g, txt, tam, 500)) + px * 1.1, h = px * (curto ? 1.2 : 1.8); g.restore();
    const X = Math.max(w / 2 + 4, Math.min(g.canvas.width - w / 2 - 4, x * t.a + t.e)), Y = y * t.d + t.f + (esc * 0.62 + h / 2) * (baixo ? 1 : -1);
    const boca = x * t.a + t.e, dono = y * t.d + t.f, fora = boca < -esc * 0.4 || boca > g.canvas.width + esc * 0.4 || dono < -esc * 0.4 || dono > g.canvas.height + esc * 0.4; // quem fala está fora da tela: balão sem dono não aparece
    return { px, tam, curto, w, h, X, Y, fora, bico: Math.max(X - w / 2 + px * 0.8, Math.min(X + w / 2 - px * 0.8, boca)), caixa: fora ? [0, 0, 0, 0, 0] : [X - w / 2, Y - h / 2 - px * 0.3, X + w / 2, Y + h / 2 + px * 0.3, 60] };
  }
  function balao(g, txt, x, y, esc, alpha, baixo) {
    const { px, tam, curto, w, h, X, Y, fora, bico } = medidaDoBalao(g, txt, x, y, esc, baixo), s = baixo ? -1 : 1; if (fora) return;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.font = '500 ' + tam + "px 'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"; g.globalAlpha = alpha;
    g.fillStyle = '#f1e8d2'; g.beginPath(); g.roundRect(X - w / 2, Y - h / 2, w, h, h * 0.42); g.fill(); g.beginPath(); g.moveTo(bico - px * 0.28, Y + s * (h / 2 - 1)); g.lineTo(bico, Y + s * (h / 2 + px * 0.34)); g.lineTo(bico + px * 0.28, Y + s * (h / 2 - 1)); g.fill();
    g.fillStyle = '#241a10'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (curto) for (const d of [-1, 0, 1]) { bola(g, X + d * px * 0.38, Y, px * 0.11); g.fill(); } else g.fillText(txt, X, Y + 0.5);
    g.restore();
  }
  /** A onda do barulho, casa por casa: parede e porta fechada a seguram, e dá para ver. */
  function onda(g, o, t, calmo, cor) {
    if (!o.lista) { o.lista = []; for (let i = 0; i < o.d.length; i++) if (o.d[i] < o.alc) o.lista.push(i % L, (i / L) | 0, o.d[i]); }
    const idade = t - o.t, frente = calmo ? 1e9 : idade * 16, some = Math.max(0, 1 - Math.max(0, idade - 0.5) / 1.8);
    g.fillStyle = cor;
    for (let i = 0; i < o.lista.length; i += 3) { const d = o.lista[i + 2]; if (d > frente) continue; const borda = Math.max(0, 1 - (frente - d) / 3); g.globalAlpha = ((1 - d / o.alc) * 0.2 + 0.05 + borda * 0.2) * some; g.fillRect(o.lista[i], o.lista[i + 1], 1, 1); }
    g.globalAlpha = 1;
  }

  /** Dois bonecos no mesmo ponto abrem um pouco, só no desenho. `fixo` não sai do lugar. */
  function separar(l) {
    const perto = 0.86;
    for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
      const a = l[i], b = l[k]; if (a.deitado || b.deitado) continue;
      let dx = b.vx - a.vx, dy = b.vy - a.vy, d = Math.hypot(dx, dy); if (d >= perto) continue;
      const falta = perto - d; if (d < 0.01) { dx = 1; dy = 0; d = 1; }
      const ka = a.fixo ? 0 : b.fixo ? 1 : 0.5; a.vx -= (dx / d) * falta * ka; a.vy -= (dy / d) * falta * ka; b.vx += (dx / d) * falta * (1 - ka); b.vy += (dy / d) * falta * (1 - ka);
    }
  }
  /**
   * O nome de TODO MUNDO no mapa do mestre, sem um cobrir o outro. Cada nome tenta embaixo, em cima e dos lados da ficha;
   * se tudo em volta está tomado, vai um pouco mais longe e ganha um fio até o dono. Guarda o lugar de antes, para não pular.
   */
  const LUGARES = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]], lugarDe = new Map(), livreHa = new Map(), VOLTA_PRA_CASA = 90; // quadros com o lugar de sempre livre antes de o nome voltar para ele
  const fontes = new Map();
  function medir(g, txt, tam, peso) { const k = txt + tam + peso; let w = fontes.get(k); if (w === undefined) { if (fontes.size > 600) fontes.clear(); g.font = peso + ' ' + tam + "px 'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"; w = g.measureText(txt).width; fontes.set(k, w); } return w; }
  /** itens: { id, txt, sub: [linhas de baixo], x, y, r, cor, forte }. evita: caixas [x0, y0, x1, y1] em pixels. Devolve as caixas dos nomes. */
  function rotulos(g, itens, px, evita) {
    const t = g.getTransform(), W = g.canvas.width, H = g.canvas.height, tam = Math.round(px), postos = [];
    itens = itens.filter((i) => { const X = i.x * t.a + t.e, Y = i.y * t.d + t.f, f = i.r * t.a * 0.5; return X > -f && X < W + f && Y > -f && Y < H + f; }); // nome só de quem aparece
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    const bate = (c, q, f) => c[0] < q[2] - f && c[2] > q[0] + f && c[1] < q[3] - f && c[3] > q[1] + f;
    const bolas = itens.map((i) => { const X = i.x * t.a + t.e, Y = i.y * t.d + t.f, r = i.r * t.a; return [X - r, Y - r, X + r, Y + r]; });
    for (const i of itens) {
      const X = i.x * t.a + t.e, Y = i.y * t.d + t.f, r = i.r * t.a, peso = i.forte ? 700 : 600;
      const subs = i.sub || [], w = Math.max(medir(g, i.txt, tam, peso), ...subs.map((s) => medir(g, s, tam - 1, 500))) + 4, h = tam * (1.1 + 1.1 * subs.length);
      const nota = (k) => {
        const [dx, dy] = LUGARES[k % 8], volta = Math.floor(k / 8), longe = r + 2 + volta * tam * 0.95;
        let cx = X + dx * (dy ? longe * 0.75 + w / 2 : longe + w / 2), cy = Y + dy * (longe + h / 2);
        cx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, cx)); cy = Math.max(h / 2 + 2, Math.min(H - h / 2 - 2, cy));
        const c = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
        let ruim = k * 0.6 + volta * 3;
        for (const q of postos) if (bate(c, q, 0)) ruim += 1000;
        // em cima de outra ficha, ou mais perto dela do que do dono, o nome engana
        const doDono = Math.hypot(cx - X, cy - Y);
        for (const b of bolas) { const bx = (b[0] + b[2]) / 2, by = (b[1] + b[3]) / 2; if (bx === X && by === Y) continue; if (bate(c, b, 2)) ruim += 18; if (Math.hypot(cx - bx, cy - by) < doDono - 1) ruim += 11; }
        if (bate(c, [X - r, Y - r, X + r, Y + r], 2)) ruim += 14;
        for (const q of evita) if (bate(c, q, 1)) ruim += q[4] || 9;
        return [ruim, c, volta];
      };
      let k = lugarDe.get(i.id);
      if (k) { const n = nota(0)[0] < 1 ? (livreHa.get(i.id) || 0) + 1 : 0; livreHa.set(i.id, n); if (n > VOLTA_PRA_CASA) { k = 0; livreHa.set(i.id, 0); } }
      let melhor = k === undefined ? null : nota(k);
      if (melhor) melhor[0] -= 5; // só sai do lugar de antes se ele ficou ruim de verdade
      if (!melhor || melhor[0] > 6) for (let q = 0; q < 40; q++) { const n = nota(q); if (!melhor || n[0] < melhor[0]) { melhor = n; k = q; } if (q % 8 === 7 && melhor[0] < 14) break; }
      lugarDe.set(i.id, k); postos.push(melhor[1]);
      const c = melhor[1], cx = (c[0] + c[2]) / 2, y1 = c[1] + tam * 0.55;
      if (melhor[2] > 0) { g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = Math.max(1, tam * 0.08); g.beginPath(); g.moveTo(X, Y); g.lineTo(Math.max(c[0], Math.min(c[2], X)), Math.max(c[1], Math.min(c[3], Y))); g.stroke(); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = tam * 0.3; g.strokeStyle = 'rgba(0,0,0,.85)';
      g.font = peso + ' ' + tam + "px 'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"; g.strokeText(i.txt, cx, y1); g.fillStyle = i.cor; g.fillText(i.txt, cx, y1);
      if (subs.length) { g.font = '500 ' + (tam - 1) + "px 'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"; g.fillStyle = LATAO; subs.forEach((s, n) => { const y = y1 + tam * 1.08 * (n + 1); g.strokeText(s, cx, y); g.fillText(s, cx, y); }); }
    }
    g.restore();
    return postos.map((c, i) => ({ nome: itens[i].txt, c }));
  }
  /** "É aqui que você mexe": um anel que respira por 12 segundos e depois fica parado. Com menos movimento, já nasce parado. */
  const CHAMA_POR = 12;
  function chamar(g, x, y, t, calmo) {
    const k = calmo ? 0.35 : (t / 1.5) % 1, r = 0.56 + (1 - Math.pow(1 - k, 3)) * 0.5;
    g.save(); g.strokeStyle = LATAO; g.lineWidth = 0.1; bola(g, x, y, 0.58); g.stroke(); g.globalAlpha = calmo ? 0.5 : 0.85 * (1 - k); g.lineWidth = 0.09; bola(g, x, y, r); g.stroke(); g.restore();
  }
  const esquecerRotulos = () => { lugarDe.clear(); livreHa.clear(); };

  window.Arte = { CHAMA_POR, separar, balaoEmbaixo, medidaDoBalao, chamar, rotulos, medir, esquecerRotulos, nova, tom, caixa, bola, mapaParado, porta, escuro, brilho, escrever, ficha, figurante, marca, balao, onda, CREME, LATAO, BRASA };
})();

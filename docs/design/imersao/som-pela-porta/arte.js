/* O desenho: chão, móveis, paredes, portas, fichas e as ondas do som. Tudo por código, medido em casas. */
(function () {
  'use strict';
  const { L, A, SALAS, MOVEIS, PORTAS, PAREDES } = window.Mina;
  const TAU = Math.PI * 2;
  const CREME = '#ddd5c2', LATAO = '#f3ba66';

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
    funda(g, r, rnd) { PISOS.pedra2(g, r, rnd); g.fillStyle = 'rgba(26,40,48,.45)'; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); },
  };

  // ------------------------------------------------------------------ móveis
  function peca(g, x, y, l, a, r, cor, semSombra) {
    g.save();
    if (!semSombra) { const e = g.getTransform().a; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = e * 0.16; g.shadowOffsetY = e * 0.07; }
    g.fillStyle = cor; caixa(g, x, y, l, a, r); g.fill(); g.restore();
    g.strokeStyle = 'rgba(20,14,8,.72)'; g.lineWidth = 0.05; caixa(g, x, y, l, a, r); g.stroke();
  }
  const risco = (g, x0, y0, x1, y1, cor, w) => { g.strokeStyle = cor; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const FAZ = {
    estante(g, o) { peca(g, o.x + 0.04, o.y + 0.08, o.w - 0.08, 0.7, 0.04, '#573d29'); const r = sorteio(o.x * 7 + 3), c = ['#8a4a44', '#4b6a80', '#7c7440', '#5a7a5c', '#80608a']; for (let x = o.x + 0.14; x < o.x + o.w - 0.2; x += 0.13) { g.fillStyle = c[Math.floor(r() * 5)]; g.fillRect(x, o.y + 0.17 + r() * 0.08, 0.1, 0.44); } },
    mesa(g, o) { peca(g, o.x + 0.06, o.y + 0.06, o.w - 0.12, o.h - 0.12, 0.08, '#7a5836'); risco(g, o.x + 0.16, o.y + o.h / 2, o.x + o.w - 0.16, o.y + o.h / 2, 'rgba(40,26,14,.35)', 0.04); g.fillStyle = '#d9d0ba'; bola(g, o.x + 0.55, o.y + 0.5, 0.16); g.fill(); bola(g, o.x + o.w - 0.55, o.y + 0.5, 0.16); g.fill(); g.fillStyle = '#9b6a3a'; bola(g, o.x + 0.55, o.y + 0.5, 0.08); g.fill(); },
    fornalha(g, o) { peca(g, o.x + 0.04, o.y + 0.04, o.w - 0.08, 0.9, 0.08, '#57504d'); caixa(g, o.x + 0.35, o.y + 0.3, o.w - 0.7, 0.5, 0.08); g.fillStyle = '#1c1310'; g.fill(); const q = g.createRadialGradient(o.x + o.w / 2, o.y + 0.62, 0, o.x + o.w / 2, o.y + 0.62, 0.7); q.addColorStop(0, '#ffd27a'); q.addColorStop(0.35, '#ee7b32'); q.addColorStop(1, 'rgba(180,50,20,0)'); g.fillStyle = q; caixa(g, o.x + 0.35, o.y + 0.3, o.w - 0.7, 0.5, 0.08); g.fill(); },
    bigorna(g, o) { peca(g, o.x + 0.24, o.y + 0.34, 0.52, 0.5, 0.06, '#6b4c30'); g.fillStyle = '#39404a'; g.beginPath(); g.moveTo(o.x + 0.02, o.y + 0.44); g.lineTo(o.x + 0.3, o.y + 0.3); g.lineTo(o.x + 0.92, o.y + 0.3); g.lineTo(o.x + 0.92, o.y + 0.62); g.lineTo(o.x + 0.3, o.y + 0.62); g.closePath(); g.fill(); risco(g, o.x + 0.3, o.y + 0.36, o.x + 0.9, o.y + 0.36, '#7d8794', 0.06); },
    bancada(g, o) { peca(g, o.x + 0.06, o.y + 0.06, o.w - 0.12, o.h - 0.12, 0.06, '#8a6742'); g.save(); g.translate(o.x + o.w / 2, o.y + o.h / 2); g.rotate(o.h > o.w ? 1.35 : 0.2); g.fillStyle = '#bfc4c8'; g.fillRect(-0.4, -0.08, 0.5, 0.13); g.fillStyle = '#5a3b22'; g.fillRect(0.1, -0.06, 0.3, 0.09); g.restore(); },
    caixote(g, o) { peca(g, o.x + 0.08, o.y + 0.08, 0.84, 0.84, 0.04, '#8d6a42'); risco(g, o.x + 0.14, o.y + 0.14, o.x + 0.86, o.y + 0.86, '#5c4127', 0.07); risco(g, o.x + 0.86, o.y + 0.14, o.x + 0.14, o.y + 0.86, '#5c4127', 0.07); },
    barril(g, o) { g.save(); const e = g.getTransform().a; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = e * 0.16; g.shadowOffsetY = e * 0.07; g.fillStyle = '#775230'; const r = 0.4; bola(g, o.x + 0.5, o.y + 0.5, r); g.fill(); g.restore(); g.strokeStyle = '#33261a'; g.lineWidth = 0.06; bola(g, o.x + 0.5, o.y + 0.5, r); g.stroke(); g.strokeStyle = '#a7783f'; g.lineWidth = 0.05; bola(g, o.x + 0.5, o.y + 0.5, r - 0.13); g.stroke(); },
    balcao(g, o) { peca(g, o.x + 0.04, o.y + 0.08, o.w - 0.08, 0.8, 0.06, '#7f5d3a'); for (let i = 0; i < o.w * 2; i++) { g.fillStyle = i % 2 ? '#e3dac5' : o.cor; g.fillRect(o.x + 0.06 + i * ((o.w - 0.12) / (o.w * 2)), o.y + 0.5, (o.w - 0.12) / (o.w * 2), 0.36); } const r = sorteio(o.y * 3); for (let i = 0; i < 9; i++) { g.fillStyle = ['#c9503f', '#e0a44a', '#7fa14e'][i % 3]; bola(g, o.x + 0.3 + i * 0.3, o.y + 0.26 + r() * 0.1, 0.1); g.fill(); } },
    banco(g, o) { peca(g, o.x + (o.h > o.w ? 0.2 : 0.06), o.y + (o.h > o.w ? 0.06 : 0.2), o.h > o.w ? 0.6 : o.w - 0.12, o.h > o.w ? o.h - 0.12 : 0.6, 0.08, '#806041'); },
    lampiao(g, o) { g.fillStyle = '#2a2420'; bola(g, o.x + 0.5, o.y + 0.5, 0.22); g.fill(); g.strokeStyle = '#8f7a50'; g.lineWidth = 0.05; bola(g, o.x + 0.5, o.y + 0.5, 0.22); g.stroke(); g.fillStyle = '#ffdf9c'; bola(g, o.x + 0.5, o.y + 0.5, 0.11); g.fill(); },
  };

  Object.assign(FAZ, {
    tanque(g, o) {
      peca(g, o.x, o.y, o.w, o.h, 0.25, '#57585a'); caixa(g, o.x + 0.28, o.y + 0.28, o.w - 0.56, o.h - 0.56, 0.18); g.fillStyle = '#2a5563'; g.fill();
      g.fillStyle = 'rgba(0,0,0,.35)'; caixa(g, o.x + 0.28, o.y + 0.28, o.w - 0.56, 0.22, 0.1); g.fill();
      const r = sorteio(9); g.strokeStyle = 'rgba(180,222,236,.26)'; g.lineWidth = 0.05; for (let i = 0; i < 14; i++) { const x = o.x + 0.8 + r() * (o.w - 1.6), y = o.y + 0.7 + r() * (o.h - 1.3); g.beginPath(); g.moveTo(x - 0.25, y); g.quadraticCurveTo(x, y - 0.12, x + 0.25, y); g.stroke(); }
      for (const q of [0.3, 0.55, 0.8]) { g.strokeStyle = 'rgba(200,235,245,' + (0.5 - q * 0.4) + ')'; g.lineWidth = 0.045; bola(g, o.x + o.w * 0.5, o.y + o.h * 0.52, q); g.stroke(); }
    },
    trilho(g, o) {
      const r = sorteio(4); for (let y = o.y; y < o.y + o.h - 0.1; y += 0.5) { g.fillStyle = tom('#5a432e', (r() - 0.5) * 14); g.fillRect(o.x - 0.1, y + 0.08, o.w + 0.2, 0.2); }
      for (const x of [0.16, o.w - 0.16]) { risco(g, o.x + x, o.y, o.x + x, o.y + o.h, 'rgba(0,0,0,.4)', 0.14); risco(g, o.x + x, o.y, o.x + x, o.y + o.h, '#8d9297', 0.08); }
    },
    vagonete(g, o) { peca(g, o.x, o.y, o.w, o.h, 0.12, '#4a4d52'); caixa(g, o.x + 0.16, o.y + 0.16, o.w - 0.32, o.h - 0.32, 0.08); g.fillStyle = '#25211d'; g.fill(); const r = sorteio(21); for (let i = 0; i < 22; i++) { g.fillStyle = ['#7a7268', '#5d574f', '#94703f'][i % 3]; bola(g, o.x + 0.3 + r() * (o.w - 0.6), o.y + 0.3 + r() * (o.h - 0.6), 0.1 + r() * 0.07); g.fill(); } },
    viola(g, o) {
      peca(g, o.x + 0.16, o.y + 0.16, 0.68, 0.68, 0.3, '#6d4d31'); g.save(); g.translate(o.x + 0.5, o.y + 0.5); g.rotate(0.7); g.fillStyle = '#c98a45'; bola(g, 0, 0.16, 0.25); g.fill(); bola(g, 0, -0.12, 0.18); g.fill(); g.fillStyle = '#2a1a0f'; bola(g, 0, 0.03, 0.07); g.fill(); g.fillStyle = '#4a2f1a'; g.fillRect(-0.035, -0.62, 0.07, 0.5); g.restore();
    },
    pedestal(g, o) {
      const x = o.x + o.w / 2, y = o.y + o.h / 2; peca(g, o.x + 0.1, o.y + 0.1, o.w - 0.2, o.h - 0.2, 0.12, '#4f4a56'); g.strokeStyle = '#7d7390'; g.lineWidth = 0.05; bola(g, x, y, 0.5); g.stroke();
      const q = g.createRadialGradient(x, y, 0, x, y, 1.1); q.addColorStop(0, 'rgba(226,80,90,.6)'); q.addColorStop(1, 'rgba(226,80,90,0)'); g.fillStyle = q; bola(g, x, y, 1.1); g.fill();
      g.fillStyle = '#c94a55'; g.beginPath(); g.moveTo(x, y - 0.36); g.lineTo(x + 0.26, y - 0.04); g.lineTo(x, y + 0.36); g.lineTo(x - 0.26, y - 0.04); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,220,220,.55)'; g.beginPath(); g.moveTo(x, y - 0.36); g.lineTo(x, y + 0.36); g.lineTo(x - 0.26, y - 0.04); g.closePath(); g.fill();
    },
  });

  // ------------------------------------------------------------------ o mapa parado (uma vez por tamanho)
  const parede = (g, s) => { g.lineCap = 'square'; for (const [cor, w, dy] of [['rgba(0,0,0,.4)', 0.5, 0.12], ['#191614', 0.32, 0], ['#b3aa97', 0.17, 0], ['rgba(255,250,235,.28)', 0.06, -0.04]]) { g.strokeStyle = cor; g.lineWidth = w; g.beginPath(); for (const [x0, y0, x1, y1] of s) { g.moveTo(x0, y0 + dy); g.lineTo(x1, y1 + dy); } g.stroke(); } };
  const tampar = (p) => [p.x, p.y, p.x + (p.dir === 'h' ? 1 : 0), p.y + (p.dir === 'v' ? 1 : 0)];
  /** `comSecreta` falso = o mapa do jogador: a sala secreta nem é desenhada, e a passagem dela é parede comum. */
  function mapaParado(esc, comSecreta) {
    const c = nova(L * esc, A * esc), g = c.getContext('2d'); g.scale(esc, esc);
    const rnd = sorteio(5);
    for (const s of SALAS) { if (s.secreta && !comSecreta) continue; g.save(); g.beginPath(); g.rect(s.r[0], s.r[1], s.r[2] - s.r[0], s.r[3] - s.r[1]); g.clip(); PISOS[s.piso](g, s.r, rnd); g.restore(); }
    for (const o of MOVEIS) { if (o.tipo === 'pedestal' && !comSecreta) continue; FAZ[o.tipo](g, o); }
    const s = comSecreta ? PAREDES : [...PAREDES, ...PORTAS.filter((p) => p.secreta).map(tampar)];
    parede(g, s);
    return c;
  }

  // ------------------------------------------------------------------ o que a ficha vê
  function visao(x, y, raio, portas, descoberta) {
    const s = [...PAREDES]; for (const p of PORTAS) if (!portas[p.id].aberta || (p.secreta && !descoberta)) s.push(tampar(p));
    const perto = s.filter(([x0, y0, x1, y1]) => Math.hypot(Math.max(Math.min(x0, x1) - x, 0, x - Math.max(x0, x1)), Math.max(Math.min(y0, y1) - y, 0, y - Math.max(y0, y1))) < raio), N = 420, pts = [];
    const raioAte = (a) => { const dx = Math.cos(a), dy = Math.sin(a); let m = raio; for (const [x0, y0, x1, y1] of perto) { if (x0 === x1) { if (Math.abs(dx) < 1e-9) continue; const t = (x0 - x) / dx; if (t <= 1e-6 || t >= m) continue; const q = y + dy * t; if (q >= y0 - 1e-6 && q <= y1 + 1e-6) m = t; } else { if (Math.abs(dy) < 1e-9) continue; const t = (y0 - y) / dy; if (t <= 1e-6 || t >= m) continue; const q = x + dx * t; if (q >= x0 - 1e-6 && q <= x1 + 1e-6) m = t; } } return [x + dx * m, y + dy * m]; };
    const ang = []; for (let i = 0; i < N; i++) ang.push((i / N) * TAU - Math.PI);
    // Um raio de cada lado de cada quina: a sombra sai reta, sem serrilhado.
    for (const [x0, y0, x1, y1] of perto) for (const [px, py] of [[x0, y0], [x1, y1]]) { const a = Math.atan2(py - y, px - x); ang.push(a - 0.0004, a + 0.0004); }
    ang.sort((a, b) => a - b); for (const a of ang) pts.push(raioAte(a));
    return pts;
  }
  const poligono = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  function dentroDo(pts, x, y) { let d = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d; } return d; }

  /** Porta como no programa: creme com contorno. A passagem secreta, só para o mestre, é roxa e tracejada. */
  function porta(g, p, quanto) {
    g.save(); g.translate(p.x, p.y); if (p.dir === 'v') g.rotate(Math.PI / 2), g.scale(1, -1);
    g.lineCap = 'butt';
    if (p.secreta) { g.strokeStyle = '#c9a5ff'; g.lineWidth = 0.16; g.setLineDash([0.18, 0.12]); g.beginPath(); g.moveTo(0, 0); g.lineTo(1, 0); g.stroke(); g.restore(); return; }
    const k = quanto;
    if (k > 0.02) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, -0.1, 1, 0.2); }
    g.rotate(-k * 1.4);
    g.fillStyle = CREME; g.strokeStyle = '#1b1510'; g.lineWidth = 0.07;
    caixa(g, 0.02, -0.1, 0.96, 0.2, 0.04); g.fill(); g.stroke();
    g.fillStyle = '#6d5128'; bola(g, 0.82, 0, 0.05); g.fill();
    g.restore();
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
  function ficha(g, f, x, y, esc) {
    const r = 0.42;
    const tam = Math.max(16, Math.round(esc * 1.3)), chave = f.cor + tam;
    const c = carimbo(chave, tam, (q) => {
      q.scale(tam / 1.3, tam / 1.3); q.translate(0.65, 0.65);
      q.shadowColor = 'rgba(0,0,0,.6)'; q.shadowBlur = tam * 0.07; q.shadowOffsetY = tam * 0.04; q.fillStyle = '#fff'; bola(q, 0, 0, r); q.fill(); q.shadowColor = 'transparent';
      q.fillStyle = f.cor; bola(q, 0, 0, r - 0.06); q.fill(); const l = q.createLinearGradient(0, -r, 0, r); l.addColorStop(0, 'rgba(255,255,255,.28)'); l.addColorStop(0.55, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(0,0,0,.22)'); q.fillStyle = l; q.fill();
    });
    g.save(); g.translate(x, y); g.rotate(f.ang); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(r + 0.17, 0); g.lineTo(r - 0.05, -0.17); g.lineTo(r - 0.05, 0.17); g.closePath(); g.fill(); g.restore();
    g.drawImage(c, x - 0.65, y - 0.65, 1.3, 1.3);
    escrever(g, f.letra, x, y + 0.01, esc * 0.5, '#12100d', null, 700);
  }

  // ------------------------------------------------------------------ o som no mapa do mestre
  const FINO = 6;
  /** Para cada pedacinho do chão: quanto se ouve, a que distância e se está abafado. */
  function campo(cfg, onda, secretaFechada) {
    const w = L * FINO, h = A * FINO, v = new Float32Array(w * h), d = new Float32Array(w * h), ab = new Uint8Array(w * h), r = SALAS.find((s) => s.id === onda.origem).r;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = (i + 0.5) / FINO, y = (j + 0.5) / FINO, k = j * w + i, aqui = window.Mina.salaEm(x, y).id === onda.origem;
      if (secretaFechada && !aqui) { if (!cfg.vaza) continue; const q = Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - y, 0, y - r[3])); if (q < cfg.vazaAte) { v[k] = cfg.volume * cfg.vazaVolume * Math.pow(1 - q / cfg.vazaAte, 0.8); d[k] = q; ab[k] = 1; } continue; }
      const c = window.Ouvir.chega(cfg, onda, x, y); if (!c) continue;
      v[k] = c.volume; d[k] = c.d; ab[k] = c.n;
      if (cfg.longe && !aqui && v[k] < cfg.volume * cfg.longeVolume) { v[k] = cfg.volume * cfg.longeVolume; ab[k] = 1; d[k] = 0; }
      if (v[k] < window.Ouvir.MINIMO) v[k] = 0;
    }
    const c = nova(w, h); return { v, d, ab, c, g: c.getContext('2d'), img: new ImageData(w, h) };
  }
  /** Liso = limpo. Listrado = abafado. A crista que anda mostra o caminho do som. */
  function ondas(g, f, t, op) {
    const p = f.img.data, w = f.c.width, h = f.c.height, n = w * h;
    for (let k = 0; k < n; k++) {
      const v = f.v[k], i = k * 4; if (!v) { p[i + 3] = 0; continue; }
      const forte = Math.pow(v, 0.55); let a = forte * 0.36;
      if (f.d[k] > 0 && !op.calmo) { if (op.desde === undefined) { const u = f.d[k] * 0.42 - t * 0.75, c = u - Math.floor(u); a += forte * 0.42 * Math.pow(Math.max(0, 1 - Math.abs(c - 0.5) * 3.2), 1.5); } else { const u = Math.abs(f.d[k] - op.desde * 7); if (u < 1.2) a += forte * 0.5 * (1 - u / 1.2); } }
      if (op.desde > 3) a *= 0.55;
      if (f.ab[k]) a *= ((k % w) + ((k / w) | 0)) % 4 < 2 ? 1.15 : 0.3;
      p[i] = op.cor[0]; p[i + 1] = op.cor[1]; p[i + 2] = op.cor[2]; p[i + 3] = Math.min(230, a * 255);
    }
    f.g.putImageData(f.img, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(f.c, 0, 0, L, A);
  }

  const tracos = new Map();
  /** Um ícone do programa (24x24) dentro do mapa. */
  function icone(g, nome, x, y, tam, cor, grosso) {
    if (!tracos.has(nome)) tracos.set(nome, window.UI.tracoDe(nome));
    g.save(); g.translate(x - tam / 2, y - tam / 2); g.scale(tam / 24, tam / 24); g.strokeStyle = cor; g.lineWidth = grosso || 2; g.lineCap = g.lineJoin = 'round'; for (const q of tracos.get(nome)) g.stroke(q); g.restore();
  }
  /** Arquinhos ao lado da ficha, do lado de onde o som entra. */
  function arcos(g, x, y, lado, forca, abafado, t, calmo) {
    const a = (lado * Math.PI) / 4 - Math.PI / 2, n = forca > 0.4 ? 3 : forca > 0.15 ? 2 : 1;
    g.save(); g.lineCap = 'round'; g.strokeStyle = '#8fb8ea'; if (abafado) g.setLineDash([0.12, 0.16]);
    for (let i = 0; i < n; i++) { const pulsa = calmo ? 0.85 : 0.62 + 0.38 * Math.sin(t * 5 - i * 1.1); g.globalAlpha = (abafado ? 0.6 : 0.95) * pulsa; g.lineWidth = 0.11; g.beginPath(); g.arc(x, y, 0.78 + i * 0.26, a - 0.5, a + 0.5); g.stroke(); }
    g.restore();
  }

  window.Arte = { nova, sorteio, caixa, bola, mapaParado, porta, brilho, escrever, ficha, visao, poligono, dentroDo, campo, ondas, icone, arcos, LATAO };
})();

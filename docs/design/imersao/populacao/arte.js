/*
 * O desenho do chão, dos móveis, da gente e do retrato. Tudo por código, medido em casas, determinístico.
 * Paleta Meio-Termo (docs/design/ESTILO-DO-RPG.md): grama #56693f, piso #9a7653, parede #25211d; contorno nunca preto puro.
 * Móveis, figurante e ficha copiados do protótipo da rotina (docs/design/imersao/rotina/arte.js).
 */
(function () {
  'use strict';
  const C = window.Cidade, { L, A } = C;
  const TAU = Math.PI * 2, RES = 32;
  const COR = { grama: '#56693f', piso: '#9a7653', parede: '#25211d', pedra: '#a59c8b', praca: '#b8ad96', terra: '#a0805c', cais: '#7a5f45', agua: '#4b6f80', latao: '#f3ba66', creme: '#ddd5c2' };

  const nova = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  function sorteio(s) { return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function tom(hex, d) { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v + d))); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
  function mistura(hex, alvo, k) { const a = parseInt(hex.slice(1), 16), b = parseInt(alvo.slice(1), 16), c = (sa, sb) => Math.round(sa + (sb - sa) * k); return 'rgb(' + c(a >> 16, b >> 16) + ',' + c((a >> 8) & 255, (b >> 8) & 255) + ',' + c(a & 255, b & 255) + ')'; }
  const caixa = (g, x, y, l, a, r) => { g.beginPath(); g.roundRect(x, y, l, a, r); };
  const bola = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };

  // ------------------------------------------------------------------ pisos (gerados por posição: o chão não repete)
  function piso(g, tipo, r, rnd) {
    const [x0, y0, x1, y1] = r;
    if (tipo === 'pedra' || tipo === 'praca') {
      const base = tipo === 'praca' ? COR.praca : COR.pedra;
      g.fillStyle = tom(base, -34); g.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let y = y0; y < y1; y += 0.5) for (let x = x0 - ((y * 2) % 2) * 0.33; x < x1; x += 0.66) { const a = Math.max(x0, x), b = Math.min(x1, x + 0.66); if (b <= a) continue; g.fillStyle = tom(base, (rnd() - 0.5) * 18); caixa(g, a + 0.03, y + 0.03, b - a - 0.06, 0.44, 0.08); g.fill(); }
    } else if (tipo === 'terra') {
      g.fillStyle = COR.terra; g.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let i = 0; i < (x1 - x0) * (y1 - y0) * 3; i++) { g.fillStyle = tom(COR.terra, (rnd() - 0.5) * 26); g.beginPath(); g.ellipse(x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 0.06 + rnd() * 0.18, 0.04 + rnd() * 0.08, rnd() * 3, 0, TAU); g.fill(); }
    } else if (tipo === 'cais' || tipo === 'tabua' || tipo === 'tabua2') {
      const cor = tipo === 'cais' ? COR.cais : tipo === 'tabua2' ? '#8a6b4e' : COR.piso;
      g.fillStyle = tom(cor, -40); g.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (let y = y0; y < y1 - 0.01; y += 1 / 3) { let x = x0 - rnd() * 1.6; while (x < x1) { const l = 1.6 + rnd() * 1.4, a = Math.max(x0, x), b = Math.min(x1, x + l); g.fillStyle = tom(cor, (rnd() - 0.5) * 18); if (b > a) g.fillRect(a + 0.015, y + 0.015, b - a - 0.03, 1 / 3 - 0.03); x += l; } }
    }
  }

  // ------------------------------------------------------------------ móveis (os da rotina, mais altar e barraca)
  function peca(g, x, y, l, a, r, cor) {
    g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = RES * 0.14; g.shadowOffsetY = RES * 0.06;
    g.fillStyle = cor; caixa(g, x, y, l, a, r); g.fill(); g.restore();
    g.strokeStyle = 'rgba(34,24,14,.7)'; g.lineWidth = 0.05; caixa(g, x, y, l, a, r); g.stroke();
  }
  const risco = (g, x0, y0, x1, y1, cor, w) => { g.strokeStyle = cor; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const cama = (cor) => (g, o) => { peca(g, o.x + 0.08, o.y + 0.06, 0.84, o.h - 0.12, 0.1, '#5b4430'); caixa(g, o.x + 0.14, o.y + 0.12, 0.72, o.h - 0.24, 0.07); g.fillStyle = '#cfc6b2'; g.fill(); caixa(g, o.x + 0.14, o.y + 0.66, 0.72, o.h - 0.78, 0.07); g.fillStyle = cor; g.fill(); caixa(g, o.x + 0.24, o.y + 0.17, 0.52, 0.34, 0.1); g.fillStyle = '#efe9da'; g.fill(); };
  const MOVEIS = {
    catre: cama('#6a7180'), cama: cama('#8a4f4a'),
    estante(g, o) { peca(g, o.x + 0.04, o.y + 0.08, o.w - 0.08, 0.7, 0.04, '#573d29'); const r = sorteio(o.x * 7 + 3), c = ['#8a4a44', '#4b6a80', '#7c7440', '#5a7a5c', '#80608a']; for (let x = o.x + 0.14; x < o.x + o.w - 0.2; x += 0.13) { g.fillStyle = c[Math.floor(r() * 5)]; g.fillRect(x, o.y + 0.17 + r() * 0.08, 0.1, 0.44); } },
    mesa(g, o) { peca(g, o.x + 0.06, o.y + 0.06, o.w - 0.12, o.h - 0.12, 0.08, '#7a5836'); risco(g, o.x + 0.16, o.y + o.h / 2, o.x + o.w - 0.16, o.y + o.h / 2, 'rgba(40,26,14,.35)', 0.04); g.fillStyle = '#d9d0ba'; bola(g, o.x + 0.5, o.y + o.h / 2, 0.15); g.fill(); g.fillStyle = '#9b6a3a'; bola(g, o.x + 0.5, o.y + o.h / 2, 0.07); g.fill(); },
    bau(g, o) { peca(g, o.x + 0.1, o.y + 0.18, 0.8, 0.62, 0.08, '#744f2c'); risco(g, o.x + 0.1, o.y + 0.44, o.x + 0.9, o.y + 0.44, '#c99c48', 0.07); },
    fornalha(g, o) { peca(g, o.x + 0.04, o.y + 0.04, o.w - 0.08, o.h - 0.08, 0.08, '#6a625d'); const cx = o.x + o.w / 2, cy = o.y + o.h / 2, q = g.createRadialGradient(cx, cy, 0, cx, cy, 0.6); q.addColorStop(0, '#ffd27a'); q.addColorStop(0.4, '#ee7b32'); q.addColorStop(1, 'rgba(180,50,20,0)'); g.fillStyle = q; caixa(g, o.x + 0.25, o.y + 0.25, o.w - 0.5, o.h - 0.5, 0.08); g.fill(); },
    bigorna(g, o) { peca(g, o.x + 0.24, o.y + 0.34, 0.52, 0.5, 0.06, '#6b4c30'); g.fillStyle = '#4a515a'; g.beginPath(); g.moveTo(o.x + 0.02, o.y + 0.44); g.lineTo(o.x + 0.3, o.y + 0.3); g.lineTo(o.x + 0.92, o.y + 0.3); g.lineTo(o.x + 0.92, o.y + 0.62); g.lineTo(o.x + 0.3, o.y + 0.62); g.closePath(); g.fill(); },
    bancada(g, o) { peca(g, o.x + 0.06, o.y + 0.06, o.w - 0.12, o.h - 0.12, 0.06, '#8a6742'); g.fillStyle = '#bfc4c8'; g.fillRect(o.x + 0.3, o.y + 0.35, 0.5, 0.12); },
    caixote(g, o) { peca(g, o.x + 0.08, o.y + 0.08, 0.84, 0.84, 0.04, '#8d6a42'); risco(g, o.x + 0.14, o.y + 0.14, o.x + 0.86, o.y + 0.86, '#5c4127', 0.07); risco(g, o.x + 0.86, o.y + 0.14, o.x + 0.14, o.y + 0.86, '#5c4127', 0.07); },
    barril(g, o) { g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = RES * 0.14; g.shadowOffsetY = RES * 0.06; g.fillStyle = '#775230'; bola(g, o.x + 0.5, o.y + 0.5, 0.4); g.fill(); g.restore(); g.strokeStyle = '#3a2a1a'; g.lineWidth = 0.06; bola(g, o.x + 0.5, o.y + 0.5, 0.4); g.stroke(); g.strokeStyle = '#a7783f'; g.lineWidth = 0.05; bola(g, o.x + 0.5, o.y + 0.5, 0.27); g.stroke(); },
    escada(g, o) { g.fillStyle = '#2a1f16'; g.fillRect(o.x, o.y, o.w, o.h); for (let i = 0; i < 7; i++) { g.fillStyle = tom('#8f7551', -i * 10); g.fillRect(o.x + 0.06, o.y + 0.06 + i * (o.h - 0.12) / 7, o.w - 0.12, (o.h - 0.12) / 7 - 0.04); } },
    palco(g, o) { peca(g, o.x + 0.04, o.y + 0.04, o.w - 0.08, o.h - 0.08, 0.05, '#82603f'); g.fillStyle = '#8e3f3a'; g.fillRect(o.x + 0.1, o.y + 0.08, o.w - 0.2, 0.28); },
    balcao(g, o) { peca(g, o.x + 0.04, o.y + 0.1, o.w - 0.08, o.h - 0.2, 0.06, '#7f5d3a'); risco(g, o.x + 0.1, o.y + o.h * 0.42, o.x + o.w - 0.1, o.y + o.h * 0.42, 'rgba(255,240,210,.25)', 0.05); const r = sorteio(o.x * 3 + o.y); for (let i = 0; i < o.w * 1.6; i++) { g.fillStyle = ['#c9503f', '#e0a44a', '#d9d0ba', '#7fa14e'][Math.floor(r() * 4)]; bola(g, o.x + 0.35 + i * 0.6, o.y + 0.5 + (r() - 0.5) * 0.15, 0.09); g.fill(); } },
    poco(g, o) { const x = o.x + o.w / 2, y = o.y + o.h / 2; g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = RES * 0.2; g.shadowOffsetY = RES * 0.08; g.fillStyle = '#9b968a'; bola(g, x, y, 0.92); g.fill(); g.restore(); g.fillStyle = '#21343d'; bola(g, x, y, 0.6); g.fill(); g.fillStyle = 'rgba(140,190,205,.3)'; g.beginPath(); g.ellipse(x - 0.12, y - 0.1, 0.28, 0.14, -0.4, 0, TAU); g.fill(); risco(g, x - 0.95, y, x + 0.95, y, '#5e4429', 0.12); },
    banco(g, o) { peca(g, o.x + 0.06, o.y + 0.22, o.w - 0.12, 0.56, 0.08, '#806041'); },
    carroca(g, o) { for (const [x, y] of [[0.25, 0.05], [o.w - 0.25, 0.05], [0.25, 0.95], [o.w - 0.25, 0.95]]) { g.fillStyle = '#2c2018'; caixa(g, o.x + x - 0.2, o.y + y - 0.08, 0.4, 0.16, 0.05); g.fill(); } peca(g, o.x + 0.04, o.y + 0.12, o.w - 0.08, 0.76, 0.12, '#b9ab8c'); },
    lampiao(g, o) { g.fillStyle = '#2a2420'; bola(g, o.x + 0.5, o.y + 0.5, 0.2); g.fill(); g.strokeStyle = '#8f7a50'; g.lineWidth = 0.05; g.stroke(); g.fillStyle = '#ffdf9c'; bola(g, o.x + 0.5, o.y + 0.5, 0.1); g.fill(); },
    arvore(g, o) { const r = sorteio(o.x * 5 + o.y * 11 + 1); g.fillStyle = 'rgba(20,30,15,.32)'; bola(g, o.x + 0.62, o.y + 0.66, 0.85); g.fill(); for (let i = 0; i < 9; i++) { g.fillStyle = tom('#5c7a45', (r() - 0.5) * 28); const a = r() * TAU, d = r() * 0.42; bola(g, o.x + 0.5 + Math.cos(a) * d, o.y + 0.5 + Math.sin(a) * d, 0.32 + r() * 0.2); g.fill(); } },
    altar(g, o) { peca(g, o.x + 0.06, o.y + 0.12, o.w - 0.12, o.h - 0.24, 0.06, '#d7cfbd'); g.fillStyle = '#c99638'; g.fillRect(o.x + o.w / 2 - 0.05, o.y + 0.2, 0.1, 0.5); g.fillRect(o.x + o.w / 2 - 0.2, o.y + 0.32, 0.4, 0.09); for (const dx of [0.35, o.w - 0.35]) { g.fillStyle = '#efe6cf'; bola(g, o.x + dx, o.y + 0.5, 0.08); g.fill(); } },
    barraca(g, o) { peca(g, o.x + 0.06, o.y + 0.3, o.w - 0.12, o.h - 0.36, 0.05, '#8d6a42'); const n = Math.round(o.w * 3); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#e8dfca' : o.cor || '#b5553f'; g.fillRect(o.x + 0.02 + (i * (o.w - 0.04)) / n, o.y - 0.05, (o.w - 0.04) / n, 0.42); } g.strokeStyle = 'rgba(34,24,14,.6)'; g.lineWidth = 0.04; g.strokeRect(o.x + 0.02, o.y - 0.05, o.w - 0.04, 0.42); },
  };

  // ------------------------------------------------------------------ o chão inteiro (uma vez por mudança de grade)
  const ARVORES = [[47, 14], [50, 16], [52, 13.5], [48.5, 18], [1, 14.5], [0.4, 3], [13, 0.3], [35, 0.4], [44.5, 26.5], [27.6, 26], [15.2, 31.1]];
  function chao(cid) {
    const c = nova(L * RES, A * RES), g = c.getContext('2d');
    g.scale(RES, RES);
    const rnd = sorteio(11);
    g.fillStyle = COR.grama; g.fillRect(0, 0, L, A);
    for (let i = 0; i < 2600; i++) { g.fillStyle = tom(COR.grama, (rnd() - 0.45) * 22); g.beginPath(); g.ellipse(rnd() * L, rnd() * A, 0.1 + rnd() * 0.28, 0.05 + rnd() * 0.12, rnd() * 3, 0, TAU); g.fill(); }
    // a água do porto, embaixo do cais
    g.fillStyle = COR.agua; g.fillRect(0, 33, L, A - 33);
    g.strokeStyle = 'rgba(210,232,238,.22)'; g.lineWidth = 0.05;
    for (let i = 0; i < 90; i++) { const x = rnd() * L, y = 33.4 + rnd() * 2.4; g.beginPath(); g.moveTo(x - 0.3, y); g.quadraticCurveTo(x, y - 0.12, x + 0.3, y); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 33, L, 0.18);
    for (const a of cid.areas) { g.save(); g.beginPath(); g.rect(a.r[0], a.r[1], a.r[2] - a.r[0], a.r[3] - a.r[1]); g.clip(); piso(g, a.piso, a.r, rnd); g.restore(); }
    // barco parado no cais
    g.save(); g.translate(30, 34.4); g.fillStyle = '#5a4130'; g.beginPath(); g.moveTo(-2.2, 0); g.quadraticCurveTo(0, 1.3, 2.4, 0); g.lineTo(2, -0.5); g.lineTo(-1.8, -0.5); g.closePath(); g.fill(); g.strokeStyle = '#2e2118'; g.lineWidth = 0.06; g.stroke(); g.restore();
    for (const a of cid.areas) for (const o of C.moveisDe(cid, a)) (MOVEIS[o.tipo] || MOVEIS.caixote)(g, o);
    for (const [x, y] of ARVORES) MOVEIS.arvore(g, { x, y, w: 1, h: 1 });
    // paredes das salas, com o vão da porta (a vista "por dentro")
    g.lineCap = 'square';
    for (const s of cid.areas) {
      if (s.tipo !== 'sala') continue;
      const [x0, y0, x1, y1] = s.r, segs = [[x0, y0, x1, y0], [x0, y0, x0, y1], [x1, y0, x1, y1], [x0, y1, s.porta, y1], [s.porta + 1, y1, x1, y1]];
      for (const [cor, w, dy] of [['rgba(0,0,0,.35)', 0.42, 0.1], [COR.parede, 0.28, 0], ['#b3aa97', 0.14, 0]]) { g.strokeStyle = cor; g.lineWidth = w; g.beginPath(); for (const [a, b, c2, d] of segs) { g.moveTo(a, b + dy); g.lineTo(c2, d + dy); } g.stroke(); }
      // degrau da porta, como no programa
      g.fillStyle = '#8e877a'; caixa(g, s.porta + 0.08, y1 + 0.02, 0.84, 0.22, 0.05); g.fill();
    }
    return c;
  }

  // ------------------------------------------------------------------ gente
  const carimbos = new Map();
  function carimbo(chave, tam, fn) { let c = carimbos.get(chave); if (!c) { if (carimbos.size > 500) carimbos.clear(); c = nova(tam, tam); fn(c.getContext('2d'), tam); carimbos.set(chave, c); } return c; }
  /** Figurante: cabeça, cabelo e ombros, sem anel nem letra. Ficha tem nome; figurante, não. */
  function figurante(g, f, x, y, esc, t, alfa) {
    const tam = Math.max(12, Math.round(esc * 0.9));
    const c = carimbo('f' + f.roupa + f.cabelo + f.pele + tam, tam, (q) => {
      q.scale(tam / 0.9, tam / 0.9); q.translate(0.45, 0.47);
      q.fillStyle = 'rgba(0,0,0,.34)'; q.beginPath(); q.ellipse(0, 0.31, 0.25, 0.07, 0, 0, TAU); q.fill();
      q.beginPath(); q.moveTo(-0.26, 0.32); q.bezierCurveTo(-0.27, 0.06, -0.17, -0.03, 0, -0.03); q.bezierCurveTo(0.17, -0.03, 0.27, 0.06, 0.26, 0.32); q.closePath();
      q.fillStyle = f.roupa; q.fill(); const l = q.createLinearGradient(0, -0.03, 0, 0.32); l.addColorStop(0, 'rgba(255,255,255,.22)'); l.addColorStop(1, 'rgba(0,0,0,.18)'); q.fillStyle = l; q.fill();
      q.strokeStyle = 'rgba(30,22,16,.85)'; q.lineWidth = 0.045; q.stroke();
      q.fillStyle = f.pele; bola(q, 0, -0.18, 0.13); q.fill();
      q.fillStyle = f.cabelo; q.beginPath(); q.arc(0, -0.18, 0.135, Math.PI * 0.92, Math.PI * 2.08); q.quadraticCurveTo(0, -0.22, -0.125, -0.15); q.closePath(); q.fill();
      q.strokeStyle = 'rgba(30,22,16,.85)'; q.lineWidth = 0.04; bola(q, 0, -0.18, 0.135); q.stroke();
    });
    const balanco = f.anda ? Math.sin(t * 9 + f.fase) : 0;
    g.save(); g.translate(x, y); g.rotate(balanco * 0.07); g.globalAlpha = 0.95 * (alfa === undefined ? 1 : alfa); g.drawImage(c, -0.45, -0.72 - Math.abs(balanco) * 0.03, 0.9, 0.9); g.restore();
  }
  /** Ficha: bola com contorno branco, letra e a setinha para onde olha (a do programa). */
  function ficha(g, f, x, y, esc) {
    const r = 0.42, tam = Math.max(16, Math.round(esc * 1.3));
    const c = carimbo('k' + f.cor + tam, tam, (q) => {
      q.scale(tam / 1.3, tam / 1.3); q.translate(0.65, 0.65);
      q.shadowColor = 'rgba(0,0,0,.55)'; q.shadowBlur = tam * 0.07; q.shadowOffsetY = tam * 0.04; q.fillStyle = '#fff'; bola(q, 0, 0, r); q.fill(); q.shadowColor = 'transparent';
      q.fillStyle = f.cor; bola(q, 0, 0, r - 0.06); q.fill(); const l = q.createLinearGradient(0, -r, 0, r); l.addColorStop(0, 'rgba(255,255,255,.28)'); l.addColorStop(0.55, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(0,0,0,.22)'); q.fillStyle = l; q.fill();
    });
    g.save(); g.translate(x, y - 0.25); g.rotate(f.ang || 0); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(r + 0.17, 0); g.lineTo(r - 0.05, -0.17); g.lineTo(r - 0.05, 0.17); g.closePath(); g.fill(); g.restore();
    g.drawImage(c, x - 0.65, y - 0.9, 1.3, 1.3);
    escrever(g, f.letra, x, y - 0.24, esc * 0.5, '#15110c', null, 700);
  }
  /** Letra no tamanho de pixel da tela. */
  function escrever(g, txt, x, y, px, cor, borda, peso) {
    const t = g.getTransform();
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = (peso || 600) + ' ' + Math.round(px) + "px 'Segoe UI Variable Text','Segoe UI',system-ui,sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    const X = x * t.a + t.e, Y = y * t.d + t.f;
    if (borda) { g.lineJoin = 'round'; g.lineWidth = px * 0.3; g.strokeStyle = borda; g.strokeText(txt, X, Y); }
    g.fillStyle = cor; g.fillText(txt, X, Y); g.restore();
  }
  let halo = null;
  function brilho(g, x, y, r, a) {
    if (!halo) { halo = nova(128, 128); const h = halo.getContext('2d'), q = h.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,196,112,1)'); q.addColorStop(0.4, 'rgba(255,170,80,.34)'); q.addColorStop(1, 'rgba(255,150,60,0)'); h.fillStyle = q; h.fillRect(0, 0, 128, 128); }
    g.globalAlpha = a; g.globalCompositeOperation = 'lighter'; g.drawImage(halo, x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ o retrato da pessoa do censo
  /** Busto de frente, no mesmo traço do boneco: a pele, o cabelo e a roupa batem com quem estava no mapa. */
  function retrato(canvas, p, roupa, fundo) {
    const W = canvas.width, g = canvas.getContext('2d'), R = { ...p.rosto };
    R.corte = p.dela ? (R.corte === 3 ? 1 : R.corte) : (R.corte === 1 ? 0 : R.corte);
    const pele = window.Gente.PELES[R.pele], cabelo = R.grisalho ? '#9a948a' : window.Gente.CABELOS[R.cabelo];
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W); g.scale(W / 100, W / 100);
    const bg = g.createLinearGradient(0, 0, 0, 100); bg.addColorStop(0, mistura(fundo, '#2a2219', 0.55)); bg.addColorStop(1, mistura(fundo, '#14100b', 0.75)); g.fillStyle = bg; caixa(g, 0, 0, 100, 100, 12); g.fill();
    const linha = (cor) => { g.strokeStyle = mistura(cor, '#120c08', 0.7); g.lineWidth = 2.2; g.lineJoin = 'round'; };
    // ombros
    g.beginPath(); g.moveTo(14, 100); g.bezierCurveTo(15, 76, 30, 68, 50, 68); g.bezierCurveTo(70, 68, 85, 76, 86, 100); g.closePath(); g.fillStyle = roupa; g.fill(); linha(roupa); g.stroke();
    g.fillStyle = mistura(roupa, '#ffffff', 0.12); g.beginPath(); g.moveTo(40, 70); g.lineTo(50, 82); g.lineTo(60, 70); g.closePath(); g.fill();
    // pescoço e cabeça
    g.fillStyle = mistura(pele, '#3a2418', 0.18); g.fillRect(43, 56, 14, 14);
    if (R.corte === 1) { g.fillStyle = cabelo; g.beginPath(); g.ellipse(50, 50, 24, 28, 0, Math.PI * 0.95, Math.PI * 2.05); g.lineTo(74, 66); g.lineTo(26, 66); g.closePath(); g.fill(); }
    g.beginPath(); g.ellipse(50, 42, 17, 20, 0, 0, TAU); g.fillStyle = pele; g.fill(); linha(pele); g.stroke();
    // cabelo: curto, comprido, coque ou careca
    g.fillStyle = cabelo;
    if (R.corte !== 3) { g.beginPath(); g.ellipse(50, 36, 18.5, 16, 0, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(52, 30, 33, 40); g.closePath(); g.fill(); }
    if (R.corte === 2) { bola(g, 50, 19, 7); g.fill(); }
    if (R.corte === 3) { g.globalAlpha = 0.7; g.beginPath(); g.ellipse(33.5, 42, 3, 7, 0, 0, TAU); g.ellipse(66.5, 42, 3, 7, 0, 0, TAU); g.fill(); g.globalAlpha = 1; }
    // olhos, nariz, boca
    g.fillStyle = '#2a1d14'; g.strokeStyle = '#2a1d14'; g.lineWidth = 1.8; g.lineCap = 'round';
    for (const dx of [-7, 7]) { if (R.olhos === 0) { bola(g, 50 + dx, 44, 1.9); g.fill(); } else if (R.olhos === 1) { g.beginPath(); g.ellipse(50 + dx, 44, 2.8, 1.6, 0, 0, TAU); g.fill(); } else { g.beginPath(); g.moveTo(50 + dx - 3, 44); g.quadraticCurveTo(50 + dx, 46, 50 + dx + 3, 44); g.stroke(); } }
    g.strokeStyle = mistura(pele, '#3a2418', 0.45); g.beginPath(); g.moveTo(50, 46); g.lineTo(48.5, 51); g.lineTo(51, 51.5); g.stroke();
    g.strokeStyle = '#5a3328'; g.beginPath(); g.moveTo(45.5, 55.5); g.quadraticCurveTo(50, 57.5, 54.5, 55.5); g.stroke();
    if (R.barba) { g.fillStyle = cabelo; g.globalAlpha = 0.92; g.beginPath(); g.moveTo(34, 46); g.quadraticCurveTo(36, 64, 50, 64); g.quadraticCurveTo(64, 64, 66, 46); g.quadraticCurveTo(62, 57, 55, 58); g.quadraticCurveTo(50, 55, 45, 58); g.quadraticCurveTo(38, 57, 34, 46); g.fill(); g.globalAlpha = 1; }
  }

  window.Arte = { RES, COR, nova, sorteio, tom, mistura, caixa, bola, chao, figurante, ficha, escrever, brilho, retrato, MOVEIS };
})();

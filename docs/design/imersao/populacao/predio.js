/*
 * A SALA QUE PARECE PRÉDIO. Vista "de cima, um pouco de frente" (oblíqua): o chão da sala fica no lugar do mapa,
 * a fachada de baixo sobe com a altura dos andares e o telhado vai junto, lá em cima. A porta da fachada cai
 * exatamente na porta do mapa. Uma fileira de janelas por andar, porta no térreo, sombra mais comprida quanto
 * mais alto, janelas acesas à Noite. O corte ao entrar baixa a fachada até um toco de parede e tira o telhado.
 * Desenho cacheado por prédio (só refaz quando muda andar, hora, material ou efeito).
 */
(function () {
  'use strict';
  const { RES: PX, nova, sorteio, tom, mistura, caixa, bola } = window.Arte;
  const BEIRAL = 0.25, TOCO = 0.34;
  const PAREDES = { reboco: '#d8cbb0', pedra: '#9d968a', enxaimel: '#e0d4b8', madeira: '#8b6b47' };
  const cache = new Map();
  const esquecer = () => cache.clear();

  /** Prédio = sala com fachada, ou casinha do pincel livre. Devolve as peças a desenhar (a torre do templo é uma peça a mais). */
  function pecas(cid, b) {
    const ef = cid.efeitos, hA = ef.altura.liga ? ef.altura.valor : 0;
    const [x0, y0, x1, y1] = b.r, H = b.andares * hA;
    const lista = [{ r: b.r, H, principal: true }];
    if (b.variacao === 'templo' && hA) { const cx = b.porta + 0.5; lista.push({ r: [cx - 1.3, y1 - 2.6, cx + 1.3, y1], H: H + 2.6 * hA, torre: true }); }
    return lista;
  }
  const alturaDe = (cid, b) => Math.max(...pecas(cid, b).map((p) => p.H));
  /** O retângulo que o prédio fechado ocupa na tela, em casas: do pé da fachada até a ponta do telhado. */
  function caixaDe(cid, b) {
    let top = Infinity;
    for (const p of pecas(cid, b)) top = Math.min(top, p.r[1] - p.H - BEIRAL - (p.torre ? 0.9 : 0));
    return [b.r[0] - BEIRAL, top, b.r[2] + BEIRAL, b.r[3]];
  }

  // ------------------------------------------------------------------ a fachada (a parede da frente, de pé)
  function parede(g, mat, cor, w, H, hA, rnd) {
    g.fillStyle = cor; g.fillRect(0, 0, w, H);
    if (mat === 'pedra') {
      for (let y = 0; y < H; y += 0.28) for (let x = -((y / 0.28) % 2) * 0.3; x < w; x += 0.6) { g.fillStyle = tom(cor, (rnd() - 0.5) * 22); caixa(g, Math.max(0, x) + 0.02, y + 0.02, Math.min(w, x + 0.6) - Math.max(0, x) - 0.04, 0.24, 0.04); g.fill(); }
    } else if (mat === 'madeira') {
      for (let x = 0; x < w; x += 0.24) { g.fillStyle = tom(cor, (rnd() - 0.5) * 20); g.fillRect(x + 0.01, 0, 0.22, H); }
    } else {
      for (let i = 0; i < w * H * 6; i++) { g.fillStyle = 'rgba(80,60,40,' + (0.03 + rnd() * 0.05) + ')'; g.fillRect(rnd() * w, rnd() * H, 0.08 + rnd() * 0.2, 0.04); }
    }
    if (mat === 'enxaimel' && hA) {
      g.strokeStyle = '#5b4230'; g.lineWidth = 0.09;
      for (let y = H; y > 0.01; y -= hA) { g.beginPath(); g.moveTo(0, y - 0.045); g.lineTo(w, y - 0.045); g.stroke(); }
      for (let x = 0.05; x < w; x += 1.25) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = H - hA; y > -0.01; y -= hA) for (let x = 0.05; x + 1.25 < w; x += 2.5) { g.beginPath(); g.moveTo(x, y + hA); g.lineTo(x + 1.25, y); g.stroke(); }
    }
    if ((mat === 'reboco' || mat === 'pedra') && hA) { g.fillStyle = tom(cor, -26); for (let y = H - hA; y > 0.05; y -= hA) g.fillRect(0, y - 0.04, w, 0.08); }
  }
  function janela(g, x, y, w, h, acesa) {
    g.fillStyle = '#e6dac0'; caixa(g, x - 0.05, y - 0.05, w + 0.1, h + 0.1, 0.03); g.fill();
    g.fillStyle = acesa ? '#ffcf7a' : '#2f3a46'; g.fillRect(x, y, w, h);
    if (!acesa) { g.fillStyle = 'rgba(190,215,230,.22)'; g.fillRect(x + 0.03, y + 0.03, w * 0.35, h * 0.4); }
    g.strokeStyle = acesa ? 'rgba(150,90,30,.55)' : 'rgba(230,218,192,.85)'; g.lineWidth = 0.035; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
    g.fillStyle = '#8f8676'; g.fillRect(x - 0.08, y + h + 0.03, w + 0.16, 0.06);
  }
  function porta(g, x, y, w, h) {
    g.fillStyle = '#25211d'; caixa(g, x - 0.06, y - 0.06, w + 0.12, h + 0.06, 0.04); g.fill();
    g.fillStyle = '#7a5836'; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(40,26,14,.55)'; g.lineWidth = 0.03; for (let px = x + w / 4; px < x + w - 0.01; px += w / 4) { g.beginPath(); g.moveTo(px, y); g.lineTo(px, y + h); g.stroke(); }
    g.fillStyle = '#3a2f26'; g.fillRect(x, y + h * 0.22, w * 0.22, 0.05); g.fillRect(x, y + h * 0.72, w * 0.22, 0.05);
    g.fillStyle = '#f0c869'; bola(g, x + w * 0.8, y + h * 0.55, 0.045); g.fill();
    g.fillStyle = '#8e877a'; caixa(g, x - 0.12, y + h, w + 0.24, 0.1, 0.03); g.fill();
  }
  /** A placa do estabelecimento, pendurada ao lado da porta. O desenho diz a função de longe. */
  function placa(g, x, y, icone) {
    g.strokeStyle = '#3a2f26'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(x - 0.05, y - 0.12); g.lineTo(x + 0.55, y - 0.12); g.moveTo(x + 0.1, y - 0.12); g.lineTo(x + 0.1, y); g.moveTo(x + 0.45, y - 0.12); g.lineTo(x + 0.45, y); g.stroke();
    g.fillStyle = '#6d4e30'; caixa(g, x - 0.02, y, 0.6, 0.42, 0.06); g.fill(); g.strokeStyle = '#2e2117'; g.lineWidth = 0.035; g.stroke();
    g.fillStyle = '#f3d79a'; g.strokeStyle = '#f3d79a'; g.lineWidth = 0.05; const cx = x + 0.28, cy = y + 0.21;
    if (icone === 'caneca') { g.fillRect(cx - 0.11, cy - 0.11, 0.17, 0.22); g.beginPath(); g.arc(cx + 0.08, cy, 0.07, -1.4, 1.4); g.stroke(); }
    else if (icone === 'martelo') { g.fillRect(cx - 0.14, cy - 0.12, 0.28, 0.09); g.fillRect(cx - 0.025, cy - 0.04, 0.05, 0.18); }
    else if (icone === 'peixe') { g.beginPath(); g.ellipse(cx - 0.02, cy, 0.13, 0.065, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(cx + 0.1, cy); g.lineTo(cx + 0.18, cy - 0.07); g.lineTo(cx + 0.18, cy + 0.07); g.fill(); }
    else if (icone === 'cama') { g.fillRect(cx - 0.15, cy, 0.3, 0.06); g.fillRect(cx - 0.15, cy - 0.1, 0.06, 0.16); g.fillRect(cx - 0.08, cy - 0.06, 0.12, 0.06); }
    else { bola(g, cx, cy + 0.03, 0.1); g.fill(); g.fillRect(cx - 0.04, cy - 0.13, 0.08, 0.06); }
  }
  function fachada(cid, b, p, hora) {
    const ef = cid.efeitos, hA = ef.altura.valor, w = p.r[2] - p.r[0], H = p.H, noite = hora === 'N' && ef.janelas.liga;
    const chave = ['f', b.id, p.torre ? 't' : 'm', w, H.toFixed(2), b.parede, b.corParede, noite ? ef.janelas.valor : -1, b.estab ? b.estab.funcao + b.estab.placa : ''].join('|');
    let s = cache.get(chave);
    if (s) return s;
    const c = nova(w * PX, Math.max(1, H) * PX + 2), g = c.getContext('2d'), rnd = sorteio(b.id.length * 97 + w * 13 + (p.torre ? 5 : 0));
    g.scale(PX, PX);
    const cor = b.corParede || PAREDES[b.parede] || PAREDES.reboco, acesas = [];
    parede(g, b.parede, cor, w, H, hA, rnd);
    const andares = Math.round(H / hA), luz = sorteio(b.id.charCodeAt(0) * 31 + (p.torre ? 9 : 1));
    const portaX = b.porta - p.r[0];
    for (let k = 0; k < andares; k++) {
      const yBase = H - k * hA, jh = hA * 0.46, jw = Math.min(0.5, hA * 0.55), jy = yBase - hA * 0.72;
      if (p.torre && k < b.andares) continue; // a torre só abre janela acima do corpo do templo
      const n = Math.max(1, Math.floor(w / 1.4)), passo = w / n;
      for (let i = 0; i < n; i++) {
        const cx = passo * (i + 0.5);
        if (k === 0 && !p.torre && Math.abs(cx - (portaX + 0.5)) < 0.95) continue;
        const acesa = noite && luz() * 100 < ef.janelas.valor;
        if (p.torre && k === andares - 1) { g.fillStyle = '#1f1a16'; caixa(g, cx - 0.3, jy - 0.1, 0.6, jh + 0.1, [0.3, 0.3, 0, 0]); g.fill(); g.fillStyle = '#c99638'; bola(g, cx, jy + jh * 0.45, 0.17); g.fill(); continue; }
        janela(g, cx - jw / 2, jy, jw, jh, acesa);
        if (acesa) acesas.push([p.r[0] + cx - jw / 2, jy, jw, jh]);
      }
      if (b.variacao === 'sobrado' && b.bairro === 'nobreza' && k === 1) { g.fillStyle = '#3a2f26'; g.fillRect(w * 0.25, yBase - 0.12, w * 0.5, 0.08); for (let x = w * 0.25; x <= w * 0.75; x += 0.18) g.fillRect(x, yBase - 0.34, 0.035, 0.24); g.fillRect(w * 0.25, yBase - 0.36, w * 0.5, 0.04); }
    }
    if (p.principal && H > 0.01) {
      const ph = Math.min(hA * 0.8, 0.82), pw = 0.74;
      porta(g, portaX + (1 - pw) / 2, H - ph, pw, ph);
      if (b.estab && b.estab.placa && b.estab.funcao !== 'templo') placa(g, Math.min(w - 0.65, portaX + 1.05), H - ph - 0.05, window.Cidade.FUNCOES[b.estab.funcao].icone);
    }
    g.fillStyle = tom(cor, -40); g.fillRect(0, H - 0.1, w, 0.1);
    const sombraBeiral = g.createLinearGradient(0, 0, 0, 0.3); sombraBeiral.addColorStop(0, 'rgba(20,12,6,.45)'); sombraBeiral.addColorStop(1, 'rgba(20,12,6,0)'); g.fillStyle = sombraBeiral; g.fillRect(0, 0, w, 0.3);
    g.strokeStyle = mistura(cor.startsWith('#') ? cor : '#d8cbb0', '#120c08', 0.72); g.lineWidth = 0.06; g.strokeRect(0.03, 0.03, w - 0.06, H - 0.03);
    s = { c, w, H, acesas };
    cache.set(chave, s);
    return s;
  }

  // ------------------------------------------------------------------ o telhado (4 águas, visto de cima)
  function telhado(cid, b, p) {
    const torre = !!p.torre, cor = torre ? '#5b6670' : b.teto, palha = b.modelo === 'palha';
    const w = p.r[2] - p.r[0] + BEIRAL * 2, h = p.r[3] - p.r[1] + BEIRAL * 2, chamine = !torre && b.estab && (b.estab.funcao === 'taverna' || b.estab.funcao === 'ferraria');
    const chave = ['t', b.id, torre, w, h, cor, palha, chamine].join('|');
    let s = cache.get(chave);
    if (s) return s;
    const extra = torre ? 0.9 : 0, c = nova(w * PX, (h + extra) * PX), g = c.getContext('2d');
    g.scale(PX, PX); g.translate(0, extra);
    const m = Math.min(w, h) / 2, horiz = w >= h;
    const R = horiz ? [[m, m], [w - m, m]] : [[m, m], [m, h - m]];
    const aguas = horiz
      ? [{ pts: [[0, 0], [w, 0], R[1], R[0]], d: 14, lin: 'h' }, { pts: [[0, h], [w, h], R[1], R[0]], d: -8, lin: 'h' }, { pts: [[0, 0], R[0], [0, h]], d: 8, lin: 'v' }, { pts: [[w, 0], R[1], [w, h]], d: -18, lin: 'v' }]
      : [{ pts: [[0, 0], [0, h], R[1], R[0]], d: 8, lin: 'v' }, { pts: [[w, 0], [w, h], R[1], R[0]], d: -18, lin: 'v' }, { pts: [[0, 0], R[0], [w, 0]], d: 14, lin: 'h' }, { pts: [[0, h], R[1], [w, h]], d: -8, lin: 'h' }];
    const rnd = sorteio(w * 100 + h * 7 + cor.length);
    for (const a of aguas) {
      g.save(); g.beginPath(); a.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = tom(cor, a.d); g.fill(); g.clip();
      g.strokeStyle = tom(cor, a.d - (palha ? 18 : 24)); g.lineWidth = palha ? 0.03 : 0.045;
      if (a.lin === 'h') for (let y = 0.11; y < h; y += palha ? 0.12 : 0.22) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); if (!palha) for (let x = (y * 7) % 0.3; x < w; x += 0.3) { g.fillStyle = tom(cor, a.d + (rnd() - 0.5) * 16); g.fillRect(x, y - 0.2, 0.26, 0.17); } }
      else for (let x = 0.11; x < w; x += palha ? 0.12 : 0.22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); if (!palha) for (let y = (x * 7) % 0.3; y < h; y += 0.3) { g.fillStyle = tom(cor, a.d + (rnd() - 0.5) * 16); g.fillRect(x - 0.2, y, 0.17, 0.26); } }
      g.restore();
    }
    g.strokeStyle = tom(cor, 34); g.lineWidth = 0.07; g.beginPath(); g.moveTo(R[0][0], R[0][1]); g.lineTo(R[1][0], R[1][1]); g.stroke();
    g.strokeStyle = tom(cor, 14); g.lineWidth = 0.04; g.beginPath(); for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { const q = R[Math.hypot(x - R[0][0], y - R[0][1]) < Math.hypot(x - R[1][0], y - R[1][1]) ? 0 : 1]; g.moveTo(x, y); g.lineTo(q[0], q[1]); } g.stroke();
    g.strokeStyle = mistura(cor, '#120c08', 0.6); g.lineWidth = 0.06; g.strokeRect(0.03, 0.03, w - 0.06, h - 0.06);
    if (torre) { g.fillStyle = '#c99638'; g.fillRect(w / 2 - 0.035, -0.85, 0.07, 0.9); g.fillRect(w / 2 - 0.2, -0.6, 0.4, 0.07); }
    if (chamine) { const x = w * 0.7, y = m * 0.55; g.fillStyle = '#8a4f3d'; g.fillRect(x, y, 0.42, 0.42); g.fillStyle = '#2a1d16'; g.fillRect(x + 0.07, y + 0.07, 0.28, 0.28); g.strokeStyle = '#3a2219'; g.lineWidth = 0.04; g.strokeRect(x, y, 0.42, 0.42); }
    s = { c, w, h, extra };
    cache.set(chave, s);
    return s;
  }

  // ------------------------------------------------------------------ sombra no chão
  const SOL = { D: [0.42, 0.2], T: [0.95, 0.32], N: [0.22, 0.12] };
  function sombra(g, cid, b, hora) {
    const ef = cid.efeitos;
    if (!ef.sombra.liga) return;
    const k = ef.sombra.valor / 100, [sx, sy] = SOL[hora];
    for (const p of pecas(cid, b)) {
      const H = Math.max(p.H, 0.35), dx = sx * H * k, dy = sy * H * k, [x0, y0, x1, y1] = p.r;
      g.fillStyle = hora === 'N' ? 'rgba(8,10,24,.18)' : 'rgba(22,16,10,' + (hora === 'T' ? 0.3 : 0.26) + ')';
      g.beginPath(); g.moveTo(x1, y0); g.lineTo(x1 + dx, y0 + dy); g.lineTo(x1 + dx, y1 + dy); g.lineTo(x0 + dx, y1 + dy); g.lineTo(x0, y1); g.lineTo(x1, y1); g.closePath(); g.fill();
    }
  }

  // ------------------------------------------------------------------ o prédio na mesa, com o corte
  /**
   * `k` = quanto do corte já aconteceu (0 fechado, 1 aberto). A fachada desce até o toco de parede e o telhado sobe e some.
   * Devolve as janelas acesas (em casas) para a luz da noite.
   */
  function desenhar(g, cid, b, k, op) {
    const acesas = [], kk = k, veu = op.alfa === undefined ? 1 : op.alfa; // a curva já vem do decaimento em mapa.js; veu < 1 = translúcido
    g.save(); g.globalAlpha = veu;
    for (const p of pecas(cid, b)) {
      const [x0, , x1, y1] = p.r, w = x1 - x0;
      if (p.H > 0.01) {
        const f = fachada(cid, b, p, op.hora), visivel = Math.min(p.H, TOCO + (p.H - TOCO) * (1 - kk)), corte = p.H - visivel;
        if (visivel > 0.01) g.drawImage(f.c, 0, corte * PX, f.c.width, visivel * PX, x0, y1 - visivel, w, visivel);
        if (k < 0.5) for (const a of f.acesas) acesas.push([a[0], y1 - p.H + a[1], a[2], a[3]]);
        if (k > 0 && visivel < p.H) { g.fillStyle = 'rgba(37,33,29,.9)'; g.fillRect(x0, y1 - visivel - 0.06, w, 0.08); }
      }
      if (kk < 0.995) {
        const t = telhado(cid, b, p), sobe = op.reduzido ? 0 : kk * 0.9;
        g.save(); g.globalAlpha = (1 - kk) * veu;
        g.drawImage(t.c, x0 - BEIRAL, p.r[1] - p.H - BEIRAL - t.extra - sobe, t.w, t.h + t.extra);
        if (op.tinta) { g.fillStyle = op.tinta; g.globalAlpha = (1 - kk) * 0.34 * veu; caixa(g, x0 - BEIRAL, p.r[1] - p.H - BEIRAL - sobe, t.w, t.h, 0.12); g.fill(); g.globalAlpha = (1 - kk) * veu; g.strokeStyle = op.tinta; g.lineWidth = 0.09; g.setLineDash([0.3, 0.18]); g.stroke(); g.setLineDash([]); }
        g.restore();
      }
    }
    g.restore();
    return veu < 1 ? [] : acesas;
  }
  /** O ponto mais alto do telhado principal, para o rótulo e para o fogo. */
  function topo(cid, b) { const p = pecas(cid, b)[0]; return { x: (p.r[0] + p.r[2]) / 2, y: p.r[1] - p.H + (p.r[3] - p.r[1]) / 2 }; }

  /** O incêndio: línguas de fogo na cumeeira e uma coluna de fumaça. Sem estado: tudo sai do relógio. */
  function fogo(g, cid, b, t, reduzido) {
    const p = pecas(cid, b)[0], cx = (p.r[0] + p.r[2]) / 2, cy = p.r[1] - p.H + (p.r[3] - p.r[1]) / 2, w = p.r[2] - p.r[0];
    for (let i = 0; i < 22; i++) {
      const fase = ((reduzido ? 0.5 : t * 0.35) + i / 22) % 1, x = cx + Math.sin(i * 7.31) * w * 0.3 + fase * 1.6, y = cy - 0.5 - fase * 4.2, r = 0.35 + fase * 1.1;
      g.fillStyle = 'rgba(70,62,58,' + (0.42 * (1 - fase)) + ')'; bola(g, x, y, r); g.fill();
    }
    for (let i = 0; i < 7; i++) {
      const x = cx + (i - 3) * w * 0.1, fl = reduzido ? 0.8 : 0.7 + 0.3 * Math.sin(t * 11 + i * 2.1), h = (0.7 + (i % 3) * 0.25) * fl;
      g.fillStyle = '#e8743a'; g.beginPath(); g.moveTo(x - 0.28, cy + 0.2); g.quadraticCurveTo(x - 0.15, cy - h * 0.6, x, cy - h); g.quadraticCurveTo(x + 0.15, cy - h * 0.6, x + 0.28, cy + 0.2); g.fill();
      g.fillStyle = '#ffd27a'; g.beginPath(); g.moveTo(x - 0.13, cy + 0.2); g.quadraticCurveTo(x, cy - h * 0.45, x + 0.13, cy + 0.2); g.fill();
    }
    window.Arte.brilho(g, cx, cy, Math.max(3, w * 0.55), 0.55);
  }

  window.Predio = { BEIRAL, TOCO, PAREDES, pecas, alturaDe, caixaDe, sombra, desenhar, topo, fogo, esquecer };
})();

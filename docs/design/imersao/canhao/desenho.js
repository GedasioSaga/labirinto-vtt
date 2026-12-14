/*
 * O desenho do forte: chão, paredes, fichas e canhões. Os canhões e os móveis são recortes da arte do programa;
 * o morteiro e o canhão órgão são versões simples no mesmo estilo.
 */
(function () {
  'use strict';

  const C = window.Contas;
  const R = window.Regras;
  const M = window.Modelos;
  const { limitar } = C;
  const CASA = 48;
  /** A cor da noite entra em duas demãos: uma no chão pronto, outra por cima de parede e canhão. */
  const LUAR = '#97a4c7';
  /** Casas de chão a mais em volta do mapa. */
  const G = 6;
  const GD = 16;
  const VOLTA = Math.PI * 2;

  /* x, y: canto do recorte em casas, a partir do pino do canhão. t: tamanho do desenho no mapa. */
  const RECORTES = {
    muralha: { w: 210, h: 107, x0: -84, y0: -43, s: 1.25 }, muralhaRecuada: { w: 213, h: 107, x0: -84, y0: -43, s: 1.25 },
    morteiro: { w: 137, h: 98, x0: -63, y0: -39, s: 1.25 }, orgao: { w: 169, h: 135, x0: -79, y0: -54, s: 1.25 },
    antiaereo: { w: 213, h: 198, x0: -85, y0: -85, s: 1.25 }, jato: { w: 193, h: 126, x0: -140, y0: -57, s: 1.1 },
    gigante: { w: 480, h: 155, x0: -329, y0: -107, s: 0.72 }, giganteAberto: { w: 483, h: 155, x0: -333, y0: -107, s: 0.72 },
    muro: { w: 262, h: 76, x0: -117, y0: -32, s: 1.1 }, muroQuebrado: { w: 262, h: 76, x0: -117, y0: -32, s: 1.1 },
    barril: { w: 78, h: 76, x0: -32, y0: -32, s: 1 }, caixas: { w: 139, h: 128, x0: -66, y0: -59, s: 1 }, balas: { w: 65, h: 65, x0: -32, y0: -32, s: 1 },
    sacos: { w: 134, h: 68, x0: -63, y0: -33, s: 1 }, bandeira: { w: 129, h: 103, x0: -47, y0: -39, s: 1 },
  };
  const AJUSTE = { muralha: { t: 1, dx: 0 }, morteiro: { t: 1.05, dx: 0 }, orgao: { t: 1, dx: 0 }, antiaereo: { t: 0.86, dx: 0 }, jato: { t: 0.86, dx: 1.35 }, gigante: { t: 0.52, dx: 3.0 } };
  const CHAOS = ['chao-lajotas-escuras', 'chao-pedra-musgo', 'chao-madeira-gasta'];
  const img = {};
  /** Pixels por casa na tela que está sendo pintada agora. */
  let escala = 48;

  function carregar() {
    const nomes = Object.keys(RECORTES).concat(CHAOS);
    return Promise.all(nomes.map((n) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = () => ok(); i.src = 'arte/' + n + '.webp'; img[n] = i; })));
  }
  const tela = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

  /**
   * Cópias menores de cada desenho, feitas uma vez. Reduzir na hora, em todo quadro, pesava na placa de vídeo;
   * com a cópia do tamanho certo o desenho sai nítido e barato. `alvo` = quanto do tamanho original vai aparecer.
   */
  const copias = new Map();
  function copia(fonte, alvo) {
    let c = copias.get(fonte);
    if (!c) { const w = fonte.naturalWidth || fonte.width; const h = fonte.naturalHeight || fonte.height; c = [fonte]; for (const k of [0.5, 0.25]) { const q = tela(w * k, h * k); const x = q.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(fonte, 0, 0, q.width, q.height); c.push(q); } copias.set(fonte, c); }
    return alvo > 0.62 ? c[0] : alvo > 0.31 ? c[1] : c[2];
  }

  /** O recorte no lugar, com a casa valendo 1 no contexto. */
  function por(ctx, n, t, dx) {
    const r = RECORTES[n]; const k = t || 1; const i = img[n];
    if (i && i.naturalWidth) ctx.drawImage(copia(i, (escala * k) / r.s / 56), (r.x0 / 56) * k + (dx || 0), (r.y0 / 56) * k, (r.w / r.s / 56) * k, (r.h / r.s / 56) * k);
  }
  /** A sombra do canhão, do mesmo recorte: separada para cair sempre para o mesmo lado quando ele gira. */
  const sombras = {};
  function sombraDe(n) {
    if (sombras[n]) return sombras[n];
    const r = RECORTES[n]; const c = tela(r.w + 24, r.h + 24); const x = c.getContext('2d');
    x.filter = 'blur(4px)'; x.drawImage(img[n], 12, 12); x.filter = 'none';
    x.globalCompositeOperation = 'source-in'; x.fillStyle = '#07060a'; x.fillRect(0, 0, c.width, c.height);
    sombras[n] = c;
    return c;
  }

  /** Faz todas as cópias antes de a página abrir, para o primeiro tiro não engasgar. */
  function aquecer(chaos) {
    const x = tela(64, 64).getContext('2d');
    const passa = (f) => { copia(f, 1); for (const c of copias.get(f)) x.drawImage(c, 0, 0, 64, 64); };
    for (const n of Object.keys(RECORTES)) if (img[n].naturalWidth) { passa(img[n]); if (n in AJUSTE || n === 'muralhaRecuada' || n === 'giganteAberto') passa(sombraDe(n)); }
    chaos.forEach(passa);
  }

  /* ---------------------------------------------------------------- o chão, pintado uma vez */

  function ladrilhar(ctx, n, x, y, w, h, casas, escuro) {
    const p = tela(casas * CASA, casas * CASA); const q = p.getContext('2d');
    q.imageSmoothingQuality = 'high';
    if (img[n].naturalWidth) q.drawImage(img[n], 0, 0, p.width, p.height);
    ctx.save(); ctx.beginPath(); ctx.rect(x * CASA, y * CASA, w * CASA, h * CASA); ctx.clip();
    ctx.fillStyle = ctx.createPattern(p, 'repeat'); ctx.fillRect(x * CASA, y * CASA, w * CASA, h * CASA);
    if (escuro) { ctx.fillStyle = escuro; ctx.fillRect(x * CASA, y * CASA, w * CASA, h * CASA); }
    ctx.restore();
  }

  function pintarChao(noite) {
    const { w, h, bateria, paiol } = M.MAPA;
    const c = tela((w + G + GD) * CASA, (h + G * 2) * CASA); const ctx = c.getContext('2d');
    const r = C.sorteio(41);
    // o chão continua além do mapa: a vista nunca mostra uma beirada preta
    ctx.translate(G * CASA, G * CASA); const L = G * CASA;
    // o mar
    const g = ctx.createLinearGradient(0, 0, 2.6 * CASA, 0); g.addColorStop(0, '#173a4a'); g.addColorStop(1, '#2c6070');
    ctx.fillStyle = g; ctx.fillRect(-L, -L, 3 * CASA + L, h * CASA + L * 2);
    ctx.lineCap = 'round';
    for (let i = 0; i < 330; i += 1) { const x = -L + r() * (2.2 * CASA + L); const y = -L + r() * (h * CASA + L * 2); const l = 8 + r() * 22; ctx.strokeStyle = 'rgba(190,222,224,' + (0.08 + r() * 0.16) + ')'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l / 2, y - 4, x + l, y); ctx.stroke(); }
    // o pátio
    ladrilhar(ctx, 'chao-pedra-musgo', 2.4, -G, w - 2.4 + GD, h + G * 2, 8, 'rgba(28,24,20,0.2)');
    for (let i = 0; i < 40; i += 1) { const x = (4 + r() * (w + 8)) * CASA; const y = r() * h * CASA; const q = (1.2 + r() * 3) * CASA; const z = ctx.createRadialGradient(x, y, 0, x, y, q); const cl = r() > 0.5; z.addColorStop(0, cl ? 'rgba(220,206,170,0.1)' : 'rgba(16,14,18,0.16)'); z.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = z; ctx.fillRect(x - q, y - q, q * 2, q * 2); }
    // a bateria: um degrau acima do pátio
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 14; ctx.shadowOffsetX = 6; ctx.shadowOffsetY = 7; ctx.fillStyle = '#222'; ctx.fillRect(bateria.x * CASA, bateria.y * CASA, bateria.w * CASA, bateria.h * CASA); ctx.restore();
    ladrilhar(ctx, 'chao-lajotas-escuras', bateria.x, bateria.y, bateria.w, bateria.h, 8, 'rgba(255,236,200,0.07)');
    ctx.strokeStyle = 'rgba(214,206,188,0.42)'; ctx.lineWidth = 3; ctx.strokeRect(bateria.x * CASA + 1.5, bateria.y * CASA + 1.5, bateria.w * CASA - 3, bateria.h * CASA - 3);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.5; ctx.strokeRect(bateria.x * CASA + 5, bateria.y * CASA + 5, bateria.w * CASA - 10, bateria.h * CASA - 10);
    // o paiol por dentro (só a tela do mestre mostra)
    ladrilhar(ctx, 'chao-madeira-gasta', paiol.x, paiol.y, paiol.w, paiol.h, 8, 'rgba(20,14,8,0.25)');
    // a grade da casa
    ctx.strokeStyle = 'rgba(12,12,14,0.14)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = 3; x < w + GD; x += 1) { ctx.moveTo(x * CASA + 0.5, -L); ctx.lineTo(x * CASA + 0.5, h * CASA + L); }
    for (let y = 1 - G; y < h + G; y += 1) { ctx.moveTo(2.6 * CASA, y * CASA + 0.5); ctx.lineTo((w + GD) * CASA, y * CASA + 0.5); }
    ctx.stroke();
    // a muralha do lado do mar e os móveis
    ctx.save(); ctx.scale(CASA, CASA);
    for (let i = -2; i < 6; i += 1) { ctx.save(); ctx.translate(2.75, 3.6 + i * 4.2); ctx.rotate(-Math.PI / 2); por(ctx, 'muro'); ctx.restore(); }
    const moveis = [['balas', 5.6, 8.6, 0], ['balas', 6.7, 8.6, 0], ['barril', 4.0, 7.4, 0], ['barril', 4.9, 7.0, 0.5], ['caixas', 5.0, 16.6, 0], ['sacos', 9.1, 4.2, Math.PI / 2], ['sacos', 9.1, 6.3, Math.PI / 2], ['sacos', 9.1, 17.4, Math.PI / 2], ['bandeira', 3.9, 2.6, 0], ['barril', 24.2, 1.8, 0], ['barril', 23.3, 1.7, 0.4], ['caixas', 20.4, 2.5, 0], ['balas', 24.2, 13.2, 0], ['barril', 12.6, 18.6, 0.2], ['barril', 13.5, 18.9, 0], ['caixas', 20.6, 18.2, 0.3], ['sacos', 17.6, 1.6, 0.1]];
    for (const [n, x, y, a] of moveis) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); por(ctx, n, n === 'caixas' ? 0.9 : 0.92); ctx.restore(); }
    ctx.restore();
    if (noite) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = LUAR; ctx.fillRect(-L, -L, c.width, c.height); ctx.globalCompositeOperation = 'source-over'; }
    return c;
  }

  function chaoNaVista(ctx, V, chao, noite) {
    const z = V.z; const x = V.ox - G * z; const y = V.oy - G * z; escala = z * V.dpr;
    ctx.imageSmoothingQuality = 'low';
    if (x > -20) { ctx.fillStyle = noite ? '#0e253a' : '#173a4a'; ctx.fillRect(-20, -20, x + 22, V.h + 40); }
    ctx.drawImage(copia(chao, escala / CASA), x, y, (M.MAPA.w + G + GD) * z, (M.MAPA.h + G * 2) * z);
  }

  /* ---------------------------------------------------------------- a vista: casa vira pixel */

  function novaVista(canvas) {
    const V = { canvas, ctx: canvas.getContext('2d'), w: 1, h: 1, dpr: 1, z: 30, cx: 10, cy: 10, vz: 0, vx: 0, vy: 0, ox: 0, oy: 0, livre: { l: 0, r: 0, t: 0, b: 0 }, chao: null, pronta: false };
    V.px = (x) => V.ox + x * V.z;
    V.py = (y) => V.oy + y * V.z;
    V.casaX = (px) => (px - V.ox + V.tx) / V.z;
    V.casaY = (py) => (py - V.oy + V.ty) / V.z;
    V.tx = 0; V.ty = 0;
    return V;
  }
  /** Ajusta o tamanho do canvas. Só mexe nele quando a caixa mudou de verdade. */
  function medir(V) {
    const r = V.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width)); const h = Math.max(1, Math.round(r.height));
    if (w !== V.w || h !== V.h || dpr !== V.dpr) { V.w = w; V.h = h; V.dpr = dpr; V.canvas.width = Math.round(w * dpr); V.canvas.height = Math.round(h * dpr); V.pronta = false; }
  }
  /** Para onde a câmera quer ir: a caixa inteira dentro do espaço livre da tela. */
  function enquadrar(V, caixa, zMax) {
    const l = V.livre; const w = V.w - l.l - l.r; const h = V.h - l.t - l.b;
    const z = limitar(Math.min(w / (caixa.x1 - caixa.x0), h / (caixa.y1 - caixa.y0)), 6, zMax || 46);
    const cx = (caixa.x0 + caixa.x1) / 2; const cy = (caixa.y0 + caixa.y1) / 2;
    return { z, cx, cy };
  }
  /** Mola sem rebote: pode trocar de alvo no meio sem pulo. */
  function moverVista(V, alvo, dt, calmo) {
    if (!V.pronta || calmo) { V.z = alvo.z; V.cx = alvo.cx; V.cy = alvo.cy; V.vz = V.vx = V.vy = 0; V.pronta = true; }
    else {
      // abre depressa, para o lugar já estar parado enquanto a mira ainda gira
      const w = alvo.z > V.z ? 10 : 11; let resta = Math.min(dt, 0.05);
      while (resta > 0) {
        const h = Math.min(resta, 1 / 120); resta -= h;
        for (const [p, v] of [['z', 'vz'], ['cx', 'vx'], ['cy', 'vy']]) { V[v] += (w * w * (alvo[p] - V[p]) - 2 * w * V[v]) * h; V[p] += V[v] * h; }
      }
      // chegou: encosta no lugar certo e para de vez
      if (Math.abs(alvo.z - V.z) < 0.02 && Math.abs(alvo.cx - V.cx) + Math.abs(alvo.cy - V.cy) < 0.004 && Math.abs(V.vz) < 0.1) { V.z = alvo.z; V.cx = alvo.cx; V.cy = alvo.cy; V.vz = V.vx = V.vy = 0; }
    }
    const l = V.livre;
    V.ox = l.l + (V.w - l.l - l.r) / 2 - V.cx * V.z;
    V.oy = l.t + (V.h - l.t - l.b) / 2 - V.cy * V.z;
  }

  /* ---------------------------------------------------------------- paredes, canhões e fichas */

  function paredes(ctx, V, m, daJogadora) {
    const z = V.z;
    for (const p of m.paredes) {
      if ((daJogadora && !R.jogadoraConhece(m, p))) continue;
      if (p.muro) {
        ctx.save(); ctx.translate(V.px(p.x1), V.py((p.y1 + p.y2) / 2)); ctx.scale(z, z); ctx.rotate(-Math.PI / 2); por(ctx, p.inteira ? 'muro' : 'muroQuebrado'); ctx.restore();
        continue;
      }
      const x1 = V.px(p.x1); const y1 = V.py(p.y1); const x2 = V.px(p.x2); const y2 = V.py(p.y2);
      ctx.lineCap = 'square';
      if (p.porta) {
        if (p.inteira) { ctx.strokeStyle = '#0c0c0e'; ctx.lineWidth = z * 0.26 + 3; linha(ctx, x1, y1, x2, y2); ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = z * 0.26; linha(ctx, x1, y1, x2, y2); ctx.strokeStyle = '#eadfc4'; ctx.lineWidth = 1.5; linha(ctx, x1, y1 - z * 0.13, x2, y2 - z * 0.13); }
        else { ctx.save(); ctx.translate((x1 + x2) / 2, y1 + z * 0.55); ctx.rotate(0.35); ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(-z * 0.66, -z * 0.02, z * 1.36, z * 0.4); ctx.fillStyle = '#7a4d2c'; ctx.fillRect(-z * 0.7, -z * 0.14, z * 0.85, z * 0.34); ctx.fillRect(z * 0.22, -z * 0.2, z * 0.46, z * 0.34); ctx.restore(); }
      } else { ctx.strokeStyle = '#0c0c0e'; ctx.lineWidth = z * 0.2 + 4; linha(ctx, x1, y1, x2, y2); ctx.strokeStyle = '#d9d3c4'; ctx.lineWidth = z * 0.2; linha(ctx, x1, y1, x2, y2); }
    }
    for (const e of m.entulho) {
      if (daJogadora && !R.jogadoraVe(m, e.x, e.y + 0.4) && !R.jogadoraVe(m, e.x - 0.5, e.y)) continue;
      const r = C.sorteio(Math.round(e.x * 97 + e.y * 31));
      for (let i = 0; i < 16; i += 1) { const a = r() * VOLTA; const d = Math.sqrt(r()) * 0.95; const q = (0.07 + r() * 0.14) * z; ctx.fillStyle = r() > 0.5 ? '#b9b3a5' : '#8f8a80'; ctx.strokeStyle = '#1a191b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(V.px(e.x + Math.cos(a) * d), V.py(e.y + Math.sin(a) * d), q, q * 0.75, a, 0, VOLTA); ctx.fill(); ctx.stroke(); }
    }
  }
  function linha(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

  /** Quanto o canhão recuou agora, em casas: bate para trás num piscar e volta devagar com a recarga. */
  function coiceDe(m, c) {
    const t = m.t - c.tiroEm;
    if (t < 0 || t > 20) return 0;
    const volta = m.batalha ? 1.2 : Math.max(0.5, c.cfg.recarga * 0.7);
    const ida = 0.06;
    const u = t < ida ? t / ida : 1 - C.suave((t - ida - 0.12) / volta);
    return c.cfg.coice * u * (c.modelo === 'muralha' ? 0.35 : 1);
  }
  function recorteDe(m, c) {
    const t = m.t - c.tiroEm;
    const carregando = m.batalha ? c.espera > 0 && t > 0.5 : c.recarga > 0;
    if (c.modelo === 'muralha' && carregando && (m.batalha || 1 - c.recarga / c.recargaDe < 0.72)) return 'muralhaRecuada';
    if (c.modelo === 'gigante' && carregando && t > 1.4 && (m.batalha || c.recarga > 1.6)) return 'giganteAberto';
    return c.modelo;
  }

  function canhao(ctx, V, m, c, op) {
    const n = recorteDe(m, c); const a = AJUSTE[c.modelo]; const r = RECORTES[n];
    const x = V.px(c.x); const y = V.py(c.y); const z = V.z;
    const espelha = Math.cos(c.frente) < 0 ? -1 : 1;
    if (op.aceso) {
      ctx.save(); ctx.strokeStyle = 'rgba(12,12,14,0.6)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, (c.cfg.corpo * 0.9 + 0.25) * z, 0, VOLTA); ctx.stroke();
      ctx.strokeStyle = '#f3ba66'; ctx.lineWidth = 2; ctx.setLineDash([7, 5]); ctx.stroke(); ctx.restore();
    }
    const k = coiceDe(m, c);
    const bx = x - Math.cos(c.ang) * k * z; const by = y - Math.sin(c.ang) * k * z;
    const alto = c.modelo === 'gigante' ? 0.26 : 0.15;
    ctx.save(); ctx.translate(bx + alto * z, by + alto * 1.25 * z); ctx.rotate(c.ang); ctx.scale(z, z * espelha); ctx.globalAlpha = 0.46;
    const q = a.t / r.s / 56;
    ctx.drawImage(copia(sombraDe(n), (escala * a.t) / r.s / 56), (r.x0 / 56) * a.t + a.dx * (c.modelo === 'gigante' ? 0.52 : 1) - 12 * q, (r.y0 / 56) * a.t - 12 * q, (r.w + 24) * q, (r.h + 24) * q);
    ctx.restore();
    ctx.save(); ctx.translate(bx, by); ctx.rotate(c.ang); ctx.scale(z, z * espelha); por(ctx, n, a.t, a.dx * (c.modelo === 'gigante' ? 0.52 : 1)); ctx.restore();
    // a recarga no próprio canhão
    if (c.balas <= 0) selo(ctx, x, y, 'Sem bala');
    else if (m.batalha && c.espera > 0 && !op.naMao) selo(ctx, x, y, 'Espera ' + c.espera + (c.espera > 1 ? ' rodadas' : ' rodada'));
    else if (m.batalha ? c.espera > 0 : c.recarga > 0) window.Mira.arcoDaRecarga(ctx, x, y, Math.max(11, z * 0.5), m.batalha ? 1 - c.espera / Math.max(c.espera, c.cfg.vezes) : 1 - c.recarga / c.recargaDe, Math.max(3, z * 0.12));
    else if (op.prontoEm !== undefined && m.t - op.prontoEm < 0.35 && !m.calmo) { const f = (m.t - op.prontoEm) / 0.35; ctx.save(); ctx.globalAlpha = 1 - f; ctx.strokeStyle = '#fff1d2'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, z * (0.5 + f * 0.5), 0, VOLTA); ctx.stroke(); ctx.restore(); }
  }
  function selo(ctx, x, y, texto) {
    ctx.save(); ctx.font = '600 11.5px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(texto).width + 14; ctx.fillStyle = 'rgba(19,19,23,0.9)'; ctx.strokeStyle = 'rgba(243,186,102,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 11, w, 22, 11); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3ba66'; ctx.fillText(texto, x, y + 0.5); ctx.restore();
  }

  function ficha(ctx, V, m, f, op) {
    const z = V.z; let x = V.px(f.x); let y = V.py(f.y);
    const r = Math.max(8, 0.4 * z);
    const b = op.baque;
    if (b && !m.calmo) { const u = (m.t - b.t) / 0.42; if (u >= 0 && u < 1) { const k = Math.sin(Math.min(1, u * 3.2) * Math.PI * 0.5) * (1 - C.suave((u - 0.25) / 0.75)) * 0.42 * z; x += Math.cos(b.ang) * k; y += Math.sin(b.ang) * k; } }
    const sobe = f.voa && !f.caido ? (0.75 + (m.calmo ? 0 : Math.sin(m.t * 3) * 0.08)) * z : 0;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,' + (f.voa ? 0.3 : 0.42) + ')'; ctx.beginPath(); ctx.ellipse(x + (f.voa ? 0.3 * z : 2), y + (f.voa ? 0.1 * z : 3.5), r * (f.voa ? 0.8 : 1.04), r * (f.voa ? 0.55 : 1), 0, 0, VOLTA); ctx.fill();
    y -= sobe;
    if (f.voa && !f.caido) { const a = m.calmo ? 0 : Math.sin(m.t * 9) * 0.35; ctx.fillStyle = f.cor; ctx.strokeStyle = '#101014'; ctx.lineWidth = 1.5; for (const s of [-1, 1]) { ctx.save(); ctx.translate(x, y); ctx.rotate(f.rumo + Math.PI / 2); ctx.scale(s, 1); ctx.beginPath(); ctx.moveTo(r * 0.6, -r * 0.1); ctx.quadraticCurveTo(r * 1.5, -r * (0.9 + a), r * 2.1, r * (0.15 - a)); ctx.quadraticCurveTo(r * 1.3, r * 0.1, r * 0.6, r * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); } }
    if (f.caido) ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.arc(x, y, r, 0, VOLTA); ctx.fillStyle = f.caido ? '#55504a' : f.cor; ctx.fill();
    ctx.lineWidth = Math.max(2, z * 0.07); ctx.strokeStyle = op.minha ? '#fff' : '#121214'; ctx.stroke();
    if (op.daVez) { ctx.lineWidth = 2; ctx.strokeStyle = '#f3ba66'; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, VOLTA); ctx.stroke(); }
    const clareia = op.clareia && m.t - op.clareia < 0.14 && !m.calmo;
    if (clareia) { ctx.fillStyle = 'rgba(255,240,214,0.72)'; ctx.beginPath(); ctx.arc(x, y, r, 0, VOLTA); ctx.fill(); }
    ctx.fillStyle = '#101216'; ctx.font = '700 ' + Math.round(r * 0.95) + 'px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (f.caido) { ctx.lineWidth = 2.5; ctx.strokeStyle = '#e2645a'; ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.5); ctx.lineTo(x + r * 0.5, y + r * 0.5); ctx.moveTo(x + r * 0.5, y - r * 0.5); ctx.lineTo(x - r * 0.5, y + r * 0.5); ctx.stroke(); } else ctx.fillText(f.letra, x, y + 1);
    if (z >= 17 || op.minha) {
      ctx.font = '600 ' + limitar(z * 0.34, 10.5, 13) + 'px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
      ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(12,12,14,0.85)'; ctx.lineJoin = 'round'; const ly = y + r + Math.max(9, z * 0.28) + (op.vida ? 5 : 0); ctx.strokeText(f.nome, x, ly); ctx.fillStyle = '#eceae4'; ctx.fillText(f.nome, x, ly);
    }
    if (op.vida && !f.caido) { const w = r * 2.1; const v = limitar(f.vida / f.vidaMax, 0, 1); ctx.fillStyle = 'rgba(12,12,14,0.85)'; ctx.fillRect(x - w / 2 - 1, y + r + 2, w + 2, 5); ctx.fillStyle = v > 0.5 ? '#7fb48a' : v > 0.25 ? '#e0a44a' : '#e2645a'; ctx.fillRect(x - w / 2, y + r + 3, w * v, 3); }
    ctx.restore();
  }

  function luar(ctx, V) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = LUAR; ctx.fillRect(-20, -20, V.w + 40, V.h + 40); ctx.restore(); }

  /** O escuro da tela da jogadora: o que ela nunca viu fica preto liso, igual em toda parte. */
  let veu = null;
  /** Cada parede de pé entre ela e o paiol faz sombra lá dentro: sobra claro só o pedaço que aparece pelo vão. */
  function paiolFechado(ctx, V, m) {
    const p = M.MAPA.paiol; const l = R.ficha(m, 'lara'); const longe = 60; const f = V.z * 0.1;
    ctx.save(); ctx.beginPath(); ctx.rect(V.px(p.x) + f, V.py(p.y) + f, p.w * V.z - f * 2, p.h * V.z - f * 2); ctx.clip(); ctx.fillStyle = '#0b0b0d';
    for (const q of m.paredes) {
      if (!q.inteira || q.baixa) continue;
      const a = Math.atan2(q.y1 - l.y, q.x1 - l.x); const b = Math.atan2(q.y2 - l.y, q.x2 - l.x);
      ctx.beginPath(); ctx.moveTo(V.px(q.x1), V.py(q.y1)); ctx.lineTo(V.px(q.x2), V.py(q.y2));
      ctx.lineTo(V.px(q.x2 + Math.cos(b) * longe), V.py(q.y2 + Math.sin(b) * longe)); ctx.lineTo(V.px(q.x1 + Math.cos(a) * longe), V.py(q.y1 + Math.sin(a) * longe)); ctx.closePath(); ctx.fill();
      // a emenda de duas sombras não pode deixar um fio claro
      ctx.lineWidth = 1; ctx.strokeStyle = '#0b0b0d'; ctx.stroke();
    }
    ctx.restore();
  }
  function escuro(ctx, V, m) {
    paiolFechado(ctx, V, m);
    if (!m.noite) return;
    if (!veu || veu.width !== Math.ceil(V.w / 2) || veu.height !== Math.ceil(V.h / 2)) veu = tela(V.w / 2, V.h / 2);
    const q = veu.getContext('2d'); const l = R.ficha(m, 'lara');
    q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, veu.width, veu.height); q.fillStyle = '#0b0b0d'; q.fillRect(0, 0, veu.width, veu.height);
    const x = (V.px(l.x) + V.sx) / 2; const y = (V.py(l.y) + V.sy) / 2; const r = (M.RAIO_DA_NOITE * V.z) / 2;
    const g = q.createRadialGradient(x, y, r * 0.5, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.7, 'rgba(0,0,0,0.82)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    q.globalCompositeOperation = 'destination-out'; q.fillStyle = g; q.beginPath(); q.arc(x, y, r, 0, VOLTA); q.fill();
    ctx.save(); ctx.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(veu, 0, 0, V.w, V.h); ctx.restore();
  }

  window.Desenho = { CASA, carregar, aquecer, pintarChao, chaoNaVista, novaVista, medir, enquadrar, moverVista, paredes, canhao, ficha, luar, escuro, por, img, RECORTES, AJUSTE, selo };
})();

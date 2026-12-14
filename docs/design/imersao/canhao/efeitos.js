/*
 * O que o tiro faz na tela: clarão, coice, bala com sombra, aviso no chão, poeira, marca, fogo e tremor.
 * Cada tela tem os seus, alimentados só pelos eventos que ela recebe.
 */
(function () {
  'use strict';

  const C = window.Contas;
  const R = window.Regras;
  const { limitar } = C;
  const VOLTA = Math.PI * 2;
  const TETO = 320;

  /* ---------------------------------------------------------------- as nuvens, pintadas uma vez */

  const nuvens = {};
  function nuvem(nome, cor, semente, mole) {
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'); const r = C.sorteio(semente);
    for (let i = 0; i < 16; i += 1) {
      const a = r() * VOLTA; const d = Math.sqrt(r()) * 24; const q = 12 + r() * 14; const px = 48 + Math.cos(a) * d; const py = 48 + Math.sin(a) * d;
      const g = x.createRadialGradient(px - q * 0.2, py - q * 0.25, 0, px, py, q); const k = r() * 24 - 12;
      const t = cor.map((v) => Math.round(limitar(v + k, 0, 255))).join(',');
      g.addColorStop(0, 'rgba(' + t + ',' + mole + ')'); g.addColorStop(0.55, 'rgba(' + t + ',' + mole * 0.55 + ')'); g.addColorStop(1, 'rgba(' + t + ',0)');
      x.fillStyle = g; x.fillRect(0, 0, 96, 96);
    }
    nuvens[nome] = c;
  }
  function preparar() {
    nuvem('fumaca', [206, 200, 190], 3, 0.34); nuvem('escura', [54, 48, 50], 5, 0.55); nuvem('poeira', [186, 170, 140], 7, 0.52);
    nuvem('fogo', [255, 168, 70], 9, 0.5); nuvem('brasa', [240, 96, 40], 11, 0.5);
    const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'); const r = C.sorteio(23);
    const g = x.createRadialGradient(80, 80, 6, 80, 80, 74); g.addColorStop(0, 'rgba(14,11,12,0.86)'); g.addColorStop(0.45, 'rgba(22,18,18,0.6)'); g.addColorStop(1, 'rgba(22,18,18,0)');
    x.fillStyle = g; x.fillRect(0, 0, 160, 160);
    for (let i = 0; i < 26; i += 1) { const a = r() * VOLTA; const d = 26 + r() * 48; x.strokeStyle = 'rgba(16,13,13,' + (0.16 + r() * 0.3) + ')'; x.lineWidth = 1 + r() * 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(80 + Math.cos(a) * 16, 80 + Math.sin(a) * 16); x.lineTo(80 + Math.cos(a) * d, 80 + Math.sin(a) * d); x.stroke(); }
    nuvens.marca = c;
  }

  /** Pinta uma vez cada nuvem, do jeito que o tiro vai pintar, antes de a página aparecer: o primeiro estouro não engasga. */
  function aquecer(ctx) {
    ctx.save();
    for (const modo of ['source-over', 'lighter']) for (const n of Object.keys(nuvens)) { ctx.globalCompositeOperation = modo; ctx.globalAlpha = 0.5; ctx.setTransform(0.9, 0.3, -0.3, 0.9, 80, 80); ctx.drawImage(nuvens[n], 0, 0, 120, 120); }
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 90); g.addColorStop(0, 'rgba(255,226,160,0.6)'); g.addColorStop(1, 'rgba(255,180,100,0)'); ctx.fillStyle = g; ctx.fillRect(-90, -90, 180, 180);
    ctx.restore();
  }

  function novos(doMestre) {
    return { doMestre, p: [], tremores: [], claroes: [], textos: [], baque: {}, clareia: {}, ondas: [], fechouEm: {}, prontoEm: {}, recusa: {}, anel: [], r: C.sorteio(doMestre ? 71 : 72) };
  }

  /* ---------------------------------------------------------------- os eventos */

  function solta(E, o) { if (E.p.length < TETO) E.p.push(Object.assign({ t: 0, alt: 0, vx: 0, vy: 0, va: 0, freio: 2.2, pesa: 0, gira: E.r() * VOLTA, rola: (E.r() - 0.5) * 1.4, a: 1 }, o)); }
  function jorro(E, n, x, y, ang, abre, vel, o) {
    for (let i = 0; i < n; i += 1) { const a = ang + (E.r() - 0.5) * abre; const v = vel * (0.35 + E.r() * 0.8); solta(E, Object.assign({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v }, o, { vida: o.vida * (0.7 + E.r() * 0.6), r0: o.r0 * (0.7 + E.r() * 0.6), r1: o.r1 * (0.7 + E.r() * 0.6) })); }
  }
  function pedras(E, n, x, y, vel, cor) {
    for (let i = 0; i < n; i += 1) { const a = E.r() * VOLTA; const v = vel * (0.3 + E.r()); solta(E, { tipo: 'pedra', cor: cor || (E.r() > 0.5 ? '#8f8a80' : '#b9b3a5'), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, va: 4 + E.r() * 6, pesa: 17, freio: 0.8, vida: 1.1 + E.r() * 0.5, r0: 0.05 + E.r() * 0.09, r1: 0 }); }
  }

  function tiro(E, m, e) {
    const grande = e.modelo === 'gigante';
    const k = { muralha: 1, morteiro: 0.9, orgao: 1.1, antiaereo: 0.45, jato: 0.5, gigante: 2.1 }[e.modelo];
    const abre = e.modelo === 'orgao' ? 1.1 : 0.7;
    if (m.calmo) { jorro(E, 6, e.x, e.y, e.ang, abre, 1.2, { tipo: 'fumaca', vida: 0.9, r0: 0.4 * k, r1: 0.9 * k }); return; }
    if (e.modelo !== 'jato') {
      solta(E, { tipo: 'fogo', soma: true, x: e.x + Math.cos(e.ang) * 0.3 * k, y: e.y + Math.sin(e.ang) * 0.3 * k, vida: 0.13, r0: 0.75 * k, r1: 1.1 * k });
      jorro(E, Math.round(5 * k) + 2, e.x, e.y, e.ang, abre * 0.7, 9 * k, { tipo: 'fogo', soma: true, vida: 0.16, r0: 0.4 * k, r1: 0.15 });
      jorro(E, Math.round(14 * Math.min(1.6, k)), e.x, e.y, e.ang, abre, 5.5 * k, { tipo: 'fumaca', vida: grande ? 2.2 : 1.15, r0: 0.28 * k, r1: 1.0 * k, freio: 3.2 });
      if (k > 0.8) for (const s of [-1, 1]) jorro(E, 4, e.x, e.y, e.ang + s * 1.45, 0.5, 3.2 * k, { tipo: 'fumaca', vida: 0.8, r0: 0.2 * k, r1: 0.6 * k, freio: 3.4 });
      if (k > 0.8) jorro(E, 8, e.x - Math.cos(e.ang) * 1.2, e.y - Math.sin(e.ang) * 1.2, e.ang + Math.PI, 3, 1.6 * k, { tipo: 'poeira', vida: 0.9, r0: 0.2, r1: 0.7 * k });
    }
  }

  function impacto(E, m, e) {
    if (e.miuda) { if (!m.calmo) { pedras(E, 2, e.x, e.y, 2); solta(E, { tipo: 'poeira', x: e.x, y: e.y, vida: 0.4, r0: 0.15, r1: 0.45 }); } return; }
    const ar = e.modelo === 'antiaereo';
    const k = ar ? 0.5 : Math.max(0.8, e.r * 0.72);
    if (m.calmo) { jorro(E, 8, e.x, e.y, 0, VOLTA, k, { tipo: 'poeira', vida: 1, r0: 0.4 * k, r1: k }); return; }
    if (ar) {
      solta(E, { tipo: 'fogo', soma: true, x: e.x, y: e.y, alt: 0.6, vida: 0.12, r0: 0.5, r1: 0.7 });
      jorro(E, 5, e.x, e.y, 0, VOLTA, 1.3, { tipo: 'escura', alt: 0.6, vida: 1.1, r0: 0.3, r1: 0.62 }); return;
    }
    solta(E, { tipo: 'fogo', soma: true, x: e.x, y: e.y, vida: 0.24, r0: 1.1 * k, r1: 1.9 * k });
    solta(E, { tipo: 'fogo', soma: true, x: e.x, y: e.y, vida: 0.14, r0: 0.7 * k, r1: 1.1 * k });
    jorro(E, Math.round(10 * k), e.x, e.y, 0, VOLTA, 6 * k, { tipo: 'brasa', soma: true, vida: 0.42, r0: 0.62 * k, r1: 0.2 });
    jorro(E, Math.round(12 + 9 * k), e.x, e.y, 0, VOLTA, 4.4 * k, { tipo: 'poeira', vida: 1.0 + 0.4 * k, r0: 0.45 * k, r1: 1.25 * k, freio: 3 });
    jorro(E, Math.round(4 + 3 * k), e.x, e.y, 0, VOLTA, 1.2 * k, { tipo: 'escura', vida: 1.2 + 0.4 * k, r0: 0.4 * k, r1: 0.95 * k, va: 1.2, pesa: 0 });
    pedras(E, Math.round(7 * k) + 3, e.x, e.y, 3.2 * Math.sqrt(k), null);
    E.anel.push({ x: e.x, y: e.y, t0: m.t, r: e.r * 1.6 + 0.6, dura: 0.24 + 0.1 * k });
  }

  /** Tudo o que chega nesta tela. `ouvinte` = onde está quem olha, para o tremor cair com a distância; `meu` = quem atirou está nesta tela. */
  function receber(E, m, e, ouvinte, meu) {
    const longe = !ouvinte ? 5 : e.x === undefined ? null : C.dist(ouvinte.x, ouvinte.y, e.x, e.y);
    const treme = (n, perto) => { if (n > 0 && !m.calmo) { const q = C.novoTremor(m.t, n, perto === undefined ? longe : perto, E.tremores.length + Math.round(m.t * 10)); if (q.px > 0) { E.tremores.push(q); if (E.tremores.length > 8) E.tremores.shift(); } } };
    const luz = (f) => { if (!m.calmo) C.novoClarao(E.claroes, m.t, f, e.x, e.y); };
    switch (e.tipo) {
      case 'tiro': tiro(E, m, e); treme(C.coiceNaTela(e.nivel, meu), meu ? 0 : undefined); if (e.clarao) luz(e.modelo === 'gigante' ? 1 : e.modelo === 'antiaereo' ? 0.4 : 0.7); break;
      case 'impacto': impacto(E, m, e); treme(e.nivel); if (!e.miuda && e.modelo === 'gigante') luz(0.9); break;
      case 'tiroNoEscuro': treme(C.coiceNaTela(e.nivel, false)); break;
      case 'baqueNoEscuro': treme(e.nivel); if (e.x !== undefined) E.ondas.push({ x: e.x, y: e.y, t0: m.t }); break;
      case 'atingido': E.baque[e.ficha] = { t: m.t, ang: e.ang }; E.clareia[e.ficha] = m.t; break;
      case 'dano': texto(E, m, e, (e.saida === 'metade' ? 'Defendeu  ' : e.saida === 'critico' ? 'Crítico  ' : '') + '−' + e.dano, e.saida === 'metade' ? '#f0d9a8' : '#ffd0c8'); break;
      case 'esquivou': texto(E, m, e, 'Esquivou', '#bfe3c6'); E.baque[e.ficha] = { t: m.t, ang: Math.PI / 2 }; break;
      case 'quebrou': pedras(E, m.calmo ? 0 : 16, e.x, e.y, 4.4, e.porta ? '#8a5a34' : null); jorro(E, 10, e.x, e.y, 0, VOLTA, 2.4, { tipo: 'poeira', vida: 1.2, r0: 0.5, r1: 1.2 }); break;
      case 'fechou': E.fechouEm[e.canhao] = m.t; break;
      case 'pronto': E.prontoEm[e.canhao] = m.t; break;
      case 'recusa': E.recusa[e.canhao] = { t: m.t, texto: e.texto }; break;
      default:
    }
  }
  function texto(E, m, e, t, cor) {
    // Danos seguidos na mesma ficha (o fogo) somam num número só, em vez de empilhar.
    const v = E.textos.find((q) => q.ficha === e.ficha && m.t - q.t0 < 0.7 && q.soma !== undefined && e.tipo === 'dano' && !e.saida);
    if (v) { v.soma += e.dano; v.texto = '−' + v.soma; v.t0 = m.t - 0.12; v.x = e.x; v.y = e.y; return; }
    E.textos.push({ ficha: e.ficha, x: e.x, y: e.y, t0: m.t, texto: t, cor, soma: e.tipo === 'dano' && !e.saida ? e.dano : undefined });
    if (E.textos.length > 14) E.textos.shift();
  }

  function passo(E, m, dt) {
    const p = E.p; let n = 0;
    for (let i = 0; i < p.length; i += 1) {
      const q = p[i]; q.t += dt;
      if (q.t >= q.vida) continue;
      const f = Math.exp(-q.freio * dt);
      q.vx *= f; q.vy *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.gira += q.rola * dt;
      if (q.pesa || q.va) { q.va -= q.pesa * dt; q.alt += q.va * dt; if (q.alt < 0) { q.alt = 0; q.va = Math.abs(q.va) * 0.3; q.vx *= 0.5; q.vy *= 0.5; if (q.va < 1) { q.va = 0; q.pesa = 0; } } }
      p[n] = q; n += 1;
    }
    p.length = n;
    E.ondas = E.ondas.filter((o) => m.t - o.t0 < 1.1);
    E.anel = E.anel.filter((o) => m.t - o.t0 < o.dura);
    E.textos = E.textos.filter((o) => m.t - o.t0 < 1.15);
    E.tremores = E.tremores.filter((o) => m.t - o.t0 < o.dura);
    // a fumaça que a bala deixa no caminho
    if (!m.calmo) for (const b of m.balas) if (!b.miuda && b.t > 0 && !b.naFila && (E.doMestre || R.jogadoraVe(m, b.x, b.y)) && E.r() < dt * 60) solta(E, { tipo: 'fumaca', x: b.x, y: b.y, alt: b.alt, vida: 0.5, r0: b.modelo === 'gigante' ? 0.4 : 0.15, r1: b.modelo === 'gigante' ? 0.9 : 0.36, a: 0.5 });
  }

  /* ---------------------------------------------------------------- no chão */

  function chao(ctx, V, m, E) {
    const z = V.z;
    for (const k of m.marcas) { if (!E.doMestre && !R.jogadoraVe(m, k.x, k.y)) continue; const r = k.r * z * 1.25; ctx.save(); ctx.translate(V.px(k.x), V.py(k.y)); ctx.rotate(k.giro); ctx.globalAlpha = 0.85; ctx.drawImage(nuvens.marca, -r, -r, r * 2, r * 2); ctx.restore(); }
    for (const f of m.fogos) {
      const x = V.px(f.x); const y = V.py(f.y); const idade = m.t - f.t0; const resta = f.rodada !== null ? 1 : limitar((f.ate - m.t) / 0.8, 0, 1); const cresce = limitar(idade / 0.25, 0, 1);
      ctx.save(); ctx.globalAlpha = 0.5 * resta; ctx.fillStyle = 'rgba(24,14,10,0.6)'; ctx.beginPath(); ctx.ellipse(x, y, z * 0.5, z * 0.44, 0, 0, VOLTA); ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i += 1) {
        const fase = f.x * 5.3 + f.y * 3.1 + i * 2.1; const b = m.calmo ? 0 : Math.sin(m.t * 5 + fase);
        const r = z * (0.5 - i * 0.1) * cresce * (1 + b * 0.1);
        ctx.globalAlpha = (0.62 - i * 0.08) * resta;
        ctx.drawImage(i === 0 ? nuvens.brasa : nuvens.fogo, x - r + (m.calmo ? 0 : Math.sin(m.t * 3.1 + fase) * z * 0.06), y - r - i * z * 0.14 - b * z * 0.03, r * 2, r * 2.1);
      }
      ctx.restore();
    }
    for (const a of m.avisos) if (E.doMestre || a.faixa || R.jogadoraVe(m, a.x, a.y)) aviso(ctx, V, m, a);
  }

  /**
   * O aviso no chão é um círculo só: quem encosta nele está em perigo. O relógio é o próprio vermelho, que enche do meio
   * até a borda e fica cheio na hora da queda. Nada se desenha para fora da borda.
   */
  function aviso(ctx, V, m, a) {
    const z = V.z; const x = V.px(a.x); const y = V.py(a.y); const u = a.parado ? 0 : limitar((m.t - a.t0) / (a.cai - a.t0), 0, 1); const r = Math.max(10, a.r * z);
    const dele = a.de === 'inimigo'; const cor = dele ? '240,100,88' : '243,186,102';
    ctx.save();
    if (a.faixa) {
      const f = a.faixa; const x1 = V.px(f.x1); const y1 = V.py(f.y1);
      ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(' + cor + ',0.2)'; ctx.lineWidth = r * 1.6; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = 'rgba(' + cor + ',0.95)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + (x - x1) * u, y1 + (y - y1) * u); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(' + cor + ',0.2)'; ctx.beginPath(); ctx.arc(x, y, r, 0, VOLTA); ctx.fill();
    if (u > 0) { ctx.fillStyle = 'rgba(' + cor + ',0.42)'; ctx.beginPath(); ctx.arc(x, y, r * u, 0, VOLTA); ctx.fill(); }
    ctx.strokeStyle = 'rgba(12,12,14,0.6)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r - 3.75, 0, VOLTA); ctx.stroke();
    ctx.strokeStyle = 'rgba(' + cor + ',1)'; ctx.beginPath(); ctx.arc(x, y, r - 1.25, 0, VOLTA); ctx.stroke();
    // quatro setas para fora: o lado de correr
    ctx.strokeStyle = 'rgba(' + cor + ',0.95)'; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    if (r > 18) for (let i = 0; i < 4; i += 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4 + (i * Math.PI) / 2); const d = r * 0.66; ctx.beginPath(); ctx.moveTo(d - 5, -6); ctx.lineTo(d + 2, 0); ctx.lineTo(d - 5, 6); ctx.stroke(); ctx.restore(); }
    ctx.restore();
  }
  /** Na batalha a bala sobe e some: o círculo diz quantas pessoas ainda jogam antes da queda. */
  function quandoCai(ctx, V, a, r) {
    window.Mira.pilula(ctx, V.px(a.x), V.py(a.y) - r, 'Cai ' + R.quandoCai(a.tiro), a.de === 'inimigo' ? '#ffb1a8' : '#f3ba66');
  }
  /**
   * As balas que esperam a vez de cair. A que a Lara mandou para o escuro ganha um círculo onde ELA mirou,
   * nunca onde a bala vai cair de verdade.
   */
  function noAlto(ctx, V, m, E) {
    for (const a of m.avisos) {
      if (!a.parado) continue;
      if (E.doMestre || R.jogadoraVe(m, a.x, a.y)) { quandoCai(ctx, V, a, a.r * V.z); continue; }
      const s = m.salvas.find((q) => q.n === a.salva && q.quem === 'lara');
      if (!s) continue;
      const r = a.r * V.z; ctx.save(); ctx.setLineDash([8, 7]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(243,186,102,0.85)'; ctx.beginPath(); ctx.arc(V.px(s.x), V.py(s.y), r, 0, VOLTA); ctx.stroke(); ctx.restore();
      quandoCai(ctx, V, { x: s.x, y: s.y, de: 'grupo', tiro: s }, r);
    }
  }

  /* ---------------------------------------------------------------- no ar */

  function ar(ctx, V, m, E) {
    const z = V.z;
    for (const c of m.canhoes) if (c.jato && c.jato.x1 !== undefined) jato(ctx, V, m, c);
    for (const b of m.balas) {
      if (b.t <= 0 || (!E.doMestre && !R.jogadoraVe(m, b.x, b.y))) continue;
      if (b.naFila && b.alt > 22) continue;
      const g = b.modelo === 'gigante' ? 2.3 : b.miuda ? 0.42 : b.modelo === 'antiaereo' ? 0.6 : 1;
      const x = V.px(b.x); const y = V.py(b.y); const r = Math.max(2, 0.15 * z * g) * (1 + b.alt * 0.05);
      ctx.fillStyle = 'rgba(0,0,0,' + (b.alt > 0.5 ? 0.42 : 0.3) + ')'; ctx.beginPath(); ctx.ellipse(x + (b.alt > 0.5 ? 0 : 2), y + 3, r * 1.15, r * 0.7, 0, 0, VOLTA); ctx.fill();
      const yy = y - b.alt * z * 0.8;
      if (b.alt === 0 && !m.calmo) { const a = Math.atan2(b.y1 - b.y0, b.x1 - b.x0); const l = z * (b.miuda ? 0.5 : 1.1); ctx.strokeStyle = 'rgba(255,226,170,0.55)'; ctx.lineWidth = r * 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x - Math.cos(a) * l, yy - Math.sin(a) * l); ctx.stroke(); }
      const q = ctx.createRadialGradient(x - r * 0.35, yy - r * 0.4, 0, x, yy, r); q.addColorStop(0, '#8d8794'); q.addColorStop(0.5, '#46414a'); q.addColorStop(1, '#1d1a20');
      ctx.fillStyle = q; ctx.beginPath(); ctx.arc(x, yy, r, 0, VOLTA); ctx.fill(); ctx.strokeStyle = '#0e0d10'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    for (const o of E.anel) { const u = (m.t - o.t0) / o.dura; const s = 1 - (1 - u) * (1 - u); ctx.strokeStyle = 'rgba(255,240,214,' + 0.6 * (1 - u) + ')'; ctx.lineWidth = 1 + 5 * (1 - u); ctx.beginPath(); ctx.arc(V.px(o.x), V.py(o.y), Math.max(1, o.r * s * z), 0, VOLTA); ctx.stroke(); }
    for (const soma of [false, true]) {
      ctx.globalCompositeOperation = soma ? 'lighter' : 'source-over';
      for (const q of E.p) {
        if ((q.soma === true) !== soma) continue;
        const u = q.t / q.vida; const x = V.px(q.x); const y = V.py(q.y) - q.alt * z * 0.8;
        if (q.tipo === 'pedra') { const r = q.r0 * z; ctx.globalAlpha = u > 0.75 ? (1 - u) * 4 : 1; ctx.fillStyle = q.cor; ctx.save(); ctx.translate(x, y); ctx.rotate(q.gira * 3); ctx.fillRect(-r, -r * 0.7, r * 2, r * 1.4); ctx.restore(); continue; }
        const r = (q.r0 + (q.r1 - q.r0) * (1 - (1 - u) * (1 - u))) * z;
        ctx.globalAlpha = (soma ? 1 - u * u : Math.min(1, u * 8 + 0.35) * (1 - u)) * q.a;
        ctx.save(); ctx.translate(x, y); ctx.rotate(q.gira); ctx.drawImage(nuvens[q.tipo], -r, -r, r * 2, r * 2); ctx.restore();
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }

  function jato(ctx, V, m, c) {
    const j = c.jato; const z = V.z; const x1 = V.px(j.x1); const y1 = V.py(j.y1); const x2 = V.px(j.x2); const y2 = V.py(j.y2);
    const n = 20; const some = limitar((j.ate - m.t) / 0.15, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i += 1) {
      const u = m.calmo ? i / n : (i / n + m.t * 2.4) % 1; const b = m.calmo ? 0 : Math.sin(i * 2.4 + m.t * 13) * 0.1 * u * z; const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
      const r = z * (0.16 + 0.55 * u); ctx.globalAlpha = (u < 0.1 ? u * 10 : 1) * 0.6 * some;
      ctx.drawImage(u < 0.55 ? nuvens.fogo : nuvens.brasa, x1 + (x2 - x1) * u + Math.cos(a) * b - r, y1 + (y2 - y1) * u + Math.sin(a) * b - r, r * 2, r * 2);
    }
    ctx.restore();
  }

  /** O clarão: um halo na boca e um banho de luz curto. Nunca sobe mais de duas vezes por segundo. */
  function luzes(ctx, V, m, E) {
    let banho = 0;
    for (const c of E.claroes) {
      const f = C.claraoEm(c, m.t); if (f < 0.02) continue;
      banho = Math.max(banho, f);
      const r = V.z * 5.5 * (0.5 + f * 0.5); const x = V.px(c.x); const y = V.py(c.y); const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,226,160,' + 0.6 * f + ')'); g.addColorStop(0.4, 'rgba(255,190,110,' + 0.2 * f + ')'); g.addColorStop(1, 'rgba(255,180,100,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
    }
    if (banho > 0.02) { ctx.fillStyle = 'rgba(255,238,206,' + 0.13 * banho + ')'; ctx.fillRect(-40, -40, V.w + 80, V.h + 80); }
  }

  /** O baque no escuro: ondas de som no lugar mirado. Sempre iguais, tenha ou não alguém lá. */
  function ondas(ctx, V, m, E) {
    for (const o of E.ondas) for (let i = 0; i < 3; i += 1) {
      const u = (m.t - o.t0 - i * 0.13) / 0.8; if (u <= 0 || u >= 1) continue;
      ctx.strokeStyle = 'rgba(236,234,228,' + 0.6 * (1 - u) + ')'; ctx.lineWidth = 2; ctx.beginPath(); const r = m.calmo ? 14 + i * 12 : 8 + u * 54;
      for (const a of [-0.5, Math.PI - 0.5]) { ctx.moveTo(V.px(o.x) + Math.cos(a) * r, V.py(o.y) + Math.sin(a) * r); ctx.arc(V.px(o.x), V.py(o.y), r, a, a + 1); } ctx.stroke();
    }
  }

  function textos(ctx, V, m, E) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const o of E.textos) {
      const u = (m.t - o.t0) / 1.15; const s = 1 - Math.pow(1 - Math.min(1, u * 2.2), 3); const x = V.px(o.x); const y = V.py(o.y) - V.z * 0.55 - (m.calmo ? 12 : s * 22);
      ctx.globalAlpha = u > 0.65 ? (1 - u) / 0.35 : 1; ctx.font = '700 ' + limitar(V.z * 0.5, 13, 20) + 'px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(12,12,14,0.88)'; ctx.strokeText(o.texto, x, y); ctx.fillStyle = o.cor; ctx.fillText(o.texto, x, y);
    }
    ctx.globalAlpha = 1;
  }

  window.Efeitos = { preparar, aquecer, novos, receber, passo, chao, noAlto, ar, luzes, ondas, textos };
})();

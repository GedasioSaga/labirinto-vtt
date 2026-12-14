/*
 * Contas puras do tiro: geometria, a mira e o tremor. Sem tela e sem sorteio escondido:
 * a página e o robô de prova usam exatamente estas funções.
 */
(function (raiz) {
  'use strict';

  const GRAU = Math.PI / 180;
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const mistura = (a, b, t) => a + (b - a) * t;
  const suave = (t) => { const u = limitar(t, 0, 1); return u * u * (3 - 2 * u); };
  const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
  /** A menor volta entre dois ângulos, em radianos, de -pi a pi. */
  const volta = (a) => { let x = a % (Math.PI * 2); if (x > Math.PI) x -= Math.PI * 2; if (x < -Math.PI) x += Math.PI * 2; return x; };

  /** Sorteio com semente: a mesma semente dá a mesma partida. */
  function sorteio(semente) {
    let s = semente >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const normal = (r) => Math.sqrt(-2 * Math.log(1 - r() * 0.999999)) * Math.cos(Math.PI * 2 * r());

  /** Onde o passo A-B cruza a parede P (0 a 1), ou -1. */
  function cruza(ax, ay, bx, by, p) {
    const rx = bx - ax; const ry = by - ay;
    const sx = p.x2 - p.x1; const sy = p.y2 - p.y1;
    const d = rx * sy - ry * sx;
    if (Math.abs(d) < 1e-9) return -1;
    const t = ((p.x1 - ax) * sy - (p.y1 - ay) * sx) / d;
    const u = ((p.x1 - ax) * ry - (p.y1 - ay) * rx) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : -1;
  }

  /** A primeira parede inteira no caminho, entre as que o filtro deixa. */
  function primeiraParede(paredes, ax, ay, bx, by, filtro) {
    let melhor = null;
    for (const p of paredes) {
      if (!p.inteira || (filtro && !filtro(p))) continue;
      const t = cruza(ax, ay, bx, by, p);
      if (t >= 0 && (melhor === null || t < melhor.t)) melhor = { t, parede: p, x: ax + (bx - ax) * t, y: ay + (by - ay) * t };
    }
    return melhor;
  }

  function distAteParede(p, x, y) {
    const sx = p.x2 - p.x1; const sy = p.y2 - p.y1;
    const t = limitar(((x - p.x1) * sx + (y - p.y1) * sy) / (sx * sx + sy * sy), 0, 1);
    return { d: dist(x, y, p.x1 + sx * t, p.y1 + sy * t), x: p.x1 + sx * t, y: p.y1 + sy * t, t };
  }

  function distAteTrecho(ax, ay, bx, by, x, y) {
    const sx = bx - ax; const sy = by - ay;
    const q = sx * sx + sy * sy;
    const t = q < 1e-9 ? 0 : limitar(((x - ax) * sx + (y - ay) * sy) / q, 0, 1);
    return { d: dist(x, y, ax + sx * t, ay + sy * t), t };
  }

  /* ---------------------------------------------------------------- a mira */

  /**
   * A entrada girando: uma volta inteira, que perde força como roda pesada, passa um dedo do lugar e assenta.
   * `u` vai de 0 a 1; em 1 o giro e a velocidade são zero, então não há pulo. `forca` (1 a 0) é a pressa do giro agora.
   * É só desenho: a mira já obedece ao mouse e o tiro já sai com ela girando.
   */
  const VOLTA_INTEIRA = 360;
  function entrada(t, dura) {
    const u = limitar(t / dura, 0, 1);
    const resta = 1 - u;
    return { u, giro: -VOLTA_INTEIRA * Math.pow(resta, 1.4) * Math.cos(u * Math.PI * 0.58), escala: 1 + 0.75 * resta * resta * resta, alfa: limitar(u * 6, 0, 1), forca: Math.pow(resta, 0.7) };
  }

  function novaMira(canhao, calmo) {
    const c = canhao.cfg;
    const d = c.forma === 'leque' ? c.max * 0.8 : mistura(c.min, c.max, 0.45);
    const m = { t: calmo ? 99 : 0, ang: canhao.ang, d, vAng: 0, vD: 0, x: 0, y: 0, vx: 0, vy: 0, cx: null, cy: null, q: 0, fora: null, rolou: 0, preso: null, assentou: calmo === true, fechou: false };
    m.x = canhao.x + Math.cos(m.ang) * m.d;
    m.y = canhao.y + Math.sin(m.ang) * m.d;
    return m;
  }

  const FOLGA = 0.3;

  /** Para onde a mira pode ir, e por que o lugar apontado não dá (longe, perto ou de lado). */
  function prender(canhao, x, y) {
    const c = canhao.cfg;
    const meia = (c.abertura / 2) * GRAU;
    const dx = x - canhao.x; const dy = y - canhao.y;
    const r = Math.hypot(dx, dy);
    const desvio = volta(Math.atan2(dy, dx) - canhao.frente);
    let fora = null;
    if (c.abertura < 359 && Math.abs(desvio) > meia + FOLGA / Math.max(1, r)) fora = 'lado';
    else if (c.forma !== 'leque' && r > c.max + FOLGA) fora = 'longe';
    else if (c.forma !== 'leque' && r < c.min - FOLGA) fora = 'perto';
    const ang = canhao.frente + (c.abertura >= 359 ? desvio : limitar(desvio, -meia, meia));
    const d = c.forma === 'leque' ? c.max * 0.8 : limitar(r, c.min, c.max);
    return { ang, d, fora };
  }

  /** O tamanho do erro: em casas, ou em graus no leque. É o anel que a pessoa vê. */
  function espalha(cfg, mira) {
    const e = mistura(cfg.mao.abre, cfg.mao.firme, suave(mira.q));
    return cfg.forma === 'leque' ? e : e * (0.55 + 0.45 * limitar(mira.d / cfg.max, 0, 1));
  }

  const PARADA = 1.0;

  /** Um passo da mira: a peça gira e levanta com o peso dela atrás do lugar apontado. */
  function andarMira(canhao, mira, dt, alvo) {
    const c = canhao.cfg; const k = c.mao;
    mira.t += dt;
    const px = mira.x; const py = mira.y;
    const cx = mira.cx === null ? mira.x : mira.cx;
    const cy = mira.cy === null ? mira.y : mira.cy;
    const lugar = prender(canhao, cx, cy);
    mira.fora = mira.cx === null ? null : lugar.fora;
    let quer = lugar;
    if (alvo) {
      const p = prender(canhao, alvo.x, alvo.y);
      if (!p.fora) { quer = p; mira.fora = null; }
    }
    const amort = 0.9;
    const dAng = c.abertura >= 359 ? volta(quer.ang - mira.ang) : quer.ang - mira.ang;
    mira.vAng += (k.wAng * k.wAng * dAng - 2 * amort * k.wAng * mira.vAng) * dt;
    mira.vAng = limitar(mira.vAng, -k.vAng * GRAU, k.vAng * GRAU);
    mira.ang += mira.vAng * dt;
    mira.vD += (k.wDist * k.wDist * (quer.d - mira.d) - 2 * amort * k.wDist * mira.vD) * dt;
    mira.vD = limitar(mira.vD, -k.vDist, k.vDist);
    mira.d = limitar(mira.d + mira.vD * dt, 0.3, c.max + 0.2);
    canhao.ang = mira.ang;
    mira.x = canhao.x + Math.cos(mira.ang) * mira.d;
    mira.y = canhao.y + Math.sin(mira.ang) * mira.d;
    mira.vx = (mira.x - px) / dt;
    mira.vy = (mira.y - py) / dt;
    // Parada, a mira fecha; andando, ela abre. Grudada num alvo, conta o quanto ela está em cima dele.
    const v = alvo ? dist(mira.x, mira.y, alvo.x, alvo.y) * 1.5 : Math.hypot(mira.vx, mira.vy);
    if (v < PARADA) mira.q += (dt / Math.max(0.1, c.fecha)) * (1 - v / PARADA);
    else mira.q -= Math.min(6, (v - PARADA) * 0.3) * dt;
    mira.q = limitar(mira.q, 0, 1);
    // O anel rola como roda: para o lado em que a mira anda.
    mira.rolou += (mira.vAng / GRAU) * dt * 1.6 + mira.vD * dt * 9;
  }

  /* ---------------------------------------------------------------- o tremor */

  /** Força em px (as três do programa: 3, 7 e 12) e duração de cada tremor. */
  const FORCA_DO_TREMOR = [0, 3, 7, 12];
  const DURACAO_DO_TREMOR = [0, 0.3, 0.5, 1.2];
  const ALCANCE_DO_TREMOR = [1, 7, 16, 999];

  /**
   * `longe` = casas entre quem vê e o lugar do tiro; `null` = veio do escuro, e aí a força é sempre a mesma, para não
   * contar a distância. O gigante treme o andar inteiro, então não cai com a distância.
   */
  const DO_ESCURO = 0.15;
  function novoTremor(t, nivel, longe, semente) {
    const n = limitar(Math.round(nivel), 0, 3);
    const queda = n === 3 ? 1 : longe === null ? DO_ESCURO : limitar(1 - longe / ALCANCE_DO_TREMOR[n], 0, 1);
    return { t0: t, dura: DURACAO_DO_TREMOR[n], px: FORCA_DO_TREMOR[n] * (0.35 + 0.65 * queda) * (queda > 0 ? 1 : 0), hz: n === 3 ? 8.5 : 13, fase: (semente % 7) * 0.9 };
  }

  /** Na hora do tiro: quem está com o canhão na mão leva o coice inteiro, do tamanho escolhido no painel. Os outros sentem menos. */
  const coiceNaTela = (nivel, meu) => (meu ? nivel : nivel >= 3 ? 2 : nivel > 0 ? 1 : 0);

  function tremorEm(lista, t) {
    let x = 0; let y = 0;
    for (const q of lista) {
      const u = (t - q.t0) / q.dura;
      if (u < 0 || u >= 1) continue;
      const some = (1 - u) * (1 - u);
      x += q.px * some * Math.sin(Math.PI * 2 * q.hz * (t - q.t0) + q.fase);
      y += q.px * 0.7 * some * Math.sin(Math.PI * 2 * q.hz * 0.83 * (t - q.t0) + q.fase + 1.7);
    }
    return { x, y };
  }

  /** Clarão sem piscar: um novo só sobe se o último subiu há mais de 0,4 s; antes disso a luz só se mantém. */
  const PAUSA_DO_CLARAO = 0.4;
  function novoClarao(lista, t, forca, x, y) {
    const ultimo = lista[lista.length - 1];
    if (ultimo && t - ultimo.t0 < PAUSA_DO_CLARAO) { ultimo.ate = Math.max(ultimo.ate, t + 0.12); return false; }
    lista.push({ t0: t, ate: t + 0.1, forca, x, y });
    if (lista.length > 6) lista.shift();
    return true;
  }
  function claraoEm(c, t) {
    if (t < c.t0) return 0;
    if (t <= c.ate) return c.forca;
    return c.forca * Math.exp(-(t - c.ate) * 9);
  }

  const api = { GRAU, limitar, mistura, suave, dist, volta, sorteio, normal, cruza, primeiraParede, distAteParede, distAteTrecho, entrada, novaMira, prender, espalha, andarMira, novoTremor, coiceNaTela, tremorEm, novoClarao, claraoEm, DURACAO_DO_TREMOR };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.Contas = api;
})(typeof window !== 'undefined' ? window : globalThis);

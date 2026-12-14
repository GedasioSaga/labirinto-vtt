/*
 * O robô que joga como gente: enxerga com 250 ms de atraso, erra a mão e corrige.
 * Serve para a prova e, na página, para o canhão inimigo que atira sozinho.
 */
(function (raiz) {
  'use strict';

  const ehNode = typeof module !== 'undefined' && module.exports;
  const C = ehNode ? require('./contas.js') : raiz.Contas;
  const R = ehNode ? require('./regras.js') : raiz.Regras;
  const { dist, limitar } = C;
  const ATRASO = 0.25;

  /** `espera`: atira só com a mira fechada. Sem esperar, atira assim que a mira chega. */
  function criar(op) {
    const o = Object.assign({ canhao: 'grupo', quem: 'lara', semente: 1, espera: true, so: null, pausa: 0 }, op);
    const r = C.sorteio(o.semente * 613 + 29);
    const visto = [];
    let x = null; let y = null;
    let mao = null; let proxima = 0; let decidiu = 0; let erro = { x: 0, y: 0 }; let antecipa = 1; let clicou = 0; let tocaia = null;

    function ver(m) {
      const c = R.canhao(m, o.canhao);
      visto.push({ t: m.t, q: c.mira ? c.mira.q : 0, mx: c.mira ? c.mira.x : 0, my: c.mira ? c.mira.y : 0, fora: c.mira ? c.mira.fora : null, preso: c.mira ? c.mira.preso : null, pronto: c.balas > 0 && (m.batalha ? R.ehAVezDe(m, c) && !m.batalha.agiu && c.espera === 0 : c.recarga <= 0), f: m.fichas.map((f) => ({ id: f.id, lado: f.lado, x: f.x, y: f.y, vx: f.vx, vy: f.vy, caido: f.caido, voa: f.voa })) });
      while (visto.length > 2 && visto[1].t <= m.t - ATRASO) visto.shift();
      return visto[0];
    }

    /** O melhor lugar para este canhão com o que ele viu há um quarto de segundo. */
    function escolher(m, c, v) {
      const cfg = c.cfg;
      const alvos = v.f.filter((f) => f.lado !== c.lado && !f.caido && (!f.voa || cfg.pegaVoando) && (!o.so || f.id === o.so));
      if (!alvos.length) return null;
      const voo = (f) => (cfg.forma === 'arco' ? cfg.voo + cfg.vooPorCasa * dist(c.x, c.y, f.x, f.y) : cfg.forma === 'jato' ? 0.3 : dist(c.x, c.y, f.x, f.y) / cfg.vel) + cfg.pavio;
      const p = alvos.map((f) => ({ x: f.x + f.vx * (voo(f) + ATRASO) * antecipa, y: f.y + f.vy * (voo(f) + ATRASO) * antecipa }));
      const alcanca = (q) => !C.volta || C.prender(c, q.x, q.y).fora === null;
      if (cfg.forma === 'leque') {
        let melhor = null;
        for (const q of p) {
          const a = Math.atan2(q.y - c.y, q.x - c.x);
          const n = p.filter((z) => dist(c.x, c.y, z.x, z.y) < cfg.max + 0.3 && Math.abs(C.volta(Math.atan2(z.y - c.y, z.x - c.x) - a)) < 0.35).length;
          if (!melhor || n > melhor.n) melhor = { n, x: c.x + Math.cos(a) * cfg.max * 0.7, y: c.y + Math.sin(a) * cfg.max * 0.7 };
        }
        return melhor;
      }
      if (cfg.forma === 'jato') {
        // O jato pega a linha toda: aponta para o fundo do caminho, por cima do mais perto.
        const q = p.slice().sort((a, b) => dist(a.x, a.y, c.x, c.y) - dist(b.x, b.y, c.x, c.y))[0];
        if (!q || dist(q.x, q.y, c.x, c.y) > cfg.max + 0.4) return null;
        const a = Math.atan2(q.y - c.y, q.x - c.x);
        return { x: c.x + Math.cos(a) * cfg.max * 0.95, y: c.y + Math.sin(a) * cfg.max * 0.95 };
      }
      // Alvo que anda e mira que não gruda: gente arma a tocaia, mira onde ele vai passar e espera.
      const anda = alvos.filter((f) => Math.hypot(f.vx, f.vy) > 0.5);
      if (anda.length === alvos.length && !cfg.acompanha) {
        const f = anda.slice().sort((a, b) => dist(a.x, a.y, c.x, c.y) - dist(b.x, b.y, c.x, c.y));
        for (const q of f) { const fr = cfg.fecha + 0.7; const z = { x: q.x + q.vx * fr, y: q.y + q.vy * fr }; if (alcanca(z)) return { x: z.x, y: z.y, tocaia: q.id }; }
        return null;
      }
      const lugares = p.slice();
      if (cfg.area > 1) for (let i = 0; i < p.length; i += 1) for (let j = i + 1; j < p.length; j += 1) lugares.push({ x: (p[i].x + p[j].x) / 2, y: (p[i].y + p[j].y) / 2 });
      let melhor = null;
      for (const q of lugares) {
        if (!alcanca(q)) continue;
        const n = p.filter((z) => dist(q.x, q.y, z.x, z.y) < Math.max(cfg.area, 0.4)).length - dist(c.x, c.y, q.x, q.y) * 0.02 - dist(x, y, q.x, q.y) * 0.04;
        if (!melhor || n > melhor.n) melhor = { n, x: q.x, y: q.y };
      }
      return melhor;
    }

    function passo(m) {
      const c = R.canhao(m, o.canhao);
      const v = ver(m);
      if (!c.mira) {
        if (c.quem === null && m.t > 0.3 + o.pausa) R.pegar(m, o.canhao, o.quem);
        return;
      }
      if (x === null) { x = c.mira.x; y = c.mira.y; antecipa = limitar(0.85 + C.normal(r) * 0.22, 0.2, 1.4); }
      if (tocaia) {
        const a = v.f.find((f) => f.id === tocaia.id);
        const voo = (c.cfg.forma === 'arco' ? c.cfg.voo + c.cfg.vooPorCasa * dist(c.x, c.y, a.x, a.y) : c.cfg.forma === 'jato' ? 0.3 : dist(c.x, c.y, a.x, a.y) / c.cfg.vel) + ATRASO;
        tocaia.chega = C.distAteTrecho(a.x, a.y, a.x + a.vx * (voo + 0.1), a.y + a.vy * (voo + 0.1), x, y).d < Math.max(c.cfg.area * 0.7, 0.5);
        if (m.t > tocaia.ate || a.caido) { tocaia = null; proxima = 0; }
      }
      if (m.t >= proxima && !tocaia) {
        const q = escolher(m, c, v);
        if (q && q.tocaia) tocaia = { id: q.tocaia, ate: m.t + c.cfg.fecha + 2.4, chega: false };
        if (q) {
          const longe = dist(x, y, q.x, q.y);
          // O primeiro gesto erra mais; as correções erram menos.
          const s = longe > 1 ? 0.3 : 0.13;
          erro = { x: C.normal(r) * s, y: C.normal(r) * s };
          mao = { x0: x, y0: y, x1: q.x + erro.x, y1: q.y + erro.y, t0: m.t, dura: 0.16 + 0.12 * Math.log2(longe / 0.4 + 1) };
          proxima = m.t + mao.dura + 0.08 + r() * 0.08;
        } else { proxima = m.t + 0.2; mao = null; }
      }
      if (mao) {
        const u = limitar((m.t - mao.t0) / mao.dura, 0, 1);
        const e = u * u * u * (10 - 15 * u + 6 * u * u);
        x = mao.x0 + (mao.x1 - mao.x0) * e;
        y = mao.y0 + (mao.y1 - mao.y0) * e;
      }
      R.apontar(m, o.canhao, x, y);
      if (!mao || m.t < clicou + 0.35 + o.pausa || !v.pronto) { decidiu = 0; return; }
      const perto = c.cfg.forma === 'leque' ? Math.abs(C.volta(Math.atan2(y - c.y, x - c.x) - Math.atan2(v.my - c.y, v.mx - c.x))) < 0.12 : dist(v.mx, v.my, x, y) < (o.espera ? 0.6 : 1.1) || v.preso !== null;
      const bom = perto && v.fora === null && (o.espera ? v.q >= 0.97 : true) && (!tocaia || tocaia.chega);
      if (bom && !decidiu) decidiu = m.t + 0.02 + r() * 0.06;
      if (decidiu && m.t >= decidiu) {
        decidiu = 0;
        if (R.atirar(m, o.canhao).ok) { tocaia = null; clicou = m.t; antecipa = limitar(0.85 + C.normal(r) * 0.22, 0.2, 1.4); }
      }
    }
    return { passo, onde: () => ({ x, y }) };
  }

  /** O mesmo robô na batalha: mira e atira na vez dele; recarregando ou sem alvo, passa a vez como gente. */
  function criarNaBatalha(op) {
    const o = Object.assign({ canhao: 'grupo', quem: 'lara' }, op); const mao = criar(o); let saiu = 0;
    function passo(m) {
      const b = m.batalha; const c = R.canhao(m, o.canhao);
      if (!c.mira || b.quem !== o.quem) { mao.passo(m); saiu = 0; return; }
      const passou = m.t - b.t0;
      if (c.espera > 0 || c.balas <= 0) { if (passou > 1.2) R.passarVez(m); return; }
      if (!b.agiu) mao.passo(m); else if (!saiu) saiu = m.t;
      if ((saiu && m.t - saiu > 1.1) || (!b.agiu && passou > 6)) { saiu = 0; R.passarVez(m); }
    }
    return { passo };
  }

  const api = { criar, criarNaBatalha, ATRASO };
  if (ehNode) module.exports = api;
  else raiz.Robo = api;
})(typeof window !== 'undefined' ? window : globalThis);

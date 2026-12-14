/*
 * O desenho da mira e do alcance. Cada canhão tem a sua mira e o seu alcance: a forma já conta a especialidade.
 * Tudo em pixels de tela; `V.px(x)` e `V.py(y)` trocam casa por pixel e `V.z` é o tamanho da casa.
 */
(function () {
  'use strict';

  const C = window.Contas;
  const R = window.Regras;
  const { GRAU, limitar } = C;
  const LATAO = '#f3ba66'; const BRASA = '#f0796c'; const TINTA = 'rgba(12,12,14,0.72)'; const CREME = '#eceae4';
  const VOLTA = Math.PI * 2;

  /** Traço com contorno escuro por baixo: lê em qualquer chão. */
  function risco(ctx, cor, largura, faz, alfa) {
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * (alfa === undefined ? 1 : alfa);
    ctx.beginPath(); faz(ctx);
    ctx.strokeStyle = TINTA; ctx.lineWidth = largura + 2.4; ctx.stroke();
    ctx.strokeStyle = cor; ctx.lineWidth = largura; ctx.stroke();
    ctx.globalAlpha = a;
  }

  /* ---------------------------------------------------------------- o alcance */

  function contornoDoAlcance(ctx, c, x, y, z, cresce) {
    const cfg = c.cfg;
    const meia = (cfg.abertura / 2) * GRAU;
    const fora = cfg.max * z * cresce; const dentro = cfg.min * z * cresce;
    if (cfg.abertura >= 359) { ctx.arc(x, y, fora, 0, VOLTA); ctx.moveTo(x + dentro, y); ctx.arc(x, y, dentro, 0, VOLTA, true); return; }
    ctx.arc(x, y, fora, c.frente - meia, c.frente + meia);
    ctx.arc(x, y, dentro, c.frente + meia, c.frente - meia, true);
    ctx.closePath();
  }

  /**
   * `conhece`: só estas paredes fazem sombra no desenho. Na tela da jogadora são as que ela já viu,
   * então o alcance no escuro sai liso e não denuncia parede nem sala.
   */
  function alcance(ctx, V, m, c, conhece, op) {
    const cfg = c.cfg;
    // A vista parada reaproveita o desenho pronto; abrindo ou fechando, desenha direto.
    const chave = [V.z, V.ox, V.oy, V.w, V.h, V.dpr, c.id, c.modelo, c.frente, op.cresce, cfg.min, cfg.max, cfg.abertura, cfg.porCima, m.obra, m.paredes.map((p) => (p.inteira && conhece(p) ? 1 : 0)).join('')].join();
    const g = V.guardado || (V.guardado = { chave: '', antes: '', tela: document.createElement('canvas') });
    ctx.save();
    ctx.globalAlpha = op.forca;
    if (g.chave === chave) ctx.drawImage(g.tela, 0, 0, V.w, V.h);
    else if (g.antes === chave) {
      g.tela.width = V.canvas.width; g.tela.height = V.canvas.height;
      const k = g.tela.getContext('2d'); k.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); fundo(k, V, m, c, conhece, op.cresce);
      g.chave = chave; ctx.drawImage(g.tela, 0, 0, V.w, V.h);
    } else fundo(ctx, V, m, c, conhece, op.cresce);
    g.antes = chave;
    if (VIVAS[c.modelo]) borda(ctx, V, c, op.cresce, op.calmo ? 0 : m.t);
    ctx.restore();
  }
  /** As duas beiras que se mexem: os ponteiros do antiaéreo e a labareda do jato. */
  const VIVAS = { antiaereo: true, jato: true };
  function borda(ctx, V, c, cresce, t) {
    const cfg = c.cfg; const z = V.z;
    BORDAS[c.modelo](ctx, { x: V.px(c.x), y: V.py(c.y), z, fora: cfg.max * z * cresce, dentro: cfg.min * z * cresce, meia: (cfg.abertura / 2) * GRAU, cheio: cfg.abertura >= 359, frente: c.frente, cfg, t, c, V });
  }

  function fundo(ctx, V, m, c, conhece, cresce) {
    const cfg = c.cfg; const x = V.px(c.x); const y = V.py(c.y); const z = V.z;
    const meia = (cfg.abertura / 2) * GRAU; const cheio = cfg.abertura >= 359;
    const fora = cfg.max * z * cresce; const dentro = cfg.min * z * cresce;
    ctx.save();
    ctx.save();
    ctx.beginPath(); contornoDoAlcance(ctx, c, x, y, z, cresce); ctx.clip('evenodd');
    const g = ctx.createRadialGradient(x, y, dentro, x, y, fora);
    if (cfg.forma === 'jato') { g.addColorStop(0, 'rgba(240,121,60,0.34)'); g.addColorStop(1, 'rgba(240,121,60,0.1)'); }
    else if (cfg.forma === 'leque') { g.addColorStop(0, 'rgba(243,186,102,0.4)'); g.addColorStop(1, 'rgba(243,186,102,0.07)'); }
    else { g.addColorStop(0, 'rgba(243,186,102,0.03)'); g.addColorStop(1, 'rgba(243,186,102,0.12)'); }
    ctx.fillStyle = g; ctx.fillRect(x - fora, y - fora, fora * 2, fora * 2);
    // a grade da casa, como no alcance dos golpes
    ctx.strokeStyle = 'rgba(243,186,102,0.13)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = Math.floor(c.x - cfg.max); i <= c.x + cfg.max; i += 1) { const gx = Math.round(V.px(i)) + 0.5; ctx.moveTo(gx, y - fora); ctx.lineTo(gx, y + fora); }
    for (let i = Math.floor(c.y - cfg.max); i <= c.y + cfg.max; i += 1) { const gy = Math.round(V.py(i)) + 0.5; ctx.moveTo(x - fora, gy); ctx.lineTo(x + fora, gy); }
    ctx.stroke();
    // tiro que não passa por cima: o que fica atrás da parede conhecida sai do alcance
    if (!cfg.porCima) {
      ctx.beginPath();
      for (const p of m.paredes) {
        if (!p.inteira || !conhece(p)) continue;
        const a1 = Math.atan2(p.y1 - c.y, p.x1 - c.x); const a2 = Math.atan2(p.y2 - c.y, p.x2 - c.x);
        const L = cfg.max * 1.6;
        ctx.moveTo(V.px(p.x1), V.py(p.y1)); ctx.lineTo(V.px(p.x2), V.py(p.y2));
        ctx.lineTo(V.px(c.x + Math.cos(a2) * L), V.py(c.y + Math.sin(a2) * L)); ctx.lineTo(V.px(c.x + Math.cos(a1) * L), V.py(c.y + Math.sin(a1) * L)); ctx.closePath();
      }
      ctx.fillStyle = 'rgba(14,13,16,0.46)'; ctx.fill('nonzero');
    }
    ctx.restore();
    // o miolo morto: riscado, não se atira ali
    if (cfg.min >= 2) {
      ctx.save(); ctx.beginPath();
      if (cheio) ctx.arc(x, y, dentro, 0, VOLTA); else { ctx.moveTo(x, y); ctx.arc(x, y, dentro, c.frente - meia, c.frente + meia); ctx.closePath(); }
      ctx.clip(); ctx.strokeStyle = 'rgba(240,121,108,0.28)'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = -dentro * 2; i < dentro * 2; i += 11) { ctx.moveTo(x + i, y - dentro); ctx.lineTo(x + i + dentro * 2, y + dentro); }
      ctx.stroke(); ctx.restore();
      ctx.setLineDash([6, 5]);
      risco(ctx, BRASA, 1.5, (k) => { if (cheio) k.arc(x, y, dentro, 0, VOLTA); else k.arc(x, y, dentro, c.frente - meia, c.frente + meia); }, 0.8);
      ctx.setLineDash([]);
    }
    if (!VIVAS[c.modelo]) borda(ctx, V, c, cresce, 0);
    ctx.restore();
  }

  const raio = (k, x, y, a, de, ate) => { k.moveTo(x + Math.cos(a) * de, y + Math.sin(a) * de); k.lineTo(x + Math.cos(a) * ate, y + Math.sin(a) * ate); };
  const BORDAS = {
    // a régua comprida: dois lados e um risco a cada duas casas
    muralha(ctx, o) {
      risco(ctx, LATAO, 2, (k) => { k.arc(o.x, o.y, o.fora, o.frente - o.meia, o.frente + o.meia); });
      risco(ctx, LATAO, 1.4, (k) => { for (const s of [-1, 1]) raio(k, o.x, o.y, o.frente + s * o.meia, o.dentro, o.fora); }, 0.85);
      risco(ctx, LATAO, 1.2, (k) => { for (let d = Math.ceil(o.cfg.min / 2) * 2; d < o.cfg.max; d += 2) for (const s of [-1, 1]) { const a = o.frente + s * o.meia; const r = (o.fora * d) / o.cfg.max; const da = (d % 4 === 0 ? 9 : 5) / r; k.moveTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r); k.lineTo(o.x + Math.cos(a - s * da) * r, o.y + Math.sin(a - s * da) * r); } }, 0.85);
    },
    // anel duplo com setas caindo para dentro
    morteiro(ctx, o) {
      risco(ctx, LATAO, 2, (k) => k.arc(o.x, o.y, o.fora, 0, VOLTA));
      risco(ctx, LATAO, 1, (k) => k.arc(o.x, o.y, o.fora - 6, 0, VOLTA), 0.6);
      risco(ctx, LATAO, 1.6, (k) => { for (let i = 0; i < 24; i += 1) { const a = (i / 24) * VOLTA; const r = o.fora - 13; const p = (da, dr) => [o.x + Math.cos(a + da / r) * (r + dr), o.y + Math.sin(a + da / r) * (r + dr)]; k.moveTo(...p(-4, 3)); k.lineTo(...p(0, -3)); k.lineTo(...p(4, 3)); } }, 0.8);
    },
    // nove raios, um por cano
    orgao(ctx, o) {
      risco(ctx, LATAO, 2, (k) => k.arc(o.x, o.y, o.fora, o.frente - o.meia, o.frente + o.meia));
      risco(ctx, LATAO, 1.3, (k) => { for (const s of [-1, 1]) raio(k, o.x, o.y, o.frente + s * o.meia, o.dentro, o.fora); }, 0.8);
    },
    // volta inteira com dois ponteiros rodando
    antiaereo(ctx, o) {
      risco(ctx, LATAO, 1.6, (k) => k.arc(o.x, o.y, o.fora, 0, VOLTA));
      const g = o.t * 0.7;
      risco(ctx, LATAO, 4, (k) => { for (const s of [0, Math.PI]) { k.moveTo(o.x + Math.cos(g + s) * o.fora, o.y + Math.sin(g + s) * o.fora); k.arc(o.x, o.y, o.fora, g + s, g + s + 0.16); } });
      risco(ctx, LATAO, 1, (k) => { for (let i = 0; i < 36; i += 1) raio(k, o.x, o.y, (i / 36) * VOLTA, o.fora - (i % 3 === 0 ? 9 : 5), o.fora); }, 0.65);
    },
    // a beira é labareda
    jato(ctx, o) {
      const onda = (a) => o.fora - 5 + Math.sin(a * 26 + o.t * 5) * 4 + Math.sin(a * 11 - o.t * 3) * 3;
      risco(ctx, '#f39a55', 2.2, (k) => { for (let i = 0; i <= 60; i += 1) { const a = o.frente - o.meia + (o.meia * 2 * i) / 60; const r = onda(a); const p = [o.x + Math.cos(a) * r, o.y + Math.sin(a) * r]; if (i === 0) k.moveTo(...p); else k.lineTo(...p); } });
      risco(ctx, '#f39a55', 1.3, (k) => { for (const s of [-1, 1]) raio(k, o.x, o.y, o.frente + s * o.meia, o.dentro, o.fora - 6); }, 0.8);
    },
    // dentes de engrenagem
    gigante(ctx, o) {
      risco(ctx, LATAO, 3.4, (k) => k.arc(o.x, o.y, o.fora, o.frente - o.meia, o.frente + o.meia));
      risco(ctx, LATAO, 1.4, (k) => k.arc(o.x, o.y, o.fora - 11, o.frente - o.meia, o.frente + o.meia), 0.7);
      risco(ctx, LATAO, 5, (k) => { const n = Math.round((o.meia * 2) / 0.07); for (let i = 0; i <= n; i += 1) raio(k, o.x, o.y, o.frente - o.meia + (o.meia * 2 * i) / n, o.fora - 9, o.fora - 2); }, 0.75);
      risco(ctx, LATAO, 1.4, (k) => { for (const s of [-1, 1]) raio(k, o.x, o.y, o.frente + s * o.meia, o.dentro, o.fora); }, 0.7);
    },
  };

  /* ---------------------------------------------------------------- a mira */

  /** As garras que fecham: cunhas de latão em volta, com a ponta para o meio. */
  function garras(ctx, n, r, tam, giro, cor, cheias) {
    for (let i = 0; i < n; i += 1) {
      const a = giro + (i / n) * VOLTA;
      ctx.save(); ctx.rotate(a); ctx.translate(r, 0);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tam, -tam * 0.42); ctx.lineTo(tam * 0.8, 0); ctx.lineTo(tam, tam * 0.42); ctx.closePath();
      ctx.lineWidth = 2.4; ctx.strokeStyle = TINTA; ctx.stroke();
      if (cheias) { ctx.fillStyle = cor; ctx.fill(); } else { ctx.lineWidth = 1.4; ctx.strokeStyle = cor; ctx.stroke(); ctx.fillStyle = 'rgba(20,16,10,0.55)'; ctx.fill(); }
      ctx.restore();
    }
  }
  const arco = (ctx, cor, l, r, a, b, alfa) => risco(ctx, cor, l, (k) => k.arc(0, 0, r, a, b), alfa);

  /**
   * O ponteiro da entrada: dá uma volta inteira, arrasta um rastro do tamanho da pressa e encaixa do lado do cano,
   * bem onde a linha do tiro entra na mira. É ele que deixa a volta visível: o resto da mira é igual dos quatro lados.
   */
  function ponteiro(ctx, e, r, ang, cor) {
    const some = limitar((1 - e.u) / 0.14, 0, 1); const fim = ang + Math.PI + e.giro * GRAU; const rabo = Math.min(170 * e.forca, 360 + e.giro) * GRAU; const n = 16; const alfa = ctx.globalAlpha;
    ctx.save(); ctx.lineCap = 'butt';
    for (let i = 0; i < n; i += 1) {
      const a = fim - rabo * (1 - i / n); const b = fim - rabo * (1 - (i + 1) / n) + 0.01; const k = (i + 1) / n;
      ctx.globalAlpha = alfa * some * k * k * 0.5; ctx.strokeStyle = TINTA; ctx.lineWidth = 5 + 4 * k; ctx.beginPath(); ctx.arc(0, 0, r, a, b); ctx.stroke();
      ctx.globalAlpha = alfa * some * k * k * 0.95; ctx.strokeStyle = cor; ctx.lineWidth = 1.5 + 3.5 * k; ctx.beginPath(); ctx.arc(0, 0, r, a, b); ctx.stroke();
    }
    ctx.globalAlpha = alfa * some; ctx.rotate(fim); ctx.translate(r, 0);
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(7, -7.5); ctx.lineTo(7, 7.5); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = TINTA; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#fff1d2'; ctx.fill();
    ctx.restore();
  }

  /* Cada mira devolve o raio de fora, em pixels: é por onde o ponteiro da entrada corre. */
  const MIRAS = {
    muralha(ctx, o) {
      const r = o.r;
      for (let i = 0; i < 4; i += 1) arco(ctx, o.cor, 2.4, r + 9, o.giro + (i * VOLTA) / 4 + 0.2, o.giro + ((i + 1) * VOLTA) / 4 - 0.2);
      garras(ctx, 4, r, 11, o.giro, o.cor, o.fechada);
      // a cruz fica no rumo do cano, com os riscos da régua
      ctx.save(); ctx.rotate(o.ang);
      risco(ctx, o.cor, 1.6, (k) => { for (const s of [-1, 1]) { k.moveTo(s * 5, 0); k.lineTo(s * Math.max(10, r * 0.72), 0); k.moveTo(0, s * 5); k.lineTo(0, s * Math.max(10, r * 0.72)); } });
      ctx.restore();
      return r + 9;
    },
    morteiro(ctx, o) {
      const R2 = o.area * o.z;
      ctx.save(); ctx.globalAlpha *= 0.9; ctx.beginPath(); ctx.arc(0, 0, R2, 0, VOLTA); ctx.fillStyle = o.fora ? 'rgba(240,121,108,0.1)' : 'rgba(243,186,102,0.15)'; ctx.fill(); ctx.restore();
      // o tracejado roda a meio giro: inteiro, a 60 quadros por segundo, pareceria andar para trás
      ctx.setLineDash([9, 7]); ctx.lineDashOffset = -o.giro * 0.5 * R2; arco(ctx, o.cor, 2, R2, 0, VOLTA); ctx.setLineDash([]);
      garras(ctx, 6, o.r, 10, -o.giro, o.cor, o.fechada);
      arco(ctx, o.cor, 1.8, o.r, 0, VOLTA, 0.55);
      risco(ctx, o.cor, 2, (k) => { for (const d of [-1, 1]) { k.moveTo(-6, d * 4 - 6); k.lineTo(0, d * 4); k.lineTo(6, d * 4 - 6); } });
      return R2;
    },
    orgao(ctx, o) {
      // mira no rumo: um pente de nove dentes que se aperta
      ctx.save(); ctx.rotate(o.ang); ctx.translate(-o.d, 0);
      const meia = o.graus * GRAU; const R2 = o.max * o.z;
      ctx.globalAlpha *= 0.9; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R2, -meia, meia); ctx.closePath(); ctx.fillStyle = o.fora ? 'rgba(240,121,108,0.12)' : 'rgba(243,186,102,0.2)'; ctx.fill();
      risco(ctx, o.cor, 2, (k) => { for (const s of [-1, 1]) { k.moveTo(Math.cos(meia) * o.boca, s * Math.sin(meia) * o.boca); k.lineTo(Math.cos(meia) * R2, s * Math.sin(meia) * R2); } k.moveTo(Math.cos(-meia) * R2, Math.sin(-meia) * R2); k.arc(0, 0, R2, -meia, meia); });
      risco(ctx, o.cor, 2.4, (k) => { for (let i = 0; i < 9; i += 1) { const a = ((i + 0.5) / 9 - 0.5) * 2 * meia + o.entra * 0.02 * (i - 4); k.moveTo(Math.cos(a) * o.d * 0.9, Math.sin(a) * o.d * 0.9); k.lineTo(Math.cos(a) * (o.d * 0.9 + (o.fechada ? 15 : 10)), Math.sin(a) * (o.d * 0.9 + (o.fechada ? 15 : 10))); } });
      ctx.restore();
      garras(ctx, 2, 15, 9, o.giro + o.ang + Math.PI / 2, o.cor, o.fechada);
      return 30;
    },
    antiaereo(ctx, o) {
      const r = Math.max(13, o.r * 0.8);
      for (let i = 0; i < 3; i += 1) arco(ctx, o.cor, 2.2, r + 7, o.giro * 1.5 + (i * VOLTA) / 3, o.giro * 1.5 + (i * VOLTA) / 3 + 1.15);
      for (let i = 0; i < 3; i += 1) arco(ctx, o.cor, 1.4, r + 1, -o.giro * 2 + (i * VOLTA) / 3, -o.giro * 2 + (i * VOLTA) / 3 + 0.7, 0.8);
      garras(ctx, 3, r - 5, 8, o.giro - Math.PI / 2, o.cor, o.fechada);
      risco(ctx, o.cor, 1.8, (k) => { k.moveTo(-3, 0); k.lineTo(3, 0); k.moveTo(0, -3); k.lineTo(0, 3); });
      return r + 7;
    },
    jato(ctx, o) {
      ctx.save(); ctx.rotate(o.ang);
      const b = Math.max(9, o.area * o.z * 0.9);
      risco(ctx, o.cor, 2.2, (k) => { k.moveTo(b * 1.3, 0); k.quadraticCurveTo(b * 0.2, -b * 1.2, -b * 1.5, 0); k.quadraticCurveTo(b * 0.2, b * 1.2, b * 1.3, 0); });
      risco(ctx, o.cor, 1.5, (k) => { k.moveTo(b * 0.6, 0); k.quadraticCurveTo(0, -b * 0.5, -b * 0.7, 0); k.quadraticCurveTo(0, b * 0.5, b * 0.6, 0); }, 0.8);
      ctx.restore();
      garras(ctx, 5, b + 8 + o.r * 0.5, 9, o.giro, o.cor, o.fechada);
      return b + 20 + o.r * 0.5;
    },
    gigante(ctx, o) {
      const R2 = o.area * o.z;
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R2, 0, VOLTA); ctx.fillStyle = o.fora ? 'rgba(240,121,108,0.1)' : 'rgba(243,186,102,0.13)'; ctx.fill(); ctx.restore();
      // a engrenagem: um dente a cada 15 graus, e por isso roda a meio giro
      risco(ctx, o.cor, 2.6, (k) => { const n = 24; for (let i = 0; i <= n; i += 1) { const a = o.giro * 0.5 + (i / n) * VOLTA; const w = (VOLTA / n) * 0.25; const p = (b, q) => [Math.cos(b) * q, Math.sin(b) * q]; if (i === 0) k.moveTo(...p(a - w, R2)); else k.lineTo(...p(a - w, R2)); k.lineTo(...p(a - w * 0.8, R2 + 9)); k.lineTo(...p(a + w * 0.8, R2 + 9)); k.lineTo(...p(a + w, R2)); } });
      arco(ctx, o.cor, 1.3, R2 - 8, 0, VOLTA, 0.6);
      garras(ctx, 8, o.r, 15, -o.giro * 1.4, o.cor, o.fechada);
      arco(ctx, o.cor, 3, o.r * 0.5 + 6, o.giro * 2, o.giro * 2 + 2.2);
      arco(ctx, o.cor, 3, o.r * 0.5 + 6, o.giro * 2 + Math.PI, o.giro * 2 + Math.PI + 2.2);
      risco(ctx, o.cor, 2.2, (k) => { for (const s of [-1, 1]) { k.moveTo(s * 6, 0); k.lineTo(s * (o.r * 0.5), 0); k.moveTo(0, s * 6); k.lineTo(0, s * (o.r * 0.5)); } });
      return R2 + 5;
    },
  };

  /** A linha do cano até a mira: reta que para na parede, ou o arco da bala por cima. */
  function trajeto(ctx, V, m, c, conhece) {
    const cfg = c.cfg; const mira = c.mira; const b = R.bocaDe(c);
    if (cfg.forma === 'leque') return null;
    const x1 = V.px(b.x); const y1 = V.py(b.y); let x2 = V.px(mira.x); let y2 = V.py(mira.y);
    const cor = mira.fora ? BRASA : LATAO;
    let bate = null;
    if (cfg.forma === 'arco') {
      const alto = (1.6 + mira.d * 0.24) * V.z * 0.8;
      ctx.setLineDash([2, 6]); risco(ctx, cor, 1.2, (k) => { k.moveTo(x1, y1); k.lineTo(x2, y2); }, 0.45);
      ctx.setLineDash([8, 7]); ctx.lineDashOffset = m.calmo ? 0 : -m.t * 34;
      risco(ctx, cor, 1.8, (k) => { for (let i = 0; i <= 26; i += 1) { const u = i / 26; const x = x1 + (x2 - x1) * u; const y = y1 + (y2 - y1) * u - alto * 4 * u * (1 - u); if (i === 0) k.moveTo(x, y); else k.lineTo(x, y); } }, 0.75);
    } else {
      if (!cfg.porCima) bate = C.primeiraParede(m.paredes, b.x, b.y, mira.x, mira.y, conhece);
      if (bate) { x2 = V.px(bate.x); y2 = V.py(bate.y); }
      ctx.setLineDash([8, 7]); ctx.lineDashOffset = m.calmo ? 0 : -m.t * 34;
      risco(ctx, cor, 1.8, (k) => { k.moveTo(x1, y1); k.lineTo(x2, y2); }, 0.75);
      ctx.setLineDash([]);
      if (bate) risco(ctx, BRASA, 3, (k) => { k.moveTo(x2 - 6, y2 - 6); k.lineTo(x2 + 6, y2 + 6); k.moveTo(x2 + 6, y2 - 6); k.lineTo(x2 - 6, y2 + 6); });
    }
    ctx.setLineDash([]); ctx.lineDashOffset = 0;
    return bate;
  }

  function mira(ctx, V, m, c, conhece, op) {
    const cfg = c.cfg; const q = c.mira;
    const e = C.entrada(q.t, cfg.mao.entrada);
    // recarregando, a mira se recolhe: o que interessa é a bala e onde ela cai
    const recarrega = c.recarga > 0 || (m.batalha !== null && (m.batalha.agiu || c.espera > 0));
    const bate = recarrega ? null : trajeto(ctx, V, m, c, conhece);
    const x = V.px(q.x); const y = V.py(q.y);
    // o fio entre onde o mouse pede e onde a peça está: é o peso, visível
    if (q.cx !== null) {
      const cx = V.px(q.cx); const cy = V.py(q.cy); const d = Math.hypot(cx - x, cy - y);
      if (d > 14 && cfg.forma !== 'leque') risco(ctx, q.fora ? BRASA : CREME, 1.2, (k) => { k.moveTo(cx, cy); k.lineTo(x, y); }, 0.5);
      risco(ctx, q.fora ? BRASA : CREME, 1.6, (k) => k.arc(cx, cy, 3.2, 0, VOLTA), 0.9);
      if (q.fora) risco(ctx, BRASA, 2.4, (k) => { k.arc(cx, cy, 12, 0, VOLTA); k.moveTo(cx - 8.4, cy - 8.4); k.lineTo(cx + 8.4, cy + 8.4); });
    }
    const esp = C.espalha(cfg, q);
    const cor = q.fora || bate ? BRASA : recarrega ? '#b9a88c' : LATAO;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = e.alfa * (recarrega ? 0.26 : 1);
    ctx.scale(e.escala, e.escala);
    const fora = MIRAS[c.modelo](ctx, {
      r: cfg.forma === 'leque' ? 14 : Math.max(8, esp * V.z), giro: (e.giro + (m.calmo ? 0 : q.rolou)) * GRAU, ang: c.ang, z: V.z, area: cfg.area, max: cfg.max, d: q.d * V.z, graus: esp, boca: cfg.boca * V.z,
      cor, fechada: q.q >= 1 && !q.fora, fora: q.fora !== null, entra: 1 - e.u,
    });
    if (e.u < 1) ponteiro(ctx, e, fora, c.ang, cor);
    ctx.restore();
    // fechou: um anel só, uma vez. Quem atira no instante em que fecha já tem o aviso no chão, e o anel sai de cena
    const f = op.fechouEm === undefined ? 1 : (m.t - op.fechouEm) / 0.28;
    if (f >= 0 && f < 1 && !m.calmo && !recarrega) { ctx.save(); ctx.globalAlpha = (1 - f) * 0.9; ctx.strokeStyle = '#fff1d2'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, Math.max(16, esp * V.z) + 8 + f * 16, 0, VOLTA); ctx.stroke(); ctx.restore(); }
    if (recarrega && c.recarga > 0) arcoDaRecarga(ctx, x, y, 19, 1 - c.recarga / c.recargaDe, 2.4);
    legenda(ctx, x, y + Math.max(30, Math.min(70, esp * V.z + 24)), q, recarrega, c, op);
  }

  const BEIRA = 1.2;
  const NAO = { longe: 'Longe demais', perto: 'Perto demais', lado: 'Não vira tanto' };
  function legenda(ctx, x, y, q, recarrega, c, op) {
    const recusa = op.recusa && op.agora - op.recusa.t < 0.9 ? op.recusa.texto : null;
    // a distância só importa perto da beira; no meio do alcance ela tapava o nome de quem está embaixo
    const beira = c.cfg.forma !== 'leque' && (q.d > c.cfg.max - BEIRA || q.d < c.cfg.min + BEIRA);
    const texto = recusa || (recarrega ? '' : q.fora ? NAO[q.fora] : op.grudado ? op.grudado : beira ? Math.round(q.d) + ' casas' : '');
    if (texto) pilula(ctx, x, y, texto, recusa || q.fora ? '#ffb1a8' : CREME);
  }
  function pilula(ctx, x, y, texto, cor) {
    ctx.save();
    ctx.font = '600 12.5px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(texto).width + 16;
    ctx.fillStyle = 'rgba(19,19,23,0.9)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 11, w, 22, 11); ctx.fill();
    ctx.fillStyle = cor; ctx.fillText(texto, x, y + 0.5);
    ctx.restore();
  }

  function arcoDaRecarga(ctx, x, y, r, u, l) {
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(12,12,14,0.62)'; ctx.lineWidth = l + 2.6; ctx.beginPath(); ctx.arc(x, y, r, 0, VOLTA); ctx.stroke();
    ctx.strokeStyle = 'rgba(236,234,228,0.2)'; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(x, y, r, 0, VOLTA); ctx.stroke();
    ctx.strokeStyle = LATAO; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + VOLTA * limitar(u, 0.01, 1)); ctx.stroke();
    ctx.restore();
  }

  /** O lugar travado no clique: fica parado no chão até a bala cair, mexa o mouse ou não. */
  function travado(ctx, V, s) {
    const x = V.px(s.x); const y = V.py(s.y);
    risco(ctx, '#fff1d2', 2.4, (k) => { for (const a of [0.25, 0.75, 1.25, 1.75]) { const g = a * Math.PI; k.moveTo(x + Math.cos(g) * 5, y + Math.sin(g) * 5); k.lineTo(x + Math.cos(g) * 12, y + Math.sin(g) * 12); } }, 0.95);
  }

  window.Mira = { alcance, mira, travado, pilula, arcoDaRecarga, risco, LATAO, BRASA, CREME };
})();

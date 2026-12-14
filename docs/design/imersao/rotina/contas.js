/*
 * Contas de mapa: olhar em linha reta, caminho a pé, onda do barulho, luz e fuga.
 * Funções puras sobre o mapa. Nada de tela e nada de relógio.
 */
(function (raiz) {
  'use strict';
  const Forte = raiz.Forte || require('./mapa.js');
  const { L, A, PAREDE, PORTA } = Forte;
  const W1 = L + 1;
  const INF = 1e9;

  const dentro = (x, y) => x >= 0 && y >= 0 && x < L && y < A;
  const casa = (x, y) => Math.floor(y) * L + Math.floor(x);

  /** A borda barra quem anda (ou quem olha)? Porta aberta não barra; secreta fechada é parede. */
  function bordaBarra(mapa, b) {
    if (b === 0) return false;
    if (b === PAREDE) return true;
    return !mapa.portas[b - PORTA].aberta;
  }
  const bordaV = (mapa, x, y) => mapa.pv[y * W1 + x];
  const bordaH = (mapa, x, y) => mapa.ph[y * W1 + x];

  /**
   * Anda casa a casa do ponto A ao ponto B e para na primeira borda que barra.
   * Devolve a fração do caminho livre (1 = chegou). `corpo` também para em móvel.
   */
  function raio(mapa, x0, y0, x1, y1, corpo, alvoLivre) {
    let cx = Math.floor(x0), cy = Math.floor(y0);
    const ex = Math.floor(x1), ey = Math.floor(y1);
    const dx = x1 - x0, dy = y1 - y0;
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    let tx = dx === 0 ? INF : ((sx > 0 ? cx + 1 : cx) - x0) / dx;
    let ty = dy === 0 ? INF : ((sy > 0 ? cy + 1 : cy) - y0) / dy;
    const ax = dx === 0 ? INF : Math.abs(1 / dx), ay = dy === 0 ? INF : Math.abs(1 / dy);
    raio.borda = 0;
    let guarda = 0;
    while ((cx !== ex || cy !== ey) && guarda++ < 200) {
      if (tx < ty) {
        if (tx > 1) break;
        const b = bordaV(mapa, sx > 0 ? cx + 1 : cx, cy);
        if (b && bordaBarra(mapa, b)) { raio.borda = b; return tx; }
        cx += sx;
        if (!dentro(cx, cy)) return tx;
        if (corpo && mapa.solido[cy * L + cx] && !(alvoLivre && cx === ex && cy === ey)) return tx;
        tx += ax;
      } else {
        if (ty > 1) break;
        const b = bordaH(mapa, cx, sy > 0 ? cy + 1 : cy);
        if (b && bordaBarra(mapa, b)) { raio.borda = b; return ty; }
        cy += sy;
        if (!dentro(cx, cy)) return ty;
        if (corpo && mapa.solido[cy * L + cx] && !(alvoLivre && cx === ex && cy === ey)) return ty;
        ty += ay;
      }
    }
    return 1;
  }
  const veReto = (mapa, x0, y0, x1, y1) => raio(mapa, x0, y0, x1, y1, false) >= 1;

  /** Três linhas lado a lado: o corpo inteiro passa sem raspar em parede nem em móvel. */
  function corpoPassa(mapa, x0, y0, x1, y1, r, alvoLivre) {
    if (raio(mapa, x0, y0, x1, y1, true, alvoLivre) < 1) return false;
    const d = Math.hypot(x1 - x0, y1 - y0);
    if (d < 1e-6) return true;
    const nx = (-(y1 - y0) / d) * r, ny = ((x1 - x0) / d) * r;
    return raio(mapa, x0 + nx, y0 + ny, x1 + nx, y1 + ny, true, alvoLivre) >= 1 && raio(mapa, x0 - nx, y0 - ny, x1 - nx, y1 - ny, true, alvoLivre) >= 1;
  }

  // ------------------------------------------------------------------ caminho a pé (A*)
  const g = new Float32Array(L * A), de = new Int32Array(L * A), selo = new Uint32Array(L * A), fechado = new Uint32Array(L * A);
  let vez = 0;
  const fila = { n: 0, k: new Float32Array(L * A * 8), v: new Int32Array(L * A * 8) };
  function por(k, v) {
    let i = fila.n++;
    while (i > 0) { const p = (i - 1) >> 1; if (fila.k[p] <= k) break; fila.k[i] = fila.k[p]; fila.v[i] = fila.v[p]; i = p; }
    fila.k[i] = k; fila.v[i] = v;
  }
  function tirar() {
    const v = fila.v[0]; tirar.k = fila.k[0];
    const k = fila.k[--fila.n], u = fila.v[fila.n];
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= fila.n) break;
      if (c + 1 < fila.n && fila.k[c + 1] < fila.k[c]) c++;
      if (fila.k[c] >= k) break;
      fila.k[i] = fila.k[c]; fila.v[i] = fila.v[c]; i = c;
    }
    fila.k[i] = k; fila.v[i] = u;
    return v;
  }

  /** Quanto custa cruzar a borda a pé, ou -1. quem = { abre, chave, segredo }. */
  function custoDaBorda(mapa, b, quem) {
    if (b === 0) return 0;
    if (b === PAREDE) return -1;
    const p = mapa.portas[b - PORTA];
    if (p.aberta) return 0.2;
    if (p.secreta) return quem.segredo ? 1 : -1;
    if (p.trancada) return quem.chave ? 1.5 : quem.arromba ? 6 : -1;
    return quem.abre ? 1 : -1;
  }

  const ABRE = { abre: true };
  /** Caminho já alisado, do ponto ao ponto. null = não há caminho. */
  function caminho(mapa, x0, y0, x1, y1, quem) {
    quem = quem || ABRE;
    const ini = casa(x0, y0), fim = casa(x1, y1);
    if (!dentro(x0, y0) || !dentro(x1, y1) || !mapa.chao[fim]) return null;
    if (mapa.solido[fim] === 1) return null;
    if (ini === fim) return [[x1, y1]];
    vez++; fila.n = 0;
    const fx = fim % L, fy = (fim / L) | 0;
    g[ini] = 0; selo[ini] = vez; de[ini] = -1; por(0, ini);
    let achou = false;
    while (fila.n) {
      const c = tirar();
      if (c === fim) { achou = true; break; }
      if (fechado[c] === vez) continue;
      fechado[c] = vez;
      const x = c % L, y = (c / L) | 0;
      const custo = [0, 0, 0, 0]; // leste, oeste, sul, norte
      const lado = (dx, dy, k) => {
        const nx = x + dx, ny = y + dy;
        custo[k] = -1;
        if (!dentro(nx, ny)) return;
        const n = ny * L + nx;
        if (!mapa.chao[n]) return;
        if (mapa.solido[n] && n !== fim) return;
        const b = dx ? bordaV(mapa, dx > 0 ? x + 1 : x, y) : bordaH(mapa, x, dy > 0 ? y + 1 : y);
        const cb = custoDaBorda(mapa, b, quem);
        if (cb < 0) return;
        custo[k] = cb;
        novo(n, g[c] + 1 + cb, c, nx, ny);
      };
      const novo = (n, gn, c0, nx, ny) => {
        if (selo[n] === vez && g[n] <= gn) return;
        g[n] = gn; selo[n] = vez; de[n] = c0;
        const ax = Math.abs(nx - fx), ay = Math.abs(ny - fy);
        por(gn + Math.max(ax, ay) + 0.414 * Math.min(ax, ay), n);
      };
      lado(1, 0, 0); lado(-1, 0, 1); lado(0, 1, 2); lado(0, -1, 3);
      // diagonal só com os dois lados limpos e sem porta no meio
      for (let a = 0; a < 2; a++) for (let b = 2; b < 4; b++) {
        if (custo[a] !== 0 || custo[b] !== 0) continue;
        const dx = a === 0 ? 1 : -1, dy = b === 2 ? 1 : -1;
        const nx = x + dx, ny = y + dy, n = ny * L + nx;
        if (!dentro(nx, ny) || !mapa.chao[n] || (mapa.solido[n] && n !== fim)) continue;
        if (bordaV(mapa, dx > 0 ? nx : x, ny) || bordaH(mapa, nx, dy > 0 ? ny : y)) continue;
        novo(n, g[c] + 1.414, c, nx, ny);
      }
    }
    if (!achou) return null;
    const pts = [];
    for (let c = fim; c !== -1; c = de[c]) pts.push([(c % L) + 0.5, ((c / L) | 0) + 0.5]);
    pts.reverse();
    pts[0] = [x0, y0];
    pts[pts.length - 1] = [x1, y1];
    // alisar: pula para o ponto mais longe que o corpo alcança em linha reta
    const saida = [];
    let i = 0;
    while (i < pts.length - 1) {
      let j = Math.min(pts.length - 1, i + 16);
      while (j > i + 1 && !corpoPassa(mapa, pts[i][0], pts[i][1], pts[j][0], pts[j][1], 0.3, j === pts.length - 1)) j--;
      saida.push(pts[j]);
      i = j;
    }
    return saida;
  }
  function comprimento(x, y, pts) {
    let d = 0;
    for (const p of pts) { d += Math.hypot(p[0] - x, p[1] - y); x = p[0]; y = p[1]; }
    return d;
  }

  // ------------------------------------------------------------------ onda do barulho
  /**
   * Uma onda por barulho. Porta fechada e parede custam casas; porta aberta, nada. Secreta conta como parede.
   * Devolve o custo até cada casa (INF = não chega) e por onde o som entrou.
   */
  function onda(mapa, x, y, alcance, custo) {
    const d = new Float32Array(L * A).fill(INF), pai = new Int32Array(L * A).fill(-1);
    const ini = casa(x, y);
    fila.n = 0; d[ini] = 0; por(0, ini);
    const pesa = (b) => {
      if (b === 0) return 0;
      if (b === PAREDE) return custo.parede;
      const p = mapa.portas[b - PORTA];
      if (p.aberta) return 0;
      return p.secreta ? custo.parede : custo.porta;
    };
    while (fila.n) {
      const c = tirar();
      if (tirar.k > d[c] + 1e-4) continue;
      const cx = c % L, cy = (c / L) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (!dentro(nx, ny)) continue;
        const n = ny * L + nx;
        if (!mapa.chao[n]) continue;
        let p;
        if (dx && dy) {
          if (bordaV(mapa, dx > 0 ? nx : cx, cy) || bordaV(mapa, dx > 0 ? nx : cx, ny) || bordaH(mapa, cx, dy > 0 ? ny : cy) || bordaH(mapa, nx, dy > 0 ? ny : cy)) continue;
          p = 1.414;
        } else p = 1 + pesa(dx ? bordaV(mapa, dx > 0 ? nx : cx, cy) : bordaH(mapa, cx, dy > 0 ? ny : cy));
        const k = d[c] + p;
        if (k < d[n] && k < alcance) { d[n] = k; pai[n] = c; por(k, n); }
      }
    }
    return { d, pai };
  }

  /** De que lado o som chega: volta alguns passos pela onda a partir de quem ouviu. */
  function ladoDoSom(o, x, y, fx, fy) {
    let c = casa(x, y);
    for (let i = 0; i < 5 && o.pai[c] >= 0; i++) c = o.pai[c];
    const px = (c % L) + 0.5, py = ((c / L) | 0) + 0.5;
    return Math.hypot(px - x, py - y) < 0.7 ? Math.atan2(fy - y, fx - x) : Math.atan2(py - y, px - x);
  }

  // ------------------------------------------------------------------ campo de fuga (um só para a multidão inteira)
  function campoDeFuga(mapa, saidas, perigo) {
    const d = new Float32Array(L * A).fill(INF);
    fila.n = 0;
    for (const s of saidas) {
      const p = perigo ? Math.hypot(s.x - perigo.x, s.y - perigo.y) : 99;
      const k = p < 8 ? 40 - p : 0, c = s.y * L + s.x;
      if (k < d[c]) { d[c] = k; por(k, c); }
    }
    while (fila.n) {
      const c = tirar();
      if (tirar.k > d[c] + 1e-4) continue;
      const cx = c % L, cy = (c / L) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx === !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (!dentro(nx, ny)) continue;
        const n = ny * L + nx;
        if (!mapa.chao[n] || mapa.solido[n]) continue;
        const b = dx ? bordaV(mapa, dx > 0 ? nx : cx, cy) : bordaH(mapa, cx, dy > 0 ? ny : cy);
        if (b && bordaBarra(mapa, b)) continue;
        const perto = perigo ? Math.max(0, 6 - Math.hypot(nx - perigo.x, ny - perigo.y)) * 1.5 : 0;
        const k = d[c] + 1 + perto;
        if (k < d[n]) { d[n] = k; por(k, n); }
      }
    }
    return d;
  }

  // ------------------------------------------------------------------ luz
  /** 1 = casa clara. De noite, lá fora só clareia perto de lampião; a cisterna e a adega vivem de lampião. */
  function luzDoPeriodo(mapa, periodo) {
    const c = new Uint8Array(L * A);
    for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
      const s = mapa.salas[mapa.sala[y * L + x] - 1];
      if (!s) continue;
      if (s.fora) { if (periodo !== 'N') c[y * L + x] = 1; } else if (s.id !== 'cisterna') c[y * L + x] = 1;
    }
    for (const m of mapa.moveis) if (m.tipo === 'lampiao') {
      const lx = m.x + 0.5, ly = m.y + 0.5;
      for (let y = m.y - 4; y <= m.y + 4; y++) for (let x = m.x - 4; x <= m.x + 4; x++) {
        if (dentro(x, y) && Math.hypot(x - m.x, y - m.y) <= 4.2 && veReto(mapa, lx, ly, x + 0.5, y + 0.5)) c[y * L + x] = 1;
      }
    }
    return c;
  }

  /** O contorno do que se enxerga de um ponto, em leque (para desenhar e para a névoa). */
  function leque(mapa, x, y, alcance, ang, abertura, passos) {
    const pts = [];
    const cheio = abertura >= Math.PI * 2 - 0.01;
    for (let i = 0; i <= passos; i++) {
      const a = ang - abertura / 2 + (abertura * i) / passos;
      const ex = x + Math.cos(a) * alcance, ey = y + Math.sin(a) * alcance;
      const t = raio(mapa, x, y, ex, ey, false);
      pts.push(x + (ex - x) * t, y + (ey - y) * t);
    }
    if (!cheio) pts.push(x, y);
    return pts;
  }

  const Contas = { INF, dentro, casa, bordaBarra, bordaV, bordaH, raio, veReto, corpoPassa, caminho, comprimento, onda, ladoDoSom, campoDeFuga, luzDoPeriodo, leque };
  raiz.Contas = Contas;
  if (typeof module !== 'undefined' && module.exports) module.exports = Contas;
})(typeof window !== 'undefined' ? window : globalThis);

/*
 * Gente: a multidão. Figurante não é ficha: sem nome, sem vez, não barra ninguém e não olha.
 * E a vista do jogador: o único lugar que decide o que sai do mestre para cada um.
 */
(function (raiz) {
  'use strict';
  const Forte = raiz.Forte || require('./mapa.js');
  const C = raiz.Contas || require('./contas.js');
  const V = raiz.Vida || require('./vida.js');
  const { L, PORTA } = Forte;

  const QUANTOS = { pouca: 12, media: 24, cheia: 40 };
  const NOME_QUANTOS = { pouca: 'Pouca', media: 'Média', cheia: 'Cheia' };
  const FAZEM = { passeia: 'Passeia', assiste: 'Assiste', trabalha: 'Trabalha', fila: 'Faz fila' };
  const TETO_CENA = 80;
  // roupas de cores variadas, mas de terra: a gente de fundo não briga com as fichas
  const ROUPAS = ['#9a5b45', '#5f7f55', '#4f6f93', '#a88a46', '#7b5d86', '#8a4c58', '#4e7f7a', '#8e8a7c'];
  const CABELOS = ['#3a2c22', '#5a4330', '#2a2624', '#7d6240', '#8f8578', '#4a3026'];

  const alvoDe = (m, g) => (m.nivel === 'cacada' ? 0 : Math.round((QUANTOS[g.nivel] * g.pct[m.periodo]) / 100));
  const daSala = (m, id) => m.mapa.salas.find((s) => s.id === id);
  const cenaDaSala = (m, id) => V.cenaDe(daSala(m, id).r[1]);

  function novaArea(m, sala, op) {
    const g = { id: 'g' + m.prox++, sala, nivel: 'media', faz: 'passeia', pct: { D: 100, T: 60, N: 10 }, ...op };
    m.gente.push(g);
    for (let i = alvoDe(m, g) - m.fig.filter((f) => f.g === g.id).length; i > 0 && m.fig.length < TETO_CENA; i--) { const p = ponto(m, g, i); if (p) nascer(m, g, p.x, p.y, true, p); }
    return g;
  }
  const tirarArea = (m, g) => { m.gente = m.gente.filter((q) => q !== g); m.fig = m.fig.filter((f) => f.g !== g.id); };

  function nascer(m, g, x, y, jaLa, p) {
    const f = { id: m.prox++, g: g.id, x, y, px: x, py: y, ang: m.rng() * 6.28, roupa: ROUPAS[Math.floor(m.rng() * ROUPAS.length)], cabelo: CABELOS[Math.floor(m.rng() * CABELOS.length)], est: 'anda', vel: m.cfg.gente.vel * (0.8 + m.rng() * 0.4), ox: (m.rng() - 0.5) * 0.5, oy: (m.rng() - 0.5) * 0.5, espera: jaLa ? m.t + m.rng() * 6 : 0, cam: null, olha: p && p.olha, n: m.fig.length, cena: V.cenaDe(y) };
    m.fig.push(f);
    return f;
  }

  function ponto(m, g, i) {
    const s = daSala(m, g.sala), r = s.r;
    const livre = (x, y) => { const c = C.casa(x, y); return C.dentro(x, y) && m.mapa.chao[c] && !m.mapa.solido[c] && m.mapa.salas[m.mapa.sala[c] - 1] === s; };
    if (g.faz === 'assiste' || g.faz === 'fila') {
      const foco = m.mapa.moveis.filter((o) => (g.faz === 'fila' ? o.atende : o.foco) && livreDono(m, o, s))[0];
      if (foco) {
        const fx = foco.x + foco.w / 2, fy = foco.y + foco.h / 2;
        for (let k = 0; k < 14; k++) {
          let x, y;
          if (g.faz === 'fila') { const n = (i + k) % QUANTOS[g.nivel], col = Math.floor(n / 9); x = fx - col * 0.9 + (m.rng() - 0.5) * 0.2; y = foco.y + foco.h + 0.7 + (n % 9) * 0.8; } else { const a = Math.PI * (0.08 + m.rng() * 0.84), d = 1.8 + m.rng() * 4; x = fx + Math.cos(a) * d * 1.1; y = fy + 0.6 + Math.sin(a) * d; }
          if (livre(x, y)) return { x, y, olha: g.faz === 'fila' ? -Math.PI / 2 : Math.atan2(fy - y, fx - x), espera: 12 };
        }
      }
    }
    if (g.faz === 'trabalha') {
      const os = m.mapa.moveis.filter((o) => livreDono(m, o, s) && o.tipo !== 'lampiao' && o.tipo !== 'arvore');
      for (let k = 0; k < 10 && os.length; k++) { const o = os[Math.floor(m.rng() * os.length)], x = o.x - 0.5 + m.rng() * (o.w + 1), y = m.rng() < 0.5 ? o.y - 0.5 : o.y + o.h + 0.5; if (livre(x, y)) return { x, y, olha: Math.atan2(o.y + o.h / 2 - y, o.x + o.w / 2 - x), espera: 7 }; }
    }
    for (let k = 0; k < 20; k++) { const x = r[0] + m.rng() * (r[2] - r[0]), y = r[1] + m.rng() * (r[3] - r[1]); if (livre(x, y)) return { x: Math.floor(x) + 0.5 + (m.rng() - 0.5) * 0.4, y: Math.floor(y) + 0.5 + (m.rng() - 0.5) * 0.4, espera: 2 + m.rng() * 7 }; }
    return null;
  }
  const livreDono = (m, o, s) => m.mapa.salas[m.mapa.sala[C.casa(o.x, o.y)] - 1] === s;

  function assustar(m, x, y, cena) {
    if (!m.fig.some((f) => f.cena === cena) && !m.gente.length) return;
    const ativo = m.susto && m.t - m.susto.desde < 3;
    m.susto = { x, y, cena, desde: m.t, ate: m.t + m.cfg.gente.volta, campo: C.campoDeFuga(m.mapa, m.mapa.saidas, { x, y }), refaz: m.t + 2 };
    if (ativo) return;
    let n = 0;
    for (const f of m.fig) if (f.cena === cena) { f.est = 'foge'; f.espera = m.t + m.rng() * 0.6; f.cam = null; n++; }
    if (n) V.contar(m, (n === 1 ? '1 figurante corre' : n + ' figurantes correm') + ' para longe. Voltam aos poucos em ' + m.cfg.gente.volta + ' segundos.', 'ruim');
  }
  /** A hora mudou: sobra gente, ela vai embora; falta gente, ela chega pela borda ou pela porta de casa. */
  function ajustar(m, jaLa) {
    for (const g of m.gente) {
      const meus = m.fig.filter((f) => f.g === g.id && f.est !== 'sai');
      const sobra = meus.length - alvoDe(m, g);
      if (sobra > 0) { if (jaLa) { const fora = new Set(meus.slice(0, sobra)); m.fig = m.fig.filter((f) => !fora.has(f)); } else meus.slice(0, sobra).forEach((f, i) => { f.est = 'sai'; f.espera = m.t + i * 0.25; f.cam = null; }); } else if (jaLa) for (let i = 0; i < -sobra && m.fig.length < TETO_CENA; i++) { const p = ponto(m, g, i); if (p) nascer(m, g, p.x, p.y, true, p); }
    }
  }

  function tentar(m, f, dx, dy) {
    const nx = f.x + dx, ny = f.y + dy;
    const livre = (x, y) => C.raio(m.mapa, f.x, f.y, x + Math.sign(x - f.x) * 0.18, y + Math.sign(y - f.y) * 0.18, true) >= 1 && C.raio(m.mapa, f.x, f.y, x, y, true) >= 1;
    if (livre(nx, ny)) { f.x = nx; f.y = ny; return true; }
    if (Math.abs(dx) > 1e-4 && livre(nx, f.y)) { f.x = nx; return true; }
    if (Math.abs(dy) > 1e-4 && livre(f.x, ny)) { f.y = ny; return true; }
    return false;
  }
  function peloCampo(m, f, campo, vel, dt) {
    const cx = Math.floor(f.x), cy = Math.floor(f.y), c = cy * L + cx;
    if (campo[c] >= C.INF) return 'preso';
    const s = m.mapa.saidas.find((q) => q.x === cx && q.y === cy);
    if (s) { if (s.porta) { const p = m.mapa.portas.find((q) => q.id === s.porta); if (!p.trancada) { p.aberta = true; p.abriuNpc = m.t; } } return 'saiu'; }
    let md = campo[c], alvo = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!C.dentro(nx, ny)) continue;
      const d = campo[ny * L + nx];
      if (d >= md || d >= C.INF) continue;
      if (!C.corpoPassa(m.mapa, f.x, f.y, nx + 0.5, ny + 0.5, 0.18)) continue;
      md = d; alvo = [nx + 0.5 + f.ox * 0.6, ny + 0.5 + f.oy * 0.6];
    }
    if (!alvo) alvo = [cx + 0.5, cy + 0.5];
    const dx = alvo[0] - f.x, dy = alvo[1] - f.y, d = Math.hypot(dx, dy) || 1;
    f.angAlvo = Math.atan2(dy, dx);
    tentar(m, f, (dx / d) * vel * dt, (dy / d) * vel * dt);
    return 'indo';
  }

  function passo(m, dt) {
    if (m.susto && m.t > m.susto.ate) m.susto = null;
    if (m.susto && m.t > m.susto.refaz && m.fig.length) { m.susto.refaz = m.t + 2; m.susto.campo = C.campoDeFuga(m.mapa, m.mapa.saidas, m.susto); }
    // quem falta chega aos poucos
    if (m.t > (m.genteEm || 0)) {
      m.genteEm = m.t + 0.45;
      if (!m.susto && !(m.batalha && m.batalha.cena === 'forte')) for (const g of m.gente) {
        const n = m.fig.filter((f) => f.g === g.id && f.est !== 'sai').length, alvo = alvoDe(m, g);
        if (n < alvo && m.fig.length < TETO_CENA) {
          if (cenaDaSala(m, g.sala) !== 'forte') { const p = ponto(m, g, n); if (p && !m.jogadores.some((j) => V.jogadorVe(m, j, p.x, p.y))) nascer(m, g, p.x, p.y, false, p); continue; }
          const s = m.mapa.saidas.filter((q) => q.borda || !m.mapa.portas.find((p) => p.id === q.porta).trancada);
          const q = s[Math.floor(m.rng() * s.length)];
          if (q.porta) { const p = m.mapa.portas.find((k) => k.id === q.porta); p.aberta = true; p.abriuNpc = m.t; }
          nascer(m, g, q.x + 0.5, q.y + 0.5, false);
        } else if (n > alvo + 0 && m.nivel !== 'calmo') { const f = m.fig.find((k) => k.g === g.id && k.est !== 'sai' && k.est !== 'foge'); if (f) f.est = 'sai'; }
      }
    }
    if (!m.calmoCampo || m.calmoCampoEm < m.t) { m.calmoCampo = null; m.calmoCampoEm = m.t + 5; }
    let algumSaiu = false;
    for (const f of m.fig) {
      f.px = f.x; f.py = f.y;
      // abre passagem: fichas empurram forte, figurantes empurram de leve
      let ex = 0, ey = 0;
      const foge = f.est === 'foge' || f.est === 'sai';
      for (const a of m.npcs) { const dx = f.x - a.x, dy = f.y - a.y, d2 = dx * dx + dy * dy; if (d2 < 0.7 && d2 > 1e-5 && !a.fora && C.veReto(m.mapa, f.x, f.y, a.x, a.y)) { const d = Math.sqrt(d2); ex += (dx / d) * (0.84 - d) * 3; ey += (dy / d) * (0.84 - d) * 3; } }
      for (const j of m.jogadores) { if (j.escondido) continue; const dx = f.x - j.x, dy = f.y - j.y, d2 = dx * dx + dy * dy; if (d2 < 0.6 && d2 > 1e-5) { const d = Math.sqrt(d2); ex += (dx / d) * (0.78 - d) * 3; ey += (dy / d) * (0.78 - d) * 3; } }
      for (const o of m.fig) { if (o === f) continue; const dx = f.x - o.x; if (dx > 0.5 || dx < -0.5) continue; const dy = f.y - o.y; if (dy > 0.5 || dy < -0.5) continue; const d2 = dx * dx + dy * dy; if (d2 < 0.25 && d2 > 1e-6) { const d = Math.sqrt(d2); ex += (dx / d) * (0.5 - d) * 1.6; ey += (dy / d) * (0.5 - d) * 1.6; } }
      if (ex || ey) tentar(m, f, Math.max(-1.5, Math.min(1.5, ex)) * dt, Math.max(-1.5, Math.min(1.5, ey)) * dt);
      if (f.angAlvo !== undefined) { const d = V.virar(f.ang, f.angAlvo); f.ang += Math.max(-7 * dt, Math.min(7 * dt, d)); }
      if (m.t < f.espera && f.est !== 'encolhe') { if (f.olha !== undefined && !foge) f.angAlvo = f.olha; continue; }
      if (foge) {
        const campo = f.est === 'foge' && m.susto ? m.susto.campo : (m.calmoCampo = m.calmoCampo || C.campoDeFuga(m.mapa, m.mapa.saidas, null));
        const r = peloCampo(m, f, campo, f.est === 'foge' ? m.cfg.gente.foge * (0.85 + (f.id % 5) * 0.07) : f.vel * 1.2, dt);
        if (r === 'saiu') { f.morto = true; algumSaiu = true; } else if (r === 'preso') { f.est = 'encolhe'; f.volta = m.t + 12 + m.rng() * 10; }
        continue;
      }
      if (f.est === 'encolhe') { if (m.t > f.volta && !m.susto) { f.est = 'anda'; f.espera = 0; } continue; }
      if (!f.alvo) {
        const g = m.gente.find((q) => q.id === f.g);
        if (!g) { f.est = 'sai'; continue; }
        f.alvo = ponto(m, g, f.n); f.cam = null;
        if (!f.alvo) { f.espera = m.t + 3; continue; }
      }
      if (!f.cam) {
        const pts = C.caminho(m.mapa, f.x, f.y, f.alvo.x, f.alvo.y, { abre: true });
        if (!pts) { f.alvo = null; f.espera = m.t + 2; continue; }
        f.cam = { pts, i: 0 }; f.presoEm = m.t + C.comprimento(f.x, f.y, pts) / f.vel * 2.5 + 4;
      }
      const p = f.cam.pts[f.cam.i];
      if (!p || m.t > f.presoEm) { f.olha = p ? undefined : f.alvo.olha; f.espera = m.t + (f.alvo.espera || 4) * (0.7 + m.rng() * 0.6); f.alvo = null; f.cam = null; continue; }
      const dx = p[0] - f.x, dy = p[1] - f.y, d = Math.hypot(dx, dy);
      if (d < 0.2) { f.cam.i++; continue; }
      f.angAlvo = Math.atan2(dy, dx); f.olha = undefined;
      const b = C.raio(m.mapa, f.x, f.y, f.x + (dx / d) * 0.3, f.y + (dy / d) * 0.3, false);
      if (b < 1 && C.raio.borda >= PORTA) { const q = m.mapa.portas[C.raio.borda - PORTA]; if (q.trancada || q.secreta) { f.alvo = null; f.cam = null; continue; } q.aberta = true; q.abriuNpc = m.t; f.espera = m.t + 0.2; continue; }
      if (!tentar(m, f, (dx / d) * f.vel * dt, (dy / d) * f.vel * dt)) f.cam = null;
    }
    if (algumSaiu) m.fig = m.fig.filter((f) => !f.morto);
  }

  let contaNomes = 0;
  const NOMES = ['Moça do cesto', 'Homem do chapéu', 'Rapaz da feira', 'Senhora do xale', 'Moço do balde', 'Menina da trança', 'Velho do cachimbo'];
  function virarFicha(m, f) {
    m.fig = m.fig.filter((q) => q !== f);
    const p = V.casaLivrePerto(m, f.x, f.y, 2) || f;
    const a = V.novaFicha(m, { nome: NOMES[contaNomes++ % NOMES.length], cor: f.roupa, x: f.x, y: f.y, ang: f.ang });
    if (C.raio(m.mapa, f.x, f.y, f.x, f.y) < 1) { a.x = p.x; a.y = p.y; }
    V.darVida(m, a, 'morador'); a.cor = f.roupa; a.cabelo = f.cabelo;
    V.contar(m, 'Figurante virou ficha: ' + a.nome + '. Agora tem nome, dia e conversa.', 'bom');
    return a;
  }

  // ------------------------------------------------------------------ o que sai para cada jogador
  function atualizarVisao(m, j) {
    const chave = j.x.toFixed(2) + ',' + j.y.toFixed(2) + m.mapa.portas.map((p) => (p.aberta ? 1 : 0)).join('');
    if (j.chaveVisao === chave) return;
    j.chaveVisao = chave;
    j.poligono = C.leque(m.mapa, j.x, j.y, 14, 0, Math.PI * 2, 220);
    const cx = Math.floor(j.x), cy = Math.floor(j.y);
    for (let y = cy - 14; y <= cy + 14; y++) for (let x = cx - 14; x <= cx + 14; x++) {
      if (!C.dentro(x, y) || j.explorado[y * L + x] || !m.mapa.chao[y * L + x]) continue;
      if (Math.hypot(x + 0.5 - j.x, y + 0.5 - j.y) <= 14 && C.veReto(m.mapa, j.x, j.y, x + 0.5, y + 0.5)) { j.explorado[y * L + x] = 1; j.novoExplorado = true; }
    }
  }
  function marcaPara(m, a, j) {
    if (!a.marca) return null;
    const c = a.marca.causa || {};
    if (c.jogador === j.id) return a.marca.s;
    if (c.jogador) { const q = V.acharJog(m, c.jogador); if (q && !q.escondido && V.jogadorVe(m, j, q.x, q.y, q.lanterna)) return a.marca.s; }
    if (c.barulho && j.ouviu.some((o) => o.id === c.barulho)) return a.marca.s;
    return null;
  }
  /** Tudo o que a tela do jogador recebe. O que não está aqui não existe para ela. */
  function vistaDoJogador(m, j) {
    atualizarVisao(m, j);
    const v = { periodo: m.periodo, cena: j.cena, furtividade: m.cfg.furtividade, alarme: m.alarme && j.cena === m.alarme.cena ? 1 : 0, luta: !!(m.batalha && m.batalha.cena === j.cena && (!m.batalha.presa || V.salaEm(m, j.x, j.y) === V.salaEm(m, m.batalha.x, m.batalha.y))), eu: { id: j.id, nome: j.nome, letra: j.letra, cor: j.cor, x: j.x, y: j.y, px: j.px, py: j.py, escondido: j.escondido, lanterna: j.lanterna, segurado: !!j.segurado }, fichas: [], figurantes: [], colegas: [], portas: [], sons: [], silhuetas: [], porque: null, perseguido: false };
    for (const a of m.npcs) {
      if (!V.naTelaDe(m, j, a)) continue;
      const f = { nome: a.nome, letra: a.letra, cor: a.cor, animal: a.animal, x: a.x, y: a.y, px: a.px, py: a.py, ang: a.ang, deitado: a.deitado, fala: a.fala && a.fala.ate > m.t ? a.fala.txt : null, marca: marcaPara(m, a, j), luz: V.lanterna(m, a) };
      if (m.cfg.furtividade && a.jeito === 'guarda' && a.vivo && !a.deitado) { f.leque = a.conf.abertura; const n = V.deveEstranhar(m, a, j) ? a.susp[j.id] || 0 : 0; f.grau = n < 8 ? 0 : n < 30 ? 1 : n < 60 ? 2 : n < 100 ? 3 : 4; }
      v.fichas.push(f);
      if (m.cfg.furtividade && a.alvo === j.id && a.ultimo[j.id] && (a.estado === 'corre' || a.estado === 'procura') && !(a.vendo && a.vendo[j.id])) v.silhuetas.push({ x: a.ultimo[j.id].x, y: a.ultimo[j.id].y });
    }
    const vistos = new Map();
    for (const f of m.fig) {
      if (f.cena !== j.cena || !V.jogadorVe(m, j, f.x, f.y)) continue;
      const n = j.vistosN.get(f.id) || Math.floor(Math.random() * 1e9); // número sorteado por aparição: não conta quantos existem
      vistos.set(f.id, n);
      v.figurantes.push({ n, x: f.x, y: f.y, px: f.px, py: f.py, ang: f.ang, roupa: f.roupa, cabelo: f.cabelo, baixo: f.est === 'encolhe' });
    }
    j.vistosN = vistos;
    for (const q of m.jogadores) if (q !== j && !q.escondido && V.jogadorVe(m, j, q.x, q.y, q.lanterna)) v.colegas.push({ nome: q.nome, letra: q.letra, cor: q.cor, x: q.x, y: q.y, px: q.px, py: q.py });
    for (const p of m.mapa.portas) if (!p.secreta) { const ax = p.dir === 'v' ? p.x - 0.5 : p.x + 0.5, ay = p.dir === 'v' ? p.y + 0.5 : p.y - 0.5, bx = p.dir === 'v' ? p.x + 0.5 : ax, by = p.dir === 'v' ? ay : p.y + 0.5; if (V.cenaDe(p.y) === j.cena && (V.jogadorVe(m, j, ax, ay) || V.jogadorVe(m, j, bx, by))) { v.portas.push({ i: p.i, x: p.x, y: p.y, dir: p.dir, aberta: p.aberta, trancada: p.trancada && !p.aberta, quebrada: p.quebrada === true }); (j.portasVistas = j.portasVistas || {})[p.i] = { x: p.x, y: p.y, dir: p.dir, aberta: p.aberta, i: p.i, lembrada: true }; } else if (j.portasVistas && j.portasVistas[p.i]) v.portas.push(j.portasVistas[p.i]); }
    j.ouviu = j.ouviu.filter((o) => m.tj - o.t < 30);
    for (const o of j.ouviu) if (m.tj - o.t < 5) v.sons.push({ ang: o.ang, forte: o.forte, t: o.t, tipo: o.tipo });
    if (m.cfg.furtividade && j.porque && j.porque.ate > m.tj) { v.porque = j.porque.txt; v.porqueN = j.porque.n; }
    // alcançada: só o nome de quem está ali do lado, e a espera. Quem decide o resto é o mestre
    const pegou = m.npcs.find((a) => a.alvo === j.id && a.estado === 'alcancou' && V.naTelaDe(m, j, a));
    if (pegou && !j.segurado) v.alcancada = pegou.nome;
    // só o que a ficha pode saber: viu quem a persegue, ou acabou de ver. O que o guarda faz fora da vista não muda nada aqui
    v.perseguido = m.cfg.perigo.borda && V.fugindo(m, j);
    const resta = V.folegoQueResta(m, j);
    if (resta !== Infinity && (v.perseguido || resta < m.cfg.folego.casas)) v.folego = resta / m.cfg.folego.casas;
    return v;
  }
  /** Só para o mestre espiar: o que ficou de fora. */
  function naoFoi(m, j) {
    const fichas = m.npcs.filter((a) => !a.fora && a.cena === j.cena).length, v = j.vista || vistaDoJogador(m, j);
    return { fichas: fichas - v.fichas.length, figurantes: m.fig.filter((f) => f.cena === j.cena).length - v.figurantes.length, secretas: m.mapa.salas.filter((s) => s.secreta).length };
  }

  const Gente = { QUANTOS, NOME_QUANTOS, FAZEM, alvoDe, novaArea, tirarArea, assustar, ajustar, passo, virarFicha, vistaDoJogador, naoFoi };
  raiz.Gente = Gente;
  if (typeof module !== 'undefined' && module.exports) module.exports = Gente;
})(typeof window !== 'undefined' ? window : globalThis);

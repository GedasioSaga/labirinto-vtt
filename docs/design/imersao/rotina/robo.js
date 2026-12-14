/*
 * O jogador-robô: joga como gente. Só enxerga o que a tela do jogador recebe, com 250 ms de atraso e erro de mira.
 * Semente fixa = mesma partida. Serve às provas (provas.js) e à situação "O grupo", onde ele move as fichas que ninguém pegou.
 * Aqui moram também o juiz da chegada e o juiz da partida, que valem igual para o robô e para quem joga.
 */
(function (raiz) {
  'use strict';
  const ATRASO = 0.25, META = { x: 15.5, y: 5.5 };
  const LEMBRA = 7; // segundos que a pessoa continua fugindo depois de ver o perseguidor pela última vez
  const SEG_DENTRO = 6; // segundos sem ver ninguém atrás, dentro da sala da chegada
  const LADOS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  /** perfil: 'cuidadoso', 'distraido', 'reto' ou 'fuga' (só foge e se esconde). op: { meta, sai, aoChegar, memoria }. */
  function jogador(m, eu, perfil, rng, op) {
    const { Vida: V, Gente: G, Contas: C, Forte } = raiz;
    const L = Forte.L, meta = (op && op.meta) || META;
    const r = { eu, perfil, fim: null, flagras: 0, jogou: 0, portas: 0, tique };
    const visto = [], memoria = (op && op.memoria) || new Map(), erro = new Map(), flagrando = new Set();
    let la = 0, correuEm = -99, escondeu = -99, vistoEm = -99, onde = null, prox = m.t + 0.3 + ((op && op.sai) || 0), parada = 0;

    /** Um passo do robô, depois de cada passo do mundo. */
    function tique() {
      if (r.fim || m.pausado) return;
      for (const a of m.npcs) { if (a.estado === 'flagrou' && a.alvo === eu.id) { if (!flagrando.has(a.id)) { flagrando.add(a.id); r.flagras++; } } else flagrando.delete(a.id); }
      visto.push({ t: m.t, v: G.vistaDoJogador(m, eu) });
      while (visto.length > 1 && visto[1].t <= m.t - ATRASO) visto.shift();
      // alcançada, a pessoa para e espera o mestre decidir
      if (eu.segurado || eu.invisivel || m.npcs.some((a) => a.alvo === eu.id && (a.estado === 'alcancou' || a.estado === 'conversa'))) { eu.mov = null; return; }
      // na sala da chegada, espera lá dentro de porta fechada: quem decide se valeu é o juiz (`conferirChegada`)
      if (eu.chegou) { r.fim = 'chegou'; eu.mov = null; return; }
      if (perfil !== 'fuga' && Math.hypot(eu.x - meta.x, eu.y - meta.y) < 0.9) {
        la += 0.05;
        const p = m.mapa.portas.find((q) => q.id === 'p-comando');
        if (la > 0.3 && p.aberta && perfil !== 'reto') V.portaDoJogador(m, eu, p.i);
        return;
      }
      if (m.t < prox) return;
      prox = m.t + pensar(visto[0].v);
    }
    /**
     * A tela avisa do perigo só enquanto mostra quem persegue, e um instante depois. Daí em diante a pessoa decide pela própria lembrança:
     * viu alguém atrás dela há menos de 7 segundos, continua fugindo. Ela não sabe se o guarda já desistiu.
     */
    function pensar(v) {
      if (v.perseguido && v.fichas.some((g) => g.marca === '!')) correuEm = m.t;
      const foge = v.perseguido || m.t - correuEm < LEMBRA;
      if (perfil === 'reto') { anda(rumo(10)); return 0.8; }
      if (perfil === 'distraido') { anda(rumo(foge ? 6 : 2)); return foge ? 0.8 : 1; }
      if (perfil === 'fuga') return foge ? fugir(v) : sumir();
      return cuidadoso(v, foge);
    }

    function rumo(passos) {
      const pts = C.caminho(m.mapa, eu.x, eu.y, meta.x, meta.y, { abre: true });
      if (!pts || !pts.length) return null;
      let sobra = passos, x = eu.x, y = eu.y;
      for (const p of pts) { const d = Math.hypot(p[0] - x, p[1] - y); if (d >= sobra) return [x + ((p[0] - x) * sobra) / d, y + ((p[1] - y) * sobra) / d]; sobra -= d; x = p[0]; y = p[1]; }
      return pts[pts.length - 1];
    }
    function anda(p) {
      if (!p) return false;
      let [x, y] = p;
      if (rng() < 0.06) x += rng() < 0.5 ? -1 : 1; // a mão erra a casa de vez em quando
      const q = V.moverJogador(m, eu, Math.floor(x) + 0.5, Math.floor(y) + 0.5);
      return q.ok || V.moverJogador(m, eu, Math.floor(p[0]) + 0.5, Math.floor(p[1]) + 0.5).ok;
    }

    // ---------------------------------------------------------------- quem joga com cuidado
    /** O que a pessoa lembra: onde viu cada guarda, para onde ele ia, e há quanto tempo. */
    function lembrar(v) {
      for (const g of v.fichas) if (g.leque !== undefined) {
        if (!erro.has(g.nome) || rng() < 0.2) erro.set(g.nome, [(rng() - 0.5) * 0.6, (rng() - 0.5) * 0.6]); // o olho erra meia casa
        const e = erro.get(g.nome);
        memoria.set(g.nome, { x: g.x + e[0], y: g.y + e[1], ang: g.ang, anda: Math.hypot(g.x - g.px, g.y - g.py) > 0.02, t: m.t, marca: g.marca, grau: g.grau || 0 });
      }
      for (const [k, g] of memoria) if (m.t - g.t > 7) memoria.delete(k);
    }
    /** 0 = seguro, 1 = na borda do olhar, 3 = perto demais. Conta onde o guarda está e onde estará daqui a pouco. */
    function perigo(x, y) {
      let k = 0;
      for (const g of memoria.values()) {
        const velho = m.t - g.t;
        for (const adiante of g.anda ? [0, 1.5, 3] : [0]) {
          const s0 = Math.min(6, adiante + (g.anda ? velho * 2 : 0));
          const t = C.raio(m.mapa, g.x, g.y, g.x + Math.cos(g.ang) * s0, g.y + Math.sin(g.ang) * s0, false);
          const gx = g.x + Math.cos(g.ang) * s0 * Math.min(1, t) * 0.97, gy = g.y + Math.sin(g.ang) * s0 * Math.min(1, t) * 0.97;
          const d = Math.hypot(x - gx, y - gy);
          if (d > 9.6) continue;
          const dif = Math.abs(V.virar(g.ang, Math.atan2(y - gy, x - gx)));
          if (d < 1.8) k = Math.max(k, 3);
          else if (dif < 0.92 && C.veReto(m.mapa, gx, gy, x, y)) k = Math.max(k, d < 5.6 ? 3 : 1);
        }
      }
      return k;
    }
    /** O caminho que desvia de olhar de guarda. Custo é número inteiro: um balde por custo basta. */
    function caminhoSeguro() {
      const N = L * 46, D = new Int32Array(N).fill(1e9), pai = new Int32Array(N).fill(-1), feito = new Uint8Array(N);
      const ini = C.casa(eu.x, eu.y), fim = C.casa(meta.x, meta.y), baldes = [[ini]], peso = new Map();
      D[ini] = 0;
      for (let k = 0; k < baldes.length && !feito[fim]; k++) for (const c of baldes[k] || []) {
        if (feito[c] || D[c] !== k) continue;
        feito[c] = 1;
        if (c === fim) break;
        const cx = c % L, cy = (c / L) | 0;
        for (const [dx, dy] of LADOS) {
          const nx = cx + dx, ny = cy + dy, n = ny * L + nx;
          if (!C.dentro(nx, ny) || ny > 33 || !m.mapa.chao[n] || m.mapa.solido[n] || feito[n]) continue;
          const bo = dx ? C.bordaV(m.mapa, dx > 0 ? nx : cx, cy) : C.bordaH(m.mapa, cx, dy > 0 ? ny : cy);
          if (bo === 1 || (bo >= 10 && (m.mapa.portas[bo - 10].trancada || m.mapa.portas[bo - 10].secreta))) continue;
          if (!peso.has(n)) peso.set(n, Math.hypot(nx - eu.x, ny - eu.y) < 11 ? perigo(nx + 0.5, ny + 0.5) : 0);
          const q = k + 1 + [0, 6, 0, 22][peso.get(n)] + (bo >= 10 && bo !== 12 ? 40 : 0); // não se mete nas casas dos outros
          if (q < D[n]) { D[n] = q; pai[n] = c; (baldes[q] = baldes[q] || []).push(n); }
        }
      }
      if (D[fim] >= 1e9) return null;
      const pts = [];
      for (let c = fim; c !== ini && c !== -1; c = pai[c]) pts.push([(c % L) + 0.5, ((c / L) | 0) + 0.5]);
      return pts.reverse();
    }
    const seEsconder = (id) => { const ok = V.esconder(m, eu, id).ok; if (ok) escondeu = m.t; return ok; };
    function esconderijoPerto(max) {
      let melhor = null, md = max;
      for (const o of m.mapa.moveis) if (o.esconde && !m.jogadores.some((q) => q.escondido === o.id)) {
        const p = V.casaLivrePerto(m, o.x + o.w / 2, o.y + o.h / 2, 3), k = p && V.caminhoDoJogador(m, eu, p.x, p.y);
        if (k && k.d < md) { md = k.d; melhor = { o, p }; }
      }
      return melhor;
    }
    /** Depois que o guarda perde a pista: entra no esconderijo mais perto e espera. */
    function sumir() {
      if (eu.escondido) return 1;
      const e = esconderijoPerto(14);
      if (!e) return 1;
      if (V.aoAlcance(m, eu, e.o, 1.2)) { seEsconder(e.o.id); return 1; }
      anda([e.p.x, e.p.y]);
      return 0.6;
    }
    /** Foge como gente: sai da linha do olhar, bate a porta atrás de si, e só se esconde quando ninguém está olhando. */
    function fugir(v) {
      const gs = v.fichas.filter((g) => g.leque !== undefined);
      if (eu.escondido) return 0.6;
      const olha = (g, x, y) => C.veReto(m.mapa, g.x, g.y, x, y) && Math.abs(V.virar(g.ang, Math.atan2(y - g.y, x - g.x))) < 0.9;
      if (gs.some((g) => olha(g, eu.x, eu.y)) || !onde) { vistoEm = m.t; onde = { x: eu.x, y: eu.y }; }
      const semOlho = m.t - vistoEm, longe = (x, y) => Math.hypot(x - onde.x, y - onde.y);
      const perto = m.mapa.moveis.filter((o) => o.esconde && V.aoAlcance(m, eu, o, 1.2) && !m.jogadores.some((q) => q.escondido === o.id))[0];
      if (perto && semOlho > 0.4 && seEsconder(perto.id)) return 1.5;
      for (const p of v.portas) {
        const x = p.dir === 'v' ? p.x : p.x + 0.5, y = p.dir === 'v' ? p.y + 0.5 : p.y;
        if (!p.aberta || p.quebrada || Math.hypot(x - eu.x, y - eu.y) > 1.7 || Math.hypot(x - eu.x, y - eu.y) < 0.4) continue;
        const lado = (q) => Math.sign(p.dir === 'v' ? q.x - p.x : q.y - p.y);
        if (gs.some((g) => lado(g) !== lado(eu) && Math.hypot(g.x - x, g.y - y) > 1.2)) { if (V.portaDoJogador(m, eu, p.i).ok) { r.portas++; return 0.4; } }
      }
      let melhor = null, mk = -1e9;
      const nota = (x, y, extra) => {
        const c = V.caminhoDoJogador(m, eu, x, y);
        if (!c || c.d > 12) return;
        let k = extra - c.d * 0.35 + Math.min(10, longe(x, y)) * (semOlho > 0.4 ? 1.2 : 0.5);
        for (const g of gs) {
          k += Math.min(9, Math.hypot(g.x - x, g.y - y)) * 0.8 + (C.veReto(m.mapa, g.x, g.y, x, y) ? -7 : 4);
          const p0 = c.pts[0]; if (Math.hypot(g.x - p0[0], g.y - p0[1]) < Math.hypot(g.x - eu.x, g.y - eu.y) - 0.3) k -= 5; // não corre na direção dele
        }
        if (k > mk) { mk = k; melhor = [x, y]; }
      };
      for (let i = 0; i < 60; i++) nota(Math.floor(eu.x + (rng() * 2 - 1) * 8) + 0.5, Math.floor(eu.y + (rng() * 2 - 1) * 8) + 0.5, 0);
      for (const o of m.mapa.moveis) if (o.esconde) { const p = V.casaLivrePerto(m, o.x + o.w / 2, o.y + o.h / 2, 3); if (p) nota(p.x, p.y, semOlho > 0.4 ? 7 : 2); }
      anda(melhor);
      return 0.6;
    }
    function cuidadoso(v, foge) {
      lembrar(v);
      if (foge) return fugir(v);
      const gs = [...memoria.values()], perto = gs.reduce((n, g) => Math.min(n, Math.hypot(g.x - eu.x, g.y - eu.y)), 99);
      const alerta = gs.some((g) => g.marca && Math.hypot(g.x - eu.x, g.y - eu.y) < 9);
      if (eu.escondido) {
        const o = m.mapa.movelPorId.get(eu.escondido), p = V.casaLivrePerto(m, o.x + o.w / 2, o.y + o.h / 2, 3);
        if (m.t - escondeu < (alerta ? 5 : 1.2) || perigo(p.x, p.y) > 0 || (alerta && perto < 7)) return 0.5;
      }
      const aqui = perigo(eu.x, eu.y);
      if (aqui && !eu.escondido) {
        // guarda vindo: esconderijo a poucos passos, senão sai da linha do olhar
        const e = esconderijoPerto(aqui === 3 ? 4 : 6);
        if (e) { if (V.aoAlcance(m, eu, e.o, 1.2)) { seEsconder(e.o.id); return 0.6; } anda([e.p.x, e.p.y]); return 0.45; }
        const q = recuar();
        if (q) { parada += 0.5; anda(q); return 0.5; }
      }
      const pts = caminhoSeguro();
      if (!pts || !pts.length) return 0.8;
      const livre = (n) => pts.slice(0, n).every((p) => perigo(p[0], p[1]) === 0);
      const solto = perto > 4.5 && livre(3);
      if (solto) { parada = 0; anda(pts[Math.min(1, pts.length - 1)]); return 0.9; }
      if (livre(1) || (perigo(pts[0][0], pts[0][1]) === 1 && parada > 5)) { if (livre(1)) parada = Math.max(0, parada - 0.5); anda(pts[0]); return 1.02; }
      parada += 0.6;
      const g = gs.filter((q) => Math.hypot(q.x - eu.x, q.y - eu.y) < 11)[0];
      if (g && parada > 3 && m.tj >= eu.pedraEm && !alerta) {
        // isca: longe da ficha, perto do guarda, do lado oposto ao caminho
        let melhor = null, mk = -1e9;
        for (let i = 0; i < 40; i++) {
          const x = Math.floor(eu.x + (rng() * 2 - 1) * 6) + 0.5, y = Math.floor(eu.y + (rng() * 2 - 1) * 6) + 0.5, dA = Math.hypot(x - eu.x, y - eu.y), dG = Math.hypot(x - g.x, y - g.y);
          if (dA > 5.9 || dA < 3 || !C.dentro(x, y) || !m.mapa.chao[C.casa(x, y)] || m.mapa.solido[C.casa(x, y)] || !C.veReto(m.mapa, eu.x, eu.y, x, y)) continue;
          const k = dA * 1.2 - Math.abs(dG - 4) + Math.hypot(x - pts[0][0], y - pts[0][1]);
          if (k > mk) { mk = k; melhor = [x, y]; }
        }
        if (melhor && V.jogarPedra(m, eu, melhor[0], melhor[1]).ok) { r.jogou++; parada = 0; return 1; }
      }
      return 0.6;
    }
    function recuar() {
      let melhor = null, mk = 1e9;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const x = Math.floor(eu.x) + dx + 0.5, y = Math.floor(eu.y) + dy + 0.5;
        if (!C.dentro(x, y) || !m.mapa.chao[C.casa(x, y)] || m.mapa.solido[C.casa(x, y)]) continue;
        if (perigo(x, y)) continue;
        const c = V.caminhoDoJogador(m, eu, x, y);
        if (c && c.d < mk) { mk = c.d; melhor = [x, y]; }
      }
      return mk < 5.5 ? melhor : null;
    }
    return r;
  }

  // ------------------------------------------------------------------ o grupo: cinco fichas, cada uma com a sua cabeça
  const METAS = [[15.5, 5.5], [12.5, 5.5], [17.5, 5.5], [11.5, 3.5], [17.5, 3.5]];
  /** Saem uma atrás da outra, com alguns segundos entre elas, como um grupo que combina "vai você primeiro". */
  function porGrupo(m, semente, perfil, entre) {
    const V = raiz.Vida, memoria = new Map(); // a mesa conversa: o guarda que um vê, os outros ficam sabendo
    m.robos = new Map(); m.meta = 'comando';
    m.jogadores.forEach((j, i) => m.robos.set(j.id, jogador(m, j, perfil || 'cuidadoso', V.sorteio(semente * 7919 + 13 + i * 101), {
      memoria, meta: { x: METAS[i % 5][0], y: METAS[i % 5][1] }, sai: 1 + i * (entre ?? 2),
    })));
    return m.robos;
  }
  /**
   * O juiz: chegou quem ficou 6 segundos seguidos na sala da chegada sem ver ninguém atrás. Ver o perseguidor recomeça a conta.
   * Vale para o robô e para quem pegou a ficha, e usa só o que a tela dela mostra: a demora não conta nada do que o guarda faz lá fora.
   */
  function conferirChegada(m) {
    if (!m.meta) return;
    const V = raiz.Vida;
    for (const j of m.jogadores) {
      if (j.chegou || j.invisivel) continue;
      const s = V.salaEm(m, j.x, j.y);
      // guarda com ela na mão (alcançou ou conversa) segura o relógio: ninguém "chega" enquanto o mestre decide
      const presa = j.segurado || m.npcs.some((a) => a.alvo === j.id && (a.estado === 'alcancou' || a.estado === 'conversa'));
      if (!s || s.id !== m.meta || presa || V.fugindo(m, j)) { j.dentroDesde = null; continue; }
      if (j.dentroDesde === null || j.dentroDesde === undefined) j.dentroDesde = m.t;
      if (m.t - j.dentroDesde < SEG_DENTRO) continue;
      j.chegou = true;
      const n = m.jogadores.filter((q) => q.chegou).length;
      V.contar(m, j.nome + ' chegou ao Comando.' + (m.jogadores.length === 1 ? '' : n === 1 ? ' É a primeira.' : ' Já são ' + n + '.'), 'bom');
      V.evento(m, { tipo: 'chegou', jogador: j.id });
    }
  }
  const tique = (m) => { conferirChegada(m); if (m.robos) for (const r of m.robos.values()) r.tique(); };

  /**
   * O juiz da partida de uma ficha. A página e as provas usam este mesmo. Alcançar não decide nada: só espera o mestre.
   * Acaba em "pega" quando o mestre prende a ficha ou abre a batalha. "Deixar escapar", "Conversar" ou a ficha fugir antes: a partida segue.
   * `vistas` conta as vezes que "Te viram" apareceu na tela da ficha, e mais nada.
   */
  function juiz(quem) {
    const V = raiz.Vida, q = { quem, fim: null, como: null, por: null, seg: 0, comecou: null, alcance: null, escapou: 0, vistas: 0 };
    const fechar = (m, fim, como, npc) => { q.fim = fim; q.como = como; q.por = npc || null; q.seg = Math.round(m.t - (q.comecou ?? 0)); q.alcance = null; };
    q.evento = (m, e) => {
      if (q.fim || e.jogador !== quem) return;
      if (e.tipo === 'flagrou' && e.visto) q.vistas++;
      else if (e.tipo === 'chegou') fechar(m, 'chegou', 'chegou');
      else if (e.tipo === 'alcancou') q.alcance = { npc: e.npc, em: m.t };
    };
    /** Depois de cada passo: o mestre já respondeu ao alcance? */
    q.tique = (m) => {
      if (q.fim || !q.alcance) return;
      const j = V.acharJog(m, quem), a = V.acharNpc(m, q.alcance.npc);
      if (j.segurado) fechar(m, 'pega', 'presa', V.acharNpc(m, j.segurado) || a);
      else if (a && a.estado === 'luta') fechar(m, 'pega', 'luta', a);
      else if (!a || a.estado !== 'alcancou') { q.alcance = null; q.escapou++; }
    };
    return q;
  }

  raiz.Robo = { ATRASO, META, SEG_DENTRO, jogador, porGrupo, conferirChegada, tique, juiz };
  if (typeof module !== 'undefined' && module.exports) module.exports = raiz.Robo;
})(typeof window !== 'undefined' ? window : globalThis);

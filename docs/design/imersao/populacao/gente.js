/*
 * OS BONECOS. Só vira boneco quem está à vista: a área tem de aparecer na tela (e a sala tem de estar aberta).
 * O resto é número. O teto de 80 bonecos por cena reparte a gente entre as áreas à vista e o que sobra vira informação.
 * Cada boneco ocupa uma VAGA da área; a vaga aponta sempre para o mesmo morador do censo (o mesmo rosto volta).
 */
(function () {
  'use strict';
  const C = window.Cidade, Censo = window.Censo;
  const ALOCAR_A_CADA = 0.4, CHEGA_A_CADA = 0.35, FADE = 0.3;
  const CABELOS = ['#3a2c22', '#5a4330', '#2a2624', '#7d6240', '#8f8578', '#4a3026'];
  const PELES = ['#e6bf98', '#c99a6d', '#a8744d', '#7d5236', '#f1d2b3'];

  function criar(censo, semente) {
    let s = semente || 7;
    const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return { censo, rnd, t: 0, fig: [], fichas: [], prox: 1, alocarEm: 0, chegaEm: {}, vistasAntes: new Set(), cota: new Map(), desejado: 0, comoNumero: 0, filas: new Map(), entradas: [] };
  }
  const bairroDoCenso = (area) => area.bairro || 'mercado';

  /** Roupa, cabelo e pele do boneco: do censo (a vaga aponta para o morador) e da paleta do bairro pintado. */
  function vestir(sim, cid, f) {
    const area = cid.areas[f.ai], b = bairroDoCenso(area);
    f.bairro = b; f.n = Censo.moradorDaVaga(sim.censo, b, area.id, f.vaga); f.idCenso = b + ':' + f.n;
    const ap = Censo.aparenciaDe(sim.censo, b, f.n), fonte = C.fonteDe(cid, area);
    f.roupa = fonte.roupas[ap.roupa % fonte.roupas.length]; f.cabelo = CABELOS[ap.cabelo]; f.pele = PELES[ap.pele];
    f.vestidoCom = area.bairro + '|' + fonte.roupas.join();
  }

  function nascer(sim, cid, ai, ponto, jaLa) {
    const area = cid.areas[ai], usadas = new Set(sim.fig.filter((q) => q.ai === ai).map((q) => q.vaga));
    let vaga = 0; while (usadas.has(vaga)) vaga++;
    const f = { id: sim.prox++, ai, vaga, x: ponto.x, y: ponto.y, ang: 0, alvo: null, cam: null, espera: sim.t + (jaLa ? sim.rnd() * 4 : 0), alfa: jaLa ? 0 : 1, sai: false, some: false, vel: 1.05 + sim.rnd() * 0.45, anda: false, fase: sim.rnd() * 6 };
    vestir(sim, cid, f);
    sim.fig.push(f);
    return f;
  }

  // ------------------------------------------------------------------ o que cada um faz e para onde vai
  function papel(cid, area, f) {
    const e = area._ef || C.efetivo(cid, area, 'D');
    if (e.mistura && e.mistura.length) { const g = e.mistura[f.vaga % e.mistura.length]; return { faz: g.faz, tipo: g.tipo, foco: null }; }
    return { faz: e.faz, tipo: null, foco: e.foco };
  }
  function moveisPara(cid, area, faz, tipo) {
    const ms = C.moveisDe(cid, area);
    if (tipo) return ms.filter((o) => o.tipo === tipo);
    if (faz === 'assiste') return ms.filter((o) => o.foco || C.LEITURA[o.tipo] === 'assiste');
    return ms.filter((o) => C.LEITURA[o.tipo] === faz);
  }
  function aoLado(sim, cid, area, o) {
    const cands = [];
    for (let y = Math.floor(o.y) - 1; y <= Math.ceil(o.y + o.h); y++) for (let x = Math.floor(o.x) - 1; x <= Math.ceil(o.x + o.w); x++) {
      const k = C.casa(x, y);
      if (C.andavel(cid, k) && cid.areas[cid.area[k]] === area) cands.push({ x: x + 0.5, y: y + 0.5 });
    }
    if (!cands.length) return null;
    const p = cands[Math.floor(sim.rnd() * cands.length)];
    return { x: p.x + (sim.rnd() - 0.5) * 0.3, y: p.y + (sim.rnd() - 0.5) * 0.3, olha: Math.atan2(o.y + o.h / 2 - p.y, o.x + o.w / 2 - p.x) };
  }
  function pertoDoFoco(sim, cid, area, fx, fy) {
    for (let k = 0; k < 18; k++) {
      const a = sim.rnd() * Math.PI * 2, d = 1.6 + sim.rnd() * 4, x = fx + Math.cos(a) * d, y = fy + Math.sin(a) * d, q = C.casa(x, y);
      if (C.andavel(cid, q) && cid.areas[cid.area[q]] === area) return { x, y, olha: Math.atan2(fy - y, fx - x) };
    }
    const p = C.pontoLivre(cid, area, sim.rnd);
    return p && { ...p, olha: Math.atan2(fy - p.y, fx - p.x) };
  }
  /** O lugar na fila: o primeiro colado no balcão, os outros para trás, dobrando quando bate em algo. */
  function lugarNaFila(cid, area, o, i) {
    const x0 = o.x + o.w / 2, y0 = o.y + o.h + 0.55;
    for (let k = i; k < i + 12; k++) {
      const col = Math.floor(k / 6), lin = k % 6, x = x0 + (col % 2 ? 1 : -1) * Math.ceil(col / 2) * 0.8, y = y0 + lin * 0.72, q = C.casa(x, y);
      if (C.andavel(cid, q) && cid.areas[cid.area[q]] === area) return { x, y, olha: -Math.PI / 2 };
    }
    return null;
  }
  function escolherAlvo(sim, cid, f) {
    const area = cid.areas[f.ai], p = papel(cid, area, f);
    f.faz = p.faz; f.naFila = null;
    if (p.faz === 'fila') {
      const os = moveisPara(cid, area, 'fila', p.tipo);
      const max = area.estab ? (area.estab.fila.liga ? area.estab.fila.max : 0) : 8;
      for (const o of os) {
        const chave = area.id + '|' + o.x + ',' + o.y, fila = sim.filas.get(chave) || [];
        if (!sim.filas.has(chave)) sim.filas.set(chave, fila);
        if (fila.length >= max) continue;
        const lugar = lugarNaFila(cid, area, o, fila.length);
        if (!lugar) continue;
        fila.push(f.id); f.naFila = chave; f.movelDaFila = o;
        return { ...lugar, espera: 99 };
      }
      p.faz = 'trabalha';
    }
    if (p.faz === 'trabalha' || (p.faz === 'assiste' && !p.foco)) {
      const os = moveisPara(cid, area, p.faz, p.tipo);
      if (os.length) { const o = os[Math.floor(sim.rnd() * os.length)], q = p.faz === 'assiste' && o.foco ? pertoDoFoco(sim, cid, area, o.x + o.w / 2, o.y + o.h / 2) : aoLado(sim, cid, area, o); if (q) return { ...q, espera: p.faz === 'assiste' ? 10 + sim.rnd() * 10 : 6 + sim.rnd() * 6 }; }
    }
    if (p.faz === 'assiste' && p.foco) { const q = pertoDoFoco(sim, cid, area, p.foco.x, p.foco.y); if (q) return { ...q, espera: 12 + sim.rnd() * 10 }; }
    const q = C.pontoLivre(cid, area, sim.rnd);
    return q && { ...q, espera: 2 + sim.rnd() * 6 };
  }
  function sairDaFila(sim, f) {
    if (!f.naFila) return;
    const fila = sim.filas.get(f.naFila);
    if (fila) { const i = fila.indexOf(f.id); if (i >= 0) fila.splice(i, 1); for (let k = Math.max(0, i); k < fila.length; k++) { const q = sim.fig.find((g) => g.id === fila[k]); if (q && q.movelDaFila) { const l = lugarNaFila(window.App.cid, window.App.cid.areas[q.ai], q.movelDaFila, k); if (l) { q.alvo = { ...l, espera: 99 }; q.cam = null; } } } }
    f.naFila = null;
  }

  /** Por onde se sai: a porta de uma casa da rua (entra nela) ou, na sala, a própria porta. Sem porta, some ali mesmo. */
  function saida(sim, cid, f) {
    const area = cid.areas[f.ai];
    if (area.tipo === 'sala') return { ...C.portaDeDentro(area), sala: null };
    const portas = cid.areas.filter((s) => s.tipo === 'sala' && cid.area[C.casa(s.porta, s.r[3])] === f.ai);
    if (!portas.length) return null;
    const s = portas[Math.floor(sim.rnd() * portas.length)], fr = C.frenteDaPorta(s);
    return { x: fr.x, y: fr.y, entra: s };
  }
  function entrada(sim, cid, area) {
    if (area.tipo === 'sala') return C.portaDeDentro(area);
    const portas = cid.areas.filter((s) => s.tipo === 'sala' && cid.areas[cid.area[C.casa(s.porta, s.r[3])]] === area);
    if (!portas.length || sim.rnd() < 0.3) return null;
    return C.frenteDaPorta(portas[Math.floor(sim.rnd() * portas.length)]);
  }

  // ------------------------------------------------------------------ o orçamento: quem vira boneco
  function alocar(sim, cid, vista) {
    const pedidos = [];
    let soma = 0;
    cid.areas.forEach((a, ai) => {
      a._ef = C.efetivo(cid, a, vista.hora);
      if (a._ef.alvo > 0 && vista.aVista(a)) { pedidos.push({ ai, n: a._ef.alvo, prio: vista.prioridade(a) }); soma += a._ef.alvo; }
    });
    const cota = new Map();
    if (soma <= C.TETO_CENA) for (const p of pedidos) cota.set(p.ai, p.n);
    else {
      let dado = 0;
      for (const p of pedidos) { const q = Math.floor((p.n * C.TETO_CENA) / soma); cota.set(p.ai, q); dado += q; }
      pedidos.sort((a, b) => b.prio - a.prio);
      for (let i = 0; dado < C.TETO_CENA && i < pedidos.length * 3; i++) { const p = pedidos[i % pedidos.length]; if (cota.get(p.ai) < p.n) { cota.set(p.ai, cota.get(p.ai) + 1); dado++; } }
    }
    sim.cota = cota; sim.desejado = soma; sim.comoNumero = Math.max(0, soma - C.TETO_CENA);
    const agora = new Set(cota.keys());
    // área que saiu da vista: os bonecos dela viram número na hora
    sim.fig = sim.fig.filter((f) => { if (agora.has(f.ai)) return true; sairDaFila(sim, f); return false; });
    for (const [ai, q] of cota) {
      const area = cid.areas[ai], meus = sim.fig.filter((f) => f.ai === ai && !f.sai);
      for (const f of meus) if (f.vestidoCom !== area.bairro + '|' + C.fonteDe(cid, area).roupas.join()) vestir(sim, cid, f);
      if (meus.length < q) {
        const novaNaVista = !sim.vistasAntes.has(ai);
        if (novaNaVista) for (let i = meus.length; i < q; i++) { const f = nascer(sim, cid, ai, C.pontoLivre(cid, area, sim.rnd) || C.portaDeDentro(area), true); f.alvo = escolherAlvo(sim, cid, f); if (f.alvo && f.alvo.espera < 50) { f.x = f.alvo.x; f.y = f.alvo.y; } }
        else if (sim.t > (sim.chegaEm[ai] || 0)) { sim.chegaEm[ai] = sim.t + CHEGA_A_CADA; const p = entrada(sim, cid, area); nascer(sim, cid, ai, p || C.pontoLivre(cid, area, sim.rnd) || C.portaDeDentro(area), !p); }
      } else if (meus.length > q) {
        meus.slice(q).forEach((f) => { f.sai = true; f.alvo = null; f.cam = null; f.espera = sim.t + sim.rnd() * 1.2; sairDaFila(sim, f); });
      }
    }
    sim.vistasAntes = agora;
  }
  /** Mudou algo que muda a conta (pincel, evento, hora, vista): realoca já, e cada um repensa o que faz. */
  function mexeu(sim, repensar) {
    sim.alocarEm = 0;
    if (repensar) for (const f of sim.fig) { sairDaFila(sim, f); f.alvo = null; f.cam = null; f.espera = sim.t + sim.rnd() * 1.5; }
  }

  // ------------------------------------------------------------------ o passo
  function andarAte(sim, cid, f, dt, vel) {
    if (!f.cam) { f.cam = C.caminho(cid, f.x, f.y, f.alvo.x, f.alvo.y); f.i = 0; if (!f.cam) return 'preso'; }
    const p = f.cam[f.i];
    if (!p) return 'chegou';
    const dx = p[0] - f.x, dy = p[1] - f.y, d = Math.hypot(dx, dy);
    if (d < 0.08) { f.i++; return f.i >= f.cam.length ? 'chegou' : 'indo'; }
    const passo = Math.min(d, vel * dt);
    f.x += (dx / d) * passo; f.y += (dy / d) * passo; f.ang = Math.atan2(dy, dx); f.anda = true;
    return 'indo';
  }
  function passo(sim, cid, vista, dt) {
    sim.t += dt;
    if (sim.t >= sim.alocarEm) { sim.alocarEm = sim.t + ALOCAR_A_CADA; alocar(sim, cid, vista); }
    let sumiu = false;
    for (const f of sim.fig) {
      f.anda = false;
      if (f.some) { f.alfa -= dt / FADE; if (f.alfa <= 0) { f.morto = true; sumiu = true; } continue; }
      if (f.alfa < 1) f.alfa = Math.min(1, f.alfa + dt / FADE);
      if (sim.t < f.espera) continue;
      if (f.sai) {
        if (!f.alvo) { f.alvo = saida(sim, cid, f); if (!f.alvo) { f.some = true; continue; } }
        const r = andarAte(sim, cid, f, dt, f.vel * 1.1);
        if (r === 'preso') { f.some = true; continue; }
        if (r === 'chegou') { if (f.alvo.entra && !f.entrando) { f.entrando = true; sim.entradas.push(f.alvo.entra.id); const d = C.portaDeDentro(f.alvo.entra); f.cam = [[d.x, d.y]]; f.i = 0; f.alvo = { x: d.x, y: d.y, entra: null }; continue; } f.some = true; }
        continue;
      }
      if (!f.alvo) { f.alvo = escolherAlvo(sim, cid, f); f.cam = null; if (!f.alvo) { f.espera = sim.t + 2; continue; } }
      const r = andarAte(sim, cid, f, dt, f.naFila ? f.vel * 0.8 : f.vel);
      if (r === 'preso') { sairDaFila(sim, f); f.alvo = null; f.espera = sim.t + 1.5; continue; }
      if (r === 'chegou') {
        if (f.alvo.olha !== undefined) f.ang = f.alvo.olha;
        if (f.naFila) {
          const fila = sim.filas.get(f.naFila);
          if (fila && fila[0] === f.id) { if (!f.atendeEm) f.atendeEm = sim.t + 3 + sim.rnd() * 4; if (sim.t > f.atendeEm) { f.atendeEm = 0; sairDaFila(sim, f); f.alvo = null; f.espera = sim.t + 0.4; } }
          continue;
        }
        f.espera = sim.t + (f.alvo.espera || 3) * (0.7 + sim.rnd() * 0.6); f.alvo = null; f.cam = null;
      }
    }
    if (sumiu) sim.fig = sim.fig.filter((f) => !f.morto);
    separar(sim.fig, dt);
    for (const a of sim.fichas) if (a.alvo) { const r = andarAte(sim, cid, a, dt, 3.2); if (r !== 'indo') { a.alvo = null; a.cam = null; } }
  }
  /** Dois bonecos no mesmo ponto abrem um pouco. Só no desenho do lugar, sem passar parede. */
  function separar(l, dt) {
    for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
      const a = l[i], b = l[k], dx = b.x - a.x; if (dx > 0.5 || dx < -0.5) continue;
      const dy = b.y - a.y; if (dy > 0.5 || dy < -0.5) continue;
      const d2 = dx * dx + dy * dy; if (d2 > 0.2 || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), em = (0.45 - d) * 0.6 * dt, ox = (dx / d) * em, oy = (dy / d) * em;
      if (a.ai === b.ai) { if (!a.naFila) { a.x -= ox; a.y -= oy; } if (!b.naFila) { b.x += ox; b.y += oy; } }
    }
  }

  /** Manda uma ficha (a Bia) andar até o ponto. Devolve false se não há caminho. */
  function mandar(sim, cid, a, x, y) {
    const cam = C.caminho(cid, a.x, a.y, x, y);
    if (!cam) return false;
    a.alvo = { x, y }; a.cam = cam; a.i = 0;
    return true;
  }
  const salaDe = (cid, x, y) => { const k = C.casa(x, y), i = k >= 0 ? cid.area[k] : -1; return i >= 0 && cid.areas[i].tipo === 'sala' ? cid.areas[i] : null; };

  window.Gente = { CABELOS, PELES, criar, passo, mexeu, mandar, salaDe, vestir };
})();

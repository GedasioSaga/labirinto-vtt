/*
 * O mundo do protótipo: pegar, mirar, atirar, cair, recarregar. Sem tela.
 * Tudo o que acontece sai como evento; o que a ficha da jogadora percebe sai por `percebe`.
 */
(function (raiz) {
  'use strict';

  const ehNode = typeof module !== 'undefined' && module.exports;
  const M = ehNode ? require('./modelos.js') : raiz.Modelos;
  const C = ehNode ? require('./contas.js') : raiz.Contas;
  const { dist, limitar, volta, GRAU } = C;

  const PASSO = 1 / 120;
  const CORPO = 0.36;
  const VEL_DA_FICHA = 2.5;
  const VEL_DA_FUGA = 2.2;
  /** Na batalha: quantas casas cada um anda na sua vez, quanto dura a vez de quem a Lara não vê (sempre igual) e quanto leva a bala para descer. */
  const PASSOS = 6;
  const OUTROS = 'outros';
  const VEZ_DOS_OUTROS = 1.6;
  const DESCE = 0.42;

  function novoCanhao(id, lado, lugar, modelo, frente) {
    return { id, lado, x: lugar.x, y: lugar.y, frente, ang: frente, modelo, cfg: M.configurar(modelo), quem: null, mira: null, recarga: 0, recargaDe: 1, espera: 0, novo: false, dono: null, salva: 0, balas: M.MODELOS[modelo].municao, tiroEm: -99, jato: null, sozinho: false };
  }

  function criarMundo(op) {
    const o = Object.assign({ situacao: 'vista', semente: 1, calmo: false, batalha: false }, op);
    const s = M.SITUACOES[o.situacao];
    const m = {
      t: 0, resto: 0, situacao: o.situacao, noite: s.noite === true, calmo: o.calmo,
      sorteTiro: C.sorteio(o.semente * 7919 + 11), sorteGente: C.sorteio(o.semente * 104729 + 5), sorteDado: C.sorteio(o.semente * 31 + 977),
      fichas: [], base: M.paredes(), furos: [], quebradas: {}, paredes: [], obra: 0, entulho: [], canhoes: [], balas: [], avisos: [], fogos: [], marcas: [], salvas: [], pendentes: [], feitos: [],
      eventos: [], daJogadora: [], batalha: null, conta: 0, nSalva: 0,
    };
    refazerParedes(m);
    for (const id of Object.keys(M.GENTE)) {
      const g = M.GENTE[id];
      const lugar = s.grupo && s.grupo[id];
      m.fichas.push(novaFicha(Object.assign({ id }, g, lugar ? { x: lugar[0], y: lugar[1] } : {})));
    }
    for (const g of s.inimigos()) m.fichas.push(novaFicha(g));
    m.canhoes.push(novoCanhao('grupo', 'grupo', M.MAPA.canhaoDoGrupo, o.modelo || s.modelo, 0));
    const ini = novoCanhao('inimigo', 'inimigo', s.canhaoInimigo || M.MAPA.canhaoInimigo, s.modeloInimigo || 'muralha', Math.PI);
    ini.cfg.pavio = pavioDoInimigo(ini.cfg);
    ini.sozinho = s.sozinho === true;
    m.canhoes.push(ini);
    if (o.batalha) ligarBatalha(m, true);
    return m;
  }

  /** O canhão deles espera um pouco entre o aviso e o tiro: é o tempo de gente de verdade ver, clicar e correr. */
  const pavioDoInimigo = (cfg) => (cfg.forma === 'arco' ? Math.round((0.35 + Math.max(0, cfg.area - 2.1) * 0.35) * 20) / 20 : 0.8);

  function novaFicha(g) {
    return Object.assign({ vidaMax: g.vida, vx: 0, vy: 0, alvo: null, foge: null, sabe: 0, baque: null, caido: false, queimou: 0, rumo: 0, troca: 0, vel: 2, anda: null, voa: false, firme: false, passos: PASSOS, feridas: [], base: g.vida, posto: { x: g.x, y: g.y } }, g);
  }

  const ficha = (m, id) => m.fichas.find((f) => f.id === id);
  const canhao = (m, id) => m.canhoes.find((c) => c.id === id);
  function evento(m, tipo, dados) {
    const e = Object.assign({ n: (m.conta += 1), t: m.t, tipo }, dados);
    m.eventos.push(e);
    percebe(m, e);
    return e;
  }

  /* ---------------------------------------------------------------- o que a jogadora percebe */

  function dentroDoPaiol(x, y) {
    const p = M.MAPA.paiol;
    return x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h;
  }
  /** Para dentro do paiol ela só vê pelo vão: porta arrombada ou buraco na parede. Muro baixo não tapa a vista. */
  function jogadoraVe(m, x, y) {
    const l = ficha(m, 'lara');
    if (m.noite && dist(l.x, l.y, x, y) > M.RAIO_DA_NOITE) return false;
    return !dentroDoPaiol(x, y) || !m.paredes.some((p) => p.inteira && !p.baixa && C.cruza(l.x, l.y, x, y, p) >= 0);
  }
  /** Parede que ela já viu: só esta entra no desenho do alcance da tela dela. */
  function jogadoraConhece(m, p) {
    if (!m.noite) return true;
    for (let i = 0; i <= 6; i += 1) if (jogadoraVe(m, p.x1 + ((p.x2 - p.x1) * i) / 6, p.y1 + ((p.y2 - p.y1) * i) / 6)) return true;
    return false;
  }

  /**
   * A lista da tela da jogadora. O que cai onde ela vê, chega inteiro. O que cai no escuro não chega:
   * no lugar e na hora em que ELA mirou sai um baque sempre igual, tenha acertado alguém, parede ou nada.
   * Do tiro dos outros no escuro ela só tem o som e o tremor, sem lugar.
   */
  const DE_LUGAR = new Set(['impacto', 'dano', 'esquivou', 'atingido', 'queima', 'caiu', 'quebrou']);
  /** Mexer num canhão que ela não vê também não chega. */
  const DA_MIRA = new Set(['pegou', 'largou', 'assentou', 'fechou', 'grudou', 'recusa', 'clicou', 'pronto']);
  const SO_DO_MESTRE = new Set(['resultado', 'pendente', 'chegou']);
  function percebe(m, e) {
    if (SO_DO_MESTRE.has(e.tipo)) return;
    // o que o mestre desfez ou negou só chega quando ela viu aquele tiro; o resto da carta nunca chega
    if (e.tipo === 'desfez') { if (e.negado ? e.carta.viu : !e.carta.noEscuro) m.daJogadora.push({ t: m.t, tipo: 'desfez', negado: e.negado }); return; }
    if (e.tipo === 'tomou' && e.de !== 'lara') return;
    // canhão dos outros com a boca no escuro: ela ouve e sente, sem lugar, sem rumo e sem clarão
    if ((e.tipo === 'tiro' || e.tipo === 'jatoParou') && e.quem !== 'lara' && !jogadoraVe(m, e.x, e.y)) {
      if (e.tipo === 'tiro') m.daJogadora.push({ t: m.t, tipo: 'tiroNoEscuro', modelo: e.modelo, nivel: e.nivel });
      return;
    }
    if (DA_MIRA.has(e.tipo)) { const c = canhao(m, e.canhao); if (c.quem !== 'lara' && e.quem !== 'lara' && !jogadoraVe(m, c.x, c.y)) return; }
    if (DE_LUGAR.has(e.tipo)) {
      if (!jogadoraVe(m, e.x, e.y)) return;
      if (e.tipo === 'impacto' && e.salva) e.salva.viu = true;
    }
    const copia = Object.assign({}, e);
    delete copia.n;
    delete copia.salva;
    m.daJogadora.push(copia);
  }

  /* ---------------------------------------------------------------- pegar e largar */

  function gentePerto(m, c) {
    return m.fichas.filter((f) => !f.caido && !f.voa && f.lado === c.lado && dist(f.x, f.y, c.x, c.y) <= c.cfg.corpo + 1.9).length;
  }
  function podePegar(m, c, quem) {
    if (c.quem && c.quem !== quem) return { ok: false, motivo: 'Já tem gente nele' };
    if (quem !== 'mestre') {
      const f = ficha(m, quem);
      if (f.caido) return { ok: false, motivo: 'Fora de combate' };
      if (dist(f.x, f.y, c.x, c.y) > c.cfg.corpo + 1.7) return { ok: false, motivo: 'longe', longe: true };
      if (c.cfg.quem === 'mestre') return { ok: false, motivo: 'Só o mestre usa este' };
      if (c.cfg.quem === 'escolhidos' && !c.cfg.escolhidos.includes(quem)) return { ok: false, motivo: f.nome + ' não sabe usar' };
      const n = gentePerto(m, c);
      if (n < c.cfg.gente) return { ok: false, motivo: 'Faltam ' + (c.cfg.gente - n) + ' do lado (' + n + ' de ' + c.cfg.gente + ')' };
    }
    return { ok: true };
  }
  function pegar(m, id, quem) {
    const c = canhao(m, id);
    const p = podePegar(m, c, quem);
    if (!p.ok) return p;
    c.quem = quem;
    c.mira = C.novaMira(c, m.calmo);
    evento(m, 'pegou', { canhao: id, quem, x: c.x, y: c.y });
    return { ok: true };
  }
  function largar(m, id) {
    const c = canhao(m, id);
    if (!c.quem) return;
    evento(m, 'largou', { canhao: id, quem: c.quem, x: c.x, y: c.y });
    c.quem = null;
    c.mira = null;
  }
  /** O mestre tira o canhão da mão de quem está nele. */
  function tomar(m, id) {
    const c = canhao(m, id); const de = c.quem;
    if (!de) return;
    largar(m, id);
    evento(m, 'tomou', { canhao: id, quem: 'mestre', de, x: c.x, y: c.y });
  }
  function apontar(m, id, x, y) {
    const c = canhao(m, id);
    if (!c.mira) return;
    c.mira.cx = x;
    c.mira.cy = y;
  }
  /** O mestre trocou o modelo: pronto para jogar, sem largar quem já estava nele. */
  function trocarModelo(m, id, modelo) {
    const c = canhao(m, id);
    const antes = c.cfg;
    c.modelo = modelo;
    c.cfg = M.configurar(modelo);
    c.cfg.quem = antes.quem; c.cfg.escolhidos = antes.escolhidos; c.cfg.aplicar = antes.aplicar;
    if (c.lado === 'inimigo') c.cfg.pavio = pavioDoInimigo(c.cfg);
    c.balas = c.cfg.municao;
    c.recarga = 0; c.espera = 0; c.novo = false; c.dono = null; c.salva = 0; c.jato = null; c.ang = c.frente;
    if (c.quem) {
      const p = podePegar(m, c, c.quem);
      if (p.ok) c.mira = C.novaMira(c, m.calmo); else largar(m, id);
    }
  }

  /** Ninguém mais ao lado do canhão que atira sozinho: o tiro que ainda não saiu não sai. A bala no ar continua. */
  function apagarPavio(m, id) {
    const presos = m.salvas.filter((s) => s.canhao === id && !s.saiu).map((s) => s.n);
    if (!presos.length) return;
    m.salvas = m.salvas.filter((s) => !presos.includes(s.n));
    m.avisos = m.avisos.filter((a) => !presos.includes(a.salva));
    canhao(m, id).recarga = 0;
  }

  /* ---------------------------------------------------------------- atirar */

  function bocaDe(c) {
    return { x: c.x + Math.cos(c.ang) * c.cfg.boca, y: c.y + Math.sin(c.ang) * c.cfg.boca };
  }
  const faltam = (n) => (n > 1 ? 'Faltam ' + n + ' rodadas' : 'Falta 1 rodada');
  /** O que impede o tiro agora, em poucas palavras; null = pode. */
  function impede(m, c) {
    if (!c.mira) return { cod: 'sem', texto: '' };
    if (c.balas <= 0) return { cod: 'vazio', texto: 'Sem munição' };
    if (m.batalha) {
      if (!ehAVezDe(m, c)) return { cod: 'vez', texto: c.quem === 'mestre' ? 'Espere a vez ' + vezDe(m, operador(m, c)) : 'Espere a sua vez' };
      if (m.batalha.agiu) return { cod: 'vez', texto: 'Ação já gasta' };
      if (c.espera > 0) return { cod: 'recarga', texto: faltam(c.espera) };
    } else if (c.recarga > 0) return { cod: 'recarga', texto: 'Recarregando' };
    if (c.jato) return { cod: 'recarga', texto: '' };
    if (c.lado === 'grupo' && c.quem !== 'mestre' && gentePerto(m, c) < c.cfg.gente) return { cod: 'gente', texto: 'Falta gente do lado' };
    if (c.mira.fora === 'longe') return { cod: 'longe', texto: 'Longe demais' };
    if (c.mira.fora === 'perto') return { cod: 'perto', texto: 'Perto demais' };
    if (c.mira.fora === 'lado') return { cod: 'lado', texto: 'Não vira tanto' };
    return null;
  }

  function atirar(m, id) {
    const c = canhao(m, id);
    const nao = impede(m, c);
    if (nao) {
      if (nao.cod !== 'sem') evento(m, 'recusa', { canhao: id, quem: c.quem, cod: nao.cod, texto: nao.texto, x: c.mira.x, y: c.mira.y });
      return { ok: false, motivo: nao.texto, cod: nao.cod };
    }
    const mira = c.mira;
    const b = bocaDe(c);
    const cfg = c.cfg;
    const longe = dist(b.x, b.y, mira.x, mira.y);
    const voo = cfg.forma === 'arco' ? cfg.voo + cfg.vooPorCasa * mira.d : cfg.forma === 'jato' ? 0.25 : longe / cfg.vel;
    const s = {
      n: (m.nSalva += 1), canhao: id, modelo: c.modelo, quem: c.quem, lado: c.lado, q: mira.q, x: mira.x, y: mira.y, ang: mira.ang, d: mira.d,
      espalha: C.espalha(cfg, mira), sai: m.t + cfg.pavio, saiu: false, restam: 0, golpes: {}, viu: false, baque: false, nominal: 0, voo, fim: false, naFila: false, mexeu: false,
      faltam: Math.max(1, cfg.cai || 1), novo: true, vezDe: m.batalha ? operador(m, c) : null, antes: { espera: c.espera, novo: c.novo, dono: c.dono },
    };
    s.pontos = sortearQueda(m, cfg, b, s);
    m.salvas.push(s);
    c.salva = s.n;
    c.mira.q = Math.min(c.mira.q, cfg.acompanha ? 0.4 : 0.15);
    evento(m, 'clicou', { canhao: id, quem: c.quem, x: s.x, y: s.y, modelo: c.modelo });
    const arco = cfg.forma === 'arco';
    if (arco || cfg.pavio > 0) {
      const p = s.pontos.length === 1 ? s.pontos[0] : s;
      m.avisos.push({ x: p.x, y: p.y, r: avisoDe(cfg), t0: m.t, cai: s.sai + voo, salva: s.n, tiro: s, de: c.lado, faixa: arco ? null : { x1: b.x, y1: b.y, x2: p.x, y2: p.y }, parado: arco && m.batalha !== null });
    }
    if (cfg.pavio <= 0) soltar(m, s);
    if (m.batalha) { m.batalha.agiu = true; m.batalha.agiuPor = s.n; c.espera = cfg.vezes; c.novo = true; c.dono = s.vezDe || OUTROS; }
    else { c.recarga = cfg.recarga + cfg.pavio; c.recargaDe = c.recarga; }
    return { ok: true, salva: s };
  }
  const avisoDe = (cfg) => (cfg.forma === 'leque' ? 1 : cfg.forma === 'arco' ? cfg.area : Math.max(cfg.area, 0.6));

  /**
   * Onde cada bala vai cair, dentro do anel que a pessoa via. O sorteio é no clique e vale até o fim:
   * o aviso já nasce no lugar certo e não sai de lá.
   */
  function sortearQueda(m, cfg, b, s) {
    if (cfg.forma === 'leque' || cfg.forma === 'jato') return [];
    const r = m.sorteTiro; const pontos = [];
    for (let i = 0; i < (cfg.forma === 'arco' ? 1 : cfg.tiros); i += 1) {
      const a = r() * Math.PI * 2; const q = s.espalha * Math.pow(r(), 0.62);
      const p = { x: s.x + Math.cos(a) * q, y: s.y + Math.sin(a) * q };
      const par = cfg.forma === 'arco' && !cfg.porCima ? C.primeiraParede(m.paredes, b.x, b.y, p.x, p.y) : null;
      pontos.push(par ? { x: par.x - Math.cos(s.ang) * 0.05, y: par.y - Math.sin(s.ang) * 0.05 } : p);
    }
    return pontos;
  }

  /** A pólvora pega: a bala sai para o lugar sorteado no clique. */
  function soltar(m, s) {
    const c = canhao(m, s.canhao);
    const cfg = c.cfg;
    const r = m.sorteTiro;
    const b = { x: c.x + Math.cos(s.ang) * cfg.boca, y: c.y + Math.sin(s.ang) * cfg.boca };
    s.saiu = true;
    s.nominal = m.t + s.voo;
    c.balas -= 1;
    c.tiroEm = m.t;
    evento(m, 'tiro', { canhao: c.id, quem: s.quem, modelo: s.modelo, x: b.x, y: b.y, ang: s.ang, nivel: cfg.tremor, clarao: cfg.clarao, voo: s.voo });
    const bala = (extra) => { s.restam += 1; m.balas.push(Object.assign({ salva: s, canhao: c.id, modelo: s.modelo, x0: b.x, y0: b.y, x: b.x, y: b.y, alt: 0, t: 0, espera: false }, extra)); };
    if (cfg.forma === 'arco') {
      const p = s.pontos[0] || s;
      s.naFila = m.batalha !== null;
      bala({ arco: true, x1: p.x, y1: p.y, dura: s.voo, altura: 1.6 + s.d * 0.24, naFila: s.naFila });
    } else if (cfg.forma === 'leque') {
      for (let i = 0; i < cfg.tiros; i += 1) {
        const a = s.ang + (((i + 0.5) / cfg.tiros - 0.5) * 2 * s.espalha + (r() - 0.5) * 5) * GRAU;
        bala({ x1: b.x + Math.cos(a) * (cfg.max - cfg.boca), y1: b.y + Math.sin(a) * (cfg.max - cfg.boca), dura: (cfg.max - cfg.boca) / cfg.vel, t: -i * 0.035, miuda: true });
      }
    } else if (cfg.forma === 'jato') {
      s.restam = 1;
      c.jato = { t0: m.t, ate: m.t + cfg.dura, salva: s, tocou: {} };
    } else {
      for (let i = 0; i < cfg.tiros; i += 1) {
        const p = s.pontos[i] || s;
        bala({ x1: p.x, y1: p.y, dura: Math.max(0.04, dist(b.x, b.y, p.x, p.y) / cfg.vel), t: -i * 0.1 });
      }
    }
  }

  /** Quem uma bala desta salva pode ferir. A guarnição do próprio canhão não conta. */
  function alvosDe(m, s) {
    const c = canhao(m, s.canhao);
    return m.fichas.filter((f) => !f.caido && (!f.voa || c.cfg.pegaVoando) && (f.lado !== s.lado || (c.cfg.fereAliado && dist(f.x, f.y, c.x, c.y) > c.cfg.corpo + 1.9)));
  }

  function golpear(s, f, dano) {
    const g = s.golpes[f.id] || (s.golpes[f.id] = { dano: 0, vezes: 0 });
    g.dano += dano;
    g.vezes += 1;
  }

  /** As paredes de pé: as do mapa menos os furos e o que foi arrombado. */
  function refazerParedes(m) {
    m.paredes = [];
    for (const p of m.base) {
      if (p.porta || p.muro) { m.paredes.push(Object.assign({}, p, { inteira: m.quebradas[p.id] === undefined })); continue; }
      const furos = m.furos.filter((q) => q.id === p.id).sort((a, b) => a.de - b.de);
      let a = 0; let n = 0;
      const pedaco = (z) => {
        if (z - a <= 0.04) return;
        m.paredes.push(Object.assign({}, p, { id: furos.length ? p.id + '/' + (n += 1) : p.id, base: p.id, inteira: true, x1: p.x1 + (p.x2 - p.x1) * a, y1: p.y1 + (p.y2 - p.y1) * a, x2: p.x1 + (p.x2 - p.x1) * z, y2: p.y1 + (p.y2 - p.y1) * z }));
      };
      for (const q of furos) { pedaco(q.de); a = Math.max(a, q.ate); }
      pedaco(1);
    }
    m.obra += 1;
  }

  function quebrar(m, s, p, x, y) {
    if (!p.inteira) return;
    if (p.porta || p.muro) m.quebradas[p.id] = s.n;
    else {
      // Abre um vão de 1,6 casa no lugar do tiro; o resto da parede continua de pé.
      const b = m.base.find((q) => q.id === p.base);
      const t = C.distAteParede(b, x, y).t;
      const meio = 0.8 / dist(b.x1, b.y1, b.x2, b.y2);
      m.furos.push({ id: b.id, de: limitar(t - meio, 0, 1), ate: limitar(t + meio, 0, 1), salva: s.n });
      m.entulho.push({ x, y, salva: s.n });
    }
    s.mexeu = true;
    refazerParedes(m);
    evento(m, 'quebrou', { x, y, porta: p.porta === true, id: p.id });
  }

  function baterNaParede(m, s, cfg, p, x, y) {
    if (p.porta ? cfg.porta === 'arromba' : cfg.parede === 'quebra') quebrar(m, s, p, x, y);
  }

  /** As balas miúdas do leque não tremem o chão; as outras tremem o que o painel mandar, à vista ou no escuro. */
  const tremorDaQueda = (cfg) => (cfg.forma === 'leque' ? 0 : cfg.tremor);

  function cair(m, b, x, y, parede, direto) {
    const s = b.salva;
    const cfg = canhao(m, s.canhao).cfg;
    const area = cfg.area;
    let pegou = 0;
    if (b.miuda) { if (direto) { golpear(s, direto, cfg.dano); pegou = 1; } }
    else {
      for (const f of alvosDe(m, s)) {
        if (f !== direto) {
          if (dist(f.x, f.y, x, y) > area + CORPO) continue;
          if (C.primeiraParede(m.paredes, x, y, f.x, f.y)) continue;
        }
        golpear(s, f, cfg.dano);
        pegou += 1;
      }
    }
    if (parede) baterNaParede(m, s, cfg, parede, x, y);
    else if (b.arco && area > 0) for (const p of m.paredes.slice()) if (p.inteira && C.distAteParede(p, x, y).d < area * 0.55) { const q = C.distAteParede(p, x, y); baterNaParede(m, s, cfg, p, q.x, q.y); }
    if (cfg.fogo > 0 && !b.miuda) {
      // bala incendiária: o chão da área pega fogo
      const n = Math.max(1, Math.round(area * area * 2.2));
      for (let i = 0; i < n; i += 1) { const a = i * 2.4; const q = Math.sqrt(i / n) * area * 0.9; acender(m, x + Math.cos(a) * q, y + Math.sin(a) * q, cfg, s); }
    }
    if (cfg.marca && !b.miuda) { m.marcas.push({ x, y, r: Math.max(0.6, area), t: m.t, giro: (s.n * 2.4) % 6.28, salva: s.n }); if (m.marcas.length > 24) m.marcas.shift(); }
    m.avisos = m.avisos.filter((a) => a.salva !== s.n || s.restam > 1);
    evento(m, 'impacto', { x, y, r: area, nivel: tremorDaQueda(cfg), modelo: s.modelo, miuda: b.miuda === true, pegou, parede: parede ? parede.id : null, salva: s });
    s.restam -= 1;
    if (s.restam <= 0) resolver(m, s);
  }

  function moverBala(m, b, dt) {
    if (b.naFila) {
      // Na batalha a bala sobe e some; só desce depois da vez de quem vem em seguida.
      b.t += dt;
      b.alt = Math.min(40, b.t * 26);
      b.x = b.x0 + (b.x1 - b.x0) * Math.min(0.35, b.t * 0.4); b.y = b.y0 + (b.y1 - b.y0) * Math.min(0.35, b.t * 0.4);
      return false;
    }
    const antes = limitar(b.t / b.dura, 0, 1);
    b.t += dt;
    if (b.t <= 0) return false;
    const u = limitar(b.t / b.dura, 0, 1);
    const ax = b.x0 + (b.x1 - b.x0) * antes; const ay = b.y0 + (b.y1 - b.y0) * antes;
    b.x = b.x0 + (b.x1 - b.x0) * u; b.y = b.y0 + (b.y1 - b.y0) * u;
    if (b.arco) {
      b.alt = b.descendo ? (1 - u) * 14 : b.altura * 4 * u * (1 - u);
      if (u >= 1) { cair(m, b, b.x1, b.y1, null, null); return true; }
      return false;
    }
    const s = b.salva;
    const cfg = canhao(m, s.canhao).cfg;
    const raio = cfg.forma === 'rajada' ? cfg.area * 0.95 : CORPO + (b.miuda ? 0.06 : 0.16);
    let melhor = null;
    for (const f of alvosDe(m, s)) {
      const p = C.distAteTrecho(ax, ay, b.x, b.y, f.x, f.y);
      if (p.d <= raio && (!melhor || p.t < melhor.t)) melhor = { t: p.t, f };
    }
    const par = cfg.porCima ? null : C.primeiraParede(m.paredes, ax, ay, b.x, b.y);
    if (par && (!melhor || par.t <= melhor.t)) { cair(m, b, par.x - (b.x1 - b.x0) * 0.004, par.y - (b.y1 - b.y0) * 0.004, par.parede, null); return true; }
    if (melhor) { const x = ax + (b.x - ax) * melhor.t; const y = ay + (b.y - ay) * melhor.t; cair(m, b, x, y, null, melhor.f); return true; }
    if (u >= 1) {
      if (b.miuda) { b.salva.restam -= 1; if (b.salva.restam <= 0) resolver(m, b.salva); } else cair(m, b, b.x1, b.y1, null, null);
      return true;
    }
    return false;
  }

  /** O jato sai enquanto dura, segue a mira e acende o chão por onde passa. */
  function passoDoJato(m, c, dt) {
    const j = c.jato; const cfg = c.cfg; const s = j.salva;
    const b = bocaDe(c);
    const ate = c.mira ? Math.max(c.mira.d, cfg.boca + 0.6) : s.d;
    const cheio = limitar((m.t - j.t0) / 0.25, 0, 1);
    let x2 = c.x + Math.cos(c.ang) * (cfg.boca + (ate - cfg.boca) * cheio); let y2 = c.y + Math.sin(c.ang) * (cfg.boca + (ate - cfg.boca) * cheio);
    const par = cfg.porCima ? null : C.primeiraParede(m.paredes, b.x, b.y, x2, y2);
    if (par) { x2 = par.x; y2 = par.y; }
    j.x1 = b.x; j.y1 = b.y; j.x2 = x2; j.y2 = y2;
    for (const f of alvosDe(m, s)) if (!j.tocou[f.id] && C.distAteTrecho(b.x, b.y, x2, y2, f.x, f.y).d <= cfg.area + CORPO * 0.7) { j.tocou[f.id] = true; golpear(s, f, cfg.dano); evento(m, 'atingido', { ficha: f.id, x: f.x, y: f.y, ang: c.ang }); }
    if (cfg.fogo > 0 && cheio >= 1) {
      const n = Math.ceil(dist(b.x, b.y, x2, y2) / 0.6);
      for (let i = 1; i <= n; i += 1) acender(m, b.x + ((x2 - b.x) * i) / n, b.y + ((y2 - b.y) * i) / n, cfg, s);
    }
    if (m.t >= j.ate) {
      c.jato = null;
      evento(m, 'jatoParou', { canhao: c.id, quem: s.quem, x: b.x, y: b.y });
      s.restam = 0;
      resolver(m, s);
    }
    void dt;
  }
  function acender(m, x, y, cfg, s) {
    const perto = m.fogos.find((f) => f.salva === s.n && dist(f.x, f.y, x, y) < 0.42);
    const ate = m.t + cfg.fogo;
    if (perto) { perto.ate = ate; return; }
    m.fogos.push({ x, y, t0: m.t, ate, dano: cfg.danoDoFogo || 20, lado: s.lado, canhao: s.canhao, salva: s.n, rodada: m.batalha ? m.batalha.rodada + 1 : null });
  }
  const noFogo = (m, f) => (f.voa || f.caido ? null : m.fogos.find((q) => dist(q.x, q.y, f.x, f.y) < 0.5 + CORPO * 0.5));

  /* ---------------------------------------------------------------- o resultado */

  /** A conta que o programa já usa: o alvo rola 1d20; 10 defende (metade), 15 esquiva, 1 natural é crítico. */
  function reagir(m, f, dano, aberta) {
    const rola = () => 1 + Math.floor(m.sorteDado() * 20);
    const a = rola();
    const d20 = aberta ? Math.max(a, rola()) : a;
    const total = d20 + f.agi;
    const saida = d20 === 1 ? 'critico' : total >= 15 ? 'esquiva' : total >= 10 ? 'metade' : 'cheio';
    const fator = { critico: 1.5, esquiva: 0, metade: 0.5, cheio: 1 }[saida];
    return { d20, total, saida, dano: Math.round(dano * fator) };
  }

  /** Quem está correndo ou voando é difícil de pegar: rola dois dados, a não ser que a mira grude nele. */
  const emCorrida = (f) => f.anda === 'corre' || f.anda === 'voa';

  function resolver(m, s) {
    if (s.fim) return;
    s.fim = true;
    m.avisos = m.avisos.filter((a) => a.salva !== s.n);
    const c = canhao(m, s.canhao);
    const linhas = Object.keys(s.golpes).map((id) => {
      const f = ficha(m, id); const g = s.golpes[id];
      const base = { ficha: id, nome: f.nome, dano: g.dano, cheio: g.dano, vezes: g.vezes, vale: true };
      if (!m.batalha) return base;
      const dois = s.q < 0.5 || (emCorrida(f) && !c.cfg.acompanha);
      return Object.assign(base, reagir(m, f, g.dano, dois), { dois });
    });
    const aliado = linhas.filter((l) => ficha(m, l.ficha).lado === s.lado && l.dano > 0).map((l) => l.nome);
    const noEscuro = !jogadoraVe(m, s.x, s.y);
    const carta = { n: s.n, canhao: c.id, modelo: s.modelo, quem: s.quem, linhas, aberta: s.q < 0.5, x: s.x, y: s.y, noEscuro, mexeu: s.mexeu, aliado, antes: s.antes, aplicado: false, negado: false };
    // a Lara viu tudo o que este tiro fez: o lugar e cada pessoa que ele pegou
    carta.viu = !noEscuro && linhas.every((l) => { const f = ficha(m, l.ficha); return jogadoraVe(m, f.x, f.y); });
    evento(m, 'resultado', { carta });
    for (const l of linhas) {
      const f = ficha(m, l.ficha);
      if (l.saida === 'esquiva') evento(m, 'esquivou', { ficha: f.id, x: f.x, y: f.y, total: l.total });
      else if (s.modelo !== 'jato') evento(m, 'atingido', { ficha: f.id, x: f.x, y: f.y, ang: Math.atan2(f.y - c.y, f.x - c.x) });
    }
    if (linhas.some((l) => l.dano > 0) && (c.cfg.aplicar === 'confirmar' || (c.cfg.confirmaAliado && aliado.length > 0))) { m.pendentes.push(carta); evento(m, 'pendente', { carta }); }
    else aplicar(m, carta);
  }

  function aplicar(m, carta) {
    m.pendentes = m.pendentes.filter((p) => p !== carta);
    for (const l of carta.linhas) {
      if (!l.vale || l.dano <= 0) continue;
      ferir(m, ficha(m, l.ficha), l.dano, l.saida, carta.n);
    }
    carta.aplicado = true;
    guardar(m, carta);
  }
  /** Os últimos tiros que o mestre ainda pode desfazer, do mais velho para o mais novo. */
  const TIROS_NA_CARTA = 3;
  function guardar(m, carta) { m.feitos.push(carta); if (m.feitos.length > TIROS_NA_CARTA) m.feitos.shift(); }

  /** `n` = o tiro que feriu. A ferida fica anotada na ficha, na ordem: sem um dos tiros, a conta se refaz com os outros. */
  function ferir(m, f, dano, saida, n) {
    if (!f.feridas.length) f.base = f.vida;
    const u = f.feridas[f.feridas.length - 1];
    if (u && u.n === n) u.dano += dano; else f.feridas.push({ n, dano });
    f.vida = Math.max(0, f.vida - dano);
    f.sofreu = (f.sofreu || 0) + dano;
    evento(m, 'dano', { ficha: f.id, x: f.x, y: f.y, dano, saida: saida || null });
    if (f.vida <= 0 && !f.caido && !f.eterno) { f.caido = true; f.foge = null; f.alvo = null; evento(m, 'caiu', { ficha: f.id, x: f.x, y: f.y }); }
  }

  /** O que este tiro fez no mundo volta atrás: vida, parede, entulho, fogo e marca. O que os outros tiros fizeram fica. */
  function apagar(m, n) {
    for (const f of m.fichas) {
      if (!f.feridas.some((q) => q.n === n)) continue;
      f.feridas = f.feridas.filter((q) => q.n !== n);
      f.vida = f.feridas.reduce((v, q) => Math.max(0, v - q.dano), f.base);
      if (f.vida > 0) f.caido = false;
    }
    const naoDele = (q) => q.salva !== n;
    m.entulho = m.entulho.filter(naoDele); m.fogos = m.fogos.filter(naoDele); m.marcas = m.marcas.filter(naoDele);
    const furos = m.furos.filter(naoDele); const portas = Object.keys(m.quebradas).filter((id) => m.quebradas[id] === n);
    if (furos.length !== m.furos.length || portas.length) { m.furos = furos; for (const id of portas) delete m.quebradas[id]; refazerParedes(m); }
  }
  /** O mestre disse que não valeu: nada acontece com ninguém nem com a parede. A bala foi gasta. */
  function negar(m, k) {
    m.pendentes = m.pendentes.filter((p) => p !== k);
    apagar(m, k.n);
    k.negado = true;
    guardar(m, k);
    evento(m, 'desfez', { carta: k, negado: true, x: k.x, y: k.y });
  }
  /** Como se este tiro não tivesse saído: além do mundo, volta a bala. A recarga e a ação só voltam se ele foi o último. */
  function desfazer(m, qual) {
    const k = qual || m.feitos[m.feitos.length - 1];
    if (!k || !m.feitos.includes(k)) return false;
    apagar(m, k.n);
    const c = canhao(m, k.canhao);
    if (c.modelo === k.modelo) c.balas = Math.min(Math.max(c.cfg.municao, c.balas), c.balas + 1);
    if (c.salva === k.n) { c.recarga = 0; c.espera = k.antes.espera; c.novo = k.antes.novo; c.dono = k.antes.dono; c.tiroEm = -99; }
    if (m.batalha && m.batalha.agiuPor === k.n) { m.batalha.agiu = false; m.batalha.agiuPor = 0; }
    m.feitos = m.feitos.filter((q) => q !== k);
    evento(m, 'desfez', { carta: k, negado: false, x: k.x, y: k.y });
    return true;
  }

  /* ---------------------------------------------------------------- as fichas */

  function irPara(m, f, x, y) { f.alvo = { x: limitar(x, 2.2, M.MAPA.w - 0.4), y: limitar(y, 0.6, M.MAPA.h - 0.6) }; }

  function andar(m, f, dx, dy) {
    if (f.voa) { f.x += dx; f.y += dy; return true; }
    const livre = (x, y) => !m.paredes.some((p) => p.inteira && C.distAteParede(p, x, y).d < 0.34 && C.distAteParede(p, x, y).d < C.distAteParede(p, f.x, f.y).d);
    if (livre(f.x + dx, f.y + dy)) { f.x += dx; f.y += dy; return true; }
    if (livre(f.x + dx, f.y)) { f.x += dx; return true; }
    if (livre(f.x, f.y + dy)) { f.y += dy; return true; }
    return false;
  }
  function rumar(m, f, x, y, vel, dt) {
    const d = dist(f.x, f.y, x, y);
    if (d < 0.06) return true;
    const p = Math.min(d, vel * dt);
    const antes = { x: f.x, y: f.y };
    const foi = andar(m, f, ((x - f.x) / d) * p, ((y - f.y) / d) * p);
    f.vx = (f.x - antes.x) / dt; f.vy = (f.y - antes.y) / dt;
    return !foi || d - p < 0.06;
  }
  const sobre = (a, f) => (a.faixa ? C.distAteTrecho(a.faixa.x1, a.faixa.y1, a.faixa.x2, a.faixa.y2, f.x, f.y).d < a.r + CORPO : dist(a.x, a.y, f.x, f.y) < a.r + CORPO);
  const avisoSobre = (m, f) => m.avisos.find((a) => sobre(a, f));

  /** Para onde correr: para fora do aviso, com a pressa e o erro de gente. */
  function rotaDeFuga(a, f, r) {
    let ang = a.faixa ? Math.atan2(a.faixa.y2 - a.faixa.y1, a.faixa.x2 - a.faixa.x1) + Math.PI / 2 : Math.atan2(f.y - a.y, f.x - a.x);
    if (a.faixa && (f.x - a.faixa.x1) * Math.cos(ang) + (f.y - a.faixa.y1) * Math.sin(ang) < 0) ang += Math.PI;
    if (!a.faixa && dist(a.x, a.y, f.x, f.y) < 0.25) ang = r() * Math.PI * 2;
    ang += C.normal(r) * 0.55;
    return { x: f.x + Math.cos(ang) * (a.r * 2 + 1.4), y: f.y + Math.sin(ang) * (a.r * 2 + 1.4) };
  }

  /** Na batalha cada casa andada desconta dos passos daquela vez. Com uma bala descendo, ninguém sai do lugar até ela cair. */
  function passoNaVez(m, f, dt) {
    if (!f.alvo || descendo(m)) return;
    const x = f.x; const y = f.y;
    const chegou = rumar(m, f, f.alvo.x, f.alvo.y, Math.min(5, f.passos / dt), dt);
    const andou = dist(x, y, f.x, f.y);
    f.passos = Math.max(0, f.passos - andou);
    // encostou na parede e não sai do lugar: acabou o passo, senão a vez nunca passa
    if (chegou || andou < 0.004 || f.passos < 0.02) { f.alvo = null; if (f.passos < 0.02) f.passos = 0; }
  }
  const descendo = (m) => m.balas.some((b) => b.descendo);

  function passoDaFicha(m, f, dt) {
    if (f.caido) return;
    f.vx = 0; f.vy = 0;
    const r = m.sorteGente;
    if (m.batalha) { passoNaVez(m, f, dt); return; }
    if (f.id === 'lara') { if (f.alvo && rumar(m, f, f.alvo.x, f.alvo.y, VEL_DA_FICHA, dt)) f.alvo = null; }
    else {
      if (!f.firme && !f.anda) {
        const a = avisoSobre(m, f);
        if (a && f.sabe !== a.salva) { f.sabe = a.salva; f.reage = m.t + 0.25 + Math.abs(C.normal(r)) * 0.14; }
        if (a && f.reage && m.t >= f.reage) { f.foge = rotaDeFuga(a, f, r); f.reage = 0; }
        if (f.foge && rumar(m, f, f.foge.x, f.foge.y, VEL_DA_FUGA, dt)) f.foge = null;
        if (f.foge && !a && m.t > (f.parou || 0)) { f.foge = null; }
      }
      if (f.anda === 'corre' || f.anda === 'voa') {
        f.troca -= dt;
        const [x0, y0, x1, y1] = f.caixa;
        if (!f.alvo || f.troca <= 0 || dist(f.x, f.y, f.alvo.x, f.alvo.y) < 0.3) { f.alvo = { x: x0 + r() * (x1 - x0), y: y0 + r() * (y1 - y0) }; f.troca = 0.9 + r() * 1.1; }
        const quer = Math.atan2(f.alvo.y - f.y, f.alvo.x - f.x);
        const vira = (f.anda === 'voa' ? 170 : 320) * GRAU * dt;
        f.rumo += limitar(volta(quer - f.rumo), -vira, vira);
        const antes = { x: f.x, y: f.y };
        if (!andar(m, f, Math.cos(f.rumo) * f.vel * dt, Math.sin(f.rumo) * f.vel * dt)) f.troca = 0;
        f.vx = (f.x - antes.x) / dt; f.vy = (f.y - antes.y) / dt;
      } else if (f.anda === 'fila') {
        if (rumar(m, f, f.dest[0], f.dest[1] + (f.y0 || 0), f.vel, dt)) { evento(m, 'chegou', { ficha: f.id, x: f.x, y: f.y }); f.x = 15.6; f.y = f.dest[1] + (r() - 0.5) * 0.5; }
      }
    }
    const fogo = noFogo(m, f);
    if (fogo && f.id !== 'lara' && !f.anda && !f.foge) { if (!f.sente) f.sente = m.t + 0.6; else if (m.t >= f.sente) { const a = Math.atan2(f.y - fogo.y, f.x - fogo.x) + (r() - 0.5); f.sai = { x: f.x + Math.cos(a) * 1.3, y: f.y + Math.sin(a) * 1.3 }; f.sente = 0; } }
    if (f.sai && rumar(m, f, f.sai.x, f.sai.y, VEL_DA_FUGA, dt)) f.sai = null;
    if (fogo && m.t >= f.queimou) {
      f.queimou = m.t + 0.5;
      evento(m, 'queima', { ficha: f.id, x: f.x, y: f.y });
      ferir(m, f, Math.round(fogo.dano / 2), null, fogo.salva);
    }
  }

  /* ---------------------------------------------------------------- a batalha */

  function ligarBatalha(m, sim) {
    for (const c of m.canhoes) { c.recarga = 0; c.espera = 0; c.novo = false; c.dono = null; c.jato = null; }
    m.balas = []; m.avisos = []; m.salvas = [];
    for (const f of m.fichas) { f.alvo = null; f.foge = null; }
    // Fogo aceso na batalha conta por rodada; fora dela, por segundo.
    for (const f of m.fogos) if (!sim && f.rodada !== null) { f.rodada = null; f.ate = m.t + 2; }
    if (!sim) { m.batalha = null; return; }
    const ini = m.fichas.filter((f) => f.lado === 'inimigo');
    let ordem = ['lara'];
    const outros = ['teo', 'bia'];
    for (let i = 0; i < Math.max(ini.length, 2); i += 1) { if (ini[i]) ordem.push(ini[i].id); if (outros[i]) ordem.push(outros[i]); }
    const pronta = M.SITUACOES[m.situacao].ordem;
    if (pronta) ordem = pronta.filter((id) => ficha(m, id));
    m.batalha = { ordem, vez: -1, quem: null, juntos: [], feitos: {}, rodada: 1, agiu: false, agiuPor: 0, t0: m.t, npc: false, chega: false };
    passarVez(m);
  }

  /** De quem é a vez que este canhão gasta: a ficha que o pegou, ou a primeira de pé daquele lado quando é o mestre. */
  function operador(m, c) {
    if (c.quem && c.quem !== 'mestre') return c.quem;
    const f = m.fichas.find((q) => q.lado === c.lado && !q.caido);
    return f ? f.id : null;
  }
  function ehAVezDe(m, c) {
    const b = m.batalha; const q = operador(m, c);
    if (b.quem === OUTROS) return q === null || b.juntos.includes(q);
    return b.quem === q;
  }
  /** "da Lara", "do Guarda 1"; para a Lara, quem está no escuro é sempre "dos outros". */
  function vezDe(m, id, paraEla) {
    const f = id && ficha(m, id);
    return !f || (paraEla && escondida(m, f)) ? 'dos outros' : f.de;
  }
  const escondida = (m, f) => f.lado === 'inimigo' && !jogadoraVe(m, f.x, f.y);
  /** O mestre segura um canhão que gasta esta vez: a vez espera por ele. */
  const oMestreUsa = (m) => m.canhoes.some((c) => c.quem === 'mestre' && ehAVezDe(m, c));

  /**
   * Passa para o próximo. Inimigo que a Lara não vê não tem vez própria: todos agem juntos no fim da rodada,
   * num trecho que existe toda noite e dura sempre o mesmo, com ninguém, com um ou com dez lá.
   */
  function passarVez(m) {
    const b = m.batalha;
    if (!b) return;
    if (b.quem === OUTROS && m.noite && m.t - b.t0 < VEZ_DOS_OUTROS) { b.chega = true; return; }
    encerrar(m, b.juntos, b.quem === OUTROS);
    contarQueda(m);
    for (let i = 0; i < b.ordem.length + 2; i += 1) {
      b.vez += 1;
      if (b.vez > b.ordem.length) { b.vez = 0; b.rodada += 1; b.feitos = {}; m.fogos = m.fogos.filter((f) => f.rodada === null || f.rodada >= b.rodada); }
      const outros = b.vez === b.ordem.length;
      if (!outros && escondida(m, ficha(m, b.ordem[b.vez]))) continue;
      const juntos = outros ? b.ordem.filter((id) => !b.feitos[id]) : [b.ordem[b.vez]];
      for (const id of juntos) b.feitos[id] = true;
      if (abrirVez(m, outros ? OUTROS : juntos[0], juntos)) return;
      encerrar(m, juntos, outros);
    }
  }
  /** Começa a vez. Devolve falso quando não há o que esperar: ficha caída, ou de dia sem ninguém escondido em canhão. */
  function abrirVez(m, quem, juntos) {
    const b = m.batalha; const outros = quem === OUTROS;
    b.quem = quem; b.juntos = juntos; b.agiu = false; b.agiuPor = 0; b.t0 = m.t; b.npc = false; b.chega = false;
    const caida = !outros && ficha(m, quem).caido;
    const de = juntos.map((id) => ficha(m, id)).filter((f) => !f.caido);
    for (const f of de) { f.passos = PASSOS; const fogo = noFogo(m, f); if (fogo) { evento(m, 'queima', { ficha: f.id, x: f.x, y: f.y }); ferir(m, f, fogo.dano, null, fogo.salva); } }
    if (outros ? !(m.noite || oMestreUsa(m)) : caida) { if (outros) for (const f of de) agir(m, f); return false; }
    evento(m, 'vez', { ficha: quem });
    return true;
  }
  /**
   * Acabou uma vez: cada bala que espera no alto conta uma. A vez do próprio tiro não conta, então com `cai` 1
   * quem vem logo depois tem a vez dele para sair do círculo, e ela desce em seguida. Não importa se quem atirou caiu.
   */
  function contarQueda(m) {
    for (const q of m.balas) {
      if (!q.naFila) continue;
      if (q.salva.novo) { q.salva.novo = false; continue; }
      q.salva.faltam -= 1;
      if (q.salva.faltam > 0) continue;
      q.naFila = false; q.descendo = true; q.t = 0; q.dura = DESCE; q.x0 = q.x1; q.y0 = q.y1;
      q.salva.naFila = false; q.salva.nominal = m.t + DESCE;
      for (const a of m.avisos) if (a.salva === q.salva.n) { a.parado = false; a.t0 = m.t - 0.01; a.cai = m.t + DESCE; }
    }
  }
  /** No fim da rodada há um trecho dos outros? De noite, sempre; de dia, só com o mestre no canhão de quem ela não vê. */
  const outrosJogam = (m) => m.noite || m.canhoes.some((c) => { if (c.quem !== 'mestre') return false; const q = operador(m, c); return q === null || escondida(m, ficha(m, q)); });
  /** As próximas `n` pessoas a jogar, pulando quem caiu e quem a Lara não vê, do mesmo jeito que a vez pula. */
  function proximas(m, n) {
    const b = m.batalha; const volta = b.ordem.length + 1; const lista = [];
    for (let i = 1; lista.length < n && i <= volta * (n + 1); i += 1) {
      const v = (b.vez + i) % volta; const f = v < b.ordem.length ? ficha(m, b.ordem[v]) : null;
      if (f ? !f.caido && !escondida(m, f) : outrosJogam(m)) lista.push(f ? f.id : OUTROS);
    }
    return lista;
  }
  /** Quem ainda joga antes de a bala descer, quem joga agora junto quando conta. */
  function antesDaQueda(m, s) {
    const agora = s.novo ? [] : [m.batalha.quem];
    return agora.concat(proximas(m, s.faltam - agora.length));
  }
  /** "depois de 3 pessoas jogarem": a queda conta pessoas; a recarga conta rodadas. São contas diferentes, com nomes diferentes. */
  const quandoCai = (s) => 'depois de ' + (s.faltam === 1 ? '1 pessoa jogar' : s.faltam + ' pessoas jogarem');
  /** "Guarda 1, Téo e Guarda 2", na ordem em que jogam; vazio quando a lista fica comprida demais para ler. */
  function quemAntes(m, s, paraEla) {
    const ids = antesDaQueda(m, s); if (ids.length > 3) return '';
    const n = ids.map((id) => { const f = ficha(m, id); return !f || (paraEla && escondida(m, f)) ? 'os outros' : f.nome; });
    return n.length > 1 ? n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1] : n[0] || '';
  }
  /** Acabou a vez: o canhão que esperava conta uma rodada. A do próprio tiro não conta, então "espera 1 rodada" pula uma de verdade. */
  function encerrar(m, juntos, outros) {
    for (const c of m.canhoes) {
      if (!c.dono || !(juntos.includes(c.dono) || (outros && c.dono === OUTROS))) continue;
      if (c.novo) c.novo = false; else if (c.espera > 0) c.espera -= 1;
    }
  }

  /** Na vez dele a pessoa tem tempo de olhar: se para aquele lado tem parede ou acabou o pátio, sai pelo outro. */
  function saida(m, a, f, r) {
    const p = rotaDeFuga(a, f, r); const rumo = Math.atan2(p.y - f.y, p.x - f.x); const longe = dist(f.x, f.y, p.x, p.y);
    for (const g of [0, 35, -35, 70, -70, 105, -105]) {
      const k = rumo + g * GRAU;
      for (const d of [Math.min(longe, f.passos), f.passos]) {
        const q = { x: f.x + Math.cos(k) * d, y: f.y + Math.sin(k) * d };
        if (q.x > 2.6 && q.x < M.MAPA.w - 0.8 && q.y > 1 && q.y < M.MAPA.h - 1 && !sobre(a, q) && !C.primeiraParede(m.paredes, f.x, f.y, q.x + Math.cos(k) * 0.5, q.y + Math.sin(k) * 0.5)) return q;
      }
    }
    return p;
  }

  /** Na vez dos outros cada um faz uma coisa só: sai do aviso, sai do fogo, volta para o posto ou avança. */
  function agir(m, f) {
    const r = m.sorteGente; const a = avisoSobre(m, f);
    if (a) {
      // corre com os mesmos passos da Lara, e com o erro de gente no rumo
      const p = saida(m, a, f, r);
      irPara(m, f, p.x, p.y);
      return;
    }
    const fogo = f.anda ? null : noFogo(m, f);
    if (fogo) { const g = Math.atan2(f.y - fogo.y, f.x - fogo.x) + (r() - 0.5); irPara(m, f, f.x + Math.cos(g) * 1.6, f.y + Math.sin(g) * 1.6); return; }
    if (f.anda === 'fila') {
      if (f.x <= f.dest[0] + 0.1) { f.x = 15.6; f.y = f.dest[1] + (r() - 0.5) * 0.5; } else irPara(m, f, Math.max(f.dest[0], f.x - 2.5), f.y);
    } else if (!f.anda) {
      // passado o perigo, o guarda volta para o posto: o bando continua bando
      const p = f.posto;
      if (f.lado === 'inimigo' && dist(f.x, f.y, p.x, p.y) > 0.4 && !noFogo(m, p) && !avisoSobre(m, p)) irPara(m, f, p.x, p.y);
    } else irPara(m, f, f.caixa[0] + r() * (f.caixa[2] - f.caixa[0]), limitar(f.y + (r() - 0.5) * 5, f.caixa[1], f.caixa[3]));
  }
  /** Ainda há tiro no caminho? A conta é a da mira, não a da bala: bater antes em alguém no escuro não encurta a vez. */
  const voando = (m) => m.canhoes.some((c) => c.jato) || m.salvas.some((s) => !s.naFila && m.t < (s.saiu ? s.nominal : s.sai + s.voo) + 0.25);

  function tocarAVez(m) {
    const b = m.batalha; const passou = m.t - b.t0;
    if (b.quem === OUTROS) {
      if (!b.npc && !descendo(m)) { b.npc = true; if (!oMestreUsa(m)) for (const id of b.juntos) { const f = ficha(m, id); if (!f.caido) agir(m, f); } }
      if (oMestreUsa(m) && !b.chega) return;
      if (m.noite ? passou >= VEZ_DOS_OUTROS : passou > 0.85 && !voando(m)) passarVez(m);
      return;
    }
    const f = ficha(m, b.quem);
    if (!f.caido && (f.id === 'lara' || oMestreUsa(m))) return;
    if (!b.npc && passou > 0.25 && !descendo(m)) { b.npc = true; if (!f.caido) agir(m, f); }
    if (passou > 0.85 && !f.alvo && !voando(m)) passarVez(m);
  }

  /** A faixa do alto, pronta para escrever. Na da Lara não entra nada que dependa de quem ela não vê. */
  function faixa(m, quem) {
    const b = m.batalha;
    if (!b) return null;
    const dela = quem === 'lara'; const fila = [];
    for (const id of b.ordem) {
      const f = ficha(m, id); const agora = b.quem === id || (!dela && b.quem === OUTROS && b.juntos.includes(id));
      if ((f.caido && b.quem !== id) || (dela && b.quem !== id && escondida(m, f))) continue;
      fila.push({ letra: f.letra, nome: f.nome, cor: f.caido ? '#55504a' : f.cor, agora });
    }
    if (dela && m.noite) fila.push({ letra: '?', nome: 'Os outros', cor: '#8b877d', agora: b.quem === OUTROS });
    const minha = b.quem === 'lara'; const c = canhao(m, 'grupo');
    let texto;
    if (b.quem === OUTROS) texto = dela ? 'os outros agem' : b.juntos.some((id) => !ficha(m, id).caido) ? 'vez de quem a Lara não vê' : m.noite ? 'ninguém escondido, e a Lara não sabe' : 'vez do canhão deles';
    else if (minha && dela) texto = b.agiu ? 'ação gasta' : c.quem === 'lara' && c.espera > 0 ? 'sua vez, canhão recarregando' : 'sua vez, 1 ação';
    else texto = 'vez ' + ficha(m, b.quem).de;
    return { rodada: b.rodada, fila, texto, passa: minha || !dela, acabou: minha && (b.agiu || (c.quem === 'lara' && c.espera > 0)) };
  }

  /** O que a Lara lê quando há aviso em cima dela. Só manda correr quem pode andar agora. */
  function chamado(m) {
    const l = ficha(m, 'lara'); const b = m.batalha;
    if (l.caido) return null;
    const a = m.avisos.find((q) => !(q.de === 'grupo' && q.faixa) && (q.faixa || jogadoraVe(m, q.x, q.y)) && sobre(q, l));
    if (!a) return null;
    const segura = m.canhoes.some((c) => c.quem === 'lara'); const onde = a.faixa ? { x: l.x, y: l.y, r: CORPO } : a;
    const diz = (texto, corre) => ({ salva: a.salva, texto, corre, x: onde.x, y: onde.y, r: onde.r, alto: a.parado === true });
    if (!b) return diz((a.faixa ? 'O tiro vem para cá. ' : 'Vai cair aqui. ') + (segura ? 'Aperte Esc e corra!' : 'Corra!'), true);
    if (a.faixa) return diz('O tiro vem em você. Vale o dado de defesa.', false);
    if (!a.parado) return diz('Está caindo em você.', false);
    if (b.quem === 'lara') return l.passos > 0 ? diz(segura ? 'Vai cair aqui. Aperte Esc e saia agora.' : 'Vai cair aqui. Saia agora.', true) : diz('Vai cair em você. Os passos acabaram.', false);
    return diz(antesDaQueda(m, a.tiro).includes('lara') ? 'Vai cair aqui. Saia na sua vez.' : 'Vai cair em você antes da sua vez.', false);
  }

  /* ---------------------------------------------------------------- o relógio */

  function passo(m) {
    const dt = PASSO;
    m.t += dt;
    for (const f of m.fichas) passoDaFicha(m, f, dt);
    for (const c of m.canhoes) {
      if (c.recarga > 0) { c.recarga = Math.max(0, c.recarga - dt); if (c.recarga === 0 && c.balas > 0) evento(m, 'pronto', { canhao: c.id, x: c.x, y: c.y }); }
      if (c.mira) {
        if (c.quem !== 'mestre') { const f = ficha(m, c.quem); if (f.caido || dist(f.x, f.y, c.x, c.y) > c.cfg.corpo + 2) { largar(m, c.id); continue; } }
        const alvo = grudar(m, c);
        C.andarMira(c, c.mira, dt, alvo);
        if (!c.mira.assentou && c.mira.t >= c.cfg.mao.entrada) { c.mira.assentou = true; evento(m, 'assentou', { canhao: c.id, quem: c.quem, x: c.mira.x, y: c.mira.y }); }
        if (c.mira.q >= 1 && !c.mira.fechou) { c.mira.fechou = true; if (!c.mira.fora) evento(m, 'fechou', { canhao: c.id, quem: c.quem, x: c.mira.x, y: c.mira.y }); }
        if (c.mira.q < 0.8) c.mira.fechou = false;
      }
      if (c.jato) passoDoJato(m, c, dt);
    }
    for (const s of m.salvas) {
      if (!s.saiu && m.t >= s.sai) soltar(m, s);
      // O baque que ela ouve do escuro: no lugar mirado, na hora da conta da mira. Nunca depende do que havia lá.
      const tolera = jogadoraVe(m, s.x, s.y) ? 0.4 : 0;
      if (s.saiu && !s.baque && m.t >= s.nominal + tolera && s.modelo !== 'jato' && !s.naFila) {
        s.baque = true;
        // o lugar só vai junto quando foi ela quem mirou; do tiro dos outros ela não sabe onde caiu
        if (!s.viu) m.daJogadora.push(Object.assign({ t: m.t, tipo: 'baqueNoEscuro', nivel: tremorDaQueda(canhao(m, s.canhao).cfg), modelo: s.modelo }, s.quem === 'lara' ? { x: s.x, y: s.y } : {}));
      }
    }
    m.salvas = m.salvas.filter((s) => !(s.fim && (s.baque || s.viu || m.t > s.nominal + 0.5)));
    m.balas = m.balas.filter((b) => !moverBala(m, b, dt));
    if (m.fogos.length) m.fogos = m.fogos.filter((f) => (f.rodada !== null ? true : f.ate > m.t));
    if (m.batalha) tocarAVez(m);
  }

  /** A mira do antiaéreo gruda no alvo que ELA vê e já aponta para onde ele vai estar. */
  const PEGA = 1.6; const SOLTA = 3;
  function grudar(m, c) {
    const mira = c.mira;
    if (!c.cfg.acompanha || mira.cx === null) { mira.preso = null; return null; }
    const serve = (f) => !f.caido && f.lado !== c.lado && (!f.voa || c.cfg.pegaVoando) && (c.quem === 'mestre' || jogadoraVe(m, f.x, f.y));
    let f = mira.preso ? ficha(m, mira.preso) : null;
    if (f && (!serve(f) || dist(mira.cx, mira.cy, f.x, f.y) > SOLTA)) f = null;
    if (!f) {
      let melhor = PEGA;
      for (const q of m.fichas) if (serve(q) && (Math.hypot(q.vx, q.vy) > 0.5 || (m.batalha && emCorrida(q)))) { const d = dist(mira.cx, mira.cy, q.x, q.y); if (d < melhor) { melhor = d; f = q; } }
      if (f) evento(m, 'grudou', { canhao: c.id, quem: c.quem, ficha: f.id, x: f.x, y: f.y });
    }
    mira.preso = f ? f.id : null;
    if (!f) return null;
    const voo = dist(c.x, c.y, f.x, f.y) / c.cfg.vel + 0.1;
    // A dianteira acompanha a virada do alvo com um quarto de segundo de atraso: a mira desliza, não salta.
    if (mira.dono !== f.id) { mira.dono = f.id; mira.avx = f.vx; mira.avy = f.vy; }
    mira.avx += (f.vx - mira.avx) * Math.min(1, PASSO * 5); mira.avy += (f.vy - mira.avy) * Math.min(1, PASSO * 5);
    return { x: f.x + mira.avx * voo, y: f.y + mira.avy * voo, vx: mira.avx, vy: mira.avy };
  }

  function avancar(m, dt) {
    m.resto += Math.min(dt, 0.25);
    while (m.resto >= PASSO) { m.resto -= PASSO; passo(m); }
  }

  const api = { PASSO, criarMundo, avancar, passo, ficha, canhao, podePegar, pegar, largar, tomar, apontar, trocarModelo, impede, atirar, bocaDe, aplicar, negar, desfazer, refazerParedes, irPara, jogadoraVe, jogadoraConhece, dentroDoPaiol, gentePerto, apagarPavio, ligarBatalha, passarVez, antesDaQueda, quandoCai, quemAntes, faltam, TIROS_NA_CARTA, PASSOS, operador, ehAVezDe, vezDe, faixa, chamado, escondida, avisoSobre, rotaDeFuga, VEL_DA_FICHA };
  if (ehNode) module.exports = api;
  else raiz.Regras = api;
})(typeof window !== 'undefined' ? window : globalThis);

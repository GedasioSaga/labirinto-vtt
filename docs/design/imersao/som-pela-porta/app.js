/*
 * O computador do mestre: o estado da cena, o relógio dos sons e o que sai para cada jogador.
 * Aqui nada é desenhado. As telas leem daqui; a do jogador lê só `App.chegou`.
 */
(function () {
  'use strict';
  const { L, A, SALAS, PORTAS, MOVEIS, PAREDES, salaEm, sala } = window.Mina;
  const O = window.Ouvir, Sons = window.Sons, Som = window.Som;
  const { recado } = window.UI;

  const App = { sala: 'ferraria', jog: 'ana', pagina: 'ficha', escolhendo: null, revelando: null, legenda: false, ouco: 'ficha', tempo: 0, situacao: null, chegou: {}, historia: {} };
  let e = null, pacotes = {}, roteiro = null;

  // ------------------------------------------------------------------ o começo
  const PADRAO = { som: null, ligado: true, volume: 0.8, alcance: 6, abafa: 0.6, modo: 'semParar', de: 3, ate: 8, longe: false, longeVolume: 0.15, texto: '', vaza: false, vazaAte: 3, vazaVolume: 0.25, vazaTexto: 'Algo atrás da parede' };
  const comSom = (som, mais) => ({ ...PADRAO, som, texto: Sons.um(som).texto, ...mais });
  let proximoEfeito = 1;
  const efeito = (som, mais) => ({ id: proximoEfeito++, som, texto: Sons.um(som).texto, ligado: true, volume: 0.5, de: 20, ate: 60, ...mais });

  function novo() {
    return {
      t: 0, vez: 1, calar: false, cenaParada: false, conhece: { ana: false, bia: false }, viu: { ana: new Set(), bia: new Set() }, barulho: null,
      salas: {
        ferraria: comSom('bigorna'), refeitorio: comSom('viola'), cisterna: comSom('goteira', { modo: 'deVez', volume: 0.9 }),
        secreta: comSom('coracao'), deposito: { ...PADRAO }, galeria: { ...PADRAO }, entrada: { ...PADRAO },
      },
      cena: { musica: 'fundo', musicaLigada: true, volume: 0.5, sozinha: true, abaixa: 0.65, cede: true, destaque: 2, portas: { ligado: true, naoVistas: false, volume: 0.7, alcance: 10, abafa: 0.6 }, efeitos: [efeito('vento', { volume: 0.4, de: 15, ate: 35 }), efeito('pedra', { volume: 0.35, de: 25, ate: 60 })] },
      portas: Object.fromEntries(PORTAS.map((p) => [p.id, { aberta: p.id === 'p-ferraria' || p.id === 'p-deposito' }])),
      ondas: {}, tocando: {}, agenda: {},
      jogadores: [gente('ana', 'Ana', 'A', '#5b8fd9', 9.5, 5.5), gente('bia', 'Bia', 'B', '#6fae73', 14.5, 7.5)],
    };
  }
  const gente = (id, nome, letra, cor, x, y) => ({ id, nome, letra, cor, x, y, ang: -Math.PI / 2, rota: null, vel: 4.5 });

  App.estado = () => e;
  App.jogador = (id) => e.jogadores.find((j) => j.id === (id || App.jog));
  App.cfg = (id) => e.salas[id || App.sala];
  /** Duas contas: a de quem já achou a passagem secreta e a de quem não sabe dela. */
  const nasDuas = (fn) => ({ sabe: fn(true), naoSabe: fn(false) });
  const espalhar = () => { e.ondas = nasDuas((sabe) => Object.fromEntries(SALAS.map((s) => [s.id, O.onda(s.id, e.portas, sabe)]))); App.versao = (App.versao || 0) + 1; };
  /** O segredo vale por ficha: uma acha a passagem, a outra segue sem saber. */
  App.conhece = (j) => !!e.conhece[j.id];
  App.onda = (id, j) => e.ondas[App.conhece(j) ? 'sabe' : 'naoSabe'][id];
  App.sabem = () => e.jogadores.filter(App.conhece);
  App.naoSabem = () => e.jogadores.filter((j) => !App.conhece(j));
  /** "Ana e Bia". */
  const juntar = (l) => l.map((j) => j.nome).join(', ').replace(/, ([^,]*)$/, ' e $1');
  App.juntar = juntar;
  const paraQuem = (l) => juntar(l.map((j) => ({ nome: 'a ' + j.nome })));
  App.paraQuem = paraQuem;

  App.comecar = () => {
    proximoEfeito = 1; e = novo(); roteiro = null;
    Object.assign(App, { sala: 'ferraria', jog: 'ana', pagina: 'ficha', escolhendo: null, revelando: null, ouco: 'ficha', situacao: null, historia: { ana: new Map(), bia: new Map() } });
    espalhar(); empacotar();
  };

  // ------------------------------------------------------------------ o relógio de cada som
  const durar = (id) => Sons.um(id).dur;
  const sortear = (q) => q.de + Math.random() * Math.max(0, q.ate - q.de);
  function soar(chave, som, loop) { e.tocando[chave] = { som, loop, vez: e.vez++, inicio: e.t, desde: 0 }; }
  /** Pausado, só continua o que o mestre mandou tocar com a mão. */
  function cuidar(chave, q, pausado) {
    let t = e.tocando[chave];
    if (!q) { delete e.tocando[chave]; delete e.agenda[chave]; return; }
    if (pausado && !(t && t.pedido)) { delete e.tocando[chave]; return; }
    if (t && (t.som !== q.som || t.loop !== q.loop)) { delete e.tocando[chave]; t = null; }
    if (t) { t.desde = e.t - t.inicio; if (!t.loop && t.desde >= durar(t.som)) { delete e.tocando[chave]; e.agenda[chave] = e.t + sortear(q); } return; }
    if (q.loop) { soar(chave, q.som, true); return; }
    if (e.agenda[chave] === undefined) e.agenda[chave] = e.t + sortear(q);
    if (e.t >= e.agenda[chave]) soar(chave, q.som, false);
  }
  function tocarTudo() {
    const c = e.cena;
    cuidar('musica', c.musica && c.musicaLigada ? { som: c.musica, loop: true } : null, e.cenaParada);
    for (const q of c.efeitos) cuidar('efeito:' + q.id, q.ligado ? { ...q, loop: false } : null, e.cenaParada);
    for (const s of SALAS) { const k = e.salas[s.id]; cuidar('sala:' + s.id, k.som && k.ligado ? { som: k.som, loop: k.modo === 'semParar', de: k.de, ate: k.ate } : null); }
    const m = e.tocando.mao;
    if (m) { m.desde = e.t - m.inicio; if (!m.loop && m.desde >= durar(m.som)) { delete e.tocando.mao; mudou(); } }
  }
  /** Quanto falta para o próximo toque; nulo se está soando ou se toca sem parar. */
  App.falta = (chave) => (e.tocando[chave] || e.agenda[chave] === undefined ? null : Math.max(0, e.agenda[chave] - e.t));
  App.soando = (chave) => e.tocando[chave];
  /** Por que o automático deste som está calado; vazio se não está. */
  App.pausado = (chave) => (chave.startsWith('sala:') ? (e.calar ? 'Salas pausadas' : '') : chave !== 'mao' && e.cenaParada ? 'Cena pausada' : '');
  /** O som que está saindo de verdade, com a pausa já contada. */
  App.soa = (chave) => { const t = e.tocando[chave]; return t && (t.pedido || !App.pausado(chave)) ? t : null; };
  App.tudoParado = () => e.calar && e.cenaParada;
  /** Alguém de fora pode ouvir esta sala agora? A secreta calada não conta. */
  App.salaViva = (id) => { const k = e.salas[id]; return !!(k.som && k.ligado && App.soa('sala:' + id)) && !(sala(id).secreta && !App.sabem().length && !k.vaza); };
  /** A mão do mestre vence a pausa: toca uma vez, e depois a pausa continua. */
  App.tocarAgora = (chave) => {
    const daSala = chave.startsWith('sala:'), som = daSala ? e.salas[chave.slice(5)].som : e.cena.efeitos.find((q) => 'efeito:' + q.id === chave).som;
    soar(chave, som, false); e.tocando[chave].pedido = true; e.agenda[chave] = e.t; mudou();
    recado((daSala ? 'Você mandou tocar agora. ' + App.frase(chave.slice(5)) : 'Você tocou "' + Sons.um(som).nome + '" para todos.') + (App.pausado(chave) ? ' Depois a pausa continua.' : ''));
  };
  App.sortearDeNovo = (chave) => { delete e.agenda[chave]; };

  // ------------------------------------------------------------------ o que sai para cada jogador
  /** O barulho da porta já passou, mas fica escrito na tela do mestre por este tempo. */
  const FICA_ESCRITA = 7;
  function empacotar() {
    for (const j of e.jogadores) { pacotes[j.id] = O.pacote(e, j); App.chegou[j.id] = JSON.parse(JSON.stringify(pacotes[j.id].vai)); }
    if (e.barulho && e.t - e.barulho.inicio > FICA_ESCRITA) e.barulho = null;
  }
  /** O que toca na caixa de som do mestre. Só dele: os pacotes dos jogadores já foram feitos e não mudam. */
  const tocar = () => Som.aplicar(O.doMestre(e, App.ouco, App.chegou[App.jog]));
  App.doMestre = (id) => pacotes[id || App.jog];
  /** Como a ficha ouve uma sala, em palavras. */
  App.comoOuve = (j, id) => {
    const c = pacotes[j.id].conta[id];
    if (!c) return 'não ouve nada';
    if (c.porque && c.porque !== 'entre toques') return 'não ouve';
    return 'ouve ' + O.palavra(c.volume) + (c.abafado ? ', abafado' : '') + (c.fundo ? ', no fundo' : '') + (c.porque ? ' quando toca' : '');
  };
  App.frase = (id) => { const k = e.salas[id], j = App.jogador(); return !k.som ? '' : sala(id).secreta ? fraseDaSecreta(id, k) : Sons.um(k.som).nome + ': ' + j.nome + ' ' + App.comoOuve(j, id) + '.'; };
  /** Na sala secreta conta todo mundo: quem ouve de verdade, quem ouve só o que vaza e quem não ouve. */
  function fraseDaSecreta(id, k) {
    const ouve = (j) => { const c = pacotes[j.id].conta[id]; return !!c && c.volume >= O.MINIMO && (!c.porque || c.porque === 'entre toques'); };
    const todos = e.jogadores.filter(ouve), vaza = todos.filter((j) => pacotes[j.id].conta[id].vaza), claro = todos.filter((j) => !vaza.includes(j)), fora = e.jogadores.filter((j) => !todos.includes(j));
    const diz = (l, o) => (l.length ? juntar(l) + (l.length > 1 ? ' ouvem ' : ' ouve ') + o + '.' : '');
    const s = [diz(claro, '"' + Sons.um(k.som).nome + '"'), diz(vaza, 'só "' + k.vazaTexto + '"'), fora.length ? juntar(fora) + (fora.length > 1 ? ' não ouvem' : ' não ouve') + ' nada da câmara.' : ''];
    return s.filter(Boolean).join(' ');
  }

  /** Uma linha do passado por som, para a faixa que corre embaixo da tela do jogador. */
  const GUARDA = 24;
  function anotar() {
    for (const j of e.jogadores) {
      const p = App.chegou[j.id], h = App.historia[j.id], agora = new Map();
      const por = (i, grupo, nome, texto) => agora.set(i.chave, { i, grupo, nome, texto });
      const nomeDe = (i) => Sons.doCodigo(i.som).nome;
      if (p.musica) por(p.musica, 'cena', nomeDe(p.musica), '');
      if (p.mao) por(p.mao, 'mao', nomeDe(p.mao), 'sua mão');
      for (const i of p.efeitos) por(i, 'cena', nomeDe(i), '');
      // Os dois nomes juntos: o da sua biblioteca e o que o jogador lê. O que vaza da sala secreta só tem o segundo.
      for (const i of p.salas) { const n = pacotes[j.id].nomes[i.chave]; por(i, 'sala', n || i.texto, n ? i.texto : ''); }
      for (const [k, q] of agora) { let l = h.get(k); if (!l) { l = { chave: k, pontos: [] }; h.set(k, l); } Object.assign(l, { grupo: q.grupo, nome: q.nome, texto: q.texto }); l.pontos.push([e.t, q.i.volume, q.i.abafado ? 1 : 0]); }
      for (const [k, l] of h) { if (!agora.has(k) && l.pontos.length && l.pontos[l.pontos.length - 1][1] > 0) l.pontos.push([e.t, 0, 0]); while (l.pontos.length && l.pontos[0][0] < e.t - GUARDA) l.pontos.shift(); if (!l.pontos.length && !agora.has(k)) h.delete(k); }
    }
  }
  App.GUARDA = GUARDA;

  // ------------------------------------------------------------------ andar
  const muros = new Set();
  for (const [x0, y0, x1, y1] of PAREDES) { if (x0 === x1) for (let y = y0; y < y1; y++) muros.add('v' + x0 + ',' + y); else for (let x = x0; x < x1; x++) muros.add('h' + x + ',' + y0); }
  const pesada = new Set();
  for (const o of MOVEIS) if (!o.chao && o.tipo !== 'lampiao') for (let y = Math.floor(o.y + 0.3); y < o.y + o.h - 0.3; y++) for (let x = Math.floor(o.x + 0.3); x < o.x + o.w - 0.3; x++) pesada.add(x + y * L);
  /** `como` = { sabe: já achou a passagem, semPortas: faz de conta que estão abertas }. */
  function barrada(x, y, dx, dy, como) {
    const b = dx ? 'v' + (dx > 0 ? x + 1 : x) + ',' + y : 'h' + x + ',' + (dy > 0 ? y + 1 : y);
    if (muros.has(b)) return true;
    const p = PORTAS.find((q) => q.dir + q.x + ',' + q.y === b);
    return !!p && ((p.secreta && !como.sabe) || (!como.semPortas && !e.portas[p.id].aberta));
  }
  const cabe = (x, y) => x >= 0 && y >= 0 && x < L && y < A;
  function passa(x, y, dx, dy, sp) {
    if (!cabe(x + dx, y + dy)) return false;
    if (!dx || !dy) return !barrada(x, y, dx, dy, sp);
    return !barrada(x, y, dx, 0, sp) && !barrada(x + dx, y, 0, dy, sp) && !barrada(x, y, 0, dy, sp) && !barrada(x, y + dy, dx, 0, sp);
  }
  /** O caminho da ficha pelas portas abertas, casa por casa, desviando dos móveis. */
  function rota(ax, ay, bx, by, como) {
    const ini = Math.floor(ax) + Math.floor(ay) * L, fim = bx + by * L, g = new Float32Array(L * A).fill(1e9), de = new Int32Array(L * A).fill(-1), aberta = new Set([ini]);
    g[ini] = 0;
    while (aberta.size) {
      let k = -1, m = 1e9; for (const q of aberta) { const f = g[q] + Math.hypot((q % L) - bx, ((q / L) | 0) - by); if (f < m) { m = f; k = q; } }
      if (k === fim) break;
      aberta.delete(k); const x = k % L, y = (k / L) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if ((!dx && !dy) || !passa(x, y, dx, dy, como)) continue; const q = k + dx + dy * L, c = g[k] + Math.hypot(dx, dy) + (pesada.has(q) && q !== fim ? 4 : 0); if (c < g[q] - 1e-4) { g[q] = c; de[q] = k; aberta.add(q); } }
    }
    if (g[fim] > 1e8) return null;
    const l = []; for (let k = fim; k !== ini; k = de[k]) l.push([(k % L) + 0.5, ((k / L) | 0) + 0.5]);
    return l.reverse();
  }
  /** Quem está dentro da câmara vê a porta pelo lado de dentro. */
  const vePassagem = (j) => App.conhece(j) || salaEm(j.x, j.y).id === 'secreta';
  App.vePassagem = vePassagem;
  /** Devolve o motivo quando não dá. */
  App.irPara = (j, x, y, vel) => {
    const bx = Math.floor(x), by = Math.floor(y);
    if (!cabe(bx, by)) return 'Não dá para chegar aí.';
    const sabe = vePassagem(j), r = rota(j.x, j.y, bx, by, { sabe });
    if (!r) return rota(j.x, j.y, bx, by, { sabe, semPortas: true }) ? 'Tem uma porta fechada no caminho. Clique nela para abrir.' : 'Não dá para chegar aí.';
    j.rota = r.length ? r : [[bx + 0.5, by + 0.5]]; j.vel = vel || 4.5;
    return null;
  };
  App.passoDe = (j, dx, dy) => {
    if (j.rota && j.rota.length > 1) return null;
    const de = j.rota ? j.rota[0] : [j.x, j.y], x = Math.floor(de[0]), y = Math.floor(de[1]), sabe = vePassagem(j);
    if (!passa(x, y, dx, dy, { sabe })) { const p = PORTAS.find((q) => !q.secreta && !e.portas[q.id].aberta && Math.hypot(...((c) => [c[0] - j.x, c[1] - j.y])(window.Mina.centroDaPorta(q))) < 0.8); return p && passa(x, y, dx, dy, { sabe, semPortas: true }) ? 'A porta está fechada. Clique nela para abrir.' : null; }
    j.rota = [...(j.rota || []), [x + dx + 0.5, y + dy + 0.5]]; j.vel = 5;
    return null;
  };
  function andar(j, dt) {
    let resta = j.vel * dt;
    while (j.rota && resta > 0) {
      const [x, y] = j.rota[0], d = Math.hypot(x - j.x, y - j.y);
      if (d > 0.01) j.ang = Math.atan2(y - j.y, x - j.x);
      if (d <= resta) { j.x = x; j.y = y; resta -= d; j.rota.shift(); if (!j.rota.length) j.rota = null; } else { j.x += ((x - j.x) / d) * resta; j.y += ((y - j.y) / d) * resta; resta = 0; }
    }
  }

  // ------------------------------------------------------------------ o que o mestre (e o jogador) fazem
  function mudou() { empacotar(); tocar(); if (App.painel) App.painel.atualizar(); }
  App.mudou = mudou;
  /** Depois de mexer num controle da sala: aplica e conta como ficou. */
  App.mexeuNaSala = (id, txt) => { App.versao += 1; tocarTudo(); mudou(); recado((txt ? txt + ' ' : '') + App.frase(id)); };

  let rangeu = 0; // nunca volta a zero: cada barulho de porta é outro
  App.mexerPorta = (id, quem) => {
    const p = PORTAS.find((q) => q.id === id), est = e.portas[id];
    // Ninguém achou ainda: no mapa do mestre, um clique só pergunta. Quem está lá dentro abre e fica sabendo.
    if (p.secreta && !quem && !App.sabem().length) { App.pedirRevelar('mapa'); return; }
    const achou = p.secreta && quem && !App.conhece(quem); if (achou) e.conhece[quem.id] = true;
    est.aberta = !est.aberta; espalhar();
    e.barulho = { porta: p, abre: est.aberta, vez: ++rangeu, inicio: e.t, para: {}, onda: nasDuas((sabe) => O.ondaDaPorta(p, e.portas, sabe)) };
    mudou(); if (p.secreta) App.painel.refazer();
    const alvo = e.salas[p.a].som ? p.a : e.salas[App.sala].som ? App.sala : null, b = pacotes[App.jog].porta, nunca = b && b.nuncaViu && !e.salas[p.a].som;
    recado((quem ? quem.nome : 'Você') + (est.aberta ? ' abriu' : ' fechou') + ' a porta ' + p.nome + '. ' + (nunca ? App.jogador().nome + ' nunca viu essa porta: não ouve nada dela.' : alvo ? App.frase(alvo) : ''));
  };

  /** Revelar pede dois gestos: o primeiro pergunta para quem, o segundo revela. Esc ou clicar fora cancela. */
  let perguntouEm = 0;
  App.pedirRevelar = (onde) => { perguntouEm = performance.now(); App.revelando = onde; if (onde === 'ficha') { App.painel.refazer(); const q = document.querySelector('#livro .revelar'); q.focus({ preventScroll: true }); q.scrollIntoView({ block: 'nearest' }); } App.telas.perguntar(); recado('Escolha para quem revelar. Nada saiu ainda: Esc ou clicar fora cancela.'); };
  App.cancelarRevelar = () => { const onde = App.revelando; if (!onde) return false; App.revelando = null; if (onde === 'ficha') App.painel.refazer(); App.telas.perguntar(); recado('Nada foi revelado.'); return true; };
  App.revelarPara = (lista) => {
    if (performance.now() - perguntouEm < 400) return; // o resto de um clique duplo não responde a pergunta
    App.revelando = null; for (const j of lista) e.conhece[j.id] = true;
    espalhar(); mudou(); App.painel.refazer(); App.telas.perguntar();
    const fora = App.naoSabem();
    recado('Passagem revelada ' + (fora.length ? 'só para ' + paraQuem(App.sabem()) : 'para todos') + '. ' + App.frase('secreta'), 'bom');
  };
  App.esconderDeNovo = () => { e.conhece = { ana: false, bia: false }; e.portas['p-secreta'].aberta = false; espalhar(); mudou(); App.painel.refazer(); recado('A sala voltou a ser secreta para todos. ' + App.frase('secreta')); };

  App.escolherSala = (id) => { App.sala = id; App.escolhendo = null; App.revelando = null; App.telas.perguntar(); App.pagina = 'ficha'; App.painel.refazer(); App.painel.topo(); recado(e.salas[id].som ? App.frase(id) : sala(id).nome + ' não tem som próprio.'); };
  App.abrirPagina = (id) => { App.revelando = null; App.telas.perguntar(); App.pagina = id; if (id !== 'sons') App.escolhendo = null; App.painel.refazer(); App.painel.topo(); };
  App.pedirSom = (alvo) => { App.escolhendo = alvo; App.pagina = 'sons'; App.painel.prepararBusca(alvo.tipo === 'musica' ? 'musicas' : 'efeitos'); App.painel.refazer(); App.painel.topo(); };
  App.usarSom = (som) => {
    const a = App.escolhendo, s = Sons.um(som); App.escolhendo = null;
    if (a.tipo === 'sala') { const k = e.salas[a.id], antes = k.som; Object.assign(k, { som, texto: s.texto, ligado: true }); if (!antes) k.modo = s.loop ? 'semParar' : 'deVez'; App.sala = a.id; App.pagina = 'ficha'; App.painel.refazer(); App.mexeuNaSala(a.id, sala(a.id).nome + ' agora tem som.'); }
    if (a.tipo === 'musica') { e.cena.musica = som; e.cena.musicaLigada = true; App.pagina = 'cena'; App.painel.refazer(); tocarTudo(); mudou(); recado('A música da cena agora é "' + s.nome + '".' + (e.cenaParada ? ' A cena está pausada: ela espera.' : '')); }
    if (a.tipo === 'efeito') { e.cena.efeitos.push(efeito(som)); App.pagina = 'cena'; App.painel.refazer(); tocarTudo(); mudou(); recado('"' + s.nome + '" vai tocar de vez em quando para todos' + (e.cenaParada ? ', quando você tirar a pausa.' : '.')); }
    Som.preparar([som]);
  };
  App.tirarSom = (id) => { e.salas[id].som = null; App.versao += 1; tocarTudo(); App.painel.refazer(); mudou(); recado(sala(id).nome + ' ficou sem som.'); };

  /** A mão do mestre na biblioteca: toca para todos e vence o automático. */
  App.tocarMao = (som) => {
    const s = Sons.um(som), m = e.tocando.mao;
    if (m && m.som === som) { App.soltarMao(); return; }
    soar('mao', som, s.loop);
    Object.assign(e.tocando.mao, { musica: s.parte === 'musicas', volume: 0.75, texto: s.texto });
    mudou(); recado('Você tocou "' + s.nome + '" para todos. ' + (App.tudoParado() ? 'O resto segue pausado.' : s.parte === 'musicas' ? 'A música da cena espera e as salas abaixam.' : 'O resto abaixa enquanto ele toca.'), 'bom');
  };
  App.soltarMao = () => { delete e.tocando.mao; mudou(); recado('Parou. ' + (App.tudoParado() ? 'O resto segue pausado.' : 'O automático voltou sozinho.')); };
  /** As duas pausas, uma em cada pílula. "Parar tudo" é apertar as duas. */
  function pausar(cena, salas) { for (const k of ['cena', 'sala']) { const era = k === 'cena' ? e.cenaParada : e.calar, vai = k === 'cena' ? cena : salas; if (vai && !era) largarPedidos(k); } e.cenaParada = cena; e.calar = salas; tocarTudo(); mudou(); }
  /** Pausar cala também o que a mão tinha mandado tocar antes. */
  const largarPedidos = (k) => { for (const [chave, t] of Object.entries(e.tocando)) if (t.pedido && chave.startsWith('sala:') === (k === 'sala')) delete t.pedido; };
  App.pararTudo = () => { delete e.tocando.mao; pausar(true, true); recado('Tudo parado. Nada volta enquanto você não mandar.'); };
  App.automatico = () => { pausar(false, false); recado('De volta ao automático: a cena e as salas tocam sozinhas.'); };
  App.calarSalas = (sim) => { pausar(e.cenaParada, sim); recado(sim ? 'Salas pausadas para todos. ' + (e.cenaParada ? 'A cena também está pausada: ninguém ouve nada.' : 'A música e os efeitos da cena continuam.') : 'As salas voltaram a tocar para todos.'); };
  App.pausarCena = () => { pausar(!e.cenaParada, e.calar); recado(e.cenaParada ? 'Cena pausada para todos: a música e os efeitos de vez em quando. ' + (e.calar ? 'As salas também estão pausadas: ninguém ouve nada.' : 'As salas continuam.') : 'A cena voltou: a música e os efeitos de vez em quando.'); };
  App.abrirCena = () => {
    e.tocando = {}; e.agenda = {}; e.calar = false; e.cenaParada = !e.cena.sozinha; tocarTudo(); mudou();
    recado(!e.cena.sozinha ? 'A cena abriu em silêncio: a música e os efeitos esperam o seu clique.' : e.tocando.musica ? 'A cena abriu e "' + Sons.um(e.cena.musica).nome + '" começou sozinha.' : 'A cena abriu sem música.');
  };
  App.verJogador = (id) => { App.jog = id; mudou(); App.telas.trocou(); };

  // ------------------------------------------------------------------ o que sai na caixa de som
  const OUVE = { cena: () => 'Você ouve só a cena', ficha: () => 'Você ouve o que a ' + App.jogador().nome + ' ouve', nada: () => 'Você não ouve nada' };
  const nadaMudou = () => ' Para ' + juntar(e.jogadores) + ' nada mudou.';
  /** A caixa de som deste computador, num controle só. Nunca muda o que sai para os jogadores. */
  App.ouvirNaMesa = (o) => { App.ouco = o; mudou(); App.telas.lento(); recado(OUVE[o]() + '.' + nadaMudou()); };

  // ------------------------------------------------------------------ situações prontas
  /** Arruma fichas, portas e a sala secreta. Os números que você escolheu ficam. */
  function arrumar(ana, abertas, id) {
    e.calar = e.cenaParada = false; delete e.tocando.mao; if (App.ouco === 'cena') App.ouco = 'ficha'; // o exemplo é para ouvir com a ficha e.conhece = { ana: false, bia: false }; e.barulho = null; App.revelando = null;
    for (const p of PORTAS) e.portas[p.id].aberta = abertas.includes(p.id);
    for (const k of Object.values(e.salas)) k.vaza = false;
    const [a, b] = e.jogadores; Object.assign(a, { x: ana[0], y: ana[1], rota: null }); Object.assign(b, { x: 14.5, y: 7.5, rota: null });
    App.jog = 'ana'; App.sala = id; App.pagina = 'ficha'; App.escolhendo = null; e.salas[id].ligado = true;
    espalhar(); tocarTudo(); empacotar(); App.historia.ana.clear(); App.telas.perguntar(); App.telas.trocou(); App.painel.recomecar(); App.painel.topo();
  }
  const ana = () => e.jogadores[0];
  const vol = (id) => { const c = pacotes.ana.conta[id]; return c && !c.porque ? c.volume : 0; };
  const casas = (n) => { const q = Math.max(1, Math.round(n)); return q + (q === 1 ? ' casa' : ' casas'); };
  App.casas = casas;
  const SITUACOES = [
    { id: 'porta', nome: 'A porta', passos: [
      [0, () => { arrumar([8.5, 3.5], [], 'ferraria'); recado('Porta fechada. ' + App.frase('ferraria')); }],
      [4.5, () => App.mexerPorta('p-ferraria')], [9, () => App.mexerPorta('p-ferraria')], [13, () => App.mexerPorta('p-ferraria')],
      [17, () => recado('Agora é com você: clique na porta, no mapa do mestre ou no da Ana.')],
    ] },
    { id: 'perto', nome: 'Chegando perto', passos: [
      [0, () => { arrumar([13.5, 16.5], ['p-refeitorio'], 'refeitorio'); recado('A Ana está longe do Refeitório: só ouve a música da cena.'); }],
      [2.2, () => App.irPara(ana(), 12.5, 3.5, 2.4)],
      [() => vol('refeitorio') > 0.04, () => recado('Entrou no alcance: a viola aparece baixinho.')],
      [() => vol('refeitorio') > 0.4, () => recado('Mais perto: a viola cresce e a música da cena abaixa.')],
      [() => !ana().rota, () => recado('Dentro do Refeitório só toca a viola: a música da cena se cala.', 'bom')],
    ] },
    { id: 'parede', nome: 'Atrás da parede', passos: [
      [0, () => { arrumar([4.5, 6.5], ['p-ferraria', 'p-cisterna', 'p-deposito'], 'ferraria'); const c = O.chega(e.salas.ferraria, App.onda('ferraria', ana()), 4.5, 6.5); recado('A Ferraria é logo atrás da parede, mas pelo caminho são ' + casas(c.d) + '. A Ana não ouve.'); }],
      [6, () => { App.irPara(ana(), 8.5, 5.5, 3.4); recado('Ela dá a volta pelas portas.'); }],
      [() => vol('ferraria') > 0.04, () => recado('Subiu pela Galeria e as marteladas apareceram.')],
      [() => !ana().rota, () => recado(App.frase('ferraria') + ' Quem manda é a porta, não a parede.', 'bom')],
    ] },
    { id: 'secreta', nome: 'A sala secreta', passos: [
      [0, () => { arrumar([14.5, 13.5], [], 'secreta'); recado('Tem um coração batendo atrás desta parede. Nada saiu do seu computador: ninguém sabe.'); }],
      [6.5, () => { e.salas.secreta.vaza = true; App.versao += 1; mudou(); App.painel.refazer(); recado('Você ligou "Deixar vazar". ' + App.frase('secreta'), 'bom'); }],
      [13, () => recado('Desligue na ficha da sala, à esquerda, e ela se cala de novo.')],
    ] },
  ];
  App.SITUACOES = SITUACOES;
  App.situar = (id) => { roteiro = { s: SITUACOES.find((s) => s.id === id), i: 0, t: 0 }; App.situacao = id; seguir(0); };
  App.soltarRoteiro = () => { if (!roteiro) return; roteiro = null; App.situacao = null; ana().rota = null; App.telas.lento(); recado('O exemplo parou. Agora é com você.'); };
  function seguir(dt) {
    if (!roteiro) return;
    roteiro.t += dt; const p = roteiro.s.passos[roteiro.i], [q, faz] = p;
    if (typeof q === 'function' ? q() : roteiro.t >= q) { faz(); if (roteiro) { roteiro.i += 1; if (roteiro.i >= roteiro.s.passos.length) { roteiro = null; App.situacao = null; } } }
  }

  // ------------------------------------------------------------------ o tempo passa
  let desdeP = 0, desdeA = 0, desdeL = 0;
  App.passo = (dt) => {
    App.tempo += dt; e.t += dt; if (e.cenaParada) for (const q of e.cena.efeitos) if (e.agenda['efeito:' + q.id] !== undefined) e.agenda['efeito:' + q.id] += dt; // pausada, a espera também para
    tocarTudo(); seguir(dt); for (const j of e.jogadores) andar(j, dt);
    if ((desdeP += dt) > 0.06) { desdeP = 0; empacotar(); tocar(); }
    if ((desdeA += dt) > 0.12) { desdeA = 0; anotar(); }
    if ((desdeL += dt) > 0.15) { desdeL = 0; App.painel.atualizar(); App.telas.lento(); }
  };
  App.iniciar = () => {
    App.comecar(); App.painel.montar(document.getElementById('livro')); App.telas.montar();
    App.painel.esquecer(); App.telas.lento();
    recado('Clique na porta da Ferraria, no mapa do mestre, e veja o som mudar na tela da Ana.');
    let antes = performance.now();
    const quadro = (agora) => { requestAnimationFrame(quadro); const dt = Math.min(0.1, (agora - antes) / 1000); antes = agora; App.passo(dt); App.telas.desenhar(dt); };
    requestAnimationFrame(quadro);
    Som.preparar(['fundo']); Som.preparar(['bigorna', 'viola', 'goteira', 'coracao', 'vento', 'pedra']); // a música é a mais demorada: começa já, ao lado das outras
  };
  App.salaDe = (j) => salaEm(j.x, j.y);
  window.App = App;
})();

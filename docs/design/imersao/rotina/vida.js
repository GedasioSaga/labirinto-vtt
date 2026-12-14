/*
 * A cabeça: o dia de cada NPC, o que ele vê e ouve, o guarda, o alarme e a mão do mestre.
 * Sem tela: a página e o robô de prova rodam este mesmo arquivo.
 */
(function (raiz) {
  'use strict';
  const Forte = raiz.Forte || require('./mapa.js');
  const C = raiz.Contas || require('./contas.js');
  const { L, PORTA } = Forte;
  const TAU = Math.PI * 2;

  // ------------------------------------------------------------------ valores de partida (todos aparecem na tela)
  const PADRAO = {
    furtividade: true,
    folego: { quando: 'sempre', casas: 5, seg: 3 }, // 'nunca', 'perseguido' ou 'sempre'
    perigo: { borda: true, seg: 4 }, // a borda vermelha do jogador: acende com o perseguidor à vista e some tantos segundos depois que ele sai dela
    soFlagraQuemVe: true,
    dizComo: false, // a tela do jogador diz só "Te viram"; ligado, diz também a distância, a luz e o passo
    atraso: 10,
    horaSozinha: { liga: false, seg: 300 },
    estranhaNova: 'todos', // o que um guarda novo estranha nesta cena
    avisos: 'poucos', // 'poucos': só perseguição e o que pede decisão; 'todos': também quem foi ver um barulho
    devolver: 0,
    naLuta: 'param',
    susp: { perto: 3, longe: 10, passoPerto: 9, passoLonge: 2, devagar: 0.5, devagarAte: 4, escuro: 0.3, gente: 0.4, arisco: 1.5, cai: 12, espera: 2, tetoParado: 4, colado: 2.5, estranha: 30, vaiver: 60 },
    atencao: { distraido: 0.6, normal: 1, esperto: 1.5 },
    som: { porta: 4, parede: 8, secreta: true }, // secreta: barulho de sala secreta espera o mestre deixar
    // modo: 0 desligado, 1 só avisa o mestre, 2 NPCs ouvem
    barulhos: {
      passo: { nome: 'Passo de jogador', alc: [1, 3, 7], modo: 2 },
      isca: { nome: 'Pedra jogada', alc: 10, modo: 2 },
      ruido: { nome: 'Ruído do mestre', alc: 12, modo: 2 },
      arrombar: { nome: 'Arrombar e errar', alc: 8, modo: 2 },
      portaArrombada: { nome: 'Porta arrombada', alc: 12, modo: 2 },
      grito: { nome: 'Grito de guarda', alc: 10, modo: 2 },
      luta: { nome: 'Luta', alc: 18, modo: 2 },
      tiro: { nome: 'Tiro', alc: 24, modo: 2 },
      objeto: { nome: 'Objeto que faz som', alc: 8, modo: 1 },
      porta: { nome: 'Porta abrindo', alc: 3, modo: 0 },
    },
    guarda: { vaiver: 2.5, corre: 4, procura: 3, estranha: 2.5, flagra: 2, tempoVer: 30, tempoCorre: 20, semVer: 2, tempoProcura: 20, pontosProcura: 3, raioProcura: 5, pega: 1.5, longe: 20, vizinhos: 2, maxCorrendo: 6, arisco: 120, bate: 10 },
    alarme: { seg: 8, sozinha: false, atento: 180, cacada: 120, vaoVer: 4, puxa: 3, longe: 15 },
    gente: { vel: 1.2, foge: 4, volta: 60, susto: 18 },
    palpite: 20,
  };
  const PERIODOS = ['D', 'T', 'N'];
  const NOME_HORA = { D: 'Dia', T: 'Tarde', N: 'Noite' };
  const FAZ = { ronda: 'Ronda', fica: 'Fica', trabalha: 'Trabalha', atende: 'Atende', conversa: 'Conversa', vaga: 'Passeia', dorme: 'Dorme' };
  const FAZENDO = { ronda: 'Rondando', fica: 'De vigia', trabalha: 'Trabalhando', atende: 'Atendendo', conversa: 'Conversando', vaga: 'Passeando', dorme: 'Dormindo' };
  const JEITOS = {
    guarda: { nome: 'Guarda', cor: '#b5493f', dia: ['ronda', 'ronda', 'ronda'], conf: { vel: 2, ouvido: 100, susto: 'naoliga', miuda: 'normal', abertura: 80, alcance: 9, chave: true, atencao: 'normal', estranha: 'todos', flagrar: 'corre' } },
    trabalhador: { nome: 'Trabalhador', cor: '#c98a3d', dia: ['trabalha', 'conversa', 'dorme'], conf: { vel: 1.5, ouvido: 100, susto: 'normal', miuda: 'normal', chave: false } },
    vendedor: { nome: 'Vendedor', cor: '#8a66ad', dia: ['atende', 'atende', 'dorme'], conf: { vel: 1.5, ouvido: 100, susto: 'normal', miuda: 'normal', chave: false } },
    morador: { nome: 'Morador', cor: '#5f93a8', dia: ['vaga', 'conversa', 'dorme'], conf: { vel: 1.5, ouvido: 100, susto: 'medroso', miuda: 'normal', chave: false } },
    bicho: { nome: 'Bicho', cor: '#8d7a5c', dia: ['vaga', 'vaga', 'dorme'], conf: { vel: 2.5, ouvido: 100, susto: 'medroso', miuda: 'normal', chave: false, bicho: 'segue' } },
  };
  const ESTADOS = {
    rotina: 'Na rotina', estranhou: 'Estranhou', vaiver: 'Vai ver', flagrou: 'Flagrou', corre: 'Corre atrás', procura: 'Procura', alcancou: 'Alcançou', volta: 'Voltando',
    pergunta: 'Espera sua ordem', sino: 'Corre ao alarme', puxando: 'Tocando o alarme', porta: 'Bate na porta', boca: 'Na escada', conversa: 'Falando com o jogador', luta: 'Foi para a luta',
  };
  const ESTRANHA = { todos: 'Estranha qualquer jogador.', proibida: 'Só estranha quem entra em área proibida.', noite: 'Só estranha de noite.', ninguem: 'Não estranha ninguém.' };
  const ATIVOS = new Set(['flagrou', 'corre', 'pergunta', 'sino', 'puxando', 'alcancou', 'porta', 'boca', 'conversa']);

  const clonar = (o) => JSON.parse(JSON.stringify(o));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const cenaDe = (y) => (y >= 35 ? 'cisterna' : 'forte');
  const virar = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const casas = (n) => (Math.round(n) === 1 ? '1 casa' : Math.round(n) + ' casas');
  /** "o Tomé", "a Ana". Sem artigo conhecido, só o nome. */
  const oNome = (q) => (q.artigo ? q.artigo + ' ' : '') + q.nome;
  const juntar = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]);

  function sorteio(semente) {
    let s = semente >>> 0;
    return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // ------------------------------------------------------------------ o mundo
  /** Dois relógios: `t` é o dos NPCs, e a pausa o segura inteiro; `tj` é o da mesa (jogadores, sons, avisos) e nunca para. */
  function criarMundo(semente) {
    const mapa = Forte.criarMapa();
    return {
      mapa, t: 0, tj: 0, cacaAte: 0, rng: sorteio(semente || 7), cfg: clonar(PADRAO), periodo: 'D', desdeHora: 0, nivel: 'calmo', nivelAte: 0, pausado: false, diaDeAmostra: false,
      batalha: null, npcs: [], jogadores: [], fig: [], gente: [], noAr: [], avisos: new Map(), ondas: [], eventos: [], alarme: null, sinoCortado: false, ultimoVisto: null, barulhos: [], prox: 1, meusJeitos: [],
      proibidas: new Set(['comando', 'alojamento', 'guarda']), luz: { D: C.luzDoPeriodo(mapa, 'D'), T: C.luzDoPeriodo(mapa, 'T'), N: C.luzDoPeriodo(mapa, 'N') },
    };
  }
  const evento = (m, e) => { m.eventos.push(e); if (m.eventos.length > 200) m.eventos.splice(0, 100); };
  const contar = (m, txt, tom) => evento(m, { tipo: 'conta', txt, tom: tom || '' });
  const som = (m, qual, x, y, alc, deixado) => evento(m, { tipo: 'som', qual, x, y, alc, deixado });
  const salaEm = (m, x, y) => m.mapa.salas[m.mapa.sala[C.casa(x, y)] - 1] || null;
  const clara = (m, x, y) => m.luz[m.periodo][C.casa(x, y)] === 1;
  const acharNpc = (m, id) => m.npcs.find((a) => a.id === id);
  const acharJog = (m, id) => m.jogadores.find((j) => j.id === id);

  function avisar(m, chave, texto, botoes, op) {
    const antes = m.avisos.get(chave);
    m.avisos.set(chave, { chave, texto, botoes: botoes || [], t: antes ? antes.t : m.tj, ate: op && op.dura ? m.tj + op.dura : Infinity, npc: op && op.npc, ver: op && op.ver, tom: (op && op.tom) || '' });
  }
  const tirarAviso = (m, chave) => m.avisos.delete(chave);
  const decide = (a) => a.botoes.some((b) => b.forte);
  const CARTAO_FICA = 20; // segundos depois que o último guarda desiste
  /**
   * O que aparece no canto. Os guardas dividem UM cartão, uma linha por guarda, que muda no lugar: flagrou, corre, alcançou, prendeu.
   * Quem espera decisão fica em cima. O resto da mesa (porta, escada, hora, luta) tem cartão próprio. Nunca mais de três.
   */
  function avisosNaTela(m, abertos) {
    const todos = [...m.avisos.values()].sort((p, q) => p.t - q.t), linhas = todos.filter((a) => a.npc).sort((p, q) => decide(q) - decide(p) || p.t - q.t), soltos = todos.filter((a) => !a.npc);
    const calmou = !linhas.length && m.tj < m.cacaAte; // o cartão fica mais um pouco e conta como acabou, em vez de piscar a cada ficha
    const cartoes = [...(calmou ? [{ chave: 'caca', linhas, texto: 'Nenhum guarda atrás de ninguém.', tom: '', botoes: [] }] : linhas.length ? [{ chave: 'caca', linhas, tom: linhas.some((a) => a.tom === 'ruim') ? 'ruim' : '', botoes: [] }] : []), ...soltos.sort((p, q) => decide(q) - decide(p) || p.t - q.t)];
    if (cartoes.length <= 3 || abertos) return cartoes;
    return [...cartoes.slice(0, 2), { chave: 'muitos', texto: 'Mais ' + (cartoes.length - 2) + ' avisos esperando.', tom: '', botoes: [{ rot: 'Mostrar', mostrar: true }] }];
  }

  function casaLivrePerto(m, x, y, max) {
    const cx = Math.floor(x), cy = Math.floor(y);
    let melhor = null, md = 99;
    for (let r = 0; r <= (max || 3); r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (!C.dentro(nx, ny) || !m.mapa.chao[ny * L + nx] || m.mapa.solido[ny * L + nx]) continue;
        const d = Math.hypot(nx + 0.5 - x, ny + 0.5 - y);
        if (d < md && cenaDe(ny) === cenaDe(y) && (r === 0 || C.veReto(m.mapa, x, y, nx + 0.5, ny + 0.5))) { md = d; melhor = { x: nx + 0.5, y: ny + 0.5 }; }
      }
      if (melhor) return melhor;
    }
    return null;
  }

  // ------------------------------------------------------------------ fichas e jeitos
  function novaFicha(m, d) {
    const a = {
      id: d.id || 'n' + m.prox++, nome: d.nome, letra: (d.letra || d.nome[0]).toUpperCase(), cor: d.cor || '#7d7a72', jeito: null, conf: null, vivo: false, x: d.x, y: d.y, px: d.x, py: d.y, ang: d.ang ?? Math.PI / 2,
      angAlvo: d.ang ?? Math.PI / 2, cena: cenaDe(d.y), dia: null, estado: 'rotina', desde: 0, susp: {}, gasto: {}, vistoEm: {}, ultimo: {}, refD: {}, ignora: {}, limiar: {}, ouvidos: [], mao: false, parado: false, deitado: false, fora: false,
      cam: null, proxCam: 0, iR: 0, esperaAte: 0, saiEm: 0, linhaKey: '', ariscoAte: 0, alvo: null, foco: null, fala: null, marca: null, problema: null, travas: 0, vaga: null, reacao: null, agindo: false, trocaEm: 0,
      hx: d.x, hy: d.y, causa: null, secreto: d.secreto === true, animal: d.animal === true, artigo: d.artigo || '',
    };
    m.npcs.push(a);
    return a;
  }

  /** Solta um jeito na ficha: preenche tudo, com o palpite de onde ela faz cada coisa. Devolve a frase do que achou. */
  function darVida(m, a, jeito) {
    const meu = m.meusJeitos.find((j) => j.id === jeito);
    const base = JEITOS[meu ? meu.base : jeito];
    a.jeito = meu ? meu.base : jeito;
    a.meuJeito = meu ? meu.nome : null;
    a.conf = clonar(meu ? meu.conf : base.conf);
    if (a.jeito === 'guarda' && !meu) a.conf.estranha = m.cfg.estranhaNova;
    if (a.cor === '#7d7a72') a.cor = base.cor;
    a.vivo = true;
    a.hx = a.x; a.hy = a.y;
    a.dia = { umaSo: false };
    const faltou = [], achou = [];
    const faz = meu ? meu.dia : base.dia;
    PERIODOS.forEach((p, i) => {
      const r = palpite(m, a, faz[i]);
      a.dia[p] = { faz: faz[i], onde: r.onde };
      const frase = fraseDoPalpite(m, faz[i], r);
      if (frase && !achou.includes(frase)) (r.achou ? achou : faltou).push(frase);
    });
    limpar(m, a);
    a.saiEm = 0;
    return [(achou.join(', ') + (achou.length ? '.' : '')).replace(/^./, (c) => c.toUpperCase()), ...faltou, a.jeito === 'guarda' ? ESTRANHA[a.conf.estranha] : ''].filter(Boolean).join(' ');
  }
  function fraseDoPalpite(m, faz, r) {
    if (!r.achou) return { dorme: 'Não achei onde dorme: fica aqui mesmo.', trabalha: 'Não achei bancada: fica aqui mesmo.', atende: 'Não achei balcão livre: atende daqui.', conversa: '' }[faz] || '';
    const onde = r.onde.t === 'movel' ? m.mapa.movelPorId.get(r.onde.id).nome : '';
    if (faz === 'ronda') return 'faz ronda em ' + r.onde.pts.length + ' pontos';
    if (faz === 'vaga') return r.onde.t === 'sala' ? 'passeia: ' + m.mapa.salas.find((s) => s.id === r.onde.id).nome.toLowerCase() : 'passeia por perto';
    return { trabalha: 'trabalha: ', atende: 'atende: ', conversa: 'conversa: ', dorme: 'dorme: ', fica: '' }[faz] + onde;
  }

  function usoDoMovel(m, id, periodo, fora) {
    let n = 0;
    for (const b of m.npcs) if (b !== fora && b.dia && b.vivo) { const l = b.dia.umaSo ? b.dia.D : b.dia[periodo]; if (l.onde.t === 'movel' && l.onde.id === id) n++; }
    return n;
  }

  /** Procura em volta, só por caminho livre. Nunca escolhe sala secreta nem atrás de porta trancada. */
  function palpite(m, a, faz) {
    const aqui = { t: 'ponto', x: a.x, y: a.y, olha: a.ang };
    const serve = { trabalha: (o) => o.trabalho, atende: (o) => o.atende, conversa: (o) => o.senta, dorme: (o) => o.deita }[faz];
    if (faz === 'ronda') { const pts = rondaPalpite(m, a); return pts.length > 1 ? { achou: true, onde: { t: 'ronda', pts } } : { achou: false, onde: aqui }; }
    if (faz === 'fica') return { achou: true, onde: aqui };
    if (faz === 'vaga') { const s = salaEm(m, a.x, a.y); return { achou: true, onde: a.jeito === 'bicho' || !s ? { t: 'perto', x: a.x, y: a.y, raio: 6 } : { t: 'sala', id: s.id } }; }
    const periodo = faz === 'dorme' ? 'N' : 'D';
    const cands = [];
    const base = faz === 'conversa' && a.dia && a.dia.D && a.dia.D.onde.t === 'movel' ? posDoMovel(m, a.dia.D.onde.id, 0) : a;
    for (const o of m.mapa.moveis) {
      if (!serve(o) || !o.pos.length) continue;
      const p = o.pos[0], s = salaEm(m, p[0], p[1]);
      if (cenaDe(p[1]) !== a.cena || (s && s.secreta && !a.secreto)) continue;
      const reto = Math.hypot(p[0] - base.x, p[1] - base.y);
      if (reto > m.cfg.palpite) continue;
      const uso = usoDoMovel(m, o.id, periodo, a);
      if (uso >= (faz === 'conversa' ? o.pos.length : 1)) continue;
      cands.push({ o, reto });
    }
    cands.sort((p, q) => p.reto - q.reto);
    for (const c of cands.slice(0, 8)) {
      const p = c.o.pos[0], cam = C.caminho(m.mapa, a.x, a.y, p[0], p[1], { abre: true });
      if (cam && C.comprimento(a.x, a.y, cam) <= m.cfg.palpite * 1.5) return { achou: true, onde: { t: 'movel', id: c.o.id } };
    }
    return { achou: false, onde: aqui };
  }
  const posDoMovel = (m, id, k) => { const p = m.mapa.movelPorId.get(id).pos; const q = p[Math.min(k || 0, p.length - 1)]; return { x: q[0], y: q[1], ang: q[2] }; };

  function rondaPalpite(m, a) {
    const s = salaEm(m, a.x, a.y);
    const livres = [];
    for (let y = Math.max(0, Math.floor(a.y) - 9); y <= a.y + 9; y++) for (let x = Math.max(0, Math.floor(a.x) - 9); x <= a.x + 9; x++) {
      if (!C.dentro(x, y) || !m.mapa.chao[y * L + x] || m.mapa.solido[y * L + x] || salaEm(m, x, y) !== s) continue;
      let folga = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!C.dentro(x + dx, y + dy) || m.mapa.solido[(y + dy) * L + x + dx]) folga = false;
      if (folga && C.caminho(m.mapa, a.x, a.y, x + 0.5, y + 0.5, { abre: true })) livres.push({ x: x + 0.5, y: y + 0.5 });
    }
    const pts = [{ x: a.x, y: a.y }];
    while (pts.length < 5 && livres.length) {
      let melhor = null, md = 0;
      for (const c of livres) { const d = Math.min(...pts.map((p) => dist(p, c))); if (d > md) { md = d; melhor = c; } }
      if (!melhor || md < 2.5) break;
      pts.push(melhor);
    }
    const cx = pts.reduce((n, p) => n + p.x, 0) / pts.length, cy = pts.reduce((n, p) => n + p.y, 0) / pts.length;
    return pts.sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx)).map((p) => ({ x: p.x, y: p.y, esp: 1.2 }));
  }

  function limpar(m, a) {
    Object.assign(a, { estado: 'rotina', desde: m.t, susp: {}, gasto: {}, vistoEm: {}, ultimo: {}, limiar: {}, alvo: null, foco: null, marca: null, causa: null, cam: null, ouvidos: [], reacao: null, linhaKey: '', deitado: false, problema: null, vaga: null, ouviuClaro: false, porta: null, lista: null, chamado: false });
    for (const k of ['', 'porta', 'boca', 'viu']) tirarAviso(m, k + a.id);
    largar(m, a);
  }
  /** Quem este guarda prendeu fica livre. */
  function largar(m, a) { for (const j of m.jogadores) if (j.segurado === a.id) { j.segurado = null; tirarAviso(m, 'segura' + j.id); } }

  const linhaDe = (a, p) => (a.dia.umaSo ? a.dia.D : a.dia[p]);
  function linhaAgora(m, a) {
    if (m.nivel === 'cacada' && a.jeito !== 'guarda') return a.dia.N;
    return linhaDe(a, m.periodo);
  }
  function ondeTxt(m, onde) {
    if (onde.t === 'ronda') return onde.pts.length + ' pontos';
    if (onde.t === 'movel') return m.mapa.movelPorId.get(onde.id).nome;
    if (onde.t === 'sala') return m.mapa.salas.find((s) => s.id === onde.id).nome.toLowerCase();
    if (onde.t === 'perto') return 'até ' + onde.raio + ' casas daqui';
    const s = salaEm(m, onde.x, onde.y);
    return s ? s.nome.toLowerCase() : 'um ponto';
  }
  function agoraTxt(m, a) {
    if (!a.vivo) return 'Sem rotina';
    if (a.mao) return 'Na sua mão';
    if (a.fora) return 'No caminho da outra cena';
    if (m.pausado) return 'Pausado';
    if (a.parado) return 'Parado por você';
    const presa = m.jogadores.find((j) => j.segurado === a.id); if (presa) return 'Com ' + oNome(presa) + ' presa';
    if (naLutaCom(m, a) && m.cfg.naLuta === 'param') return 'Parado pela luta';
    if (a.problema) return a.problema;
    if (a.reacao) return a.reacao.foge ? 'Fugindo do barulho' : 'Virou o rosto';
    if (a.estado !== 'rotina') return ESTADOS[a.estado];
    const l = linhaAgora(m, a);
    return a.agindo || l.faz === 'ronda' || l.faz === 'vaga' ? FAZENDO[l.faz] : 'Indo: ' + FAZ[l.faz].toLowerCase();
  }

  // ------------------------------------------------------------------ andar
  function empurrao(m, a) {
    let ex = 0, ey = 0;
    const lado = (b, r, f) => {
      const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
      if (d >= r || d < 1e-4) return;
      const k = ((r - d) / r) * f;
      ex += (dx / d) * k - (dy / d) * k * 0.6; ey += (dy / d) * k + (dx / d) * k * 0.6;
    };
    for (const b of m.npcs) if (b !== a && !b.fora && b.cena === a.cena && !b.deitado && Math.abs(b.x - a.x) < 0.85 && C.veReto(m.mapa, a.x, a.y, b.x, b.y)) lado(b, 0.85, 1.1); // por trás da parede ninguém empurra
    return [ex, ey];
  }
  const barraCorpo = (m, x, y) => { const c = C.casa(x, y); return !C.dentro(x, y) || !m.mapa.chao[c] || m.mapa.solido[c] === 1; };

  /** Um passo em direção ao alvo. Nunca atravessa parede: todo deslocamento é conferido contra as bordas. */
  function andar(m, a, tx, ty, vel, dt, quem) {
    const mapa = m.mapa;
    if (Math.hypot(tx - a.x, ty - a.y) < 0.05) { a.cam = null; a.travas = 0; return 'chegou'; }
    if (m.t < (a.travaAte || 0)) return 'andando';
    const mudou = a.cam && Math.hypot(a.cam.tx - tx, a.cam.ty - ty) > 0.25;
    if (!a.cam || a.cam.versao !== mapa.versao || (mudou && m.t >= a.proxCam)) {
      if (a.semCamAte > m.t) return 'semcaminho';
      const pts = C.caminho(mapa, a.x, a.y, tx, ty, quem);
      a.proxCam = m.t + 0.25;
      if (!pts) { a.cam = null; a.semCamAte = m.t + 1; return 'semcaminho'; }
      a.cam = { tx, ty, pts, i: 0, versao: mapa.versao, d: 1e9, em: m.t };
    }
    const cam = a.cam;
    const [ex, ey] = empurrao(m, a);
    const nx0 = a.x + ex * dt, ny0 = a.y + ey * dt;
    if ((ex || ey) && !mapa.solido[C.casa(nx0, ny0)] && C.corpoPassa(mapa, a.x, a.y, nx0 + Math.sign(ex) * 0.15, ny0 + Math.sign(ey) * 0.15, 0.1)) { a.x = nx0; a.y = ny0; }
    let resta = vel * dt;
    while (resta > 1e-6 && cam.i < cam.pts.length) {
      const p = cam.pts[cam.i], ult = cam.i === cam.pts.length - 1;
      const dx = p[0] - a.x, dy = p[1] - a.y, d = Math.hypot(dx, dy);
      if (d < 0.03) { if (ult) { a.x = p[0]; a.y = p[1]; } cam.i++; cam.d = 1e9; continue; }
      a.angAlvo = Math.atan2(dy, dx);
      const passo = Math.min(resta, d), olho = Math.min(d, passo + 0.3);
      const livre = C.raio(mapa, a.x, a.y, a.x + (dx / d) * olho, a.y + (dy / d) * olho, true, ult);
      if (livre < 1) {
        const b = C.raio.borda;
        if (b >= PORTA) {
          const r = abrirPorta(m, a, mapa.portas[b - PORTA], quem);
          if (r) return r;
        }
        a.cam = null; a.travas++;
        if (a.travas > 3) { a.travas = 0; a.semCamAte = m.t + 1; return 'semcaminho'; }
        return 'andando';
      }
      a.x += (dx / d) * passo; a.y += (dy / d) * passo;
      resta -= passo;
    }
    if (cam.i >= cam.pts.length) { a.cam = null; a.travas = 0; return Math.hypot(tx - a.x, ty - a.y) < 0.3 ? 'chegou' : 'andando'; }
    return 'andando';
  }
  function abrirPorta(m, a, p, quem) {
    if (p.trancada && !quem.chave) { if (quem.arromba) { a.porta = p.i; return 'trancada'; } return null; }
    if (p.secreta && !quem.segredo) return null;
    p.aberta = true; p.abriuNpc = m.t;
    a.travaAte = m.t + 0.2;
    som(m, 'porta', a.x, a.y, 8);
    return 'andando';
  }
  function cuidarDasPortas(m) {
    for (const p of m.mapa.portas) {
      if (!p.aberta || !p.abriuNpc || m.t - p.abriuNpc < 0.7) continue;
      const x = p.dir === 'v' ? p.x : p.x + 0.5, y = p.dir === 'v' ? p.y + 0.5 : p.y;
      let perto = false;
      for (const a of m.npcs) if (!a.fora && Math.hypot(a.x - x, a.y - y) < 1.05) { perto = true; break; }
      if (!perto) for (const j of m.jogadores) if (Math.hypot(j.x - x, j.y - y) < 1.05) { perto = true; break; }
      if (!perto) for (const f of m.fig) if (Math.abs(f.x - x) < 0.9 && Math.abs(f.y - y) < 0.9) { perto = true; break; }
      if (!perto) { p.aberta = false; p.abriuNpc = 0; som(m, 'porta', x, y, 5); }
    }
  }
  const pernas = (a, mais) => ({ abre: true, chave: a.conf.chave, segredo: false, ...mais });

  // ------------------------------------------------------------------ o dia dele
  function lugarLivre(m, a, id) {
    const o = m.mapa.movelPorId.get(id);
    if (a.vaga && a.vaga.id === id) return a.vaga.k;
    for (let k = 0; k < o.pos.length; k++) if (!m.npcs.some((b) => b !== a && b.vaga && b.vaga.id === id && b.vaga.k === k)) { a.vaga = { id, k }; return k; }
    return -1;
  }
  const ritmo = (a) => ({ quieto: 1.8, normal: 1, agitado: 0.5 })[a.conf.miuda] || 1;

  function pontoDoPasseio(m, a, onde) {
    for (let i = 0; i < 24; i++) {
      let x, y;
      if (onde.t === 'sala') { const r = m.mapa.salas.find((s) => s.id === onde.id).r; x = Math.floor(r[0] + m.rng() * (r[2] - r[0])); y = Math.floor(r[1] + m.rng() * (r[3] - r[1])); } else {
        const raioP = onde.raio || 6; x = Math.floor(onde.x + (m.rng() * 2 - 1) * raioP); y = Math.floor(onde.y + (m.rng() * 2 - 1) * raioP);
      }
      if (!C.dentro(x, y) || !m.mapa.chao[y * L + x] || m.mapa.solido[y * L + x]) continue;
      const s = salaEm(m, x, y);
      if (onde.t === 'sala' ? !s || s.id !== onde.id : s && s.secreta) continue;
      if (onde.t === 'sala' && Math.hypot(x - a.x, y - a.y) > 12) continue;
      if (m.mapa.portas.some((p) => Math.hypot((p.dir === 'v' ? p.x : p.x + 0.5) - x - 0.5, (p.dir === 'v' ? p.y + 0.5 : p.y) - y - 0.5) < 1.2)) continue; // passear não é parar na porta
      return { x: x + 0.5, y: y + 0.5 };
    }
    return null;
  }

  function fazerDia(m, a, dt) {
    const linha = linhaAgora(m, a), onde = linha.onde;
    const chave = m.periodo + (m.nivel === 'cacada' ? '!' : '') + linha.faz + JSON.stringify(onde.id || onde.t);
    if (a.linhaKey !== chave) {
      const primeira = a.linhaKey === '';
      a.linhaKey = chave; a.agindo = false; a.vaga = null; a.alvoPasseio = null; a.cam = null; a.mesaTroca = null; a.semCamAte = 0;
      a.saiEm = primeira ? m.t : m.t + m.rng() * m.cfg.atraso;
      if (linha.faz === 'ronda') a.iR = maisPerto(a, onde.pts);
    }
    if (m.t < a.saiEm) return;
    if (a.deitado && linha.faz !== 'dorme') { a.deitado = false; }
    let alvo = null, vel = a.conf.vel;
    if (linha.faz === 'ronda' && onde.t === 'ronda') {
      if (m.t < a.esperaAte) { olharEmVolta(m, a); return; }
      const p = onde.pts[a.iR % onde.pts.length];
      const r = irPara(m, a, p.x, p.y, vel, dt);
      if (r === 'chegou' || r === 'semcaminho') {
        a.problema = r === 'semcaminho' ? 'Não acha caminho até o ponto ' + ((a.iR % onde.pts.length) + 1) : null;
        if (r === 'chegou') { a.esperaAte = m.t + (p.esp ?? 1.2); a.angBase = p.olha ?? a.ang; a.agindo = true; if (p.diz) falar(m, a, p.diz); }
        a.iR = (a.iR + 1) % onde.pts.length;
        if (r === 'semcaminho') a.esperaAte = m.t + 1;
      }
      return;
    }
    if (linha.faz === 'vaga') {
      if (m.t < a.esperaAte) { if (a.jeito === 'bicho' ? false : m.rng() < dt * 0.2) a.angAlvo = m.rng() * TAU; return; }
      if (!a.alvoPasseio) a.alvoPasseio = pontoDoPasseio(m, a, onde.t === 'ponto' ? { t: 'perto', x: onde.x, y: onde.y, raio: 4 } : onde);
      if (!a.alvoPasseio) { a.esperaAte = m.t + 2; return; }
      const r = irPara(m, a, a.alvoPasseio.x, a.alvoPasseio.y, vel, dt);
      if (r !== 'andando') { a.alvoPasseio = null; a.agindo = true; a.esperaAte = m.t + (5 + m.rng() * 15) * ritmo(a) * (r === 'semcaminho' ? 0.1 : 1); }
      return;
    }
    // fica, trabalha, atende, conversa, dorme
    let id = onde.t === 'movel' ? (linha.faz === 'trabalha' && a.mesaTroca) || onde.id : null;
    if (id) {
      const k = lugarLivre(m, a, id);
      if (k < 0) { const o = m.mapa.movelPorId.get(id); const c = casaLivrePerto(m, o.x + 0.5, o.y + o.h + 0.5, 4) || a; alvo = { x: c.x, y: c.y, ang: -Math.PI / 2 }; a.semVaga = o.nome; } else { alvo = posDoMovel(m, id, k); a.semVaga = null; }
    } else alvo = { x: onde.x, y: onde.y, ang: onde.olha };
    if (a.agindo) {
      a.angBase = alvo.ang ?? a.angBase;
      if (linha.faz === 'trabalha' && m.t > a.trocaEm) trocarDeBancada(m, a, onde.id);
      else if (linha.faz === 'conversa') conversar(m, a);
      else if (linha.faz === 'fica') olharEmVolta(m, a);
      if (Math.hypot(alvo.x - a.x, alvo.y - a.y) < 0.3) return;
      a.agindo = false;
    }
    const r = irPara(m, a, alvo.x, alvo.y, vel, dt);
    if (r === 'chegou') {
      a.agindo = true; a.problema = null; a.angAlvo = alvo.ang ?? a.angAlvo; a.angBase = a.angAlvo; a.desdeAcao = m.t;
      a.trocaEm = m.t + (30 + m.rng() * 60) * ritmo(a);
      a.deitado = linha.faz === 'dorme';
      // quem chega puxa o assunto; quem já estava espera para responder
      if (linha.faz === 'conversa') { a.proxFala = m.t + 0.8; for (const b of m.npcs) if (b !== a && b.agindo && b.vivo && dist(a, b) < 3.2 && linhaAgora(m, b).faz === 'conversa') b.proxFala = Math.max(b.proxFala || 0, m.t + 5); }
    } else if (r === 'semcaminho') a.problema = 'Não acha caminho até ' + (id ? m.mapa.movelPorId.get(id).nome : 'o lugar dele');
    else a.problema = null;
  }
  const maisPerto = (a, pts) => { let k = 0, md = 1e9; pts.forEach((p, i) => { const d = dist(a, p); if (d < md) { md = d; k = i; } }); return k; };
  function olharEmVolta(m, a) { const b = a.angBase ?? a.ang; a.angAlvo = b + Math.sin(m.t * 0.9 + a.hx) * 0.55; }
  function trocarDeBancada(m, a, idBase) {
    const p = posDoMovel(m, idBase, 0), s = salaEm(m, p.x, p.y);
    const outras = m.mapa.moveis.filter((o) => o.trabalho && o.pos.length && salaEm(m, o.pos[0][0], o.pos[0][1]) === s && !m.npcs.some((b) => b !== a && b.vaga && b.vaga.id === o.id));
    a.trocaEm = m.t + (30 + m.rng() * 60) * ritmo(a);
    if (outras.length < 2) return;
    a.mesaTroca = outras[Math.floor(m.rng() * outras.length)].id; a.vaga = null; a.agindo = false;
  }
  function conversar(m, a) {
    if (m.t < (a.proxFala || 0)) return;
    a.proxFala = m.t + (4 + m.rng() * 7) * ritmo(a);
    // a conversa é com quem também parou para conversar. Só depois de 20 s sozinho ele puxa assunto com quem passa
    let viz = null, md = 3.2;
    const conversa = (b) => b.agindo && b.vivo && linhaAgora(m, b).faz === 'conversa', cansou = m.t - (a.desdeAcao || 0) > 20;
    for (const b of m.npcs) if (b !== a && b.cena === a.cena && !b.fora && !b.deitado && (cansou || conversa(b))) { const d = dist(a, b); if (d < md && C.veReto(m.mapa, a.x, a.y, b.x, b.y)) { md = d; viz = b; } }
    if (!viz) { a.proxFala = Math.min(a.proxFala, m.t + 1); return; }
    a.angAlvo = Math.atan2(viz.y - a.y, viz.x - a.x);
    if (m.npcs.some((b) => b.fala && b.fala.ate > m.t && dist(a, b) < 6)) return;
    const frases = (a.conf.dizer || '').split('/').map((f) => f.trim()).filter(Boolean);
    const txt = frases.length ? frases[(a.iFrase = (a.iFrase ?? -1) + 1) % frases.length] : '...';
    falar(m, a, txt, frases.length ? 1.4 + txt.length * 0.07 : 2.4);
    // quem ouviu responde logo em seguida; de vez em quando a conversa respira
    if (conversa(viz)) { viz.proxFala = a.fala.ate + (m.rng() < 0.25 ? 5 : 0.6); a.proxFala = viz.proxFala + 3 + m.rng() * 3; }
  }
  const falar = (m, a, txt, dura) => { a.fala = { txt, ate: m.t + (dura || 2.4) }; };

  /** Anda até o ponto, trocando de cena pela escada quando o lugar fica na outra. */
  function irPara(m, a, x, y, vel, dt, mais) {
    if (cenaDe(y) !== a.cena) {
      const p = m.mapa.passagens.find((q) => q.de === a.cena);
      const r = andar(m, a, p.x, p.y, vel, dt, pernas(a, mais));
      if (r === 'chegou') { a.fora = true; a.voltaEm = m.t + 6; a.sai = p; }
      return r === 'semcaminho' ? r : 'andando';
    }
    return andar(m, a, x, y, vel, dt, pernas(a, mais));
  }

  // ------------------------------------------------------------------ olhos
  const PERSEGUE = new Set(['flagrou', 'corre', 'porta']);
  /** A verdade, só para o mestre. A tela do jogador NÃO pergunta aqui: pergunta em `fugindo`. */
  const perseguido = (m, j) => m.npcs.some((a) => a.alvo === j.id && PERSEGUE.has(a.estado));
  const andouEm = (m, j, seg) => j.passos.reduce((n, p) => n + (m.tj - p.t <= seg ? p.d : 0), 0);
  /** Conta o caminho, não só a chegada: o que já andou mais o que o arrasto ainda vai andar. */
  const passosEm = (m, j, seg) => andouEm(m, j, seg) + (j.mov ? Math.min(9, j.mov.falta) : 0);

  /** O jogador enxerga este ponto? No escuro, só de perto. */
  function jogadorVe(m, j, x, y, acesa) {
    if (cenaDe(y) !== j.cena) return false;
    const d = Math.hypot(x - j.x, y - j.y);
    if (d > 14 || (d > 5 && !acesa && !clara(m, x, y))) return false;
    return C.veReto(m.mapa, j.x, j.y, x, y);
  }
  const lanterna = (m, a) => a.jeito === 'guarda' && m.periodo === 'N' && !a.deitado && !a.semLuz;
  /** Este NPC está na tela desta ficha agora? Sala secreta nunca sai, nem por fresta. */
  function naTelaDe(m, j, a) {
    if (a.fora || a.cena !== j.cena) return false;
    const s = salaEm(m, a.x, a.y);
    if (s && s.secreta && salaEm(m, j.x, j.y) !== s) return false;
    return jogadorVe(m, j, a.x, a.y, lanterna(m, a));
  }
  /**
   * O jogador sabe que corre perigo enquanto VÊ quem o persegue, e por um tempo fixo depois. O tempo não muda se o guarda desistiu,
   * procura ou continua vindo: a tela não pode contar o que ele faz longe dos olhos.
   */
  function sentirPerigo(m) { for (const j of m.jogadores) if (m.npcs.some((a) => a.alvo === j.id && PERSEGUE.has(a.estado) && !a.parado && !a.mao && naTelaDe(m, j, a))) j.perigoAte = m.tj + m.cfg.perigo.seg; }
  const fugindo = (m, j) => m.tj < (j.perigoAte || 0);

  function enxerga(m, a, j) {
    if (a.cena !== j.cena || a.deitado || a.fora || j.escondido || j.invisivel || j.deixado) return null;
    const d = dist(a, j);
    if (d > a.conf.alcance) return null;
    if (d > 1.1 && Math.abs(virar(a.ang, Math.atan2(j.y - a.y, j.x - a.x))) > (a.conf.abertura * Math.PI) / 360) return null;
    if (!C.veReto(m.mapa, a.x, a.y, j.x, j.y)) return null;
    return d;
  }
  /** Um guarda basta: quem já está com a ficha (alcançou, conversa ou prendeu) dispensa os outros. */
  const comQuem = (m, a, j) => m.npcs.find((b) => b !== a && (j.segurado === b.id || (b.alvo === j.id && (b.estado === 'alcancou' || b.estado === 'conversa'))));
  function deveEstranhar(m, a, j) {
    if ((a.ignora[j.id] || 0) > m.t || comQuem(m, a, j)) return false;
    const e = a.conf.estranha;
    if (e === 'ninguem') return false;
    if (e === 'noite') return m.periodo === 'N';
    if (e === 'proibida') { const s = salaEm(m, j.x, j.y); return !!s && m.proibidas.has(s.id); }
    return true;
  }
  /** O que esconde o jogador, multiplicado. Fica entre 0,1 e 2; a Atenção e o alarme entram por último. */
  function multiplicador(m, a, j) {
    const s = m.cfg.susp, d3 = passosEm(m, j, 3);
    let k = 1;
    if (d3 <= s.devagarAte + 0.2) k *= s.devagar; // até 4 casas em 3 segundos é devagar
    let aceso = clara(m, j.x, j.y) || j.lanterna;
    if (!aceso) for (const b of m.npcs) if (lanterna(m, b) && dist(b, j) < 3) { aceso = true; break; }
    if (!aceso) k *= s.escuro;
    if (d3 <= 8) { let n = 0; for (const f of m.fig) if (Math.abs(f.x - j.x) < 1.6 && Math.abs(f.y - j.y) < 1.6) n++; if (n >= 3) { k *= s.gente; j.naGente = m.t; } }
    k = Math.max(0.1, Math.min(2, k));
    // quem já procurou alguém e a cena em alerta não somam: vale o maior dos dois
    return k * m.cfg.atencao[a.conf.atencao] * Math.max(a.ariscoAte > m.t ? s.arisco : 1, m.nivel === 'atento' ? 1.5 : m.nivel === 'cacada' ? 2 : 1);
  }
  function ganho(m, a, d, andou, dt) {
    const s = m.cfg.susp, perto = d <= a.conf.alcance / 2;
    return andou > 0 ? andou * (perto ? s.passoPerto : s.passoLonge) : (dt * 100) / (perto ? s.perto : s.longe);
  }

  function perceber(m, a, dt) {
    const s = m.cfg.susp;
    let maior = null, mv = 0;
    for (const j of m.jogadores) {
      const d = enxerga(m, a, j), id = j.id;
      let v = a.susp[id] || 0;
      if (d !== null && deveEstranhar(m, a, j)) {
        if (a.refD[id] === undefined || d < a.refD[id] - 1 || j.andou > 0) { a.gasto[id] = 0; a.refD[id] = d; }
        let g = 0;
        // parado longe, o relógio trava em 4 s; de cara com o guarda, não trava
        if (j.andou > 0) g = ganho(m, a, d, j.andou, dt);
        else if (d <= s.colado || (a.gasto[id] || 0) < s.tetoParado) { g = ganho(m, a, d, 0, dt); a.gasto[id] = (a.gasto[id] || 0) + dt; }
        const viu = jogadorVe(m, j, a.x, a.y, lanterna(m, a));
        v = Math.min(!m.cfg.soFlagraQuemVe || viu || j.boneco ? 100 : 99, v + g * multiplicador(m, a, j));
        a.vistoEm[id] = m.t; a.ultimo[id] = { x: j.x, y: j.y, d };
        a.vendo = a.vendo || {}; a.vendo[id] = d;
      } else {
        if (a.vendo) delete a.vendo[id];
        if (m.t - (a.vistoEm[id] ?? -99) > s.espera) { v = Math.max(0, v - s.cai * dt); a.refD[id] = undefined; }
      }
      a.susp[id] = v;
      if (v < 12) a.limiar[id] = s.estranha;
      if (v > mv) { mv = v; maior = j; }
    }
    a.maior = maior; a.mv = mv;
  }

  // ------------------------------------------------------------------ o guarda
  function ir(m, a, estado) { a.estado = estado; a.desde = m.t; a.cam = null; a.semCamAte = 0; a.agindo = false; a.deitado = false; a.vaga = null; }
  const marcar = (m, a, s, causa) => { a.marca = { s, causa: causa || a.causa, desde: m.t }; a.causa = a.marca.causa; };

  function estranhar(m, a, foco, causa, claro) {
    if (a.estado !== 'estranhou') { ir(m, a, 'estranhou'); som(m, 'hm', a.x, a.y, 6); }
    a.foco = { x: foco.x, y: foco.y }; a.ouviuClaro = claro === true;
    a.angAlvo = Math.atan2(foco.y - a.y, foco.x - a.x);
    marcar(m, a, '?', causa);
  }
  function flagrar(m, a, j) {
    const antes = a.estado;
    ir(m, a, 'flagrou'); a.alvo = j.id; a.foco = { x: j.x, y: j.y }; a.susp[j.id] = 100;
    a.angAlvo = Math.atan2(j.y - a.y, j.x - a.x);
    marcar(m, a, '!', { jogador: j.id });
    m.ultimoVisto = { x: j.x, y: j.y, cena: j.cena };
    const d3 = passosEm(m, j, 3), d = dist(a, j);
    const porque = [d < 1 ? 'cara a cara' : 'a ' + casas(d), clara(m, j.x, j.y) || j.lanterna ? 'no claro' : 'no escuro', d3 > 8 ? 'correndo' : d3 > 3 ? 'andando' : d3 > 0.2 ? 'devagar' : 'sem se mexer'];
    // "Te viram" aparece só para quem enxerga o guarda. Dois flagras no mesmo segundo são uma vez só na tela, e contam uma vez
    const ve = naTelaDe(m, j, a), nova = ve && !(j.porque && m.t - j.porque.em < 1);
    if (ve) j.porque = { txt: m.cfg.dizComo ? 'Te viram: ' + porque.join(', ') + '.' : 'Te viram.', ate: m.tj + 7, em: m.t, n: nova ? (j.vezesVista = (j.vezesVista || 0) + 1) : j.porque.n };
    if (antes !== 'procura' || !a.jaGritou) { falar(m, a, 'Ei! Parado aí!', 2); som(m, 'grito', a.x, a.y, alcanceDe(m, 'grito')); barulho(m, { tipo: 'grito', x: a.x, y: a.y, quem: a.id, alvo: { x: j.x, y: j.y }, causa: { jogador: j.id } }); }
    a.jaGritou = true;
    if (m.nivel === 'calmo') mudarNivel(m, 'atento');
    evento(m, { tipo: 'flagrou', jogador: j.id, npc: a.id, visto: nova && m.cfg.furtividade });
    contar(m, a.nome + ' flagrou ' + j.nome + ' ' + porque.join(', ') + '.', 'ruim');
    avisoDoGuarda(m, a);
  }
  /** Viu, e é só isso: encara um instante, avisa o mestre e segue a vida. Vale com a Furtividade desligada ou em quem "só avisa". */
  function soAvisar(m, a, j) {
    ir(m, a, 'estranhou'); a.ouviuClaro = false; a.susp[j.id] = 0; a.ignora[j.id] = m.t + 30; a.foco = { x: j.x, y: j.y };
    a.angAlvo = Math.atan2(j.y - a.y, j.x - a.x);
    marcar(m, a, '!', { jogador: j.id });
    contar(m, a.nome + ' viu ' + j.nome + ' e só olhou.');
    avisar(m, 'viu' + a.id, a.nome + ' viu ' + j.nome + '.', [{ rot: 'Ver', ver: true }, { rot: 'Mandar atrás', faz: () => { tirarAviso(m, 'viu' + a.id); a.mandado = true; a.alvo = j.id; a.foco = { x: j.x, y: j.y }; ir(m, a, 'corre'); a.semVerDesde = m.t; marcar(m, a, '!', { jogador: j.id }); avisoDoGuarda(m, a); } }], { dura: 10, npc: a.id });
  }
  /** Desligar a Furtividade no meio de uma perseguição encerra a perseguição. */
  function definirFurtividade(m, sim) {
    m.cfg.furtividade = sim;
    if (sim) return;
    let n = 0;
    for (const a of m.npcs) if (a.vivo && a.jeito === 'guarda' && !a.mao && a.estado !== 'conversa' && (ATIVOS.has(a.estado) || a.estado === 'procura')) { for (const k of ['porta', 'boca']) tirarAviso(m, k + a.id); limpar(m, a); a.estado = 'volta'; a.desde = m.t; n++; }
    for (const j of m.jogadores) j.porque = null;
    contar(m, 'Furtividade desligada: guarda só olha e avisa você.' + (n ? ' Quem corria voltou ao posto.' : ''));
  }
  function irVer(m, a, p, causa) { ir(m, a, 'vaiver'); a.foco = { x: p.x, y: p.y }; a.olhou = 0; marcar(m, a, '?', causa); avisoDoGuarda(m, a); }
  function procurar(m, a) {
    const u = (a.alvo && a.ultimo[a.alvo]) || a.foco || a;
    ir(m, a, 'procura');
    const pts = [{ x: u.x, y: u.y }], R = m.cfg.guarda.raioProcura;
    const perto = m.mapa.portas.filter((p) => !p.secreta).map((p) => ({ p, d: Math.hypot(p.x - u.x, p.y - u.y) })).filter((q) => q.d < R && cenaDe(q.p.y) === a.cena).sort((q, r) => q.d - r.d);
    if (perto.length) { const p = perto[0].p, la = p.dir === 'v' ? [{ x: p.x - 0.5, y: p.y + 0.5 }, { x: p.x + 0.5, y: p.y + 0.5 }] : [{ x: p.x + 0.5, y: p.y - 0.5 }, { x: p.x + 0.5, y: p.y + 0.5 }]; pts.push(dist(la[0], a) > dist(la[1], a) ? la[0] : la[1]); }
    let abertos = 0;
    // abre 0, 1 ou 2 esconderijos, conforme a Atenção, sorteados entre os que estão por perto
    const quantos = { distraido: 0, normal: 1, esperto: 2 }[a.conf.atencao];
    const esc = m.mapa.moveis.filter((o) => o.esconde).map((o) => ({ o, d: Math.hypot(o.x + o.w / 2 - u.x, o.y + o.h / 2 - u.y) })).filter((q) => q.d < R && cenaDe(q.o.y) === a.cena).map((q) => ({ ...q, s: m.rng() })).sort((q, r) => q.s - r.s);
    if (a.viuEntrar) { const o = m.mapa.movelPorId.get(a.viuEntrar); const c = casaLivrePerto(m, o.x + o.w / 2, o.y + o.h / 2, 3); if (c) pts.splice(0, 1, { ...c, abre: o.id }); abertos++; a.viuEntrar = null; }
    for (const q of esc) { if (abertos >= quantos || pts.length > m.cfg.guarda.pontosProcura) break; if (pts.some((p) => p.abre === q.o.id)) continue; const c = casaLivrePerto(m, q.o.x + q.o.w / 2, q.o.y + q.o.h / 2, 3); if (c && C.caminho(m.mapa, a.x, a.y, c.x, c.y, pernas(a))) { pts.push({ ...c, abre: q.o.id }); abertos++; } }
    a.lista = pts; a.iL = 0; a.olhou = 0;
    marcar(m, a, '?'); avisoDoGuarda(m, a);
  }
  function voltar(m, a) { largar(m, a); ir(m, a, 'volta'); a.contaVolta = true; a.marca = null; a.alvo = null; a.linhaKey = ''; a.ariscoAte = m.t + m.cfg.guarda.arisco; a.jaGritou = false; a.chamado = false; a.mandado = false; a.porta = null; tirarAviso(m, a.id); }
  const posto = (m, a) => { const o = linhaAgora(m, a).onde; if (o.t === 'ronda') return o.pts[maisPerto(a, o.pts)]; if (o.t === 'movel') return posDoMovel(m, o.id, 0); return o.x ? o : { x: a.hx, y: a.hy }; };

  function olharQuatroLados(m, a, seg) {
    if (!a.olhou) { a.olhou = m.t; a.ladoBase = a.ang; }
    const k = Math.floor((m.t - a.olhou) / seg);
    a.angAlvo = a.ladoBase + [0, -Math.PI / 2, Math.PI / 2, Math.PI][Math.min(3, k)];
    return k >= 4;
  }

  function guarda(m, a, dt) {
    const g = m.cfg.guarda, s = m.cfg.susp, tempo = m.t - a.desde;
    perceber(m, a, dt);
    const maior = a.maior, mv = a.mv || 0;
    const podeFlagrar = maior && mv >= 100 && !ATIVOS.has(a.estado) && (a.ignora[maior.id] || 0) <= m.t && !comQuem(m, a, maior);
    if (podeFlagrar && (!m.cfg.furtividade || a.conf.flagrar === 'avisa')) { soAvisar(m, a, maior); return; }
    if (podeFlagrar) { if (m.npcs.filter((b) => b.estado === 'corre').length < g.maxCorrendo) { flagrar(m, a, maior); return; } }
    if (a.alvo && (a.estado === 'flagrou' || a.estado === 'corre' || a.estado === 'procura')) { const b = comQuem(m, a, acharJog(m, a.alvo)); if (b) { contar(m, b.nome + ' já está com ' + acharJog(m, a.alvo).nome + '. ' + a.nome + ' voltou.'); a.susp[a.alvo] = 0; voltar(m, a); return; } }
    switch (a.estado) {
      case 'rotina':
      case 'volta':
        if (maior && mv >= (a.limiar[maior.id] ?? s.estranha)) { a.limiar[maior.id] = Math.min(95, mv + 20); estranhar(m, a, maior, { jogador: maior.id }); return; }
        fazerDia(m, a, dt);
        if (a.estado === 'volta' && (a.agindo || tempo > 30)) { a.estado = 'rotina'; if (a.contaVolta) contar(m, a.nome + ' voltou ao que fazia.'); a.contaVolta = false; }
        return;
      case 'estranhou': {
        if (maior && a.vendo && a.vendo[maior.id]) { a.foco = { x: maior.x, y: maior.y }; a.angAlvo = Math.atan2(maior.y - a.y, maior.x - a.x); }
        if (tempo < g.estranha) return;
        if (a.ouviuClaro || (m.cfg.furtividade && maior && mv >= s.vaiver)) irVer(m, a, a.foco); else { a.estado = 'volta'; a.desde = m.t; a.marca = null; a.linhaKey = ''; }
        return;
      }
      case 'vaiver': {
        if (m.cfg.furtividade && maior && a.vendo && a.vendo[maior.id]) { a.foco = { x: maior.x, y: maior.y }; a.olhou = 0; a.causa = { jogador: maior.id }; }
        if (tempo > g.tempoVer) { voltar(m, a); return; }
        const p = casaLivrePerto(m, a.foco.x, a.foco.y, 3);
        if (!p) { voltar(m, a); return; }
        if (a.olhou) { if (olharQuatroLados(m, a, 1)) { contar(m, a.nome + ' foi ver e não achou nada.'); voltar(m, a); } return; }
        const r = irPara(m, a, p.x, p.y, a.chamado ? g.procura : g.vaiver, dt);
        if (r === 'chegou' || (a.vendo && maior && a.vendo[maior.id] < 1.6)) olharQuatroLados(m, a, 1);
        else if (r === 'semcaminho') { a.angAlvo = Math.atan2(a.foco.y - a.y, a.foco.x - a.x); if (tempo > 4) { contar(m, a.nome + ' ouviu, mas não acha caminho até lá.'); voltar(m, a); } }
        return;
      }
      case 'flagrou': {
        const j = acharJog(m, a.alvo);
        a.angAlvo = Math.atan2(j.y - a.y, j.x - a.x);
        if (tempo < g.flagra) return;
        const q = a.conf.flagrar;
        if (q === 'pergunta') { ir(m, a, 'pergunta'); avisoDoGuarda(m, a); } else if (q === 'alarme' && !m.alarme && sinoPerto(m, a)) { ir(m, a, 'sino'); avisoDoGuarda(m, a); } else { ir(m, a, 'corre'); a.semVerDesde = m.t; avisoDoGuarda(m, a); }
        return;
      }
      case 'corre': correr(m, a, dt, tempo); return;
      case 'porta': {
        const p = m.mapa.portas[a.porta];
        a.angAlvo = p.dir === 'v' ? (a.x < p.x ? 0 : Math.PI) : a.y < p.y ? Math.PI / 2 : -Math.PI / 2;
        if (!p.trancada || p.aberta) { ir(m, a, 'corre'); a.semVerDesde = m.t; return; }
        if (m.t > (a.batidaEm || 0)) { a.batidaEm = m.t + 1.1; som(m, 'batida', a.x, a.y, 12); a.bateu = m.t; }
        if (tempo > g.bate) { tirarAviso(m, 'porta' + a.id); contar(m, a.nome + ' desistiu da porta.'); a.foco = { x: a.x, y: a.y }; a.ultimo[a.alvo] = { x: a.x, y: a.y }; procurar(m, a); }
        return;
      }
      case 'procura': {
        if (tempo > g.tempoProcura || a.iL >= a.lista.length) { contar(m, a.nome + ' procurou, não achou e voltou.', 'bom'); voltar(m, a); return; }
        // já está de cara com alguém: para e encara, em vez de andar por cima
        if (maior && a.vendo && a.vendo[maior.id] < 1.6) { a.angAlvo = Math.atan2(maior.y - a.y, maior.x - a.x); return; }
        const p = a.lista[a.iL];
        if (a.olhou) {
          if (p.abre) {
            const o = m.mapa.movelPorId.get(p.abre); a.angAlvo = Math.atan2(o.y + o.h / 2 - a.y, o.x + o.w / 2 - a.x);
            if (m.t - a.olhou < 1) return;
            o.abertoEm = m.t; som(m, 'porta', a.x, a.y, 6);
            const j = m.jogadores.find((q) => q.escondido === o.id);
            if (j) { sairDoEsconderijo(m, j); contar(m, a.nome + ' abriu: ' + o.nome + '. ' + j.nome + ' estava lá!', 'ruim'); flagrar(m, a, j); return; }
            a.olhou = 0; a.iL++;
          } else if (olharQuatroLados(m, a, 0.7)) { a.olhou = 0; a.iL++; }
          return;
        }
        const r = irPara(m, a, p.x, p.y, g.procura, dt);
        if (r === 'chegou') { a.olhou = m.t; a.ladoBase = a.ang; } else if (r === 'semcaminho') a.iL++;
        return;
      }
      case 'alcancou': {
        const j = acharJog(m, a.alvo);
        a.angAlvo = Math.atan2(j.y - a.y, j.x - a.x);
        if (j.escondido || j.cena !== a.cena || dist(a, j) > 3) { ir(m, a, 'corre'); a.semVerDesde = m.t; avisoDoGuarda(m, a); }
        return;
      }
      case 'conversa': { const j = acharJog(m, a.alvo); a.angAlvo = Math.atan2(j.y - a.y, j.x - a.x); if (dist(a, j) > 4) { a.ignora[j.id] = m.t + 30; voltar(m, a); } return; }
      case 'pergunta': {
        const j = acharJog(m, a.alvo);
        a.angAlvo = Math.atan2(j.y - a.y, j.x - a.x);
        if (tempo > 15 && !(a.vendo && a.vendo[j.id])) { contar(m, j.nome + ' sumiu de vista. ' + a.nome + ' voltou.'); voltar(m, a); }
        return;
      }
      case 'sino': {
        const o = sinoPerto(m, a), p = o && posDoMovel(m, o.id, 0);
        if (!o) { ir(m, a, 'corre'); a.semVerDesde = m.t; return; }
        const r = irPara(m, a, p.x, p.y, g.corre, dt);
        a.sino = o.id;
        if (r === 'chegou') { a.angAlvo = p.ang; if (mudo(m, a)) { a.sabeCorda = true; falar(m, a, 'Cortaram a corda!'); contar(m, a.nome + ' chegou ao sino, mas a corda está cortada.', 'bom'); ir(m, a, 'corre'); a.semVerDesde = m.t; avisoDoGuarda(m, a); } else ir(m, a, 'puxando'); } else if (r === 'semcaminho') { ir(m, a, 'corre'); a.semVerDesde = m.t; }
        return;
      }
      case 'puxando':
        if (mudo(m, a)) { a.sabeCorda = true; falar(m, a, 'Cortaram a corda!'); contar(m, 'A corda foi cortada na hora. O sino não tocou.', 'bom'); ir(m, a, 'corre'); a.semVerDesde = m.t; avisoDoGuarda(m, a); return; }
        if (tempo > m.cfg.alarme.puxa) { tocarAlarme(m, a, a.sino); ir(m, a, 'corre'); a.semVerDesde = m.t; avisoDoGuarda(m, a); }
        return;
      case 'boca':
        if (tempo > 14) { tirarAviso(m, 'boca' + a.id); procurar(m, a); }
        return;
      case 'luta': {
        const b = m.batalha;
        if (!b) { voltar(m, a); return; }
        if (dist(a, b) > 2.2) irPara(m, a, b.x, b.y, g.corre, dt); else a.angAlvo = Math.atan2(b.y - a.y, b.x - a.x);
        return;
      }
      default: a.estado = 'rotina';
    }
  }

  function correr(m, a, dt, tempo) {
    const g = m.cfg.guarda;
    let j = acharJog(m, a.alvo);
    if (tempo > g.tempoCorre || (!a.mandado && dist(a, posto(m, a)) > g.longe)) { contar(m, a.nome + (tempo > g.tempoCorre ? ' cansou de correr.' : ' não vai tão longe do posto.')); procurar(m, a); return; }
    // dois à vista: fica no de maior suspeita; só troca por quem está 3 casas mais perto
    for (const k of m.jogadores) if (k !== j && a.vendo && a.vendo[k.id] && (a.susp[k.id] || 0) >= 60 && (!a.vendo[j.id] || a.vendo[k.id] < a.vendo[j.id] - 3)) { a.alvo = k.id; j = k; marcar(m, a, '!', { jogador: k.id }); avisoDoGuarda(m, a); }
    if (a.vendo && a.vendo[j.id]) { a.semVerDesde = m.t; a.foco = { x: j.x, y: j.y }; m.ultimoVisto = { x: j.x, y: j.y, cena: j.cena }; a.susp[j.id] = 100; }
    if (j.cena !== a.cena) {
      const p = m.mapa.passagens.find((q) => q.de === a.cena);
      const r = andar(m, a, p.x, p.y - 0.0, g.corre, dt, pernas(a));
      if (r === 'chegou' || dist(a, p) < 1.2) {
        ir(m, a, 'boca'); tirarAviso(m, a.id);
        avisar(m, 'boca' + a.id, a.nome + ' viu ' + j.nome + ' pegar a escada.', [{ rot: 'Mandar atrás', forte: true, faz: () => { tirarAviso(m, 'boca' + a.id); a.fora = true; a.voltaEm = m.t + 6; a.sai = p; a.depois = 'corre'; a.mandado = true; contar(m, a.nome + ' vai atrás: chega em 6 segundos.'); } }, { rot: 'Não mandar', faz: () => { tirarAviso(m, 'boca' + a.id); procurar(m, a); } }], { npc: a.id });
      }
      return;
    }
    if (m.t - a.semVerDesde > g.semVer) { contar(m, a.nome + ' perdeu ' + j.nome + ' de vista e procura.'); procurar(m, a); return; }
    if (dist(a, j) <= g.pega && C.veReto(m.mapa, a.x, a.y, j.x, j.y) && !j.escondido) { ir(m, a, 'alcancou'); contar(m, a.nome + ' alcançou ' + j.nome + '. Quem decide é você.', 'ruim'); avisoDoGuarda(m, a); evento(m, { tipo: 'alcancou', jogador: j.id, npc: a.id }); return; }
    const p = casaLivrePerto(m, a.foco.x, a.foco.y, 2) || a.foco;
    const r = irPara(m, a, p.x, p.y, g.corre, dt, { arromba: !a.conf.chave });
    if (r === 'trancada') {
      ir(m, a, 'porta'); tirarAviso(m, a.id); contar(m, 'Porta trancada: ' + a.nome + ' bate por ' + g.bate + ' segundos.');
      const porta = m.mapa.portas[a.porta];
      avisar(m, 'porta' + a.id, a.nome + ' bate na ' + porta.nome + '.', [{ rot: 'Arrombar', forte: true, faz: () => { porta.trancada = false; porta.aberta = true; porta.quebrada = true; m.mapa.versao++; tirarAviso(m, 'porta' + a.id); som(m, 'estouro', a.x, a.y, alcanceDe(m, 'portaArrombada')); barulho(m, { tipo: 'portaArrombada', x: a.x, y: a.y, quem: a.id }); contar(m, a.nome + ' arrombou a porta!', 'ruim'); } }, { rot: 'Desistir', faz: () => { tirarAviso(m, 'porta' + a.id); procurar(m, a); } }], { npc: a.id });
    }
  }
  const sinoPerto = (m, a) => m.mapa.moveis.filter((o) => o.alarme && !(a.sabeCorda && o.id === 'sino') && cenaDe(o.y) === a.cena && Math.hypot(o.x - a.x, o.y - a.y) <= m.cfg.alarme.longe + 5).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
  const mudo = (m, a) => m.sinoCortado && a.sino === 'sino';

  /** Parar um guarda é só isso: ele congela onde está, com todos os prazos, e segue dali quando você quiser. */
  function parar(m, a) { a.parado = true; contar(m, 'Você parou ' + oNome(a) + '. ' + (a.artigo === 'a' ? 'Ela' : 'Ele') + ' segue de onde está quando você quiser.'); avisoDoGuarda(m, a); }
  function seguir(m, a) { a.parado = false; tirarAviso(m, a.id); if (a.jeito === 'guarda' && a.vivo) avisoDoGuarda(m, a); contar(m, a.nome + ' voltou a andar.'); }
  const TEM_CARTAO = new Set(['flagrou', 'corre', 'procura', 'sino', 'pergunta', 'alcancou']);
  function avisoDoGuarda(m, a) {
    if (a.parado) { if (a.jeito === 'guarda' && TEM_CARTAO.has(a.estado)) avisar(m, a.id, 'Você parou ' + oNome(a) + '.', [{ rot: 'Ver', ver: true }, { rot: 'Fazer ' + oNome(a) + ' andar', faz: () => seguir(m, a) }], { npc: a.id }); else tirarAviso(m, a.id); return; }
    // quem foi ver um barulho aparece na lista e no mapa; cartão no canto, só se o mestre quiser todos
    if (a.estado === 'vaiver' && m.cfg.avisos !== 'todos') { tirarAviso(m, a.id); return; }
    const j = a.alvo && acharJog(m, a.alvo), nome = j ? j.nome : '';
    const ver = { rot: 'Ver', ver: true };
    const para = { rot: 'Parar ' + oNome(a), faz: () => parar(m, a) };
    const deixar = { rot: 'Deixar passar', faz: () => { deixarPassar(m, a); } }, esquece = { rot: a.nome + ' esquece', faz: () => esquecer(m, a) };
    const t = {
      flagrou: [a.nome + ' flagrou ' + nome + '.', [ver, para, deixar], 'ruim'],
      corre: [a.nome + ' corre atrás de ' + nome + '.', [ver, para, deixar], 'ruim'],
      vaiver: [a.nome + (a.chamado ? ' atende o grito.' : ' foi ver.'), [ver, esquece], ''],
      procura: [a.nome + ' procura' + (nome ? ' ' + nome : '') + '.', [ver, esquece], ''],
      sino: [a.nome + ' corre para tocar o alarme.', [ver, para, deixar], 'ruim'],
      pergunta: [a.nome + ' viu ' + nome + '. E agora?', [{ rot: 'Correr atrás', forte: true, faz: () => { ir(m, a, 'corre'); a.semVerDesde = m.t; avisoDoGuarda(m, a); } }, deixar], 'ruim'],
      alcancou: [a.nome + ' alcançou ' + nome + '.', [
        { rot: 'Abrir batalha', forte: true, faz: () => { comecarLuta(m, j.x, j.y, [a.id]); } },
        { rot: 'Conversar', faz: () => { ir(m, a, 'conversa'); a.marca = null; falar(m, a, 'O que faz aqui?', 4); tirarAviso(m, a.id); contar(m, a.nome + ' parou para conversar com ' + nome + '.'); } },
        { rot: 'Prender ' + (j ? oNome(j) : ''), faz: () => prender(m, a, j) },
        { rot: 'Deixar escapar', faz: () => { deixarPassar(m, a); } }], 'ruim'],
    }[a.estado];
    if (t) avisar(m, a.id, t[0], t[1], { npc: a.id, tom: t[2] });
  }
  function prender(m, a, j) {
    j.segurado = a.id; j.mov = null; ir(m, a, 'conversa'); a.marca = null; tirarAviso(m, a.id);
    contar(m, a.nome + ' prendeu ' + oNome(j) + '. Ela não anda até você soltar.');
    avisar(m, 'segura' + j.id, a.nome + ' prendeu ' + oNome(j) + '.', [{ rot: 'Soltar ' + oNome(j), faz: () => soltarFicha(m, j) }], { npc: a.id });
  }
  const segurando = (m, a) => m.jogadores.find((j) => j.segurado === a.id) || null;
  /** Solto por um, solto por todos: ninguém pega a mesma ficha no segundo seguinte. */
  function darFolga(m, j) { for (const b of m.npcs) if (b.vivo && b.jeito === 'guarda') { b.ignora[j.id] = m.t + 30; b.susp[j.id] = 0; } }
  /** Solta a ficha: o guarda volta ao que fazia. */
  function soltarFicha(m, j) {
    const a = acharNpc(m, j.segurado);
    j.segurado = null; tirarAviso(m, 'segura' + j.id);
    if (a && a.estado === 'conversa') { voltar(m, a); a.ariscoAte = 0; }
    darFolga(m, j);
    contar(m, (a ? a.nome + ' soltou ' + oNome(j) : j.nome + ' está livre') + '. Por 30 segundos nenhum guarda estranha essa ficha.', 'bom');
  }
  function deixarPassar(m, a) { const j = acharJog(m, a.alvo); if (j) { darFolga(m, j); if (j.segurado === a.id) j.segurado = null; contar(m, a.nome + ' deixou ' + j.nome + ' passar.', 'bom'); } voltar(m, a); a.ariscoAte = 0; }

  // ------------------------------------------------------------------ ouvidos
  const alcanceDe = (m, tipo) => { const a = m.cfg.barulhos[tipo].alc; return Array.isArray(a) ? a[0] : a; };
  /** Quem, dos jogadores, recebeu este som na tela. É a mesma lista que a tela deles usa. */
  const quemOuviu = (js, b) => (js.length ? juntar(js.map((j) => j.nome)) + (js.length === 1 ? ' ouviu.' : ' ouviram.') : b.jogador ? 'Nenhum outro jogador ouviu.' : 'Nenhum jogador ouviu.');
  function barulho(m, b) {
    const regra = m.cfg.barulhos[b.tipo];
    const alc = b.alc || alcanceDe(m, b.tipo);
    m.barulhos = m.barulhos.filter((q) => m.tj - q.t < 2);
    if (b.tipo !== 'ruido' && !b.deixado && m.barulhos.some((q) => q.tipo === b.tipo && q.alc >= alc && Math.hypot(q.x - b.x, q.y - b.y) < 3)) return null;
    m.barulhos.push({ tipo: b.tipo, x: b.x, y: b.y, t: m.tj, alc });
    const o = C.onda(m.mapa, b.x, b.y, alc, m.cfg.som), cena = cenaDe(b.y), id = m.prox++;
    const sala = salaEm(m, b.x, b.y);
    // de dentro de sala secreta, só o mestre sabe, até ele deixar: um rosto virado para o muro já entrega a sala
    const presa = !!(sala && sala.secreta) && m.cfg.som.secreta && !b.deixado;
    const causa = b.causa || { barulho: id, jogador: b.jogador || null };
    causa.barulho = id;
    // a mancha mostra até onde o som foi de verdade: presa na sala, ela para na parede
    if (alc >= 3) m.ondas.push({ id, x: b.x, y: b.y, alc, t: m.tj, d: presa ? o.d.map((k, c) => (m.mapa.salas[m.mapa.sala[c] - 1] === sala ? k : C.INF)) : o.d, cena, tipo: b.tipo, secreta: !!(sala && sala.secreta) });
    // jogador: só o lado de onde veio. De sala secreta, só quem está lá dentro
    const ouvintes = [];
    if (b.tipo !== 'passo') for (const j of m.jogadores) {
      const k = o.d[C.casa(j.x, j.y)];
      if (j.id === b.jogador || k >= alc || (presa && salaEm(m, j.x, j.y) !== sala)) continue;
      ouvintes.push(j);
      j.ouviu.push({ id, ang: C.ladoDoSom(o, j.x, j.y, b.x, b.y), forte: 1 - k / alc, t: m.tj, tipo: b.tipo });
      if (j.ouviu.length > 12) j.ouviu.shift();
    }
    const miudo = b.tipo === 'passo' || b.tipo === 'porta';
    if (regra.modo === 0) { if (!miudo && b.tipo !== 'grito' && b.tipo !== 'luta') contar(m, regra.nome + ': desligado na Cena, os NPCs não reagem. ' + quemOuviu(ouvintes, b)); return { id, ouvintes }; }
    if (regra.modo === 1) { avisar(m, 'som' + b.tipo, regra.nome + (sala ? ': ' + sala.nome.toLowerCase() : '') + '. Os NPCs não reagem. ' + quemOuviu(ouvintes, b), [], { dura: 6, ver: { x: b.x, y: b.y } }); return { id, ouvintes }; }
    const tambem = ouvintes.length ? ' ' + quemOuviu(ouvintes, b) : '';
    if (m.pausado) { if (!miudo) contar(m, 'Os NPCs estão pausados e não reagem ao barulho.' + tambem); return { id, ouvintes }; }
    if (presa && !miudo) {
      const txt = 'Barulho: ' + sala.nome.toLowerCase() + '. Ninguém de fora ouviu.' + (tambem ? ' Lá dentro,' + tambem : '');
      contar(m, txt);
      avisar(m, 'secreta', txt, [{ rot: 'Deixar ouvirem', forte: true, faz: () => { tirarAviso(m, 'secreta'); som(m, 'batida', b.x, b.y, alc, true); barulho(m, { ...b, causa: undefined, deixado: true }); if (b.tipo === 'luta' && m.batalha) { m.batalha.presa = false; fugirDaLuta(m); chamarParaLuta(m, []); } } }], { dura: 15 });
    }
    const guardas = [];
    let ouviram = 0;
    for (const a of m.npcs) {
      if (!a.vivo || a.fora || a.mao || a.parado || a.cena !== cena || a.id === b.quem) continue;
      if (presa && salaEm(m, a.x, a.y) !== sala) continue;
      const custo = o.d[C.casa(a.x, a.y)], alcance = alc * (a.conf.ouvido / 100);
      if (custo >= alcance) continue;
      const claro = custo <= alcance / 2;
      if (a.deitado && !claro) continue;
      const passo = b.tipo === 'passo' && b.jogador;
      if (passo && (!m.cfg.furtividade || a.jeito !== 'guarda' || !deveEstranhar(m, a, acharJog(m, b.jogador)))) continue;
      ouviram++;
      if (a.jeito === 'guarda') guardas.push({ a, custo, claro }); else reagir(m, a, b, alc);
    }
    if (raiz.Gente && !presa && alc >= m.cfg.gente.susto) raiz.Gente.assustar(m, b.x, b.y, cena);
    guardas.sort((p, q) => p.custo - q.custo);
    if (b.tipo === 'grito') atenderGrito(m, b, guardas, causa);
    else if (b.tipo === 'luta') m.ouviramLuta = guardas.map((q) => q.a.id);
    else ouvirNosGuardas(m, b, guardas, causa);
    if (!presa && b.tipo !== 'passo' && b.tipo !== 'grito' && b.tipo !== 'luta') contarBarulho(m, guardas, ouviram, tambem);
    return { id, ouviram, guardas: guardas.length, ouvintes };
  }
  /** `tambem`: os jogadores que ouviram, com nome. Eles ouvem só de que lado veio. */
  function contarBarulho(m, guardas, ouviram, tambem) {
    const vai = guardas.find((q) => q.a.vaiPor === m.t);
    if (vai) contar(m, vai.a.nome + ' ouviu ' + (vai.claro ? 'claro e vai ver.' : 'alguma coisa e vai conferir.') + (guardas.length > 1 ? ' Os outros só olharam.' : '') + tambem);
    else if (guardas.some((q) => q.a.cansado === m.t)) contar(m, guardas.find((q) => q.a.cansado === m.t).a.nome + ' já veio aqui duas vezes. Não vai de novo e ficou arisco.' + tambem);
    else if (guardas.length) contar(m, guardas[0].a.nome + ' ouviu algo e virou o rosto.' + tambem);
    else if (ouviram) contar(m, 'Ninguém da guarda ouviu. ' + (ouviram === 1 ? '1 pessoa virou o rosto.' : ouviram + ' pessoas viraram o rosto.') + tambem);
    else contar(m, 'Nenhum NPC ouviu: o som morreu antes.' + tambem);
  }
  const OCUPADO = new Set(['flagrou', 'corre', 'alcancou', 'pergunta', 'sino', 'puxando', 'porta', 'boca', 'conversa', 'luta']);
  function ouvirNosGuardas(m, b, guardas, causa) {
    let foi = false;
    for (const q of guardas) {
      const a = q.a;
      if (OCUPADO.has(a.estado)) continue;
      a.ouvidos = a.ouvidos.filter((r) => m.t - r.t < 120);
      const iguais = a.ouvidos.filter((r) => Math.hypot(r.x - b.x, r.y - b.y) < 3 && r.foi).length;
      const recente = a.ouvidos.some((r) => m.t - r.t < 10 && !r.claro);
      const claro = q.claro || recente;
      const reg = { x: b.x, y: b.y, t: m.t, claro: q.claro, foi: false };
      a.ouvidos.push(reg);
      const pulo = Math.atan2(b.y - a.y, b.x - a.x);
      if (b.tipo !== 'passo' && iguais >= 2) { a.cansado = m.t; a.ariscoAte = m.t + m.cfg.guarda.arisco; a.angAlvo = pulo; if (a.estado !== 'vaiver') { estranhar(m, a, b, causa, false); } foi = true; continue; }
      if (b.jogador) a.susp[b.jogador] = Math.min(99, Math.max(a.susp[b.jogador] || 0, claro ? 60 : 40));
      if (!foi && claro) {
        foi = true; reg.foi = true; a.vaiPor = m.t;
        if (a.estado === 'vaiver' || a.estado === 'procura') { irVer(m, a, b, causa); } else estranhar(m, a, b, causa, true);
      } else if (a.estado === 'rotina' || a.estado === 'volta') { estranhar(m, a, b, causa, false); }
    }
  }
  function atenderGrito(m, b, guardas, causa) {
    let n = 0;
    for (const q of guardas) {
      if (n >= m.cfg.guarda.vizinhos) break;
      if (OCUPADO.has(q.a.estado) || dist(q.a, b) > 14) continue;
      n++;
      q.a.deitado = false; q.a.chamado = true;
      irVer(m, q.a, b.alvo || b, causa);
    }
    if (n) contar(m, n === 1 ? 'Um vizinho atende o grito, sem saber quem é.' : n + ' vizinhos atendem o grito, sem saber quem é.');
  }
  function reagir(m, a, b, alc) {
    const susto = a.conf.susto, ang = Math.atan2(b.y - a.y, b.x - a.x), forte = alc >= m.cfg.gente.susto;
    if (susto === 'naoliga') return;
    a.deitado = false;
    if (susto === 'medroso' ? forte || a.jeito === 'bicho' : susto === 'normal' && forte && dist(a, b) < 8) {
      let melhor = null, md = 0;
      for (let i = 0; i < 18; i++) { const c = pontoDoPasseio(m, a, { t: 'perto', x: a.x, y: a.y, raio: 8 }); if (!c) continue; const d = dist(c, b); if (d > md && cenaDe(c.y) === a.cena) { md = d; melhor = c; } }
      if (melhor) { a.reacao = { foge: true, x: melhor.x, y: melhor.y, ate: m.t + (forte ? 20 : 8), perigo: { x: b.x, y: b.y } }; a.cam = null; return; }
    }
    a.reacao = { ang, ate: m.t + (susto === 'curioso' ? 6 : 3) };
  }

  // ------------------------------------------------------------------ os outros
  function pessoa(m, a, dt) {
    if (a.reacao) {
      const r = a.reacao;
      if (m.t > r.ate) { a.reacao = null; a.linhaKey = ''; } else if (r.foge) {
        const q = andar(m, a, r.x, r.y, 3.5, dt, pernas(a));
        if (q !== 'andando') a.angAlvo = Math.atan2(r.perigo.y - a.y, r.perigo.x - a.x);
        return;
      } else { a.angAlvo = r.ang; return; }
    }
    if (a.jeito === 'bicho' && a.conf.bicho !== 'ignora') {
      const j = m.jogadores.find((q) => q.cena === a.cena && !q.escondido && dist(a, q) < 3.2 && C.veReto(m.mapa, a.x, a.y, q.x, q.y));
      if (j && m.t > (a.bichoLivre || 0)) {
        a.bichoAte = a.bichoAte && m.t < a.bichoAte ? a.bichoAte : m.t + 8;
        if (a.conf.bicho === 'segue') { if (dist(a, j) > 1.1) irPara(m, a, (casaLivrePerto(m, j.x, j.y, 1) || j).x, (casaLivrePerto(m, j.x, j.y, 1) || j).y, 3, dt); else { a.cam = null; a.angAlvo = Math.atan2(j.y - a.y, j.x - a.x); } } else reagir(m, a, j, 6);
        if (m.t + dt >= a.bichoAte) { a.bichoLivre = m.t + 30; a.bichoAte = 0; a.linhaKey = ''; }
        return;
      }
    }
    fazerDia(m, a, dt);
    if (a.jeito === 'vendedor' && a.agindo) { const j = m.jogadores.find((q) => q.cena === a.cena && !q.escondido && dist(a, q) < 2.6); a.angAlvo = j ? Math.atan2(j.y - a.y, j.x - a.x) : a.angBase; }
  }

  // ------------------------------------------------------------------ alarme e clima da cena
  function mudarNivel(m, nivel) {
    if (m.nivel === nivel) { if (nivel !== 'calmo') m.nivelAte = m.t + (nivel === 'cacada' ? m.cfg.alarme.cacada : m.cfg.alarme.atento); return; }
    m.nivel = nivel;
    m.nivelAte = nivel === 'calmo' ? 0 : m.t + (nivel === 'cacada' ? m.cfg.alarme.cacada : m.cfg.alarme.atento);
    if (nivel === 'cacada') {
      const alvo = m.ultimoVisto || (m.alarme ? { x: m.alarme.x - 0.6, y: m.alarme.y, cena: m.alarme.cena } : { x: 19.5, y: 25.5, cena: 'forte' });
      let n = 0;
      const guardas = m.npcs.filter((a) => a.vivo && a.jeito === 'guarda' && !a.mao && a.cena === alvo.cena).sort((p, q) => dist(p, alvo) - dist(q, alvo));
      for (const a of guardas) { a.acordaEm = a.deitado ? m.t + 2 + m.rng() * 6 : 0; if (n < m.cfg.alarme.vaoVer && !OCUPADO.has(a.estado)) { n++; if (!a.deitado) { a.chamado = true; irVer(m, a, alvo); } else a.vaiAcordar = alvo; } }
      contar(m, 'Caçada: ' + n + ' guardas vão ao último lugar visto. Os moradores se recolhem.', 'ruim');
    }
    evento(m, { tipo: 'nivel', nivel });
  }
  function tocarAlarme(m, quem, id) {
    const o = m.mapa.movelPorId.get(id || 'sino'), x = o.x + 0.5, y = o.y + 0.5, cena = cenaDe(y);
    const guardas = m.npcs.filter((a) => a.vivo && a.jeito === 'guarda' && a.cena === cena);
    m.alarme = { ate: m.t + m.cfg.alarme.seg, x, y, cena, id: o.id };
    som(m, 'sino', x, y, 60);
    for (const j of m.jogadores) if (j.cena === cena) j.ouviu.push({ id: m.prox++, ang: Math.atan2(y - j.y, x - j.x), forte: 1, t: m.tj, tipo: 'alarme' });
    if (raiz.Gente) raiz.Gente.assustar(m, x, y, cena);
    if (!guardas.length) { avisar(m, 'alarme', 'O alarme tocou, mas não há guarda aqui.', [], { dura: 8 }); return; }
    if (quem === 'mestre' || m.cfg.alarme.sozinha) { if (quem !== 'mestre') contar(m, quem.nome + ' tocou o alarme.', 'ruim'); mudarNivel(m, 'cacada'); return; }
    contar(m, quem.nome + ' tocou o alarme: som, luz vermelha e todos atentos.', 'ruim');
    mudarNivel(m, 'atento');
    avisar(m, 'alarme', quem.nome + ' tocou o alarme.', [{ rot: 'Começar a caçada', forte: true, faz: () => { tirarAviso(m, 'alarme'); mudarNivel(m, 'cacada'); } }, { rot: 'Ainda não', faz: () => tirarAviso(m, 'alarme') }], { tom: 'ruim' });
  }

  // ------------------------------------------------------------------ a mão do mestre
  function pegar(m, a) { if (!a.mao) { largar(m, a); a.mao = true; a.parado = false; a.reacao = null; a.cam = null; a.deitado = false; a.marca = null; tirarAviso(m, a.id); tirarAviso(m, 'porta' + a.id); tirarAviso(m, 'boca' + a.id); contar(m, a.nome + ' está na sua mão. Nada o move até você devolver.'); } a.maoEm = m.t; }
  function porNoChao(m, a, x, y) { const c = casaLivrePerto(m, x, y, 2); if (!c) return false; a.x = a.px = c.x; a.y = a.py = c.y; a.cena = cenaDe(c.y); a.maoEm = m.t; a.fora = false; return true; }
  function devolver(m, a) { if (!a.mao) return; const c = a.conf; limpar(m, a); a.conf = c; a.mao = false; a.estado = 'volta'; a.desde = m.t; contar(m, a.nome + ' volta andando para o que faz agora.'); }
  function esquecer(m, a) { limpar(m, a); a.ariscoAte = 0; a.estado = 'volta'; a.desde = m.t; contar(m, a.nome + ' esqueceu tudo.'); }
  /** O que "Todos esquecem" vai fazer agora, para o segundo clique dizer antes. null: não há nada para esquecer. */
  function efeitoDeEsquecer(m) {
    const presas = m.jogadores.filter((j) => j.segurado);
    if (presas.length) return 'Soltar ' + (presas.length === 1 ? oNome(presas[0]) : presas.length + ' fichas') + ' e acalmar?';
    if (m.nivel === 'cacada') return 'Encerrar a caçada e acalmar?';
    if (m.npcs.some((a) => a.vivo && !a.mao && (ATIVOS.has(a.estado) || a.estado === 'procura' || a.estado === 'vaiver'))) return 'Encerrar a busca e acalmar?';
    return m.nivel !== 'calmo' ? 'Acalmar a cena?' : null;
  }
  function todosEsquecem(m) {
    const presas = m.jogadores.filter((j) => j.segurado);
    for (const a of m.npcs) if (a.vivo && !a.mao) {
      if (a.estado !== 'rotina' || a.reacao || Object.values(a.susp).some((v) => v > 0)) { limpar(m, a); a.estado = 'volta'; a.desde = m.t; }
      a.ariscoAte = 0; a.ignora = {};
    }
    for (const j of presas) { j.segurado = null; tirarAviso(m, 'segura' + j.id); darFolga(m, j); }
    mudarNivel(m, 'calmo'); m.alarme = null;
    contar(m, 'Todos esqueceram. A cena está calma.' + (presas.length ? ' ' + juntar(presas.map((j) => j.nome)) + (presas.length === 1 ? ' está solta.' : ' estão soltas.') : ''), 'bom');
  }
  function mandarVer(m, a, x, y) { largar(m, a); if (a.mao) a.mao = false; a.chamado = false; irVer(m, a, { x, y }, { mestre: true }); contar(m, 'Você mandou ' + a.nome + ' ver.'); }

  function previsao(m, periodo) {
    let mudam = 0, sem = 0;
    const detalhe = [];
    for (const a of m.npcs) {
      if (!a.vivo) continue;
      const antes = linhaDe(a, m.periodo), depois = linhaDe(a, periodo);
      if (JSON.stringify(antes) !== JSON.stringify(depois)) {
        mudam++;
        const o = depois.onde, p = o.t === 'movel' ? posDoMovel(m, o.id, 0) : o.t === 'ronda' ? o.pts[0] : o.t === 'sala' ? null : o;
        if (p && cenaDe(p.y) === a.cena && !C.caminho(m.mapa, a.x, a.y, p.x, p.y, pernas(a))) { sem++; detalhe.push(a.nome); }
      }
    }
    let falta = 0;
    for (const a of m.npcs) if (a.vivo && linhaDe(a, periodo).faz === 'dorme' && linhaDe(a, periodo).onde.t !== 'movel' && a.jeito !== 'bicho') falta++;
    return { mudam, sem, falta, detalhe };
  }
  function mudarHora(m, periodo, jaLa) {
    if (periodo === m.periodo) return;
    m.periodo = periodo; m.desdeHora = m.t;
    if (jaLa) for (const a of m.npcs) if (a.vivo && !a.mao && !OCUPADO.has(a.estado) && a.estado !== 'procura' && a.estado !== 'vaiver') porNaHora(m, a);
    if (raiz.Gente) raiz.Gente.ajustar(m, jaLa);
    evento(m, { tipo: 'hora', periodo });
    contar(m, NOME_HORA[periodo] + ': ' + (jaLa ? 'cada um já está no seu lugar.' : 'cada um vai andando para o seu lugar.'));
  }
  function porNaHora(m, a) {
    const linha = linhaAgora(m, a), o = linha.onde;
    a.estado = 'rotina'; a.reacao = null; a.cam = null; a.vaga = null; a.deitado = false; a.agindo = false; a.linhaKey = '';
    let p = null;
    if (o.t === 'movel') { const k = lugarLivre(m, a, o.id); p = k < 0 ? casaLivrePerto(m, m.mapa.movelPorId.get(o.id).x + 0.5, m.mapa.movelPorId.get(o.id).y + 2.5, 4) : posDoMovel(m, o.id, k); } else if (o.t === 'ronda') { const i = Math.floor(m.rng() * o.pts.length); p = o.pts[i]; a.iR = i; } else if (o.t === 'sala') p = pontoDoPasseio(m, { x: a.x, y: a.y }, o) || a; else p = casaLivrePerto(m, o.x, o.y, 2);
    if (!p) return;
    a.x = a.px = p.x; a.y = a.py = p.y; a.cena = cenaDe(p.y); a.fora = false;
    if (p.ang !== undefined) a.ang = a.angAlvo = p.ang;
    if (o.t === 'movel') { a.agindo = true; a.linhaKey = m.periodo + (m.nivel === 'cacada' ? '!' : '') + linha.faz + JSON.stringify(o.id); a.deitado = linha.faz === 'dorme'; a.angBase = a.ang; a.trocaEm = m.t + 20 + m.rng() * 40; a.saiEm = 0; }
  }

  // ------------------------------------------------------------------ luta
  /** Esta luta para este NPC? Luta em sala secreta só vale para quem está lá dentro, até você deixar ouvirem. */
  const naLutaCom = (m, a) => !!m.batalha && m.batalha.cena === a.cena && !a.entraNaLuta && (!m.batalha.presa || salaEm(m, a.x, a.y) === salaEm(m, m.batalha.x, m.batalha.y));
  function comecarLuta(m, x, y, dentroJa) {
    const cena = cenaDe(y), sala = salaEm(m, x, y);
    m.batalha = { cena, x, y, presa: !!(sala && sala.secreta) && m.cfg.som.secreta };
    for (const id of dentroJa || []) { const a = acharNpc(m, id); if (a) { a.entraNaLuta = true; tirarAviso(m, a.id); a.estado = 'luta'; a.marca = null; } }
    m.ouviramLuta = [];
    barulho(m, { tipo: 'luta', x, y });
    contar(m, m.batalha.presa ? 'Começou uma luta: ' + sala.nome.toLowerCase() + '. Ninguém de fora sabe.' : 'Começou uma luta. ' + { param: 'Os NPCs pararam.', continuam: 'Os NPCs continuam.', fogem: 'Os NPCs fogem.' }[m.cfg.naLuta], 'ruim');
    fugirDaLuta(m);
    chamarParaLuta(m, dentroJa || []);
  }
  function fugirDaLuta(m) { if (m.cfg.naLuta === 'fogem') for (const a of m.npcs) if (a.vivo && a.jeito !== 'guarda' && naLutaCom(m, a) && !a.mao) { const s = a.conf.susto; a.conf.susto = 'medroso'; reagir(m, a, m.batalha, 24); a.conf.susto = s; } }
  function chamarParaLuta(m, dentroJa) {
    const ids = (m.ouviramLuta || []).filter((id) => !dentroJa.includes(id));
    if (ids.length) avisar(m, 'luta', (ids.length === 1 ? '1 guarda ouviu' : ids.length + ' guardas ouviram') + ' a luta.', [{ rot: ids.length === 1 ? 'Entra' : 'Entram', forte: true, faz: () => { for (const id of ids) { const a = acharNpc(m, id); if (a && !a.mao) { a.entraNaLuta = true; ir(m, a, 'luta'); tirarAviso(m, a.id); } } tirarAviso(m, 'luta'); contar(m, 'Os guardas correm para a luta.', 'ruim'); } }, { rot: ids.length === 1 ? 'Não vem' : 'Não vêm', faz: () => tirarAviso(m, 'luta') }], { tom: 'ruim' });
  }
  function terminarLuta(m) {
    const b = m.batalha;
    if (!b) return;
    const na = m.npcs.filter((a) => a.vivo && (a.entraNaLuta || naLutaCom(m, a)));
    m.batalha = null; tirarAviso(m, 'luta');
    for (const a of na) { a.esperaVolta = true; a.entraNaLuta = false; }
    contar(m, 'A luta acabou. Os NPCs esperam a sua palavra.');
    avisar(m, 'fimluta', 'A luta acabou. Voltar à rotina?', [{ rot: 'Todos', forte: true, faz: () => { for (const a of m.npcs) if (a.esperaVolta) { a.esperaVolta = false; if (!a.mao) { limpar(m, a); a.estado = 'volta'; a.desde = m.t; } } tirarAviso(m, 'fimluta'); contar(m, 'Todos voltam ao que fariam agora.', 'bom'); } }, { rot: 'Agora não', faz: () => { tirarAviso(m, 'fimluta'); avisar(m, 'depoisluta', 'Os NPCs estão parados por você.', [{ rot: 'Voltar agora', faz: () => { for (const a of m.npcs) a.esperaVolta = false; tirarAviso(m, 'depoisluta'); } }]); } }]);
  }

  // ------------------------------------------------------------------ jogador
  function novoJogador(m, d) {
    const j = { id: d.id, nome: d.nome, artigo: d.artigo || '', letra: d.nome[0], cor: d.cor, x: d.x, y: d.y, px: d.x, py: d.y, ang: 0, cena: cenaDe(d.y), passos: [], andou: 0, mov: null, escondido: null, lanterna: false, segurado: null, invisivel: false, pedraEm: 0, ouviu: [], porque: null, explorado: new Uint8Array(L * Forte.A), vistosN: new Map() };
    m.jogadores.push(j);
    return j;
  }
  const centroDoMovel = (o) => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });
  function sairDoEsconderijo(m, j) { const o = m.mapa.movelPorId.get(j.escondido), c = centroDoMovel(o); j.escondido = null; const p = casaLivrePerto(m, c.x, c.y, 3); if (p) { j.x = p.x; j.y = p.y; } o.abertoEm = m.t; }
  function folegoQueResta(m, j) { const f = m.cfg.folego; return m.cfg.furtividade && (f.quando === 'sempre' || (f.quando === 'perseguido' && fugindo(m, j))) ? Math.max(0, f.casas - andouEm(m, j, f.seg)) : Infinity; }
  /** O caminho do arrasto. null = não dá para chegar. */
  function caminhoDoJogador(m, j, x, y) {
    if (cenaDe(y) !== j.cena || !C.dentro(x, y)) return null;
    const c = C.casa(x, y);
    if (!m.mapa.chao[c] || m.mapa.solido[c] === 1) return null;
    let ox = j.x, oy = j.y;
    if (j.escondido) { const o = centroDoMovel(m.mapa.movelPorId.get(j.escondido)), p = casaLivrePerto(m, o.x, o.y, 3); if (!p) return null; ox = p.x; oy = p.y; }
    const pts = C.caminho(m.mapa, ox, oy, Math.floor(x) + 0.5, Math.floor(y) + 0.5, { abre: true });
    if (!pts) return null;
    return { pts, d: C.comprimento(ox, oy, pts), ox, oy };
  }
  function moverJogador(m, j, x, y) {
    if (j.segurado) return { ok: false, porque: 'Um guarda prendeu você.' };
    const c = caminhoDoJogador(m, j, x, y);
    if (!c) return { ok: false, porque: 'Não dá para chegar aí.' };
    if (c.d < 0.2) return { ok: false, porque: '' };
    if (j.escondido) sairDoEsconderijo(m, j);
    j.mov = { pts: c.pts, i: 0, falta: c.d }; j.deixado = false;
    j.somDesde = 99;
    return { ok: true, d: c.d };
  }
  function alcanceDoPasso(m, j, mais) { const d = passosEm(m, j, 3) + (mais || 0), a = m.cfg.barulhos.passo.alc; return d <= 3 ? a[0] : d <= 8 ? a[1] : a[2]; }
  function tiqueDoJogador(m, j, dt) {
    j.px = j.x; j.py = j.y; j.andou = 0;
    while (j.passos.length && m.tj - j.passos[0].t > 4) j.passos.shift();
    if (!j.mov) return;
    // as primeiras casas saem correndo; sem fôlego, o resto do arrasto segue no passo
    let resta = Math.min(14 * dt, folegoQueResta(m, j));
    while (resta > 1e-6 && j.mov.i < j.mov.pts.length) {
      const p = j.mov.pts[j.mov.i], dx = p[0] - j.x, dy = p[1] - j.y, d = Math.hypot(dx, dy);
      if (d < 1e-4) { j.mov.i++; continue; }
      const k = Math.min(resta, d), olho = Math.min(d, k + 0.2);
      if (C.raio(m.mapa, j.x, j.y, j.x + (dx / d) * olho, j.y + (dy / d) * olho, false) < 1) {
        const b = C.raio.borda;
        if (b >= PORTA && !m.mapa.portas[b - PORTA].trancada) { m.mapa.portas[b - PORTA].aberta = true; som(m, 'porta', j.x, j.y, alcanceDe(m, 'porta')); barulho(m, { tipo: 'porta', x: j.x, y: j.y, jogador: j.id }); } else { j.mov = null; return; }
      }
      j.x += (dx / d) * k; j.y += (dy / d) * k; j.ang = Math.atan2(dy, dx); j.andou += k; resta -= k;
    }
    if (j.andou) { j.passos.push({ t: m.tj, d: j.andou }); if (j.mov) j.mov.falta -= j.andou; }
    j.somDesde += j.andou;
    if (j.somDesde >= 3) { j.somDesde = 0; barulho(m, { tipo: 'passo', x: j.x, y: j.y, alc: alcanceDoPasso(m, j), jogador: j.id }); }
    if (j.mov.i >= j.mov.pts.length) {
      j.mov = null;
      const p = m.mapa.passagens.find((q) => q.de === j.cena && Math.hypot(q.x - j.x, q.y - j.y) < 0.6);
      if (p) { j.x = j.px = p.cx; j.y = j.py = p.cy - 1.0; const l = casaLivrePerto(m, p.cx, p.cy + 0.0, 1); if (l) { j.x = j.px = l.x; j.y = j.py = l.y; } j.cena = p.para; contar(m, j.nome + ' usou a escada: ' + m.mapa.cenas[p.para].nome + '.'); evento(m, { tipo: 'cena', jogador: j.id }); }
    }
  }
  const pertoDoMovel = (j, o) => Math.hypot(Math.max(o.x - j.x, 0, j.x - o.x - o.w), Math.max(o.y - j.y, 0, j.y - o.y - o.h));
  /** Perto de verdade: parede ou porta fechada no meio não deixa pôr a mão, nem conta que o móvel existe do outro lado. */
  const aoAlcance = (m, j, o, ate) => pertoDoMovel(j, o) <= ate && C.veReto(m.mapa, j.x, j.y, Math.max(o.x + 0.1, Math.min(o.x + o.w - 0.1, j.x)), Math.max(o.y + 0.1, Math.min(o.y + o.h - 0.1, j.y)));
  function esconder(m, j, id) {
    const o = m.mapa.movelPorId.get(id);
    if (!o || !o.esconde || !aoAlcance(m, j, o, 1.2) || j.segurado) return { ok: false, porque: 'Chegue mais perto.' };
    if (m.jogadores.some((q) => q.escondido === id)) return { ok: false, porque: 'Já tem gente aí dentro.' };
    for (const a of m.npcs) if (a.vivo && a.jeito === 'guarda' && a.vendo && a.vendo[j.id] && (a.susp[j.id] || 0) >= 30) a.viuEntrar = id;
    const c = centroDoMovel(o);
    j.mov = null; j.escondido = id; j.x = j.px = c.x; j.y = j.py = c.y; o.abertoEm = m.t;
    contar(m, j.nome + ' se escondeu: ' + o.nome + '.');
    return { ok: true };
  }
  const VOO_DA_PEDRA = 0.35;
  function jogarPedra(m, j, x, y) {
    if (m.tj < j.pedraEm) return { ok: false, porque: 'Espere ' + Math.ceil(j.pedraEm - m.tj) + ' segundos.' };
    const d = Math.hypot(x - j.x, y - j.y);
    if (d > 6.01) return { ok: false, porque: 'Longe demais: até 6 casas.' };
    if (cenaDe(y) !== j.cena || barraCorpo(m, x, y) || !C.veReto(m.mapa, j.x, j.y, x, y)) return { ok: false, porque: 'Só onde você vê.' };
    j.pedraEm = m.tj + 10;
    evento(m, { tipo: 'pedra', jogador: j.id, x0: j.x, y0: j.y, x, y });
    // o barulho sai quando ela cai, não quando sai da mão
    m.noAr.push({ em: m.tj + VOO_DA_PEDRA, cai: () => { som(m, 'pedra', x, y, alcanceDe(m, 'isca')); barulho(m, { tipo: 'isca', x, y, jogador: j.id, causa: { jogador: j.id } }); } });
    return { ok: true };
  }
  function portaDoJogador(m, j, i) {
    const p = m.mapa.portas[i], x = p.dir === 'v' ? p.x : p.x + 0.5, y = p.dir === 'v' ? p.y + 0.5 : p.y;
    if (p.secreta || Math.hypot(x - j.x, y - j.y) > 1.8) return { ok: false, porque: 'Chegue mais perto da porta.' };
    if (p.trancada && !p.aberta) return { ok: false, porque: 'Trancada.' };
    if (p.quebrada) return { ok: false, porque: 'A porta está quebrada.' };
    // sem isto, abrir e fechar sem parar prendia o guarda do lado de fora para sempre
    if (p.aberta && m.npcs.some((a) => a.vivo && !a.fora && Math.hypot(a.x - x, a.y - y) < 0.8)) return { ok: false, porque: 'Tem alguém na porta.' };
    p.aberta = !p.aberta; p.abriuNpc = 0;
    som(m, 'porta', j.x, j.y, alcanceDe(m, 'porta')); barulho(m, { tipo: 'porta', x: j.x, y: j.y, jogador: j.id });
    return { ok: true };
  }
  function cortarCorda(m, j) {
    const o = m.mapa.movelPorId.get('sino');
    if (!aoAlcance(m, j, o, 1.6)) return { ok: false, porque: 'Chegue mais perto do sino.' };
    m.sinoCortado = true; contar(m, j.nome + ' cortou a corda do sino.', 'bom');
    return { ok: true };
  }

  // ------------------------------------------------------------------ o relógio
  function passo(m, dt) {
    m.tj += dt;
    if (!m.pausado) m.t += dt;
    if (m.noAr.length) { const caem = m.noAr.filter((p) => m.tj >= p.em); if (caem.length) { m.noAr = m.noAr.filter((p) => m.tj < p.em); for (const p of caem) p.cai(); } }
    for (const j of m.jogadores) tiqueDoJogador(m, j, dt);
    if (m.ondas.length) m.ondas = m.ondas.filter((o) => m.tj - o.t < 2.6);
    for (const [k, v] of m.avisos) { if (m.tj > v.ate) m.avisos.delete(k); else if (v.npc) m.cacaAte = m.tj + CARTAO_FICA; }
    // pausado, o relógio dos NPCs não anda: nenhum prazo de guarda, alarme, caçada ou hora corre
    if (m.pausado) { sentirPerigo(m); for (const a of m.npcs) { a.px = a.x; a.py = a.y; } for (const f of m.fig) { f.px = f.x; f.py = f.y; } return; }
    const h = m.cfg.horaSozinha;
    if (h.liga && m.t - m.desdeHora > h.seg) mudarHora(m, PERIODOS[(PERIODOS.indexOf(m.periodo) + 1) % 3], false);
    if (m.alarme && m.t > m.alarme.ate) m.alarme = null;
    if (m.nivel !== 'calmo' && m.t > m.nivelAte) {
      if (m.npcs.some((a) => a.estado === 'corre' || a.estado === 'alcancou')) m.nivelAte = m.t + 20;
      else { mudarNivel(m, m.nivel === 'cacada' ? 'atento' : 'calmo'); contar(m, m.nivel === 'calmo' ? 'A cena acalmou.' : 'A caçada acabou. Ainda estão atentos.', 'bom'); }
    }
    for (const a of m.npcs) {
      a.px = a.x; a.py = a.y;
      if (!a.vivo) continue;
      if (a.fora) {
        if (m.t >= a.voltaEm) { const p = a.sai, cheia = m.jogadores.some((j) => Math.hypot(j.x - p.cx, j.y - p.cy) < 0.9), c = (cheia && [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]].map(([x, y]) => casaLivrePerto(m, p.cx + x, p.cy + y, 0)).find(Boolean)) || casaLivrePerto(m, p.cx, p.cy, 1) || { x: p.cx, y: p.cy }; a.fora = false; a.x = a.px = c.x; a.y = a.py = c.y; a.cena = p.para; a.cam = null; if (a.depois === 'corre') { a.depois = null; ir(m, a, 'corre'); a.semVerDesde = m.t; const j = acharJog(m, a.alvo); if (j) a.foco = { x: j.x, y: j.y }; } }
        continue;
      }
      if (a.mao) { if (m.cfg.devolver && m.t - a.maoEm > m.cfg.devolver) devolver(m, a); continue; }
      if (a.parado || a.esperaVolta) { segurarPrazos(a, dt); continue; }
      if (a.acordaEm && m.t > a.acordaEm) { a.acordaEm = 0; a.deitado = false; if (a.vaiAcordar) { a.chamado = true; irVer(m, a, a.vaiAcordar); a.vaiAcordar = null; } }
      if (naLutaCom(m, a) && m.cfg.naLuta !== 'continuam' && !a.reacao) { segurarPrazos(a, dt); if (a.jeito === 'guarda') perceber(m, a, dt); girar(a, dt); continue; }
      if (a.jeito === 'guarda') guarda(m, a, dt); else pessoa(m, a, dt);
      girar(a, dt);
      if (a.fala && a.fala.ate < m.t) a.fala = null;
    }
    cuidarDasPortas(m);
    sentirPerigo(m);
    if (raiz.Gente) raiz.Gente.passo(m, dt);
  }
  /** Parado um a um: os prazos dele andam junto com o relógio, e ele continua exatamente de onde estava. */
  const PRAZOS = ['esperaAte', 'saiEm', 'trocaEm', 'proxCam', 'semCamAte', 'travaAte', 'ariscoAte', 'acordaEm', 'semVerDesde', 'olhou', 'batidaEm', 'bateu', 'proxFala', 'bichoAte', 'bichoLivre', 'desdeAcao'];
  function segurarPrazos(a, dt) {
    a.desde += dt;
    for (const k of PRAZOS) if (a[k]) a[k] += dt;
    for (const mapa of [a.vistoEm, a.ignora]) for (const k in mapa) mapa[k] += dt;
    for (const o of a.ouvidos) o.t += dt;
    if (a.reacao) a.reacao.ate += dt;
    if (a.fala) a.fala.ate += dt;
    if (a.marca) a.marca.desde += dt;
  }
  function girar(a, dt) { const d = virar(a.ang, a.angAlvo), k = 6.5 * dt; a.ang += Math.abs(d) < k ? d : Math.sign(d) * k; }

  /** Quanto tempo um boneco andando de frente leva para ser estranhado e flagrado. Não mexe em nada da cena. */
  function testarComBoneco(m, a) {
    const c = a.conf, vel = 2.2, dt = 0.05, linha = [];
    let d = c.alcance, v = 0, t = 0, est = null;
    const atento = m.cfg.atencao[c.atencao];
    // chega andando e para cara a cara
    while (t < 20) { t += dt; const anda = d > 0.8 ? vel * dt : 0; d -= anda; v = Math.min(100, v + ganho(m, a, d, anda, dt) * atento); linha.push([t, d, v]); if (est === null && v >= m.cfg.susp.estranha) est = t; if (v >= 100) break; }
    return { linha, est, flagra: v >= 100 ? t : null, casas: d };
  }

  const Vida = {
    PADRAO, PERIODOS, NOME_HORA, FAZ, FAZENDO, JEITOS, ESTADOS, ATIVOS, clonar, dist, cenaDe, virar, casas, sorteio, criarMundo, evento, contar, som, salaEm, clara, acharNpc, acharJog, avisar, tirarAviso, avisosNaTela, definirFurtividade, prender, soltarFicha, parar, seguir, efeitoDeEsquecer, oNome, alcanceDe, segurando, largar, darFolga, ESTRANHA, casaLivrePerto, novaFicha, darVida, palpite, posDoMovel, centroDoMovel,
    limpar, linhaDe, linhaAgora, ondeTxt, agoraTxt, perseguido, fugindo, naTelaDe, naLutaCom, sentirPerigo, passosEm, jogadorVe, lanterna, enxerga, deveEstranhar, multiplicador, barulho, mudarNivel, tocarAlarme, pegar, porNoChao, devolver, esquecer, todosEsquecem, mandarVer, previsao, mudarHora, porNaHora, comecarLuta, terminarLuta,
    novoJogador, caminhoDoJogador, moverJogador, folegoQueResta, alcanceDoPasso, aoAlcance, esconder, sairDoEsconderijo, jogarPedra, portaDoJogador, cortarCorda, passo, testarComBoneco, decide, flagrar, irVer, posto, falar, usoDoMovel,
  };
  raiz.Vida = Vida;
  if (typeof module !== 'undefined' && module.exports) module.exports = Vida;
})(typeof window !== 'undefined' ? window : globalThis);

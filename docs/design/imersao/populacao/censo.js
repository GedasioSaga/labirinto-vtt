/*
 * O CENSO PREGUIÇOSO. A cidade "tem 5.000 moradores", mas ninguém existe até o mestre consultar.
 * A pessoa sai de uma semente fixa (cidade + bairro + número): a mesma semente dá sempre a mesma pessoa.
 * Só quem foi consultado é salvo, com a memória do grupo, sessão por sessão.
 * Puro: sem tela, sem relógio, sem Math.random. Roda no navegador e no node (provas/censo.test.js).
 */
(function (raiz) {
  'use strict';

  /** Quantos moradores cada bairro tem no censo. A soma é a cidade: 5.000. */
  const MORADORES_PADRAO = { mercado: 1100, porto: 1300, templo: 400, quartel: 300, nobreza: 500, favela: 1400 };
  const MEMORIA_MAX = 140;

  /** FNV-1a de 32 bits: texto vira número, sempre o mesmo. */
  function hash(txt) {
    let h = 2166136261;
    for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  /** Sorteio com semente (mulberry32): a mesma semente repete a mesma sequência. */
  function sorteio(s) {
    return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const um = (lista, r) => lista[Math.floor(r() * lista.length)];

  const NOMES_DELA = ['Ana', 'Benedita', 'Custódia', 'Dalva', 'Eulália', 'Filipa', 'Graça', 'Hortênsia', 'Inês', 'Joana', 'Leocádia', 'Marta', 'Natércia', 'Odete', 'Prudência', 'Quitéria', 'Rosa', 'Sancha', 'Teodora', 'Urraca', 'Violante', 'Zulmira', 'Brites', 'Isaura'];
  const NOMES_DELE = ['Abel', 'Bento', 'Caetano', 'Dimas', 'Elói', 'Fausto', 'Gaspar', 'Horácio', 'Inácio', 'Joaquim', 'Lourenço', 'Mateus', 'Nuno', 'Olavo', 'Pascoal', 'Rufino', 'Simão', 'Tomé', 'Valter', 'Xavier', 'Anselmo', 'Belmiro', 'Crispim', 'Duarte'];
  const SOBRENOMES = ['do Vau', 'Pedreira', 'Salgado', 'Ferraz', 'Moura', 'Cardoso', 'Lobo', 'Rebelo', 'Seixas', 'Barroso', 'Quintela', 'Taveira', 'Coutinho', 'Mourão', 'Valadares', 'Sardinha', 'Borralho', 'Carvoeiro', 'Teles', 'Arruda'];
  const OFICIOS = {
    mercado: ['quitandeira', 'açougueiro', 'tecelã', 'carregador', 'vendedor de especiarias', 'oleira', 'aprendiz de padeiro', 'cambista'],
    porto: ['estivador', 'pescadora', 'remendeira de redes', 'marinheiro de folga', 'calafate', 'vendedor de sal', 'barqueiro', 'contrabandista (diz que é pescador)'],
    templo: ['acólito', 'peregrina', 'coveiro', 'irmã de caridade', 'sineiro', 'copista', 'mendigo da escadaria'],
    quartel: ['soldado', 'cabo da guarda', 'ferrador', 'cozinheira do quartel', 'sentinela', 'recruta', 'escrivão da guarda'],
    nobreza: ['mordomo', 'dama de companhia', 'herdeiro sem herança', 'cocheiro', 'preceptora', 'jardineiro', 'cozinheira do solar'],
    favela: ['catador', 'lavadeira', 'pedinte', 'batedora de carteira', 'curandeira', 'vendedor de rato no espeto', 'menino de recado', 'costureira'],
  };
  const RUAS = {
    mercado: ['Rua das Bancas', 'Beco do Sal', 'Praça do Mercado', 'Rua do Meio'],
    porto: ['Cais Velho', 'Rua dos Calafates', 'Travessa das Redes'],
    templo: ['Largo do Sino', 'Escadaria da Fé', 'Rua dos Círios'],
    quartel: ['Pátio da Guarda', 'Rua da Muralha'],
    nobreza: ['Rua de Cima', 'Alameda dos Vaz', 'Largo do Chafariz'],
    favela: ['Morro do Vau', 'Beco das Lavadeiras', 'Escadinha do Rato'],
  };
  const TRACOS = ['fala alto demais', 'manca da perna esquerda', 'deve dinheiro ao dono da taverna', 'coleciona botões', 'tem medo de cachorro', 'ri de tudo', 'conta a mesma história duas vezes', 'desconfia de forasteiro', 'cheira a peixe', 'canta enquanto trabalha', 'perdeu um dente na briga do ano passado', 'sabe ler, e se gaba disso', 'jura que viu um fantasma no cais', 'é parente do capitão da guarda', 'vende fiado e cobra com juros', 'nunca saiu da cidade'];

  /** O que o boneco precisa para ser desenhado. Sai da mesma sequência que a pessoa inteira, então o rosto bate com o boneco. */
  function aparencia(r) {
    return { pele: Math.floor(r() * 5), cabelo: Math.floor(r() * 6), roupa: Math.floor(r() * 997) };
  }
  const sementeDe = (censo, bairro, n) => hash(censo.semente + '|' + bairro + '|' + n);

  /** Só o desenho do boneco: barato, chamado para cada figurante que aparece. Não registra nada. */
  function aparenciaDe(censo, bairro, n) { return aparencia(sorteio(sementeDe(censo, bairro, n))); }

  /** A pessoa inteira. Mesma cidade + bairro + número = a mesma pessoa, sempre. Não registra nada. */
  function pessoa(censo, bairro, n) {
    const r = sorteio(sementeDe(censo, bairro, n));
    const ap = aparencia(r);
    const dela = r() < 0.5;
    const primeiro = um(dela ? NOMES_DELA : NOMES_DELE, r);
    const sobrenome = um(SOBRENOMES, r);
    const idade = 14 + Math.floor(r() * 60);
    const oficio = um(OFICIOS[bairro] || OFICIOS.mercado, r);
    const rua = um(RUAS[bairro] || RUAS.mercado, r);
    const numero = 1 + Math.floor(r() * 60);
    const traco = um(TRACOS, r);
    const rosto = { ...ap, corte: Math.floor(r() * 4), olhos: Math.floor(r() * 3), barba: !dela && r() < 0.45, grisalho: idade > 52 };
    return { id: bairro + ':' + n, bairro, n, nome: primeiro + ' ' + sobrenome, primeiro, dela, idade, oficio, casa: rua + ', ' + numero, traco, rosto };
  }

  function criar(semente, moradores) {
    return { semente: String(semente), moradores: { ...(moradores || MORADORES_PADRAO) }, sessao: 1, consultados: {} };
  }
  const total = (censo) => Object.values(censo.moradores).reduce((s, n) => s + n, 0);
  const quantosConsultados = (censo) => Object.keys(censo.consultados).length;

  /** A vaga `vaga` de uma área sempre aponta para o mesmo morador do bairro: é assim que o mesmo rosto volta. */
  function moradorDaVaga(censo, bairro, area, vaga) {
    const n = censo.moradores[bairro] || 1;
    return hash(censo.semente + '#' + area + '#' + vaga) % n;
  }

  /** "Falo com aquele ali": gera a pessoa e, na primeira vez, guarda. Devolve se é a primeira consulta. */
  function consultar(censo, bairro, n) {
    const p = pessoa(censo, bairro, n);
    let ficha = censo.consultados[p.id];
    const nova = !ficha;
    if (nova) ficha = censo.consultados[p.id] = { id: p.id, bairro, n, desde: censo.sessao, vista: censo.sessao, memorias: [] };
    ficha.vista = censo.sessao;
    return { pessoa: p, ficha, nova };
  }

  /** Uma linha de memória por sessão. Escrever de novo na mesma sessão troca a linha. Vazio apaga a desta sessão. */
  function lembrar(censo, id, texto) {
    const ficha = censo.consultados[id];
    if (!ficha) return false;
    const t = String(texto || '').replace(/\s+/g, ' ').trim().slice(0, MEMORIA_MAX);
    const desta = ficha.memorias.findIndex((m) => m.sessao === censo.sessao);
    if (!t) { if (desta >= 0) ficha.memorias.splice(desta, 1); return true; }
    if (desta >= 0) ficha.memorias[desta].texto = t; else ficha.memorias.push({ sessao: censo.sessao, texto: t });
    return true;
  }
  const memoriaDaSessao = (censo, id) => { const f = censo.consultados[id]; const m = f && f.memorias.find((q) => q.sessao === censo.sessao); return m ? m.texto : ''; };
  /** O que a pessoa lembra das sessões de antes, a mais nova primeiro. */
  const lembrancas = (censo, id) => { const f = censo.consultados[id]; return f ? f.memorias.filter((m) => m.sessao < censo.sessao).sort((a, b) => b.sessao - a.sessao) : []; };

  function esquecer(censo, id) { delete censo.consultados[id]; }

  /** Fim da sessão: o número sobe. Quem foi consultado continua no censo e volta na próxima, com o que lembra. */
  function encerrarSessao(censo) {
    censo.sessao += 1;
    return Object.values(censo.consultados).filter((f) => f.memorias.length > 0).length;
  }

  /** O que vai para o disco: a semente, os números e só os consultados. Nenhum nome gerado. */
  function salvar(censo) {
    return JSON.stringify({ semente: censo.semente, moradores: censo.moradores, sessao: censo.sessao, consultados: censo.consultados });
  }
  function carregar(txt) {
    const d = JSON.parse(txt);
    const censo = criar(d.semente, d.moradores);
    censo.sessao = Math.max(1, Number(d.sessao) || 1);
    for (const [id, f] of Object.entries(d.consultados || {})) censo.consultados[id] = { id, bairro: f.bairro, n: f.n, desde: f.desde, vista: f.vista, memorias: (f.memorias || []).map((m) => ({ sessao: m.sessao, texto: String(m.texto).slice(0, MEMORIA_MAX) })) };
    return censo;
  }

  const Censo = { MORADORES_PADRAO, MEMORIA_MAX, hash, sorteio, criar, total, quantosConsultados, pessoa, aparenciaDe, moradorDaVaga, consultar, lembrar, memoriaDaSessao, lembrancas, esquecer, encerrarSessao, salvar, carregar };
  raiz.Censo = Censo;
  if (typeof module !== 'undefined' && module.exports) module.exports = Censo;
})(typeof window !== 'undefined' ? window : globalThis);

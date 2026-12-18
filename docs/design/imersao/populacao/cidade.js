/*
 * A CIDADE: o bairro de exemplo (12 prédios, ruas, praça e cais), os bairros pintados, os estabelecimentos,
 * os eventos de um botão e a conta de "quanta gente, fazendo o quê" em cada área. Sem desenho e sem tela.
 * A complexidade mora nos DADOS (veredito do conselho): nenhum termômetro, nenhuma economia, nenhum trânsito.
 */
(function (raiz) {
  'use strict';
  const L = 56, A = 36;
  /** Os números reais da gente de fundo de hoje (client/src/types/mapa/genteDeFundo.ts). */
  const QUANTOS = { pouca: 12, media: 24, cheia: 40 };
  const NOME_QUANTOS = { pouca: 'Pouca', media: 'Média', cheia: 'Cheia' };
  const FAZEM = { passeia: 'Passeia', assiste: 'Assiste', trabalha: 'Trabalha', fila: 'Faz fila' };
  const HORAS = { D: 'Dia', T: 'Tarde', N: 'Noite' };
  const PERIODOS = ['D', 'T', 'N'];
  const TETO_CENA = 80;

  // Cores contidas (Meio-Termo, regra 5): o bairro tinge, não grita.
  function bairrosPadrao() {
    const b = (id, nome, cor, roupas, faz, pct) => ({ id, nome, cor, roupas, faz, pct });
    return {
      mercado: b('mercado', 'Mercado', '#c49a52', ['#9a5b45', '#a88a46', '#6f7d48', '#8a4c58', '#b07a3e'], 'passeia', { D: 100, T: 70, N: 10 }),
      porto: b('porto', 'Porto', '#5b88a3', ['#4f6f93', '#3f5f70', '#7a8a8c', '#4e7f7a', '#5d5a52'], 'trabalha', { D: 100, T: 80, N: 30 }),
      templo: b('templo', 'Templo', '#cfc6ab', ['#d6cdb6', '#a39a86', '#6b5d86', '#8e8a7c'], 'assiste', { D: 60, T: 100, N: 20 }),
      quartel: b('quartel', 'Quartel', '#a8564c', ['#8a3f37', '#6a4a36', '#7a3a34', '#5f5a4a'], 'trabalha', { D: 100, T: 100, N: 70 }),
      nobreza: b('nobreza', 'Nobreza', '#8a72a8', ['#6b4a8a', '#2f4f6f', '#8a2f3f', '#b08d3a', '#3f5f4f'], 'passeia', { D: 60, T: 100, N: 40 }),
      favela: b('favela', 'Favela', '#86945e', ['#7a6a52', '#6a5a48', '#8a7a62', '#5a5048', '#7b6d5e'], 'passeia', { D: 80, T: 100, N: 60 }),
    };
  }
  /** Área sem bairro pintado: a gente de fundo dela vale só para ela, como a sala de hoje. */
  const proprioPadrao = () => ({ nome: 'Só esta área', cor: '#8e8a7c', roupas: ['#9a5b45', '#5f7f55', '#4f6f93', '#a88a46', '#7b5d86', '#8e8a7c'], faz: 'passeia', pct: { D: 100, T: 60, N: 10 } });

  /** O que cada móvel diz ao estabelecimento: o balcão vira fila, a bancada vira "trabalha". E o jeito da Rotina de NPC que ele sugere. */
  const LEITURA = { balcao: 'fila', barraca: 'fila', bancada: 'trabalha', bigorna: 'trabalha', fornalha: 'trabalha', caixote: 'trabalha', carroca: 'trabalha', mesa: 'assiste', altar: 'assiste', banco: 'assiste', palco: 'assiste' };
  const JEITO_DO_MOVEL = { balcao: 'vendedor', bancada: 'trabalhador', bigorna: 'trabalhador', fornalha: 'trabalhador', caixote: 'trabalhador', altar: 'morador', catre: 'guarda', cama: 'morador' };
  const NOME_DO_MOVEL = { balcao: 'Balcão', barraca: 'Barraca', bancada: 'Bancada', bigorna: 'Bigorna', fornalha: 'Fornalha', caixote: 'Caixotes', carroca: 'Carroça', mesa: 'Mesas', altar: 'Altar', banco: 'Bancos', palco: 'Palco', catre: 'Catres', cama: 'Camas' };
  const JEITOS = { guarda: 'Guarda', trabalhador: 'Trabalhador', vendedor: 'Vendedor', morador: 'Morador', bicho: 'Bicho' };
  const FUNCOES = {
    taverna: { nome: 'Taverna', icone: 'caneca' }, ferraria: { nome: 'Ferraria', icone: 'martelo' }, templo: { nome: 'Templo', icone: 'sino' },
    loja: { nome: 'Loja', icone: 'balcao' }, estalagem: { nome: 'Estalagem', icone: 'cama' }, peixaria: { nome: 'Peixaria', icone: 'peixe' },
    quartel: { nome: 'Quartel', icone: 'escudo' },
  };
  const VARIACOES = {
    casa: { nome: 'Casa térrea', andares: 1 }, sobrado: { nome: 'Sobrado', andares: 2 }, torre: { nome: 'Torre estreita', andares: 6 },
    predio: { nome: 'Prédio', andares: 5 }, templo: { nome: 'Templo com torre', andares: 2 },
  };
  const ANDARES_MAX = 8;

  const m = (tipo, x, y, w, h, extra) => ({ tipo, x, y, w: w || 1, h: h || 1, ...extra });
  function sala(id, nome, r, porta, op) {
    return { id, nome, tipo: 'sala', r, porta, piso: 'tabua', variacao: 'casa', andares: 1, parede: 'reboco', teto: '#8a5a46', bairro: null, gente: null, estab: null, moveis: [], verDentro: false, ...op };
  }
  function estab(funcao, nome, op) {
    return { funcao, nome, dono: null, horario: { D: 100, T: 100, N: 100 }, equipe: 2, fila: { liga: true, max: 8 }, preco: '', boato: '', leitura: {}, placa: true, posta: false, ...op };
  }
  const rua = (id, nome, r, op) => ({ id, nome, tipo: 'rua', r, piso: 'pedra', bairro: null, gente: null, moveis: [], ...op });

  function areasPadrao() {
    return [
      rua('rua-cima', 'Rua de Cima', [1, 9, 55, 13], { bairro: 'nobreza', gente: 'pouca', moveis: [m('lampiao', 6, 12), m('lampiao', 23, 12), m('lampiao', 36, 12), m('lampiao', 50, 12)] }),
      rua('praca', 'Praça do Mercado', [21, 13, 35, 20], { piso: 'praca', bairro: 'mercado', gente: 'media', moveis: [m('barraca', 22, 14, 2, 1, { cor: '#b5553f' }), m('barraca', 26, 14, 2, 1, { cor: '#5a7f9a' }), m('barraca', 31, 14, 2, 1, { cor: '#c9a54a' }), m('barraca', 22, 17, 2, 1, { cor: '#6f8a4e' }), m('barraca', 31, 17, 2, 1, { cor: '#8a5a7a' }), m('poco', 27, 16, 2, 2, { foco: true })] }),
      rua('rua-baixo', 'Rua do Meio', [1, 20, 55, 23], { bairro: 'mercado', gente: 'pouca', moveis: [m('lampiao', 9, 22), m('lampiao', 29, 22), m('lampiao', 47, 22)] }),
      rua('beco', 'Morro do Vau', [1, 23, 15, 30], { piso: 'terra', bairro: 'favela', gente: 'pouca' }),
      rua('viela', 'Viela do Sal', [37, 23, 41, 30], { piso: 'terra' }),
      rua('cais', 'Cais', [1, 30, 55, 33], { piso: 'cais', bairro: 'porto', gente: 'media', moveis: [m('caixote', 4, 32), m('barril', 13, 32), m('caixote', 26, 32), m('caixote', 27, 32), m('barril', 40, 32), m('lampiao', 19, 32), m('lampiao', 35, 32), m('lampiao', 50, 32)] }),

      sala('templo', 'Templo do Sino', [3, 2, 12, 9], 7, { piso: 'pedra', variacao: 'templo', andares: 2, parede: 'pedra', teto: '#656b72', bairro: 'templo', gente: 'pouca', estab: estab('templo', 'Templo do Sino', { horario: { D: 60, T: 100, N: 20 }, equipe: 1, fila: { liga: false, max: 6 }, preco: 'Bênção, de graça. Vela, 1 PC.', boato: 'O sino tocou sozinho na lua nova.' }), moveis: [m('altar', 6, 2, 3, 1), m('banco', 4, 4, 2, 1), m('banco', 9, 4, 2, 1), m('banco', 4, 6, 2, 1), m('banco', 9, 6, 2, 1)] }),
      sala('solar', 'Solar dos Vaz', [14, 3, 22, 9], 18, { variacao: 'sobrado', andares: 3, parede: 'reboco', corParede: '#d9cdb4', teto: '#4a5868', bairro: 'nobreza', gente: 'pouca', moveis: [m('estante', 14, 3, 3, 1), m('mesa', 15, 5, 3, 1), m('cama', 20, 3, 1, 2)] }),
      sala('quartel', 'Quartel da Guarda', [24, 2, 34, 9], 29, { piso: 'pedra', variacao: 'sobrado', andares: 2, parede: 'pedra', teto: '#606a50', bairro: 'quartel', gente: 'pouca', moveis: [m('catre', 24, 2, 1, 2), m('catre', 26, 2, 1, 2), m('catre', 31, 2, 1, 2), m('catre', 33, 2, 1, 2), m('mesa', 27, 5, 3, 1), m('estante', 24, 7, 2, 1)] }),
      sala('sobrado', 'Sobrado da Esquina', [36, 3, 43, 9], 39, { variacao: 'sobrado', andares: 2, parede: 'enxaimel', teto: '#6a3f33', bairro: 'nobreza', gente: 'pouca', moveis: [m('bau', 36, 3), m('mesa', 37, 5, 2, 1), m('cama', 41, 3, 1, 2)] }),
      sala('cortico', 'Cortiço da Ladeira', [45, 2, 54, 9], 49, { variacao: 'predio', andares: 5, parede: 'reboco', corParede: '#c9b89a', teto: '#35373b', bairro: 'favela', gente: 'media', moveis: [m('catre', 45, 2, 1, 2), m('catre', 47, 2, 1, 2), m('catre', 51, 2, 1, 2), m('catre', 53, 2, 1, 2), m('mesa', 48, 5, 3, 1)] }),

      sala('ferraria', 'Ferraria do Gaspar', [2, 14, 10, 20], 6, { piso: 'terra', parede: 'pedra', teto: '#5f4532', bairro: 'mercado', gente: 'pouca', estab: estab('ferraria', 'Ferraria do Gaspar', { horario: { D: 100, T: 80, N: 0 }, equipe: 2, fila: { liga: false, max: 4 }, preco: 'Ferradura, 4 PC. Afiar a espada, 1 PP.', boato: 'O ferreiro fez uma lâmina que não reflete nada.' }), moveis: [m('fornalha', 2, 14, 2, 1), m('bigorna', 5, 15), m('bancada', 7, 14, 2, 1), m('barril', 9, 14)] }),
      sala('taverna', 'O Caneco Torto', [11, 13, 21, 20], 15, { variacao: 'sobrado', andares: 2, parede: 'enxaimel', teto: '#8a5a46', bairro: 'mercado', gente: 'media', estab: estab('taverna', 'O Caneco Torto', { horario: { D: 50, T: 100, N: 100 }, equipe: 3, preco: 'Caneca de cerveja, 2 PC. Ensopado, 5 PC. Quarto, 1 PP.', boato: 'O porão da taverna dá num túnel até o cais.' }), moveis: [m('balcao', 12, 13, 5, 1), m('barril', 17, 13), m('barril', 18, 13), m('fornalha', 20, 15, 1, 2, { lareira: true }), m('mesa', 17, 15, 2, 1), m('mesa', 17, 17, 2, 1), m('mesa', 11, 17, 2, 1)] }),
      sala('armazem', 'Armazém Ferraz', [35, 14, 46, 20], 40, { parede: 'madeira', teto: '#8b6b47', bairro: 'mercado', gente: 'pouca', estab: estab('loja', 'Armazém Ferraz', { horario: { D: 100, T: 80, N: 0 }, equipe: 2, preco: 'Corda (15 m), 1 PP. Lanterna, 5 PP. Óleo, 1 PC.', boato: 'O Ferraz compra coisa roubada, se o preço for bom.' }), moveis: [m('balcao', 37, 14, 4, 1), m('caixote', 35, 17), m('caixote', 35, 18), m('caixote', 36, 18), m('barril', 44, 14), m('barril', 45, 14), m('barril', 44, 15)] }),

      sala('porto', 'Armazém do Porto', [16, 24, 27, 30], 21, { piso: 'tabua2', variacao: 'sobrado', andares: 2, parede: 'madeira', teto: '#7b776e', bairro: 'porto', gente: 'media', moveis: [m('caixote', 16, 24), m('caixote', 17, 24), m('caixote', 16, 25), m('barril', 19, 24), m('barril', 23, 24), m('caixote', 25, 24), m('caixote', 26, 24), m('caixote', 26, 25), m('carroca', 17, 27, 2, 1)] }),
      sala('estalagem', 'Estalagem da Âncora', [29, 24, 37, 30], 33, { variacao: 'predio', andares: 3, parede: 'reboco', corParede: '#d3c3a1', teto: '#6a3f33', bairro: 'porto', gente: 'pouca', estab: estab('estalagem', 'Estalagem da Âncora', { horario: { D: 40, T: 80, N: 100 }, equipe: 2, preco: 'Cama no salão, 3 PC. Quarto com chave, 2 PP.', boato: 'Um marinheiro pagou com moeda de um reino que não existe.' }), moveis: [m('balcao', 29, 24, 3, 1), m('mesa', 30, 27, 2, 1), m('cama', 35, 24, 1, 2), m('cama', 36, 24, 1, 2)] }),
      sala('torre', 'Torre do Vigia', [41, 23, 44, 30], 42, { piso: 'pedra', variacao: 'torre', andares: 6, parede: 'pedra', teto: '#45484e', bairro: 'quartel', moveis: [m('escada', 41, 23, 1, 2), m('mesa', 43, 26)] }),
      sala('peixaria', 'Peixaria da Sancha', [46, 25, 54, 30], 50, { piso: 'pedra', parede: 'madeira', teto: '#5c716b', bairro: 'porto', gente: 'pouca', estab: estab('peixaria', 'Peixaria da Sancha', { horario: { D: 100, T: 0, N: 0 }, equipe: 1, preco: 'Sardinha (dúzia), 1 PC. Polvo, 3 PC.', boato: 'A Sancha sabe quem afundou o barco do capitão.' }), moveis: [m('balcao', 47, 25, 4, 1), m('bancada', 52, 25, 2, 1), m('barril', 46, 28), m('barril', 46, 27)] }),
    ];
  }
  /** As casas do pincel livre: já vêm algumas no morro, onde não há sala. */
  const CASAS_PADRAO = [[2, 24], [3, 24], [5, 24], [6, 24], [2, 27], [3, 27], [6, 26], [7, 26], [9, 24], [10, 24], [11, 27], [12, 27], [9, 28], [4, 29]];

  function eventosPadrao() {
    return {
      feira: { id: 'feira', nome: 'Feira', icone: 'feira', liga: false, valor: 50, min: 10, max: 150, passo: 10, formato: (v) => '+' + v + '% de gente no Mercado', ajuda: 'Mercado mais cheio e, na rua, gente em fila nas barracas.' },
      recolher: { id: 'recolher', nome: 'Toque de recolher', icone: 'sino', liga: false, valor: 10, min: 0, max: 50, passo: 5, formato: (v) => 'fica ' + v + '% na rua', ajuda: 'De Tarde e de Noite a rua esvazia. O Quartel não obedece.' },
      incendio: { id: 'incendio', nome: 'Incêndio', icone: 'fogo', liga: false, valor: 60, min: 0, max: 150, passo: 10, onde: 'armazem', formato: (v) => '+' + v + '% de gente olhando', ajuda: 'O prédio esvazia; a rua em volta para e assiste.' },
      festa: { id: 'festa', nome: 'Festa', icone: 'festa', liga: false, valor: 80, min: 20, max: 100, passo: 10, onde: 'praca', formato: (v) => v + '% da lotação à noite', ajuda: 'A praça enche e assiste ao palco, até de noite.' },
    };
  }
  function efeitosPadrao() {
    return {
      altura: { liga: true, valor: 0.8 }, // casas por andar; desligado = a sala de hoje, só o telhado de cima
      sombra: { liga: true, valor: 100 }, // % do comprimento
      janelas: { liga: true, valor: 55 }, // % das janelas acesas à noite
      corte: { liga: true, valor: 280 }, // ms do corte ao entrar; desligado = troca seca
      figurante: { liga: false, valor: 4 }, // figurante que entra abre o prédio por N s
    };
  }

  function criar() {
    const c = { L, A, areas: areasPadrao(), bairros: bairrosPadrao(), proprio: proprioPadrao(), eventos: eventosPadrao(), efeitos: efeitosPadrao(), casas: new Set(CASAS_PADRAO.map(([x, y]) => y * L + x)) };
    refazerGrade(c);
    return c;
  }
  const porId = (c, id) => c.areas.find((a) => a.id === id);
  const dentroDe = (r, x, y) => x >= r[0] && x < r[2] && y >= r[1] && y < r[3];

  /** Móveis que só existem com o evento ligado: as barracas da feira e o palco da festa. */
  function moveisDoEvento(c, area) {
    const extra = [];
    if (area.id === 'praca' && c.eventos.feira.liga) extra.push(m('barraca', 24, 18, 2, 1, { cor: '#a86a3a', feira: true }), m('barraca', 29, 18, 2, 1, { cor: '#4e7f7a', feira: true }));
    if (area.id === c.eventos.festa.onde && c.eventos.festa.liga) extra.push(m('palco', 26, 13, 4, 1, { foco: true, festa: true }));
    return extra;
  }
  const moveisDe = (c, area) => (area.tipo === 'rua' ? area.moveis.concat(moveisDoEvento(c, area)) : area.moveis);

  // ------------------------------------------------------------------ a grade: onde se anda
  function refazerGrade(c) {
    c.area = new Int16Array(L * A).fill(-1);
    c.bloq = new Uint8Array(L * A);
    c.portaDe = new Int16Array(L * A).fill(-1);
    c.areas.forEach((a, i) => { for (let y = a.r[1]; y < a.r[3]; y++) for (let x = a.r[0]; x < a.r[2]; x++) c.area[y * L + x] = i; });
    c.areas.forEach((a, i) => {
      for (const o of moveisDe(c, a)) for (let y = Math.floor(o.y); y < Math.ceil(o.y + o.h); y++) for (let x = Math.floor(o.x); x < Math.ceil(o.x + o.w); x++) if (x >= 0 && y >= 0 && x < L && y < A) c.bloq[y * L + x] = 1;
      if (a.tipo === 'sala') c.portaDe[(a.r[3] - 1) * L + a.porta] = i;
    });
    for (const k of c.casas) c.bloq[k] = 1;
    c.versao = (c.versao || 0) + 1;
  }
  const casa = (x, y) => (x < 0 || y < 0 || x >= L || y >= A ? -1 : Math.floor(y) * L + Math.floor(x));
  const andavel = (c, k) => k >= 0 && c.area[k] >= 0 && !c.bloq[k];
  const grupo = (c, k) => { const i = c.area[k]; return i >= 0 && c.areas[i].tipo === 'sala' ? i + 1 : 0; };
  /** De k para n: mesma sala ou mesma rua aberta, ou pela porta (a casa de dentro e a de fora, logo abaixo). */
  function passa(c, k, n) {
    if (!andavel(c, n)) return false;
    if (grupo(c, k) === grupo(c, n)) return true;
    return (c.portaDe[k] >= 0 && n === k + L) || (c.portaDe[n] >= 0 && k === n + L);
  }
  /** A casa da rua logo em frente à porta da sala. */
  const frenteDaPorta = (sala) => ({ x: sala.porta + 0.5, y: sala.r[3] + 0.5 });
  const portaDeDentro = (sala) => ({ x: sala.porta + 0.5, y: sala.r[3] - 0.5 });

  const veio = new Int32Array(L * A), fila = new Int32Array(L * A);
  const VIZ = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  /** Caminho de casa em casa (8 vizinhos, sem cortar quina), depois esticado em linhas retas. null = não há. */
  function caminho(c, ax, ay, bx, by) {
    const a = casa(ax, ay), b = casa(bx, by);
    if (a < 0 || b < 0 || !andavel(c, b)) return null;
    veio.fill(-1); veio[a] = a;
    let ini = 0, fim = 0; fila[fim++] = a;
    while (ini < fim) {
      const k = fila[ini++];
      if (k === b) break;
      const x = k % L, y = (k / L) | 0;
      for (const [dx, dy] of VIZ) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= L || ny >= A) continue;
        const n = ny * L + nx;
        if (veio[n] >= 0 || !passa(c, k, n)) continue;
        if (dx && dy && !(passa(c, k, y * L + nx) && passa(c, k, ny * L + x))) continue;
        veio[n] = k; fila[fim++] = n;
      }
    }
    if (veio[b] < 0) return null;
    const pts = [];
    for (let k = b; k !== a; k = veio[k]) pts.push([(k % L) + 0.5, ((k / L) | 0) + 0.5]);
    pts.reverse();
    if (pts.length) pts[pts.length - 1] = [bx, by];
    return esticar(c, [ax, ay], pts);
  }
  function livreEntre(c, x0, y0, x1, y1) {
    const g = grupo(c, casa(x0, y0)), d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 0.2);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      for (const [ox, oy] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) { const k = casa(x0 + (x1 - x0) * t + ox, y0 + (y1 - y0) * t + oy); if (!andavel(c, k) || grupo(c, k) !== g) return false; }
    }
    return true;
  }
  function esticar(c, ini, pts) {
    const todos = [ini, ...pts], saida = [];
    let i = 0;
    while (i < todos.length - 1) {
      let j = todos.length - 1;
      while (j > i + 1 && !livreEntre(c, todos[i][0], todos[i][1], todos[j][0], todos[j][1])) j--;
      saida.push(todos[j]); i = j;
    }
    return saida;
  }
  /** Um ponto livre dentro da área, ou null. `rnd` decide. */
  function pontoLivre(c, area, rnd, tentativas) {
    const r = area.r;
    for (let k = 0; k < (tentativas || 24); k++) {
      const x = r[0] + rnd() * (r[2] - r[0]), y = r[1] + rnd() * (r[3] - r[1]), q = casa(x, y);
      if (andavel(c, q) && c.areas[c.area[q]] === area) return { x: Math.floor(x) + 0.3 + rnd() * 0.4, y: Math.floor(y) + 0.3 + rnd() * 0.4 };
    }
    return null;
  }

  // ------------------------------------------------------------------ quanta gente, fazendo o quê
  const fonteDe = (c, area) => (area.bairro ? c.bairros[area.bairro] : c.proprio);
  const distRet = (a, b) => Math.max(0, a[0] - b[2], b[0] - a[2]) + Math.max(0, a[1] - b[3], b[1] - a[3]);
  /** Os grupos de móveis que o estabelecimento leu: { tipo, faz, n, liga }. */
  function leituraDe(area) {
    const g = {};
    for (const o of area.moveis) { const faz = LEITURA[o.tipo]; if (!faz) continue; (g[o.tipo] = g[o.tipo] || { tipo: o.tipo, faz, n: 0 }).n += 1; }
    return Object.values(g).map((q) => ({ ...q, liga: area.estab ? area.estab.leitura[q.tipo] !== false : true }));
  }
  /** O jeito da Rotina de NPC que os móveis sugerem para a equipe. */
  function equipeSugerida(area) {
    const s = [];
    const vistos = new Set();
    for (const o of area.moveis) { const j = JEITO_DO_MOVEL[o.tipo]; if (!j || vistos.has(o.tipo)) continue; vistos.add(o.tipo); s.push({ jeito: j, movel: o, onde: NOME_DO_MOVEL[o.tipo] }); }
    return s;
  }

  /**
   * O que vale AGORA numa área: base (lotação da área), bairro (o que faz, % da hora), estabelecimento (horário, móveis)
   * e os eventos ligados. Devolve também o "porquê" de cada mudança, para a tela mostrar.
   */
  function efetivo(c, area, hora) {
    const f = fonteDe(c, area), ev = c.eventos, porque = [];
    const r = { alvo: 0, base: 0, faz: f.faz, pct: { ...f.pct }, foco: null, porque, fechado: false, mistura: null };
    if (!area.gente) return r;
    let base = QUANTOS[area.gente];
    if (area.estab) {
      // dentro do estabelecimento a % da hora é o horário dele (0 = fechado); o bairro dá a roupa
      if (!area.estab.horario[hora]) { r.fechado = true; porque.push('Fechado de ' + HORAS[hora]); return r; }
      r.pct = { ...area.estab.horario };
      const lidos = leituraDe(area).filter((q) => q.liga);
      if (lidos.length) { r.mistura = lidos; r.faz = lidos[0].faz; }
    }
    if (ev.feira.liga && area.bairro === 'mercado') { base = Math.round(base * (1 + ev.feira.valor / 100)); if (area.tipo === 'rua') r.faz = 'fila'; porque.push('Feira: +' + ev.feira.valor + '%'); }
    if (ev.recolher.liga && area.tipo === 'rua' && area.bairro !== 'quartel') { r.pct.T = Math.min(r.pct.T, ev.recolher.valor); r.pct.N = Math.min(r.pct.N, ev.recolher.valor); porque.push('Toque de recolher: ' + ev.recolher.valor + '%'); }
    if (ev.incendio.liga) {
      const queima = porId(c, ev.incendio.onde);
      if (area === queima) { porque.push('Pegando fogo: todos saíram'); r.fechado = true; return r; }
      if (queima && area.tipo === 'rua' && distRet(area.r, queima.r) <= 2) { base = Math.round(base * (1 + ev.incendio.valor / 100)); r.faz = 'assiste'; r.foco = { x: queima.porta + 0.5, y: queima.r[3] - 1 }; r.mistura = null; porque.push('Incêndio: param para olhar'); }
    }
    if (ev.festa.liga && area.id === ev.festa.onde) { base = Math.max(base, QUANTOS.cheia); r.faz = 'assiste'; r.foco = { x: 28, y: 13.5 }; r.pct.T = Math.max(r.pct.T, ev.festa.valor); r.pct.N = Math.max(r.pct.N, ev.festa.valor); porque.push('Festa: ' + ev.festa.valor + '% à noite'); }
    r.base = base;
    r.alvo = Math.round((base * r.pct[hora]) / 100);
    return r;
  }

  /** Para a lista da cidade e para o livro: quanta gente cada área quer agora, sem contar o teto de bonecos. */
  const somaDaCidade = (c, hora) => c.areas.reduce((s, a) => s + efetivo(c, a, hora).alvo, 0);

  const Cidade = { L, A, QUANTOS, NOME_QUANTOS, FAZEM, HORAS, PERIODOS, TETO_CENA, LEITURA, JEITO_DO_MOVEL, NOME_DO_MOVEL, JEITOS, FUNCOES, VARIACOES, ANDARES_MAX, criar, porId, dentroDe, refazerGrade, casa, andavel, grupo, passa, caminho, pontoLivre, moveisDe, frenteDaPorta, portaDeDentro, fonteDe, leituraDe, equipeSugerida, efetivo, somaDaCidade, distRet, estab };
  raiz.Cidade = Cidade;
  if (typeof module !== 'undefined' && module.exports) module.exports = Cidade;
})(typeof window !== 'undefined' ? window : globalThis);

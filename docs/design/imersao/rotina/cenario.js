/*
 * O exemplo que já abre vivo, e as situações prontas. Cada situação monta a cena do zero e segue um roteiro curto.
 * Se a pessoa pegar a ficha no meio, os passos do jogador no roteiro param: o controle é dela.
 */
(function (raiz) {
  'use strict';
  const V = raiz.Vida || require('./vida.js');
  const G = raiz.Gente || require('./gente.js');

  const N = -Math.PI / 2, S = Math.PI / 2, O = Math.PI, E = 0;
  const pt = (x, y, esp, mais) => ({ x: x + 0.5, y: y + 0.5, esp: esp ?? 1.2, ...mais });
  const RONDA_PATIO = [pt(10, 14), pt(10, 24), pt(15, 25, 1.2), pt(19, 20), pt(19, 15, 1.2), pt(15, 13)];
  const RONDA_NORTE = [pt(15, 8, 2, { olha: S }), pt(10, 8), pt(3, 8, 1.2), pt(10, 8, 0), pt(19, 9), pt(22, 11), pt(27, 11, 1.2), pt(22, 11, 0)];
  const RONDA_SUL = [pt(14, 29, 2), pt(19, 28), pt(19, 23), pt(11, 25), pt(9, 30, 1.2)];

  function elenco(m) {
    const f = (nome, x, y, jeito, dia, mais) => {
      const a = V.novaFicha(m, { nome, artigo: /a$/.test(nome) ? 'a' : 'o', x: x + 0.5, y: y + 0.5, ...mais });
      if (jeito) { V.darVida(m, a, jeito); if (dia) for (const p of ['D', 'T', 'N']) if (dia[p]) a.dia[p] = dia[p]; }
      return a;
    };
    const mov = (faz, id) => ({ faz, onde: { t: 'movel', id } });
    // a conversa é uma troca: a fala de um responde à do outro, na ordem
    const diz = (id, txt) => { V.acharNpc(m, id).conf.dizer = txt; };
    const ronda = (pts) => ({ faz: 'ronda', onde: { t: 'ronda', pts: V.clonar(pts) } });
    f('Tomé', 10, 14, 'guarda', { D: ronda(RONDA_PATIO), T: ronda(RONDA_PATIO), N: ronda(RONDA_PATIO) }, { id: 'tome', cor: '#b5493f' });
    f('Rita', 13, 29, 'guarda', { D: { faz: 'fica', onde: { t: 'ponto', x: 13.5, y: 29.5, olha: S } }, T: { faz: 'fica', onde: { t: 'ponto', x: 15.5, y: 29.5, olha: S } }, N: ronda(RONDA_SUL) }, { id: 'rita', cor: '#a8434f' });
    f('Bento', 15, 8, 'guarda', { D: ronda(RONDA_NORTE), T: mov('dorme', 'catre-g1'), N: ronda(RONDA_NORTE) }, { id: 'bento', cor: '#c05a3c' });
    f('Otto', 24, 5, 'trabalhador', { D: mov('trabalha', 'bigorna'), T: mov('conversa', 'banco1'), N: mov('dorme', 'cama1') }, { id: 'otto' });
    f('Nilo', 27, 4, 'trabalhador', { D: mov('trabalha', 'bancada'), T: mov('trabalha', 'bomba'), N: mov('dorme', 'catre1') }, { id: 'nilo', cor: '#b98f4b' });
    f('Cida', 3, 11, 'trabalhador', { D: mov('trabalha', 'fogao'), T: mov('conversa', 'mesa-coz'), N: mov('dorme', 'catre2') }, { id: 'cida', cor: '#c77f5a' });
    f('Dalva', 19, 12, 'vendedor', { D: mov('atende', 'balcao1'), T: mov('atende', 'balcao1'), N: mov('dorme', 'cama-loja') }, { id: 'dalva' });
    f('Vito', 12, 24, 'morador', { D: { faz: 'vaga', onde: { t: 'sala', id: 'patio' } }, T: mov('conversa', 'banco1'), N: mov('dorme', 'cama2') }, { id: 'vito' });
    f('Lena', 14, 21, 'morador', { D: mov('conversa', 'banco2'), T: { faz: 'vaga', onde: { t: 'sala', id: 'patio' } }, N: mov('dorme', 'cama3') }, { id: 'lena', cor: '#6f86b5' });
    f('Abel', 15, 21, 'morador', { D: mov('conversa', 'banco2'), T: mov('conversa', 'mesa-mor'), N: mov('dorme', 'cama4') }, { id: 'abel', cor: '#5b9a8d' });
    f('Bolota', 12, 18, 'bicho', { D: { faz: 'vaga', onde: { t: 'perto', x: 13, y: 22, raio: 5 } }, T: { faz: 'vaga', onde: { t: 'perto', x: 13, y: 22, raio: 5 } }, N: { faz: 'dorme', onde: { t: 'ponto', x: 12.5, y: 25.5 } } }, { id: 'bolota', animal: true });
    f('Mudo', 4, 18, 'trabalhador', { D: mov('trabalha', 'caixa-a1'), T: mov('trabalha', 'caixa-a1'), N: { faz: 'dorme', onde: { t: 'ponto', x: 2.5, y: 17.5 } } }, { id: 'mudo', cor: '#6d6a78', secreto: true });
    diz('lena', 'Dormiu bem? / Tem um barulho que vem do chão. / Rato não bate três vezes. / Então desça lá para ver.');
    diz('abel', 'Dormi nada. / Do chão? Isso é rato. / Três vezes? / Eu? Nem de dia.');
    diz('otto', 'Acabei a grade do portão. / O ferro está no fim. / Amanhã acendo o fogo cedo.');
    diz('vito', 'Já não era sem tempo. / Peça mais à Dalva. / Então bata mais baixo.');
    diz('cida', 'Hoje tem sopa. / Quem mexeu no sal?');
    // esta nasce sem jeito: é a ficha para o dono dar vida
    f('Novato', 18, 26, null, null, { id: 'novato', ang: O });
    for (const a of m.npcs) if (a.vivo) V.porNaHora(m, a);
    const tome = V.acharNpc(m, 'tome'); tome.x = tome.px = 15.5; tome.y = tome.py = 13.5; tome.iR = 0;
  }

  function montar(semente, op) {
    op = op || {};
    const m = V.criarMundo(semente || 11);
    m.periodo = op.periodo || 'D';
    if (op.estranha) m.cfg.estranhaNova = op.estranha;
    elenco(m);
    G.novaArea(m, 'patio', { nivel: op.gente || 'media', faz: 'passeia' });
    const ana = V.novoJogador(m, { id: 'ana', nome: 'Ana', artigo: 'a', cor: '#3b82f6', x: 11, y: 28.5 });
    ana.escondido = 'carroca';
    V.novoJogador(m, { id: 'bia', nome: 'Bia', artigo: 'a', cor: '#4fa37a', x: 5.5, y: 32.5 });
    m.roteiro = [];
    m.eventos = [];
    return m;
  }

  // ------------------------------------------------------------------ ajuda dos roteiros
  const npc = (m, id) => V.acharNpc(m, id);
  const jog = (m, id) => V.acharJog(m, id);
  const por = (m, j, x, y) => { j = jog(m, j); j.escondido = null; j.x = j.px = x + 0.5; j.y = j.py = y + 0.5; j.cena = V.cenaDe(j.y); j.mov = null; };
  const porNpc = (m, id, x, y, ang) => { const a = npc(m, id); V.limpar(m, a); a.x = a.px = x + 0.5; a.y = a.py = y + 0.5; a.cena = V.cenaDe(a.y); a.ang = a.angAlvo = ang; return a; };
  const ficaEm = (m, id, x, y, ang) => { const a = porNpc(m, id, x, y, ang); for (const p of ['D', 'T', 'N']) a.dia[p] = { faz: 'fica', onde: { t: 'ponto', x: x + 0.5, y: y + 0.5, olha: ang } }; return a; };
  const anda = (j, x, y) => (m) => V.moverJogador(m, jog(m, j), x + 0.5, y + 0.5);
  const diz = (txt, tom) => (m) => V.contar(m, txt, tom);
  const semGente = (m) => { m.gente = []; m.fig = []; };
  /** Só o Tomé no caminho: os outros dois guardas ficam na casa da guarda. */
  const soTome = (m) => { semGente(m); porNpc(m, 'bento', 24, 27, E).parado = true; porNpc(m, 'rita', 24, 26, E).parado = true; };
  /**
   * A travessia: a mesma partida que o robô joga 200 vezes em provas.js e que o dono joga na página. Uma ficha sai do portão e quer chegar ao Comando,
   * com dois guardas em ronda que começam em pontos sorteados. Devolve o sorteio, para o robô seguir dele.
   */
  function prepararTravessia(m, semente) {
    const rng = V.sorteio(semente * 7919 + 13), ana = jog(m, 'ana');
    m.jogadores = [ana]; m.meta = 'comando';
    m.gente = []; m.fig = []; G.novaArea(m, 'patio', { nivel: 'pouca' });
    por(m, 'ana', 9, 29);
    const rita = npc(m, 'rita'); rita.parado = true; rita.x = rita.px = 24; rita.y = rita.py = 27; // a ronda é do Tomé e do Bento
    for (const id of ['tome', 'bento']) { const a = npc(m, id), p = a.dia.D.onde.pts, i = Math.floor(rng() * p.length); a.iR = i; a.x = a.px = p[i].x; a.y = a.py = p[i].y; }
    return rng;
  }
  /** Um roteiro: pares [segundo, ação]. `j` marca os passos que param quando a pessoa pega a ficha. */
  const rot = (m, lista) => { m.roteiro = lista.map(([em, faz, j]) => ({ em, faz, j: j !== false })); };
  const aPe = (j, x0, y0, x1, y1, desde, ritmo) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), s = []; for (let i = 1; i <= n; i++) s.push([desde + i * ritmo, anda(j, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n))]); return s; };

  /** Espera algo acontecer e só então marca os passos seguintes, contados a partir dali. */
  const quando = (desde, ate, testa, passos) => { const olha = (m) => { if (testa(m)) { for (const [em, faz] of passos) m.roteiro.push({ em: m.t + em, faz, j: true }); } else if (m.t < ate) m.roteiro.push({ em: m.t + 0.05, faz: olha, j: true }); }; return [desde, olha]; };

  const SITUACOES = [
    // o dia inteiro passa em 90 segundos e para quando alguém pega a Ana. Aqui guarda só estranha em área proibida
    { id: 'vida', nome: 'Um dia no forte', curto: 'O dia passa sozinho. Ana está solta na feira.', ver: 'ana', estranha: 'proibida', monta: (m) => {
      por(m, 'ana', 17, 15); m.diaDeAmostra = true;
      // Bento confere o Comando por dentro a cada volta, e de tarde, enquanto ele dorme, é a Rita: quem entra lá é achado
      for (const [id, p] of [['bento', 'D'], ['rita', 'T'], ['bento', 'N']]) npc(m, id).dia[p] = { faz: 'ronda', onde: { t: 'ronda', pts: [pt(15, 8, 1.5, { olha: S }), pt(15, 5, 2.5, { olha: O }), pt(15, 8, 0), pt(10, 8, 1), pt(19, 9, 1)] } }; m.cfg.atraso = 3; m.cfg.horaSozinha = { liga: true, seg: 30 };
      rot(m, [[0.1, diz('O dia passa sozinho: Dia, Tarde e Noite em 90 segundos. Ele para quando você pega a Ana.')]]);
    } },
    // esta o dono joga: a tela do mestre fica coberta e ninguém responde por ele
    { id: 'travessia', nome: 'A travessia', curto: 'Leve a Ana do portão ao Comando. São dois guardas em ronda.', ver: 'ana', joga: true, monta: (m, semente) => {
      prepararTravessia(m, semente);
      rot(m, [[0.1, diz('Ana está no portão. O Comando fica do outro lado do pátio.')]]);
    } },
    { id: 'isca', nome: 'A pedra', caso: 1, curto: 'Ana joga uma pedra e passa atrás do guarda.', ver: 'ana', foco: 'tome', monta: (m) => {
      soTome(m); ficaEm(m, 'tome', 15, 8, S); por(m, 'ana', 11, 10);
      rot(m, [[0.2, diz('Tomé guarda a porta do comando. Ana vai jogar uma pedra.')], [2.2, (q) => V.jogarPedra(q, jog(q, 'ana'), 15.2, 13)], ...[[13, 8], [14, 8], [15, 6], [14, 4], [12, 3], [11, 2]].map(([x, y], i) => [4.8 + i * 0.75, anda('ana', x, y)]), [9.4, (q) => { if (!V.perseguido(q, jog(q, 'ana'))) V.contar(q, 'Ana entrou no comando pelas costas dele. Ninguém viu.', 'bom'); }]]);
    } },
    { id: 'cacada', nome: 'A caçada', curto: 'Ana corre na cara do guarda, some no beco e escapa.', ver: 'ana', foco: 'tome', monta: (m) => {
      soTome(m); ficaEm(m, 'tome', 13, 20, O); por(m, 'ana', 9, 13);
      rot(m, [[0.2, diz('Ana vai correr pelo pátio, na frente do Tomé.')], [1.8, anda('ana', 9, 18)], [3.6, anda('ana', 4, 20)], quando(2, 16, (q) => npc(q, 'tome').estado === 'flagrou', [[0.1, anda('ana', 4, 23)], [1.7, anda('ana', 8, 26)], [3.5, anda('ana', 11, 28)], [6.1, anda('ana', 14, 31)], [9.1, anda('ana', 18, 32)], [9.6, diz('Ana passou por dentro da moradia e saiu pela outra porta.', 'bom')]])]);
    } },
    { id: 'tiro', nome: 'Tiro no pátio', curto: 'A multidão corre para longe e depois volta.', ver: 'ana', caso: 10, monta: (m) => {
      rot(m, [[0.2, diz('Pátio cheio. Em dois segundos, um tiro perto do palco.')], [2.4, (q) => { V.som(q, 'tiro', 12.5, 13.5, 40); V.barulho(q, { tipo: 'tiro', x: 12.5, y: 13.5 }); }, false]]);
    }, gente: 'cheia' },
    { id: 'grupo', nome: 'O grupo', curto: 'Cinco fichas saem da casa da escada e tentam chegar ao Comando. São três guardas.', ver: 'ana', deNovo: true, monta: (m, semente, perfil) => {
      for (const [id, nome, cor] of [['cris', 'Cris', '#b06fd0'], ['duda', 'Duda', '#2fb5c4'], ['eva', 'Eva', '#e07b9a']]) V.novoJogador(m, { id, nome, artigo: 'a', cor, x: 25.5, y: 21.5 });
      [[25, 20], [26, 20], [25, 21], [26, 21], [25, 22]].forEach(([x, y], i) => por(m, m.jogadores[i].id, x, y));
      raiz.Robo.porGrupo(m, semente, perfil);
      rot(m, [[0.2, diz(perfil === 'distraido' ? 'As cinco andam sozinhas (robô), sem se esconder. Pegue qualquer uma e ela é sua.' : 'As cinco andam sozinhas (robô), com cuidado. Pegue qualquer uma e ela é sua.')]]);
    } },
    // os casos difíceis: cinco à vista, porque mudam uma decisão. Os marcados com `prova` só rodam na prova automática
    { id: 'conversa', nome: 'Conversar 40 s na borda do olhar', caso: 2, ver: 'ana', foco: 'tome', curto: 'Parado longe, a suspeita trava. A mesa pode conversar.', monta: (m) => {
      semGente(m); ficaEm(m, 'tome', 15, 15, O); npc(m, 'tome').dia.D.onde.olha = O; por(m, 'ana', 9, 15);
      rot(m, [[0.2, diz('Ana fica parada a 6 casas, conversando. O relógio só conta 4 segundos.')], [40, diz('40 segundos parada: a suspeita travou bem antes do "?". Conversa não pune.', 'bom')]]);
    } },
    { id: 'nevoa', prova: true, nome: 'O guarda que Ana não vê', caso: 3, ver: 'ana', foco: 'tome', periodo: 'N', curto: 'A suspeita para em 99 até ele aparecer na tela dela.', monta: (m) => {
      semGente(m); const t = ficaEm(m, 'tome', 16, 15, O); t.semLuz = true; t.conf.alcance = 9; por(m, 'ana', 9, 10); porNpc(m, 'bento', 27, 11, O).parado = true; porNpc(m, 'rita', 15, 29, S).parado = true;
      t.ang = t.angAlvo = t.dia.N.onde.olha = Math.atan2(-5, -7);
      rot(m, [[0.2, diz('Noite. Ana está sob o lampião; Tomé, no escuro. Ele a vê; ela não o vê.')], ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i * 0.7 + 0.6, anda('ana', i % 2 ? 10 : 9, i % 4 > 1 ? 11 : 10)])]);
    } },
    { id: 'colega', prova: true, nome: 'A colega escondida causa o "?"', caso: 4, ver: 'ana', foco: 'tome', curto: 'Ana vê o guarda virar, mas não recebe a marca.', monta: (m) => {
      soTome(m); ficaEm(m, 'tome', 9, 20, O); por(m, 'ana', 16, 14); por(m, 'bia', 3, 20);
      rot(m, [[0.2, diz('Bia está no beco. Ana não a vê; Tomé, sim.')], [1.4, anda('bia', 2, 20)], [2.4, anda('bia', 3, 20)], [7.2, diz('No mestre: "?" sobre Tomé. Na tela de Ana ele só virou o rosto.', 'bom')], [7.6, anda('bia', 2, 21)]]);
    } },
    { id: 'porta', prova: true, nome: 'Barulho atrás da porta', caso: 5, ver: 'ana', foco: 'tome', curto: 'A mesma pancada, com a porta fechada e depois aberta.', monta: (m) => {
      soTome(m); ficaEm(m, 'tome', 10, 14, E); por(m, 'ana', 17, 25); porNpc(m, 'cida', 3, 11, N);
      const bate = (q) => { V.som(q, 'batida', 5.5, 12.5, 14); V.barulho(q, { tipo: 'ruido', x: 5.5, y: 12.5, alc: 12 }); };
      rot(m, [[0.2, diz('Pancada na cozinha, porta fechada: o som perde 4 casas.')], [2, bate, false], [9, (q) => { const p = q.mapa.portas.find((k) => k.id === 'p-cozinha'); p.aberta = true; p.abriuNpc = 0; V.contar(q, 'Agora a porta está aberta. A mesma pancada.'); }, false], [12.5, bate, false]]);
    } },
    { id: 'iscas', nome: 'Três pedras no mesmo lugar', caso: 6, ver: 'ana', foco: 'tome', vel: 2, curto: 'Na terceira ele não vai mais, e fica arisco.', monta: (m) => {
      soTome(m); ficaEm(m, 'tome', 14, 14, E); por(m, 'ana', 8, 17); V.esconder(m, jog(m, 'ana'), 'feno');
      const joga = (q) => { const a = jog(q, 'ana'); a.pedraEm = 0; V.jogarPedra(q, a, 11.5, 15.5); };
      rot(m, [[0.2, diz('Ana está no feno. Primeira pedra.')], [1.5, joga], [17, diz('Segunda pedra, no mesmo lugar.')], [18, joga], [34, diz('Terceira.')], [35, joga]]);
    } },
    { id: 'tranca', prova: true, nome: 'A porta na cara do guarda', caso: 7, ver: 'ana', foco: 'tome', curto: 'Ana entra no armazém e passa a tranca. Ele bate.', monta: (m) => {
      soTome(m); const t = ficaEm(m, 'tome', 14, 20, N); t.conf.chave = false; por(m, 'ana', 18, 15);
      rot(m, [[0.2, diz('Ana foge para o armazém e passa a tranca.')], [1, (q) => V.flagrar(q, npc(q, 'tome'), jog(q, 'ana'))], [1.6, anda('ana', 22, 15)], [3.2, anda('ana', 26, 15)], [4.1, (q) => { const p = q.mapa.portas.find((k) => k.id === 'p-loja'); p.aberta = false; p.trancada = true; q.mapa.versao++; V.som(q, 'batida', 23, 15.5, 8); V.contar(q, 'Ana trancou a porta do armazém.', 'bom'); }]]);
    } },
    { id: 'multidao', prova: true, nome: 'Sumir na multidão', caso: 8, ver: 'ana', foco: 'tome', gente: 'cheia', curto: 'No meio de três ou mais pessoas, a suspeita sobe bem mais devagar.', monta: (m) => {
      soTome(m); m.gente = []; m.fig = []; G.novaArea(m, 'patio', { nivel: 'cheia', faz: 'assiste' }); for (const f of m.fig) f.espera = 60;
      ficaEm(m, 'tome', 19, 18, Math.atan2(-4, -7)); por(m, 'ana', 9, 16);
      rot(m, [[0.2, diz('Todos assistem ao palco. Ana passa pelo meio deles, devagar.')], ...aPe('ana', 9, 16, 9, 14, 1, 1.3), ...aPe('ana', 9, 14, 15, 13, 3.6, 1.3), ...aPe('ana', 15, 13, 16, 9, 11.4, 1.1), [16.4, (q) => { if (!V.perseguido(q, jog(q, 'ana'))) V.contar(q, 'Atravessou no meio da gente. Correr tiraria essa proteção.', 'bom'); }]]);
    } },
    { id: 'escada', nome: 'Fugir pela escada', caso: 8, ver: 'ana', foco: 'tome', curto: 'O guarda para na boca da escada e pergunta a você.', monta: (m) => {
      soTome(m); ficaEm(m, 'tome', 17, 17, S); por(m, 'ana', 21, 21);
      rot(m, [[0.2, diz('Ana foge pela escada da cisterna.')], [1, (q) => V.flagrar(q, npc(q, 'tome'), jog(q, 'ana'))], [2, anda('ana', 25, 21)], [3.4, anda('ana', 27, 21)], [5, anda('ana', 10, 43)]]);
    } },
    { id: 'sino', prova: true, nome: 'A corda do sino', caso: 9, ver: 'ana', foco: 'tome', curto: 'O guarda corre para tocar o sino. Ana corta a corda antes.', monta: (m) => {
      soTome(m); const t = ficaEm(m, 'tome', 13, 14, S); t.conf.flagrar = 'alarme'; por(m, 'ana', 17, 23);
      rot(m, [[0.2, diz('Tomé, ao flagrar, vai ao alarme. O sino fica junto da casa da guarda.')], [1.2, (q) => V.flagrar(q, npc(q, 'tome'), jog(q, 'ana'))], [1.8, anda('ana', 19, 24)], [2.8, (q) => V.cortarCorda(q, jog(q, 'ana'))], [3.6, anda('ana', 15, 28)], [5.6, anda('ana', 11, 27)], [8.8, (q) => V.esconder(q, jog(q, 'ana'), 'carroca')]]);
    } },
    { id: 'camas', prova: true, nome: 'Oito recrutas, seis camas', caso: 11, vel: 2, ver: 'ana', curto: 'O botão da hora avisa antes; cada um pega uma cama livre.', monta: (m) => {
      semGente(m); m.npcs = m.npcs.filter((a) => !['nilo', 'cida'].includes(a.id));
      for (let i = 0; i < 8; i++) { const a = V.novaFicha(m, { id: 'rec' + i, nome: 'Recruta ' + (i + 1), letra: String(i + 1), cor: '#b98f4b', x: 11.5 + (i % 4), y: 13.5 + Math.floor(i / 4) }); V.darVida(m, a, 'trabalhador'); a.dia.D = a.dia.T = { faz: 'vaga', onde: { t: 'sala', id: 'patio' } }; const livre = [1, 2, 3, 4, 5, 6].map((k) => 'catre' + k).find((id) => V.usoDoMovel(m, id, 'N', a) === 0); a.dia.N = livre ? { faz: 'dorme', onde: { t: 'movel', id: livre } } : { faz: 'dorme', onde: { t: 'ponto', x: 7.5 - (i - 6) * 4, y: 4.4, olha: S } }; a.agindo = false; }
      rot(m, [[0.2, diz('Oito recrutas para seis catres. Veja o que o botão da Noite avisa antes.')], [2.5, (q) => { q.pedirHora = 'N'; }, false]]);
    } },
    { id: 'mao', prova: true, nome: 'Você agarra o guarda', caso: 12, ver: 'ana', foco: 'tome', curto: 'No meio da corrida, a sua mão vence. Devolver é um clique.', monta: (m) => {
      soTome(m); ficaEm(m, 'tome', 16, 16, O); por(m, 'ana', 10, 16);
      rot(m, [[0.2, diz('Tomé vai correr atrás da Ana. No meio, você o pega.')], [1, (q) => V.flagrar(q, npc(q, 'tome'), jog(q, 'ana'))], [2.2, anda('ana', 9, 21)], [3.6, (q) => { const a = npc(q, 'tome'); V.pegar(q, a); V.porNoChao(q, a, 17.5, 15.5); }, false], [9, diz('Ele fica aí até você clicar em "Devolver", ao lado dele.'), false]]);
    } },
    { id: 'luta', prova: true, nome: 'A luta começa com a ronda andando', caso: 13, ver: 'ana', curto: 'A multidão foge, os NPCs param e você decide quem entra.', monta: (m) => {
      por(m, 'ana', 17, 24); por(m, 'bia', 16, 24);
      rot(m, [[0.2, diz('Em 2 segundos começa uma luta no pátio.')], [2.2, (q) => V.comecarLuta(q, 17.5, 25.5), false]]);
    } },
    { id: 'aquele', nome: '"Falo com aquele ali"', caso: 14, ver: 'ana', estranha: 'proibida', curto: 'Um figurante vira ficha, com a mesma cara, no mesmo lugar.', monta: (m) => {
      por(m, 'ana', 12, 15);
      rot(m, [[0.2, diz('Aqui os guardas só estranham em área proibida. Ana aponta para alguém.')], [2.4, (q) => { const a = jog(q, 'ana'); const f = [...q.fig].sort((p, r) => V.dist(p, a) - V.dist(r, a))[0]; if (f) { const n = G.virarFicha(q, f); q.focar = n.id; n.saiEm = q.t + 6; V.falar(q, n, 'Eu? Pois não.', 5); } }, false]]);
    } },
    { id: 'pergunta', prova: true, nome: 'Antes de correr, ele pergunta', caso: 15, ver: 'ana', foco: 'tome', curto: 'A outra escolha de "Ao flagrar": a decisão fica com você.', monta: (m) => {
      soTome(m); const t = ficaEm(m, 'tome', 15, 16, O); t.conf.flagrar = 'pergunta'; por(m, 'ana', 11, 16);
      rot(m, [[0.2, diz('Com "Me pergunta", Tomé para e espera a sua ordem.')], [1.2, anda('ana', 12, 17)], [2, anda('ana', 12, 15)], [2.8, anda('ana', 11, 17)]]);
    } },
    { id: 'folego', prova: true, nome: 'Sem fôlego, ninguém alcança', caso: 15, ver: 'ana', foco: 'tome', curto: 'Fôlego desligado: o arrasto ganha de qualquer guarda.', monta: (m) => {
      soTome(m); m.cfg.folego.quando = 'nunca'; ficaEm(m, 'tome', 16, 17, O); por(m, 'ana', 10, 17);
      rot(m, [[0.2, diz('Fôlego desligado. Compare com "A caçada".')], [1, (q) => V.flagrar(q, npc(q, 'tome'), jog(q, 'ana'))], [2.3, anda('ana', 10, 8)], [4, anda('ana', 19, 11)], [5.6, anda('ana', 19, 29)], [7.4, anda('ana', 6, 32)], [9, diz('Ana cruzou o forte em quatro arrastos. Sem fôlego, perseguição é só susto.')]]);
    } },
    { id: 'secreta', nome: 'A sala secreta não se entrega', caso: 16, ver: 'ana', foco: 'tome', curto: 'Pancada forte na adega: ninguém de fora vira o rosto até você deixar.', estranha: 'proibida', monta: (m) => {
      // com o forte inteiro em volta: doze NPCs e a multidão, ninguém pode entregar a sala com o corpo
      ficaEm(m, 'tome', 7, 17, E); por(m, 'ana', 9, 20);
      rot(m, [[0.2, diz('Atrás do muro há uma adega secreta, com o Mudo dentro.')], [2.4, (q) => { V.som(q, 'batida', 4.5, 17.5, 24); V.barulho(q, { tipo: 'ruido', x: 4.5, y: 17.5, alc: 24 }); }, false], [5.5, diz('Pancada forte, e ninguém de fora se mexeu. Clique em "Deixar ouvirem" e veja a diferença.', 'bom'), false]]);
    } },
  ];

  /** `perfil`: como o robô joga, em "O grupo" ('cuidadoso' ou 'distraido'). */
  function situacao(id, semente, perfil) {
    const s = SITUACOES.find((q) => q.id === id) || SITUACOES[0];
    const m = montar(semente, { periodo: s.periodo, gente: s.gente, estranha: s.estranha });
    s.monta(m, semente, perfil);
    return { m, s };
  }
  function tique(m) { if (raiz.Robo) raiz.Robo.tique(m); if (!m.roteiro.length) return; for (const r of m.roteiro) if (!r.feito && m.t >= r.em) { r.feito = true; r.faz(m); } m.roteiro = m.roteiro.filter((r) => !r.feito); }
  /** Alguém pegou a ficha: o roteiro e o robô dela param. As outras do grupo seguem jogando, e o juiz da chegada continua valendo para ela. */
  const soltarRoteiro = (m, id) => { m.roteiro = m.roteiro.filter((r) => !r.j); if (m.robos) m.robos.delete(id); };

  const Cenario = { SITUACOES, RONDA_PATIO, RONDA_NORTE, RONDA_SUL, montar, prepararTravessia, situacao, tique, soltarRoteiro };
  raiz.Cenario = Cenario;
  if (typeof module !== 'undefined' && module.exports) module.exports = Cenario;
})(typeof window !== 'undefined' ? window : globalThis);

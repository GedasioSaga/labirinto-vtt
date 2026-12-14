/* Aba 3: olhar para baixo. Quem chega na beira vê o andar de baixo, pequeno e azulado, parado ou ao vivo. De longe, só o fundo escuro. */
(function () {
  'use strict';

  const { el, ic, faixa, escolha, liga, lombada, aviso, recado, telaViva, Movimento } = window.UI;
  const { tela, limitar, brilho } = window.Arte;
  const Mesa = window.Mesa;
  const { T, M } = Mesa;

  /* ------------------------------------------------------------ o andar de cima */

  const DEF_CIMA = {
    linhas: [
      'ggggggggggg',
      'ggggggvvvvg',
      'goooggvvvvg',
      'goooggvvvvg',
      'ggooggvvvvg',
      'ggggggggggg',
      'ggggggggggg',
    ],
    pisos: { g: 'madeira' }, chaoDoBuraco: 'g', semente: 5,
    moveis: [{ tipo: 'estante', x: 0.1, y: 0.1, w: 2.4, h: 0.6 }, { tipo: 'bau', x: 3.4, y: 0.1 }, { tipo: 'vaso', x: 10, y: 0 }, { tipo: 'tapete', x: 6.3, y: 5.3, w: 3.2, h: 1.4 }, { tipo: 'barril', x: 0, y: 6 }, { tipo: 'caixa', x: 10, y: 6 }],
  };
  const MURO = [0, 1, 2, 3, 4].map((y) => ({ x: 4, y, lado: 'd' }));
  const emPe = (muros) => { const planta = Mesa.planta({ ...DEF_CIMA, muros }); return { planta, img: Mesa.pintar(planta) }; };
  const CIMAS = { aberta: emPe([]), muro: emPe(MURO) };
  let cima = CIMAS.aberta;

  const ABERTURAS = {
    o: {
      nome: 'Buraco no chão', beira: 'na beira do buraco', centro: [2.6, 3.5],
      pontos: [[1.1, 2.3], [1.5, 2.02], [1.9, 2.14], [2.5, 1.96], [3.05, 2.12], [3.6, 2.02], [3.94, 2.36], [3.84, 2.9], [4.04, 3.4], [3.9, 4.05], [4.02, 4.6], [3.62, 4.95], [3.1, 4.84], [2.6, 5.0], [2.16, 4.8], [2.04, 4.2], [1.56, 4.02], [1.04, 3.86], [1.16, 3.2], [0.98, 2.8]],
    },
    v: { nome: 'Sacada do salão', beira: 'no parapeito da sacada', centro: [8, 3], pontos: [[6, 1], [10, 1], [10, 5], [6, 5]] },
  };
  const QUADRADOS = { o: [], v: [] };
  DEF_CIMA.linhas.forEach((l, y) => [...l].forEach((c, x) => { if (QUADRADOS[c]) QUADRADOS[c].push([x + 0.5, y + 0.5]); }));

  const CAIXA = {};
  for (const q of ['o', 'v']) {
    const xs = ABERTURAS[q].pontos.map((p) => p[0]);
    const ys = ABERTURAS[q].pontos.map((p) => p[1]);
    CAIXA[q] = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }

  /* ------------------------------------------------------------ os andares que podem ficar embaixo */

  // 'x' é a sala secreta e 'k' um cômodo com teto: nenhum dos dois sai para o jogador.
  function andarDeBaixo(dados, def) {
    const planta = Mesa.planta(def);
    return { ...dados, planta, imgMestre: Mesa.pintar(planta), imgJogador: Mesa.pintar(planta, { esconder: 'xk' }), prumo: { ...dados.encaixe }, caixa: { ...dados.caixas[0] } };
  }
  const EMBAIXO = {
    // O quadrado (x, y) de cima fica em cima do quadrado (x + encaixe.x, y + encaixe.y) de baixo.
    salao: andarDeBaixo({
      rotulo: 'Salão', legenda: 'Salão, 1º andar', secreto: false, o: 'o salão', encaixe: { x: 2, y: 1 }, caixas: [{ x: 4, y: 3 }, { x: 5, y: 4 }], secreta: [14, 3, 2, 3],
      ronda: { y: 4.5, de: 0.5, ate: 13.5 }, fichas: { guarda: { id: 'guarda', x: 10.5, y: 4.5 }, espiao: { id: 'espiao', x: 8.5, y: 3.5, escondido: true } },
    }, {
      linhas: [
        'hhhhhhhhhhhhhh  ',
        'hhhhhhhhhhhhhh  ',
        'hhhhhhhhhhhhhh  ',
        'hhhhhhhhhhhhhhxx',
        'hhhhhhhhhhhhhhxx',
        'hhhhhhhhhhhhhhxx',
        'hhhhhhhhhhhhhh  ',
        'hhhhhhhhhhhhhh  ',
        'kkkhhhhhhhhhhh  ',
        'kkkhhhhhhhhhhh  ',
      ],
      pisos: { h: 'pedra', k: 'terra', x: 'terra' }, semente: 41,
      portas: [{ x: 2, y: 8, lado: 'd', aberta: true }, { x: 13, y: 4, lado: 'd', aberta: false, secreta: true }],
      moveis: [
        { tipo: 'tapete', x: 7.2, y: 2.2, w: 4.6, h: 1.6, cor: '#8a3f3c' }, { tipo: 'mesa', x: 8, y: 6, w: 3, h: 1.3 }, { tipo: 'brasa', x: 12.4, y: 2.4 }, { tipo: 'brasa', x: 6.2, y: 6.6 }, { tipo: 'brasa', x: 1, y: 1.2 },
        { tipo: 'barril', x: 2.6, y: 6.3 }, { tipo: 'barril', x: 3.4, y: 6.8 }, { tipo: 'estante', x: 6, y: 0.1, w: 3, h: 0.6 }, { tipo: 'bau', x: 14.8, y: 4 }, { tipo: 'mesa', x: 0.2, y: 8.9, w: 1.8, h: 0.9 }, { tipo: 'vaso', x: 13, y: 9 },
      ],
    }),
    adega: andarDeBaixo({
      rotulo: 'Adega', legenda: 'Adega, secreta', secreto: true, o: 'a adega', encaixe: { x: 1, y: 1 }, caixas: [{ x: 3, y: 4 }, { x: 4, y: 3 }], secreta: [13, 1, 2, 3],
      ronda: { y: 5.5, de: 0.5, ate: 12.5 }, fichas: { guarda: { id: 'guarda', x: 9.5, y: 5.5 } },
    }, {
      linhas: [
        'hhhhhhhhhhhhh  ',
        'hhhhhhhhhhhhhxx',
        'hhhhhhhhhhhhhxx',
        'hhhhhhhhhhhhhxx',
        'hhhhhhhhhhhhh  ',
        'hhhhhhhhhhhhh  ',
        'hhhhhhhhhhhhh  ',
        'hhhhhhhhhhkkk  ',
        'hhhhhhhhhhkkk  ',
      ],
      pisos: { h: 'terra', k: 'pedra', x: 'pedra' }, semente: 63,
      portas: [{ x: 11, y: 6, lado: 'b', aberta: true }, { x: 12, y: 2, lado: 'd', aberta: false, secreta: true }],
      moveis: [
        { tipo: 'barril', x: 0.2, y: 0.1 }, { tipo: 'barril', x: 1.2, y: 0.1 }, { tipo: 'barril', x: 2.2, y: 0.1 }, { tipo: 'barril', x: 7, y: 2 }, { tipo: 'barril', x: 8, y: 2 }, { tipo: 'barril', x: 9, y: 2 }, { tipo: 'barril', x: 7, y: 3 },
        { tipo: 'mesa', x: 2.2, y: 6.4, w: 2.2, h: 1.1 }, { tipo: 'brasa', x: 5.6, y: 7.4 }, { tipo: 'brasa', x: 10.4, y: 0.3 }, { tipo: 'caixa', x: 8.6, y: 7.4 }, { tipo: 'caixa', x: 0.2, y: 7.6 }, { tipo: 'bau', x: 14, y: 2 }, { tipo: 'cama', x: 11.6, y: 7.1, w: 1.1, h: 1.7 },
      ],
    }),
  };
  let B = EMBAIXO.salao;

  /* ------------------------------------------------------------ as escolhas do mestre */

  const ALTURAS = {
    baixa: { tamanho: 80, desfoque: 0.6, escuro: 18, azul: 30 },
    media: { tamanho: 60, desfoque: 1.2, escuro: 34, azul: 55 },
    alta: { tamanho: 42, desfoque: 2.2, escuro: 46, azul: 72 },
  };
  const PADRAO = { fundo: 'andar', jeito: 'vivo', quem: 'beira', ...ALTURAS.media, segue: 70, gente: 'cor', sozinha: true };

  let E = { o: { ...PADRAO }, v: { ...PADRAO } };
  let aberta = 'v';

  const emCima = { bia: { id: 'bia', x: 8.5, y: 5.5 }, caio: { id: 'caio', x: 5.5, y: 5.5 } };
  let mem;
  let vista = [];
  const V = { cima: null, baixo: null, jog: null };
  let tc;
  let tb;
  let tj;
  let avisar;
  const no = {};
  const controles = [];

  /* ------------------------------------------------------------ o que a Bia alcança */

  const quadrado = (f) => [Math.floor(f.x), Math.floor(f.y)];
  /** De onde a Bia olha. Enquanto o mestre arrasta a ficha, ela continua vendo do lugar em que estava. */
  const olhoDaBia = () => emCima.bia.casa || emCima.bia;
  const enxergaDe = (q, campo) => QUADRADOS[q].some(([x, y]) => Mesa.dentro(campo, x, y));
  const enxerga = (q) => enxergaDe(q, vista);
  const jaViu = (q) => QUADRADOS[q].some(([x, y]) => mem.chao.has(Math.floor(x) + ',' + Math.floor(y)));
  /** Encostada na abertura, e sem parede no meio. */
  function naBeiraDe(q, olho, campo) {
    const [x, y] = quadrado(olho);
    return QUADRADOS[q].some(([a, b]) => Math.max(Math.abs(a - 0.5 - x), Math.abs(b - 0.5 - y)) === 1 && Mesa.dentro(campo, a, b));
  }
  const naBeira = (q) => naBeiraDe(q, olhoDaBia(), vista);
  const alcancaDe = (q, olho, campo) => (E[q].quem === 'beira' ? naBeiraDe(q, olho, campo) : enxergaDe(q, campo));
  const alcanca = (q) => alcancaDe(q, olhoDaBia(), vista);

  /** De onde se olha para dentro da abertura: quanto mais fundo, menos ele anda. Senão o salão escapa dela. */
  function focoDe(q, olho, segue = Movimento.reduzido ? 0 : E[q].segue) {
    const { centro } = ABERTURAS[q];
    const k = limitar((segue / 100) * Math.min(1, E[q].tamanho / 62), 0, 1);
    return [centro[0] + (olho.x - centro[0]) * k, centro[1] + (olho.y - centro[1]) * k];
  }
  /** Na vista do mestre, quando só a beira vale, o fundo para de andar na beira: de mais longe ninguém olha. */
  function focoDoMestre(q) {
    const { x, y } = emCima.bia;
    const { x0, y0, x1, y1 } = CAIXA[q];
    return focoDe(q, E[q].quem === 'beira' ? { x: limitar(x, x0 - 1, x1 + 1), y: limitar(y, y0 - 1, y1 + 1) } : emCima.bia);
  }
  const ultimoFoco = { o: null, v: null };
  /** Ao sair da beira o fundo some parado no último lugar de onde ela podia ver, sem andar mais. */
  function focoDaBia(q) {
    if (alcanca(q) || !ultimoFoco[q]) ultimoFoco[q] = focoDe(q, olhoDaBia());
    return ultimoFoco[q];
  }
  const estaNoSalao = (q, f) => !f.escondido && noPedaco(q, f) && B.planta.em(...quadrado(f)) === 'h';
  /** Quem, lá embaixo, aparece agora na tela da Bia por esta abertura. */
  function quemAparece(q) {
    const a = E[q];
    if (a.fundo !== 'andar' || a.jeito !== 'vivo' || !alcanca(q)) return [];
    const [fx, fy] = focoDe(q, olhoDaBia());
    const s = a.tamanho / 100;
    return Object.values(B.fichas).filter((f) => {
      const x = fx + (f.x - B.prumo.x - fx) * s;
      const y = fy + (f.y - B.prumo.y - fy) * s;
      return estaNoSalao(q, f) && Mesa.dentro(ABERTURAS[q].pontos, x, y) && Mesa.dentro(vista, x, y);
    });
  }
  const NOMES = { guarda: 'o guarda', espiao: 'o espião' };
  function oQueVe(q) {
    if (!enxerga(q)) return 'não enxerga ' + (q === 'o' ? 'o buraco' : 'a sacada');
    if (E[q].fundo === 'nenhum') return 'vê só o escuro';
    if (E[q].fundo !== 'andar') return 'vê o brilho lá no fundo';
    if (!alcanca(q)) return 'só vê o fundo escuro';
    const gente = quemAparece(q).map((f) => NOMES[f.id]);
    return 'vê ' + B.o + (gente.length ? (gente.length > 1 ? ', ' + gente.join(' e ') : ' e ' + gente[0]) : ', sem ninguém');
  }

  /* ------------------------------------------------------------ a foto e o ao vivo */

  function desenharCaixa(ctx, onde) {
    ctx.save();
    ctx.scale(1 / T, 1 / T);
    window.Arte.movel(ctx, { tipo: 'caixa', x: onde.x, y: onde.y }, T);
    ctx.restore();
  }

  const ALCANCE = 3.5; // quadrados em volta da abertura que entram na imagem
  function pedacoDe(qual) {
    const { x0, y0, x1, y1 } = CAIXA[qual];
    return { x: x0 + B.prumo.x - ALCANCE, y: y0 + B.prumo.y - ALCANCE, w: x1 - x0 + ALCANCE * 2, h: y1 - y0 + ALCANCE * 2 };
  }
  const noPedaco = (qual, f) => { const p = pedacoDe(qual); return f.x > p.x + 0.6 && f.y > p.y + 0.6 && f.x < p.x + p.w - 0.6 && f.y < p.y + p.h - 0.6; };

  /** O andar de baixo sem ninguém, e só o pedaço em volta da abertura: o resto dele não vai junto. */
  function pedacoVazio(qual) {
    const inteiro = tela(B.imgJogador.width, B.imgJogador.height);
    const i = inteiro.getContext('2d');
    i.drawImage(B.imgJogador, 0, 0);
    i.setTransform(T, 0, 0, T, M * T, M * T);
    desenharCaixa(i, B.caixa);
    const p = pedacoDe(qual);
    const c = tela(inteiro.width, inteiro.height);
    const ctx = c.getContext('2d');
    ctx.filter = 'blur(' + T * 0.45 + 'px)';
    ctx.fillStyle = '#000';
    ctx.fillRect((p.x + M + 1) * T, (p.y + M + 1) * T, (p.w - 2) * T, (p.h - 2) * T);
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(inteiro, 0, 0);
    return c;
  }

  const fotos = { o: null, v: null };
  function tirarFoto(qual) {
    fotos[qual] = { canvas: pedacoVazio(qual), caixa: { ...B.caixa }, versao: (fotos[qual] ? fotos[qual].versao : 0) + 1 };
  }

  /** Pequeno, azulado, escuro e borrado: a mesma conta para o chão e para as fichas. */
  function afundar(origem, a) {
    const c = tela(origem.width, origem.height);
    const ctx = c.getContext('2d');
    const k = a.tamanho / 100;
    ctx.filter = 'saturate(' + (1 - a.azul / 180) + ') blur(' + (a.desfoque / Math.max(0.3, k)) + 'px)';
    ctx.drawImage(origem, 0, 0);
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(52,104,184,' + (a.azul / 100) * 0.62 + ')';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(6,10,22,' + a.escuro / 100 + ')';
    ctx.fillRect(0, 0, c.width, c.height);
    return c;
  }

  const prontas = {};
  function fundoPronto(qual) {
    const a = E[qual];
    const vivo = a.jeito === 'vivo';
    const chave = [a.tamanho, a.azul, a.escuro, a.desfoque, vivo ? ['vivo', B.rotulo, B.prumo.x, B.prumo.y, B.caixa.x, B.caixa.y].join(',') : 'foto' + fotos[qual].versao].join('|');
    if (!prontas[qual] || prontas[qual].chave !== chave) prontas[qual] = { chave, canvas: afundar(vivo ? pedacoVazio(qual) : fotos[qual].canvas, a) };
    return prontas[qual].canvas;
  }

  const recortes = new Map();
  /** A ficha lá embaixo: com a letra, como em cima, ou só o vulto. */
  function fichaAfundada(id, a) {
    const chave = [id, a.tamanho, a.azul, a.escuro, a.desfoque, a.gente].join('|');
    if (recortes.has(chave)) return recortes.get(chave);
    if (recortes.size > 60) recortes.clear();
    const cor = a.gente === 'cor';
    const c = tela(192, 192);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath(); ctx.arc(102, 108, 50, 0, 7); ctx.fill();
    ctx.fillStyle = cor ? Mesa.FICHAS[id].cor : '#0d121d';
    ctx.beginPath(); ctx.arc(96, 96, 48, 0, 7); ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = cor ? '#ffffff' : '#39465c';
    ctx.stroke();
    if (cor) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 60px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(Mesa.FICHAS[id].nome[0], 96, 100);
    }
    const pronta = afundar(c, { ...a, escuro: cor ? a.escuro * 0.25 : 0, azul: a.azul * (cor ? 0.4 : 0.6) });
    recortes.set(chave, pronta);
    return pronta;
  }

  /**
   * Desenha uma abertura: a grossura do piso e, lá no fundo, o que se vê.
   * `foco` é o ponto que fica parado quando o fundo encolhe; `quanto` (0 a 1) é quanto do andar de baixo já apareceu; `dentroDe` limita o andar ao que a ficha enxerga.
   */
  const TONS_DO_PISO = ['#8a6a4c', '#6f543c', '#574332', '#42342a', '#302822', '#211d1d'];
  const FUNDO_DA_BEIRA = 1 - TONS_DO_PISO.length * 0.026; // depois da grossura do piso, sobra esta parte da abertura
  function desenharAbertura(ctx, qual, foco, { quanto = 1, dentroDe = null } = {}) {
    const ab = ABERTURAS[qual];
    const a = E[qual];
    const encolhida = (s) => ab.pontos.map(([x, y]) => [foco[0] + (x - foco[0]) * s, foco[1] + (y - foco[1]) * s]);
    ctx.save();
    Mesa.trilha(ctx, ab.pontos);
    ctx.clip();
    TONS_DO_PISO.forEach((cor, i) => { Mesa.trilha(ctx, encolhida(1 - i * 0.026)); ctx.fillStyle = cor; ctx.fill(); });
    Mesa.trilha(ctx, encolhida(FUNDO_DA_BEIRA));
    ctx.clip();
    ctx.fillStyle = a.fundo === 'andar' ? '#111b30' : '#0e1016';
    ctx.fillRect(-4, -4, cima.planta.w + 8, cima.planta.h + 8);
    if (a.fundo === 'andar' && quanto > 0) {
      const s = a.tamanho / 100;
      ctx.save();
      if (dentroDe) { Mesa.trilha(ctx, dentroDe); ctx.clip(); }
      ctx.globalAlpha = quanto;
      ctx.translate(foco[0], foco[1]);
      ctx.scale(s, s);
      ctx.translate(-foco[0] - B.prumo.x, -foco[1] - B.prumo.y);
      Mesa.colar(ctx, fundoPronto(qual));
      if (a.jeito === 'vivo') for (const f of Object.values(B.fichas)) if (estaNoSalao(qual, f)) ctx.drawImage(fichaAfundada(f.id, a), f.x - 0.75, f.y - 0.75, 1.5, 1.5);
      ctx.restore();
    } else if (a.fundo === 'brasa' || a.fundo === 'verde') {
      brilho(ctx, ab.centro[0], ab.centro[1], 2.5, a.fundo === 'brasa' ? [226, 108, 44] : [84, 176, 106], 0.85);
    }
    ctx.restore();
    // a sombra da beirada cai para dentro
    ctx.save();
    Mesa.trilha(ctx, ab.pontos);
    ctx.clip();
    ctx.strokeStyle = 'rgba(5,6,12,.62)';
    ctx.lineWidth = 0.7;
    ctx.filter = 'blur(9px)';
    Mesa.trilha(ctx, ab.pontos.map(([x, y]) => [x + 0.04, y + 0.06]));
    ctx.stroke();
    ctx.restore();
    if (qual === 'o') {
      Mesa.trilha(ctx, ab.pontos);
      ctx.lineJoin = 'round';
      ctx.lineWidth = 0.1;
      ctx.strokeStyle = '#4a3323';
      ctx.stroke();
      ctx.lineWidth = 0.04;
      ctx.strokeStyle = '#b98f62';
      ctx.stroke();
    }
  }

  /* ------------------------------------------------------------ de que pedaço lá de baixo os jogadores podem saber */

  const PX = 40; // pontos por quadrado na máscara
  const CANTOS = [0.02, 0.5, 0.98]; // em cada quadrado, de onde se olha: as pontas e o meio
  const campos = new Map(); // o que se enxerga de cada ponto do andar de cima
  function campoDe(x, y) {
    const chave = (cima === CIMAS.muro ? 'm' : 'a') + x + ',' + y;
    if (!campos.has(chave)) campos.set(chave, Mesa.visao(cima.planta, { x, y }));
    return campos.get(chave);
  }
  const alcances = { o: null, v: null };
  /**
   * Tudo o que pode aparecer por esta abertura, olhando de qualquer lugar que "De onde a ficha vê" permite.
   * É a conta de desenharAbertura ao contrário: o fundo encolhe na tela, então cabe mais dele do que o tamanho da abertura.
   * Vale também para quem usa "menos movimento", que olha sempre do meio.
   */
  function alcanceDe(q) {
    const a = E[q];
    const chave = [a.quem, a.tamanho, a.segue, cima === CIMAS.muro].join('|');
    if (alcances[q] && alcances[q].chave === chave) return alcances[q];
    const { x0, y0, x1, y1 } = CAIXA[q];
    const c = tela((x1 - x0 + ALCANCE * 2) * PX, (y1 - y0 + ALCANCE * 2) * PX);
    const ctx = c.getContext('2d');
    ctx.setTransform(PX, 0, 0, PX, (ALCANCE - x0) * PX, (ALCANCE - y0) * PX);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 0.24;
    ctx.lineJoin = 'round';
    const s = a.tamanho / 100;
    const abrir = (foco, campo) => {
      const deBaixo = (pontos, k) => pontos.map(([x, y]) => [foco[0] + (x - foco[0]) * k, foco[1] + (y - foco[1]) * k]);
      ctx.save();
      if (cima === CIMAS.muro) { Mesa.trilha(ctx, deBaixo(campo, 1 / s)); ctx.clip(); }
      Mesa.trilha(ctx, deBaixo(ABERTURAS[q].pontos, FUNDO_DA_BEIRA / s));
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };
    for (let y = 0; y < cima.planta.h; y += 1) {
      for (let x = 0; x < cima.planta.w; x += 1) {
        if (!cima.planta.pisavel(x, y)) continue;
        for (const dx of CANTOS) {
          for (const dy of CANTOS) {
            const olho = { x: x + dx, y: y + dy };
            const campo = campoDe(olho.x, olho.y);
            if (!alcancaDe(q, olho, campo)) continue;
            abrir(focoDe(q, olho, a.segue), campo);
            if (cima === CIMAS.muro) abrir(focoDe(q, olho, 0), campo);
          }
        }
      }
    }
    if (cima !== CIMAS.muro) abrir(ABERTURAS[q].centro, null);
    alcances[q] = { chave, canvas: c, x: x0 - ALCANCE, y: y0 - ALCANCE };
    return alcances[q];
  }

  let pintura = null;
  /** A área das duas aberturas no mapa de baixo, sem o que nunca sai para o jogador: sala secreta e cômodo com teto. */
  function areaPintada() {
    const quais = ['o', 'v'].filter((q) => E[q].fundo === 'andar');
    if (!quais.length) return null;
    const partes = quais.map(alcanceDe);
    const chave = [B.rotulo, B.prumo.x, B.prumo.y, ...quais, ...partes.map((p) => p.chave)].join('/');
    if (pintura && pintura.chave === chave) return pintura.canvas;
    const { w, h } = B.planta;
    const area = tela((w + M * 2) * PX, (h + M * 2) * PX);
    const ctx = area.getContext('2d');
    ctx.setTransform(PX, 0, 0, PX, M * PX, M * PX);
    ctx.beginPath();
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (B.planta.em(x, y) === 'h') ctx.rect(x - 0.14, y - 0.14, 1.28, 1.28);
    ctx.clip();
    for (const p of partes) ctx.drawImage(p.canvas, p.x + B.prumo.x, p.y + B.prumo.y, p.canvas.width / PX, p.canvas.height / PX);
    const c = tela(area.width, area.height);
    const f = c.getContext('2d');
    const tingida = (cor) => { const t = tela(area.width, area.height); const g = t.getContext('2d'); g.drawImage(area, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = cor; g.fillRect(0, 0, t.width, t.height); return t; };
    // o contorno fica do lado de dentro: a linha não promete mais do que dá para ver
    const linha = tingida('#a9d3ff');
    f.drawImage(linha, 0, 0);
    f.globalCompositeOperation = 'destination-in';
    const miolo = tela(area.width, area.height);
    const i = miolo.getContext('2d');
    i.fillStyle = '#000';
    i.fillRect(0, 0, miolo.width, miolo.height);
    i.globalCompositeOperation = 'destination-out';
    const dentro = tela(area.width, area.height);
    const d = dentro.getContext('2d');
    d.drawImage(area, 0, 0);
    d.globalCompositeOperation = 'destination-in';
    for (let k = 0; k < 8; k += 1) d.drawImage(area, Math.cos(k * 0.7854) * 3, Math.sin(k * 0.7854) * 3);
    i.drawImage(dentro, 0, 0);
    f.drawImage(miolo, 0, 0);
    f.globalCompositeOperation = 'source-over';
    f.globalAlpha = 0.3;
    f.drawImage(tingida('#5aa4f0'), 0, 0);
    pintura = { chave, canvas: c, area };
    return c;
  }

  /* ------------------------------------------------------------ as três vistas */

  function contorno(ctx, qual, cam, sim) {
    Mesa.trilha(ctx, ABERTURAS[qual].pontos);
    ctx.lineWidth = (sim ? 2.6 : 1.4) / cam.z;
    ctx.strokeStyle = sim ? '#f3ba66' : 'rgba(243,186,102,.45)';
    if (!sim) ctx.setLineDash([0.14, 0.1]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** A alça que avisa que o contorno se arrasta. */
  function alca(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#f3ba66';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1c1608';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let k = 0; k < 4; k += 1) { ctx.rotate(Math.PI / 2); ctx.moveTo(0, 0); ctx.lineTo(0, -5.4); ctx.moveTo(-1.9, -3.5); ctx.lineTo(0, -5.4); ctx.lineTo(1.9, -3.5); }
    ctx.stroke();
    ctx.restore();
  }

  const CINZA = '#2b2b2b';
  function desenharMestre() {
    let { ctx } = tc;
    Mesa.limpar(tc, CINZA);
    Mesa.noMapa(ctx, V.cima, tc);
    desenharAbertura(ctx, 'v', focoDoMestre('v'));
    Mesa.colar(ctx, cima.img);
    desenharAbertura(ctx, 'o', focoDoMestre('o'));
    contorno(ctx, 'o', V.cima, aberta === 'o');
    contorno(ctx, 'v', V.cima, aberta === 'v');
    Mesa.naTela(ctx, tc);
    for (const f of Object.values(emCima)) Mesa.ficha(ctx, V.cima, tc, f, { semNome: true });

    ({ ctx } = tb);
    Mesa.limpar(tb, CINZA);
    Mesa.noMapa(ctx, V.baixo, tb);
    Mesa.colar(ctx, B.imgMestre);
    desenharCaixa(ctx, B.caixa);
    const [sx, sy, sw, sh] = B.secreta;
    ctx.fillStyle = 'rgba(10,10,16,.34)';
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = '#f3ba66';
    ctx.lineWidth = 1.6 / V.baixo.z;
    ctx.setLineDash([0.2, 0.14]);
    ctx.strokeRect(sx + 0.08, sy + 0.08, sw - 0.16, sh - 0.16);
    ctx.setLineDash([]);
    const area = areaPintada();
    if (area) ctx.drawImage(area, -M, -M, area.width / PX, area.height / PX);
    ctx.save();
    ctx.translate(B.prumo.x, B.prumo.y);
    if (fantasma.quanto > 0.01) { ctx.globalAlpha = fantasma.quanto * 0.42; Mesa.colar(ctx, cima.img); ctx.globalAlpha = 1; }
    contorno(ctx, 'o', V.baixo, aberta === 'o');
    contorno(ctx, 'v', V.baixo, aberta === 'v');
    ctx.restore();
    Mesa.naTela(ctx, tb);
    for (const f of Object.values(B.fichas)) Mesa.ficha(ctx, V.baixo, tb, f, { apagada: Boolean(f.escondido), semNome: true });
    alca(ctx, ...Mesa.paraTela(V.baixo, tb, 10 + B.prumo.x, 1 + B.prumo.y));
  }

  let folha = null;
  /** A abertura na tela da Bia: só o pedaço que ela já viu; o que ela só lembra fica apagado e sem ninguém. */
  function aberturaDaBia(ctx, q) {
    if (!jaViu(q)) return;
    const { width, height } = tj.canvas;
    if (!folha || folha.width !== width || folha.height !== height) folha = tela(width, height);
    const f = folha.getContext('2d');
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.globalCompositeOperation = 'source-over';
    f.clearRect(0, 0, width, height);
    Mesa.noMapa(f, V.jog, tj);
    desenharAbertura(f, q, focoDaBia(q), { quanto: aparece[q], dentroDe: vista });
    f.globalCompositeOperation = 'source-atop';
    f.fillStyle = 'rgba(8,9,14,.55)';
    f.beginPath();
    f.rect(-60, -60, 160, 160);
    vista.forEach(([x, y], i) => f[i === 0 ? 'moveTo' : 'lineTo'](x, y));
    f.closePath();
    f.fill('evenodd');
    f.globalCompositeOperation = 'destination-in';
    f.drawImage(mem.canvas, -mem.folga, -mem.folga, mem.canvas.width / mem.escala, mem.canvas.height / mem.escala);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(folha, 0, 0);
  }

  function desenharJogador() {
    const { ctx } = tj;
    Mesa.limpar(tj, '#0a0b0f');
    aberturaDaBia(ctx, 'v');
    Mesa.comMemoria(ctx, tj, V.jog, cima.img, mem, vista);
    aberturaDaBia(ctx, 'o');
    Mesa.naTela(ctx, tj);
    if (Mesa.dentro(vista, emCima.caio.x, emCima.caio.y)) Mesa.ficha(ctx, V.jog, tj, emCima.caio);
    Mesa.ficha(ctx, V.jog, tj, emCima.bia);
  }

  // Quanto do andar de baixo já apareceu em cada abertura (chegar na beira clareia, não pula) e o andar de cima
  // transparente que ajuda a encaixar. Os dois só mudam de opacidade.
  const aparece = { o: 0, v: 0 };
  const fantasma = { quanto: 0, alvo: 0 };
  const DEPRESSA = 55; // ms para andar dois terços do caminho
  let antes = 0;
  function clarear(agora) {
    const k = 1 - Math.exp(-Math.min(50, agora - antes) / DEPRESSA);
    antes = agora;
    let falta = false;
    const rumo = (v, alvo) => { const n = v + (alvo - v) * k; if (Math.abs(alvo - n) < 0.01) return alvo; falta = true; return n; };
    for (const q of ['o', 'v']) aparece[q] = rumo(aparece[q], alcanca(q) ? 1 : 0);
    fantasma.quanto = rumo(fantasma.quanto, fantasma.alvo);
    return falta;
  }
  function semEsperar() { for (const q of ['o', 'v']) aparece[q] = alcanca(q) ? 1 : 0; fantasma.quanto = 0; fantasma.alvo = 0; }

  let pedido = 0;
  function pintar() {
    if (pedido) return;
    pedido = requestAnimationFrame((agora) => {
      pedido = 0;
      if (!tc.w || !tb.w || !tj.w || !V.jog) return;
      const falta = clarear(agora);
      desenharMestre();
      desenharJogador();
      mostrarVista();
      if (falta) pintar();
    });
  }

  function enquadrar() {
    if (!tc.w || !tb.w || !tj.w) return;
    V.cima = Mesa.enquadrar(cima.planta, tc, { esq: 4, dir: 4, cima: 34, baixo: 4 }, 60);
    V.baixo = Mesa.enquadrar(B.planta, tb, { esq: 4, dir: 4, cima: no.legendas.offsetHeight + 8, baixo: 40 }, 60);
    V.jog = Mesa.enquadrar(cima.planta, tj, { esq: 10, dir: 10, cima: 48, baixo: 24 }, 78);
    V.casa = { ...V.jog };
    pintar();
  }

  function olhar() { vista = Mesa.visao(cima.planta, emCima.bia); mem.ver(vista); }

  /* ------------------------------------------------------------ o que acontece lá embaixo */

  function guardaAnda() {
    const g = B.fichas.guarda;
    const { y, de, ate } = B.ronda;
    g.y = y;
    const rota = Mesa.caminho(B.planta, g, { x: g.x > (de + ate) / 2 ? de : ate, y });
    let viu = false;
    recado('O guarda atravessa ' + B.o + '. ' + (['o', 'v'].some((q) => alcanca(q) && E[q].jeito === 'vivo') ? 'A Bia só o vê enquanto ele passa pela abertura em que ela está olhando.' : 'A Bia não está olhando ao vivo por nenhuma abertura.'));
    Mesa.andar(g, rota, {
      velocidade: 3,
      passo: () => { viu = viu || ['o', 'v'].some((q) => quemAparece(q).includes(g)); pintar(); },
      fim: () => recado(viu ? 'O guarda atravessou e a Bia viu quando ele passou pela abertura.' : 'O guarda atravessou e a Bia não viu.'),
    });
  }

  function empurrarCaixa() {
    B.caixa = { ...B.caixas[B.caixa.x === B.caixas[0].x ? 1 : 0] };
    for (const q of ['o', 'v']) if (E[q].jeito === 'foto' && E[q].sozinha && E[q].fundo === 'andar') tirarFoto(q);
    const a = A();
    recado('Empurraram a caixa lá embaixo. ' + (a.fundo !== 'andar' ? '' : a.jeito === 'vivo' ? 'Ao vivo, o lugar novo já vale.' : a.sozinha ? 'O programa tirou outra foto sozinho.' : 'A foto ficou velha: nela a caixa continua no lugar antigo.'));
    atualizar();
    pintar();
  }

  function trocarEspiao() {
    const e = B.fichas.espiao;
    e.escondido = !e.escondido;
    mostrarEspiao();
    recado(e.escondido ? 'O espião sumiu da tela da Bia. Na sua ele fica, apagado.' : ['o', 'v'].some((q) => quemAparece(q).includes(e)) ? 'Você mostrou o espião. Agora a Bia também o vê, lá no fundo.' : 'Você mostrou o espião, mas de onde a Bia está ele não aparece.');
    pintar();
  }
  function mostrarEspiao() {
    const e = B.fichas.espiao;
    no.espiao.hidden = !e;
    if (e) no.espiao.textContent = e.escondido ? 'Mostrar espião' : 'Esconder espião';
  }

  /* ------------------------------------------------------------ o encaixe de um andar no outro */

  function encaixar(x, y) {
    const nx = limitar(Math.round(x), -6, B.planta.w - 5);
    const ny = limitar(Math.round(y), -3, B.planta.h - 4);
    if (nx === B.prumo.x && ny === B.prumo.y) return;
    B.prumo = { x: nx, y: ny };
    tirarFoto('o');
    tirarFoto('v');
    atualizar();
    pintar();
  }
  function contarEncaixe() {
    const fora = ['o', 'v'].some((q) => QUADRADOS[q].some(([x, y]) => B.planta.em(Math.floor(x + B.prumo.x), Math.floor(y + B.prumo.y)) !== 'h'));
    recado('Encaixe novo: mudou na hora o que a Bia ' + (['o', 'v'].some(alcanca) ? 'vê no fundo.' : 'vai ver quando chegar na beira.') + (fora ? ' Um pedaço da abertura caiu fora ' + B.o.replace(/^o /, 'do ').replace(/^a /, 'da ') + ': ali o fundo fica escuro.' : ''));
  }
  /** O contorno das aberturas, no mapa de baixo, se arrasta inteiro. */
  function pegarContorno(x, y) {
    const { prumo } = B;
    const na = ['o', 'v'].some((q) => Mesa.dentro(ABERTURAS[q].pontos, x - prumo.x, y - prumo.y));
    const naAlca = Math.hypot(x - prumo.x - 10, y - prumo.y - 1) < 0.6;
    if (!na && !naAlca) return null;
    return {
      mover(dx, dy) { fantasma.alvo = 1; encaixar(prumo.x + dx, prumo.y + dy); pintar(); },
      soltar() { fantasma.alvo = 0; contarEncaixe(); pintar(); },
    };
  }

  function trocarAndar(nome) {
    B = EMBAIXO[nome];
    for (const f of Object.values(B.fichas)) f.rumo = (f.rumo || 0) + 1;
    tirarFoto('o');
    tirarFoto('v');
    mostrarEspiao();
    atualizar();
    enquadrar();
    recado('Agora ' + B.o + ' fica embaixo. ' + (B.secreto ? 'Ela é um andar secreto, e quem olhar pela abertura vai vê-la.' : ['o', 'v'].some(alcanca) ? 'A tela da Bia já mudou.' : 'A Bia só vai notar quando chegar na beira.'));
  }

  /* ------------------------------------------------------------ a página */

  const A = () => E[aberta];
  const atualizar = () => {
    const a = A();
    controles.forEach((c) => c.atualizar());
    no.doAndar.hidden = a.fundo !== 'andar';
    no.daFoto.hidden = a.jeito !== 'foto';
    no.gente.hidden = a.jeito !== 'vivo';
    for (const linha of no.jeitos.querySelectorAll('[data-jeito]')) linha.dataset.vale = String(linha.dataset.jeito === a.jeito);
    no.secreto.hidden = !B.secreto;
    no.legendaDaArea.hidden = !['o', 'v'].some((q) => E[q].fundo === 'andar');
    const velha = a.jeito === 'foto' && fotos[aberta] && fotos[aberta].caixa.x !== B.caixa.x;
    no.velha.textContent = velha ? 'Esta foto está velha: algo mudou de lugar lá embaixo.' : 'A foto está igual ao andar de baixo.';
    no.velha.className = 'gr-nota ' + (velha ? 'gr-nota--ruim' : 'gr-nota--bom');
    no.legenda.textContent = B.legenda;
    no.desencaixado.hidden = B.prumo.x === B.encaixe.x && B.prumo.y === B.encaixe.y;
    mostrarVista();
  };
  function mostrarVista() {
    const texto = 'Agora a Bia ' + oQueVe(aberta) + '.';
    if (no.vista.textContent !== texto) no.vista.textContent = texto;
  }
  const guardar = (campo) => (v) => { A()[campo] = v; atualizar(); pintar(); };

  function trocarJeito(v) {
    const sumiu = quemAparece(aberta);
    A().jeito = v;
    if (v === 'foto' && fotos[aberta].caixa.x !== B.caixa.x && A().sozinha) tirarFoto(aberta);
    atualizar();
    const nomes = (lista) => lista.map((f) => NOMES[f.id]).join(' e ');
    const voltou = quemAparece(aberta);
    recado(ABERTURAS[aberta].nome + (v === 'foto' ? ', imagem parada: ' + (sumiu.length ? nomes(sumiu) + (sumiu.length > 1 ? ' sumiram' : ' sumiu') + ' da tela da Bia e o lugar ficou vazio. Clique em Ao vivo para voltar.' : 'ninguém aparece. O lugar continua lá embaixo, vazio.')
      : ', ao vivo: ' + (voltou.length ? nomes(voltou) + (voltou.length > 1 ? ' aparecem' : ' aparece') + ' na tela da Bia.' : 'quem passar embaixo da abertura aparece para quem estiver olhando.')));
    pintar();
  }

  function escolherAbertura(q, fala = true) {
    aberta = q;
    atualizar();
    if (fala) recado('Você escolheu: ' + ABERTURAS[q].nome.toLowerCase() + '. Cada abertura tem os seus próprios ajustes.');
    pintar();
  }

  function levarBia(x, y, direto) {
    const rota = Mesa.caminho(cima.planta, emCima.bia, { x, y });
    if (!rota) { avisar('Não há caminho até lá.'); return; }
    avisar('');
    if (direto) { Object.assign(emCima.bia, { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 }); olhar(); mostrarLugar(); pintar(); return; }
    Mesa.andar(emCima.bia, rota, { passo: () => { olhar(); pintar(); }, fim: mostrarLugar });
  }
  function mostrarLugar() {
    const perto = ['o', 'v'].find(naBeira);
    const longe = ['o', 'v'].filter(enxerga);
    recado(perto ? 'Bia está ' + ABERTURAS[perto].beira + ' e ' + oQueVe(perto) + '.' + (longe.length > 1 ? ' Na outra abertura, de longe, ela ' + oQueVe(perto === 'o' ? 'v' : 'o') + '.' : '')
      : longe.length ? 'Bia está longe da beira. ' + longe.map((q) => ABERTURAS[q].nome + ': ela ' + oQueVe(q) + '.').join(' ') : 'De onde a Bia está, a parede tapa as aberturas. Nada delas chega na tela dela.');
  }

  function montar(painel) {
    mem = Mesa.memoria(cima.planta);
    olhar();
    tirarFoto('o');
    tirarFoto('v');

    const qualAbertura = escolha('Qual abertura', [{ valor: 'v', rotulo: 'Sacada' }, { valor: 'o', rotulo: 'Buraco no chão' }], { ler: () => aberta, gravar: escolherAbertura, mostrarRotulo: false });
    const fundo = escolha('No fundo', [{ valor: 'nenhum', rotulo: 'Nada' }, { valor: 'brasa', rotulo: 'Brasa' }, { valor: 'verde', rotulo: 'Verde' }, { valor: 'andar', rotulo: 'Andar de baixo' }], { ler: () => A().fundo, gravar: (v) => { A().fundo = v; atualizar(); recado(v === 'andar' ? 'No fundo aparece o andar de baixo.' : v === 'nenhum' ? 'Fundo escuro, como é hoje.' : 'Fundo com brilho, como já existe hoje.'); pintar(); } });
    const jeito = escolha('Como mostrar', [{ valor: 'foto', rotulo: 'Imagem parada' }, { valor: 'vivo', rotulo: 'Ao vivo' }], { classe: '.gr-seg--grande', ler: () => A().jeito, gravar: trocarJeito });
    const quem = escolha('De onde a ficha vê', [{ valor: 'beira', rotulo: 'Só na beira' }, { valor: 'longe', rotulo: 'De qualquer lugar que enxergue' }], { classe: '.gr-seg--col', ler: () => A().quem, gravar: (v) => { A().quem = v; atualizar(); recado(v === 'beira' ? 'Só quem chega na beira vê o andar de baixo. De longe fica o fundo escuro.' : 'Quem enxerga a abertura já vê o andar de baixo, mesmo de longe. Parede no meio continua tapando.'); pintar(); } });
    const altura = escolha('Altura', [{ valor: 'baixa', rotulo: 'Baixa' }, { valor: 'media', rotulo: 'Média' }, { valor: 'alta', rotulo: 'Alta' }], {
      ler: () => (Object.entries(ALTURAS).find(([, h]) => Object.entries(h).every(([c, v]) => A()[c] === v)) || [null])[0],
      gravar: (v) => { Object.assign(A(), ALTURAS[v]); atualizar(); recado({ baixa: 'Baixa: o andar de baixo está logo ali.', media: 'Média: menor, mais azul e um pouco borrado.', alta: 'Alta: o andar de baixo virou miniatura. Dá para sentir a queda.' }[v]); pintar(); },
    });
    const andar = escolha('Qual andar fica embaixo', Object.entries(EMBAIXO).map(([valor, a]) => ({ valor, rotulo: a.secreto ? a.rotulo + ' (secreto)' : a.rotulo })), { ler: () => Object.keys(EMBAIXO).find((k) => EMBAIXO[k] === B), gravar: trocarAndar });
    const gente = escolha('Quem está lá embaixo aparece', [{ valor: 'cor', rotulo: 'Com cor e letra' }, { valor: 'vulto', rotulo: 'Só o vulto' }], { ler: () => A().gente, gravar: (v) => { A().gente = v; recado(v === 'cor' ? 'A Bia reconhece a ficha pela cor e pela letra.' : 'A Bia só sabe que tem alguém ali.'); atualizar(); pintar(); } });
    const sozinha = liga('Foto nova sozinha', { ajuda: 'Quando um móvel muda de lugar lá embaixo.', ler: () => A().sozinha, gravar: (v) => { A().sozinha = v; pintar(); } });
    const pct = (v) => v + '%';
    const tamanho = faixa('Tamanho', { min: 30, max: 100, formato: pct, ler: () => A().tamanho, gravar: guardar('tamanho') });
    const azul = faixa('Azul', { min: 0, max: 100, formato: pct, ler: () => A().azul, gravar: guardar('azul') });
    const escuro = faixa('Escuro', { min: 0, max: 80, formato: pct, ler: () => A().escuro, gravar: guardar('escuro') });
    const desfoque = faixa('Desfoque', { min: 0, max: 6, passo: 0.2, formato: (v) => (v === 0 ? 'nítido' : String(v).replace('.', ',') + ' px'), ler: () => A().desfoque, gravar: guardar('desfoque') });
    const segue = faixa('Mexe quando a ficha anda', { min: 0, max: 100, formato: (v) => (v === 0 ? 'parado' : v + '%'), ler: () => A().segue, gravar: guardar('segue') });
    controles.push(qualAbertura, fundo, jeito, quem, altura, andar, gente, sozinha, tamanho, azul, escuro, desfoque, segue);

    no.vista = el('p.gr-nota', { role: 'status' });
    no.jeitos = el('div.jeitos', null,
      el('p', { 'data-jeito': 'foto' }, el('span.jeitos__nome', null, el('b', null, 'Parada')), 'Cenário bonito. Nunca mostra quem está lá.'),
      el('p', { 'data-jeito': 'vivo' }, el('span.jeitos__nome', null, el('b', null, 'Ao vivo'), el('span.selo-recomendado', null, 'Recomendado')), 'Mostra o guarda andando. Pesa mais no computador do jogador.', el('span.jeitos__porque', null, 'Motivo: ver quem passa embaixo.')));
    no.jaExiste = el('p.gr-nota', null, 'O programa já faz o ao vivo entre pisos da mesma cena. A novidade é entre cenas diferentes.');
    no.secreto = el('p.gr-nota.gr-nota--ruim', { role: 'status', hidden: true }, 'Este andar é secreto: pela abertura os jogadores vão vê-lo.');
    no.legendaDaArea = el('span.legenda.legenda--area', null, el('i'), 'Daqui os jogadores podem ver');
    no.velha = el('p.gr-nota', { role: 'status' });
    no.daFoto = el('div.gr-subgrupo__dentro', { estilo: { paddingTop: '0' } }, no.velha,
      no.outraFoto = el('button.gr-bt.gr-bt--largo', { aoClicar: () => { tirarFoto(aberta); atualizar(); recado('Foto nova tirada e mandada. Quem estava lá embaixo não sai nela.'); pintar(); } }, ic('foto'), 'Tirar outra foto'), sozinha.no);
    no.gente = gente.no;
    no.desencaixado = el('button.gr-bt.gr-bt--largo', { aoClicar: () => { encaixar(B.encaixe.x, B.encaixe.y); recado('O encaixe voltou ao começo.'); } }, ic('desfazer'), 'Voltar o encaixe');
    no.doAndar = el('div.gr-subgrupo__dentro', { estilo: { paddingTop: '0' } }, jeito.no, no.jeitos, no.jaExiste, no.daFoto, quem.no, no.vista, altura.no,
      el('div.gr-campo', null, andar.no, no.secreto, el('p.gr-nota', null, 'Ver de cima não conta como visitar: o retrato do prédio continua em fumaça.'), el('p.gr-nota', null, 'No mapa de baixo, arraste o contorno para encaixar.'), no.desencaixado),
      el('details.gr-subgrupo', null, el('summary', null, ic('baixo'), 'Ajuste fino'), el('div.gr-subgrupo__dentro', null, no.gente, tamanho.no, azul.no, escuro.no, desfoque.no, segue.no)));

    const cCima = el('canvas.mapa', { 'aria-label': 'Andar de cima, na tela do mestre. Clique numa abertura para escolher.' });
    const cBaixo = el('canvas.mapa', { tabindex: '0', role: 'application', 'aria-label': 'Andar de baixo, na tela do mestre. Arraste as fichas. Arraste o contorno, ou use as setas, para encaixar com o andar de cima.' });
    const cJog = el('canvas.mapa', { tabindex: '0', role: 'application', 'aria-label': 'Tela da Bia. Clique no chão para andar, ou use as setas.' });
    no.espiao = el('button.gr-bt.gr-bt--p', { aoClicar: trocarEspiao });
    no.legenda = el('span.legenda');

    const vidroM = el('div.vidro', null, el('div.fundo-do-editor'),
      el('div.livro', null, lombada([['ficha', 'Ficha'], ['cena', 'Cena'], ['aventura', 'Aventura'], ['acervo', 'Acervo']], 'Ficha'),
        el('div.pagina', null, el('div.pagina__topo', null, el('h3', null, 'Abertura'), el('p', null, 'Galeria, 2º andar')),
          no.corpo = el('div.pagina__corpo.rola', null, el('section.gr-ficha', { 'aria-label': 'Abertura' }, qualAbertura.no, fundo.no, no.doAndar)))),
      el('div.duplo', null,
        el('div', null, cCima, el('span.legenda', null, 'Galeria, 2º andar')),
        el('div', null, cBaixo, no.legendas = el('div.legendas', null, no.legenda, no.legendaDaArea),
          el('div.duplo__acoes', null,
            el('button.gr-bt.gr-bt--p', { aoClicar: guardaAnda }, 'Guarda anda'),
            el('button.gr-bt.gr-bt--p', { aoClicar: empurrarCaixa }, 'Empurrar caixa'), no.espiao))));
    const zoom = (k) => () => { V.jog.z = limitar(V.jog.z * k, 28, 130); pintar(); };
    const vidroJ = el('div.vidro', null, cJog, el('div.pp-canto', null, el('span.pp-selo', null, 'Galeria')),
      el('div.pp-zoom', null,
        el('button', { 'aria-label': 'Aproximar', aoClicar: zoom(1.2) }, ic('mais')),
        el('button', { 'aria-label': 'Afastar', aoClicar: zoom(1 / 1.2) }, ic('menos')),
        el('button', { 'aria-label': 'Voltar ao começo da vista', aoClicar: () => { Object.assign(V.jog, V.casa); pintar(); } }, ic('mira'))));
    painel.append(
      el('section.tela', { 'aria-label': 'Tela do mestre' }, el('div.tela__cab', null, el('h2', null, 'Tela do mestre'), el('small', null, 'os dois andares, e a configuração da abertura')), vidroM),
      el('section.tela', { 'aria-label': 'Tela do jogador' }, el('div.tela__cab', null, el('h2', null, 'Tela da Bia'), el('small', null, 'clique no chão para andar, ou use as setas')), vidroJ));
    avisar = aviso(vidroJ);

    tc = telaViva(cCima, enquadrar);
    tb = telaViva(cBaixo, enquadrar);
    tj = telaViva(cJog, enquadrar);

    const largar = (planta, depois) => ({
      aoArrastar: (f, x, y) => { f.rumo = (f.rumo || 0) + 1; f.casa = f.casa || { x: f.x, y: f.y }; f.x = x; f.y = y; pintar(); },
      aoSoltar: (f, x, y) => {
        const { casa } = f;
        delete f.casa;
        if (planta().pisavel(Math.floor(x), Math.floor(y))) { f.x = Math.floor(x) + 0.5; f.y = Math.floor(y) + 0.5; depois(f); } else { Object.assign(f, casa); recado('Ali não tem chão. A ficha voltou.'); }
        pintar();
      },
    });
    Mesa.mexer(tc, () => V.cima, {
      fichas: () => Object.values(emCima), aoMexer: pintar, min: 16,
      aoClicar: (x, y) => { const q = ['o', 'v'].find((k) => Mesa.dentro(ABERTURAS[k].pontos, x, y)); if (q) escolherAbertura(q); },
      ...largar(() => cima.planta, (f) => { if (f.id === 'bia') { olhar(); mostrarLugar(); } else recado('Você pôs o Caio em outro lugar.'); }),
    });
    Mesa.mexer(tb, () => V.baixo, {
      fichas: () => Object.values(B.fichas), pegar: pegarContorno, aoMexer: pintar, min: 14,
      ...largar(() => B.planta, (f) => {
        const quemE = NOMES[f.id];
        recado(f.escondido ? 'Você moveu o espião. Escondido, ele não sai para a Bia em lugar nenhum.'
          : B.planta.em(...quadrado(f)) !== 'h' ? 'Você pôs ' + quemE + ' num cômodo com teto. De cima, a Bia não vê.'
            : 'Você pôs ' + quemE + ' em outro lugar. ' + (['o', 'v'].some((q) => quemAparece(q).includes(f)) ? 'A Bia já vê.' : 'De onde a Bia está, ele não aparece.'));
      }),
    });
    cBaixo.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      encaixar(B.prumo.x + d[0], B.prumo.y + d[1]);
      contarEncaixe();
    });
    Mesa.mexer(tj, () => V.jog, {
      aoMexer: pintar, min: 28, max: 130,
      aoClicar: (x, y) => {
        if (!mem.chao.has(Math.floor(x) + ',' + Math.floor(y)) || !mem.viu(x, y)) avisar('Você ainda não viu o que tem ali.');
        else if (['o', 'v'].some((k) => Mesa.dentro(ABERTURAS[k].pontos, x, y))) avisar('Aqui só dá para olhar. A queda é funda.');
        else if (cima.planta.pisavel(Math.floor(x), Math.floor(y))) levarBia(x, y);
      },
    });
    cJog.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const [x, y] = quadrado(emCima.bia);
      emCima.bia.rumo = (emCima.bia.rumo || 0) + 1;
      if (cima.planta.passa(x, y, x + d[0], y + d[1])) levarBia(x + d[0] + 0.5, y + d[1] + 0.5, true);
    });
    document.addEventListener('movimento', pintar);
  }

  function comecar({ o = {}, v = {}, abre = 'v', bia = [8.5, 5.5], caio = [5.5, 5.5], muro = false, caixaVelha = false }, texto) {
    E = { o: { ...PADRAO, ...o }, v: { ...PADRAO, ...v } };
    aberta = abre;
    cima = muro ? CIMAS.muro : CIMAS.aberta;
    B = EMBAIXO.salao;
    Object.assign(EMBAIXO.salao.fichas.guarda, { x: 10.5, y: 4.5 });
    Object.assign(EMBAIXO.salao.fichas.espiao, { x: 8.5, y: 3.5, escondido: true });
    Object.assign(EMBAIXO.adega.fichas.guarda, { x: 9.5, y: 5.5 });
    for (const a of Object.values(EMBAIXO)) {
      a.prumo = { ...a.encaixe };
      a.caixa = { ...a.caixas[0] };
      for (const f of Object.values(a.fichas)) { f.rumo = (f.rumo || 0) + 1; delete f.casa; }
    }
    for (const f of Object.values(emCima)) { f.rumo = (f.rumo || 0) + 1; delete f.casa; }
    Object.assign(ultimoFoco, { o: null, v: null });
    Object.assign(emCima.bia, { x: bia[0], y: bia[1] });
    Object.assign(emCima.caio, { x: caio[0], y: caio[1] });
    tirarFoto('o');
    tirarFoto('v');
    if (caixaVelha) B.caixa = { ...B.caixas[1] };
    mem = Mesa.memoria(cima.planta);
    olhar();
    semEsperar();
    mostrarEspiao();
    atualizar();
    enquadrar();
    recado(texto);
    no.corpo.scrollTop = 0;
    if (A().jeito === 'foto') no.outraFoto.scrollIntoView({ block: 'nearest' }); // o recado manda clicar nele
  }

  window.Abas = window.Abas || {};
  window.Abas.baixo = {
    montar,
    fingido: 'Fingido aqui: a rede entre as telas e os dois mapas, desenhados por código. A área pintada é calculada de verdade, com a mesma conta da tela da Bia.',
    situacoes: [
      { nome: 'Parada ou ao vivo', aplicar: () => comecar({}, 'A Bia está no parapeito e o guarda, embaixo dela. Clique em Imagem parada e olhe o guarda na tela da Bia.') },
      { nome: 'Só na beira', aplicar: () => comecar({ bia: [4.5, 3.5], caio: [0.5, 5.5] }, 'A Bia está na beira do buraco. Na sacada, de longe, só o fundo escuro. Clique perto do parapeito: o guarda aparece.') },
      { nome: 'Parede no meio', aplicar: () => comecar({ bia: [4.5, 2.5], caio: [8.5, 5.5], muro: true }, 'Tem uma parede entre a Bia e a sacada: na tela dela, nada do outro lado. Leve a ficha pela passagem de baixo.') },
      { nome: 'Espião escondido', aplicar: () => comecar({ bia: [5.5, 3.5], caio: [8.5, 5.5] }, 'Tem um espião embaixo da sacada. Na sua tela ele está apagado; na da Bia não chega nada dele, nem a sala secreta ao lado.') },
      { nome: 'A foto ficou velha', aplicar: () => comecar({ abre: 'o', bia: [4.5, 3.5], caio: [0.5, 5.5], o: { jeito: 'foto', sozinha: false }, v: { jeito: 'foto', sozinha: false }, caixaVelha: true }, 'Empurraram a caixa e a imagem parada do buraco continua antiga. Clique em Tirar outra foto.') },
    ],
  };
})();

/* Aba 2: o lado de fora. A paisagem só existe, para o jogador, por onde a ficha já olhou para fora. O resto é escuro. */
(function () {
  'use strict';

  const { el, ic, faixa, escolha, liga, lombada, aviso, recado, setasNoGrupo, novoId, telaViva, Movimento } = window.UI;
  const { tela, PAISAGENS, limitar } = window.Arte;
  const Mesa = window.Mesa;

  /* ------------------------------------------------------------ os dois andares de exemplo */

  // 'x' é a sala secreta: o jogador recebe a planta sem ela até a ficha olhar para dentro.
  const LUGARES = {
    forte: {
      cena: 'Forte do Penhasco, 3º andar',
      nomes: { a: 'Salão', b: 'Quarto', c: 'Oficina', d: 'Despensa', s: 'Sacada', x: 'Sala secreta' },
      secreta: { x0: 7, y0: 1, x1: 9, y1: 3 }, // quadrados da sala secreta
      foraDela: [5.5, 1.5], // para onde a ficha vai se a sala sumir com ela dentro
      def: {
        linhas: [
          'bbbbccc    ',
          'bbbbcccxx  ',
          'bbbbcccxx  ',
          'aaaaaaa    ',
          'aaaaaaassss',
          'aaaaaaassss',
          'aaaaaaassss',
          'dddaaaassss',
          'dddssssssss',
          '   ssssssss',
        ],
        sacadas: 's', semente: 3,
        pisos: { a: 'madeira', b: 'madeiraEscura', c: 'pedra', d: 'pedra', s: 'pedraFria', x: 'terra' },
        portas: [
          { x: 1, y: 2, lado: 'b', aberta: true }, { x: 5, y: 2, lado: 'b', aberta: true }, { x: 1, y: 6, lado: 'b', aberta: false },
          { x: 6, y: 4, lado: 'd', aberta: true }, { x: 6, y: 5, lado: 'd', aberta: true }, { x: 6, y: 2, lado: 'd', aberta: false, secreta: true },
        ],
        janelas: [{ x: -1, y: 4, lado: 'd' }, { x: -1, y: 5, lado: 'd' }, { x: 1, y: -1, lado: 'b' }, { x: 2, y: -1, lado: 'b' }, { x: 5, y: -1, lado: 'b' }],
        moveis: [
          { tipo: 'tapete', x: 1.7, y: 3.9, w: 3, h: 2.2 }, { tipo: 'mesa', x: 2.2, y: 4.4, w: 2, h: 1.2 }, { tipo: 'estante', x: 2.2, y: 3.06, w: 2.2, h: 0.6 },
          { tipo: 'cama', x: 0.2, y: 0.2, w: 1.2, h: 1.9 }, { tipo: 'bau', x: 2.9, y: 1.8 }, { tipo: 'mesa', x: 4.1, y: 0.9, w: 0.9, h: 1.2 }, { tipo: 'brasa', x: 5.8, y: 0.5 },
          { tipo: 'barril', x: 4, y: 6.9 }, { tipo: 'barril', x: 4.8, y: 6.95 }, { tipo: 'vaso', x: 10, y: 4 }, { tipo: 'vaso', x: 10, y: 9 }, { tipo: 'vaso', x: 3, y: 9 },
          { tipo: 'bau', x: 8, y: 1.3 }, { tipo: 'barril', x: 7.1, y: 1 }, { tipo: 'caixa', x: 1, y: 8 }, { tipo: 'caixa', x: 1.9, y: 7.1 },
        ],
      },
    },
    grande: {
      cena: 'Forte do Penhasco, 2º andar',
      nomes: { a: 'Salão', c: 'Oficina', d: 'Despensa', s: 'Sacada', g: 'Corredor', e: 'Dormitório', f: 'Arsenal', h: 'Capela', x: 'Sala secreta' },
      secreta: { x0: 10, y0: 5, x1: 12, y1: 6 },
      foraDela: [8.5, 5.5],
      def: {
        linhas: [
          'eeeeefffffhhhh',
          'eeeeefffffhhhh',
          'eeeeefffffhhhh',
          'gggggggggggggg',
          'gggggggggggggg',
          'aaaaaaacccxx  ',
          'aaaaaaacccssss',
          'aaaaaaacccssss',
          'aaaaaaacccssss',
          'ddaaaaa   ssss',
          'dd            ',
        ],
        sacadas: 's', semente: 9,
        pisos: { a: 'madeira', c: 'pedra', d: 'pedra', s: 'pedraFria', g: 'pedra', e: 'madeiraEscura', f: 'terra', h: 'madeira', x: 'terra' },
        portas: [
          { x: 3, y: 4, lado: 'b', aberta: false, ala: true }, { x: 2, y: 2, lado: 'b', aberta: true }, { x: 7, y: 2, lado: 'b', aberta: false }, { x: 12, y: 2, lado: 'b', aberta: true },
          { x: 6, y: 6, lado: 'd', aberta: true }, { x: 9, y: 7, lado: 'd', aberta: true }, { x: 1, y: 8, lado: 'b', aberta: true }, { x: 9, y: 5, lado: 'd', aberta: false, secreta: true },
        ],
        janelas: [{ x: -1, y: 6, lado: 'd' }, { x: -1, y: 7, lado: 'd' }, { x: -1, y: 3, lado: 'd' }, { x: 13, y: 1, lado: 'd' }, { x: 13, y: 4, lado: 'd' }, { x: 2, y: -1, lado: 'b' }, { x: 12, y: -1, lado: 'b' }],
        moveis: [
          { tipo: 'cama', x: 0.2, y: 0.2, w: 1.1, h: 1.8 }, { tipo: 'cama', x: 3.6, y: 0.2, w: 1.1, h: 1.8 }, { tipo: 'caixa', x: 5.2, y: 0.2 }, { tipo: 'caixa', x: 8.8, y: 0.2 }, { tipo: 'barril', x: 5.2, y: 1.8 }, { tipo: 'estante', x: 6.4, y: 0.08, w: 2.2, h: 0.6 },
          { tipo: 'tapete', x: 11, y: 0.5, w: 2, h: 1.8 }, { tipo: 'brasa', x: 10.2, y: 0.2 }, { tipo: 'brasa', x: 5, y: 3 }, { tipo: 'brasa', x: 10, y: 3 }, { tipo: 'vaso', x: 13, y: 3 },
          { tipo: 'tapete', x: 1.4, y: 5.9, w: 3.2, h: 2.2 }, { tipo: 'mesa', x: 2, y: 6.4, w: 2, h: 1.2 }, { tipo: 'estante', x: 4.4, y: 5.08, w: 2.4, h: 0.6 }, { tipo: 'barril', x: 5.8, y: 8.9 },
          { tipo: 'mesa', x: 7.3, y: 5.2, w: 1.6, h: 0.9 }, { tipo: 'caixa', x: 8.9, y: 8 }, { tipo: 'bau', x: 10.9, y: 5 }, { tipo: 'vaso', x: 13, y: 6 }, { tipo: 'vaso', x: 13, y: 9 }, { tipo: 'barril', x: 0.1, y: 10 },
        ],
      },
    },
  };

  /* ------------------------------------------------------------ as escolhas do mestre */

  const ALTURAS = {
    baixa: { tamanho: 140, desfoque: 2, escuro: 26, mexe: 32, fundura: 32 },
    media: { tamanho: 100, desfoque: 4, escuro: 34, mexe: 16, fundura: 55 },
    alta: { tamanho: 72, desfoque: 6, escuro: 42, mexe: 7, fundura: 90 },
  };
  const PADRAO = { liga: true, paisagem: 'ceu', ...ALTURAS.media, beirada: true, onde: 'lembra', borda: 0.6 };
  let E = { ...PADRAO };
  let minhaImagem = null;

  /* ------------------------------------------------------------ o mundo */

  let lugar = LUGARES.forte;
  let portas = []; // as mesmas portas valem para a planta do mestre e a do jogador
  let planta;
  let plantaDoJogador;
  let baseDoMestre;
  let baseDoJogador;
  let imgMestre;
  let imgJogador;
  let achou = false; // a Bia já olhou para dentro da sala secreta
  let chaoVisto;
  let ceuVisto; // a paisagem que ela já viu, bem além da borda do andar
  let paredeVista = new Set(); // salas cuja parede de fora ela viu
  let portasDela = new Map(); // como a Bia viu cada porta pela última vez
  let vista = [];
  const fichas = { bia: { id: 'bia', x: 9.5, y: 7.5 }, caio: { id: 'caio', x: 4.6, y: 3.5 } };

  const M = { cam: null };
  const J = { cam: null };
  let tm;
  let tj;
  let avisar;
  const no = {};
  const controles = [];

  const passagem = () => portas.find((p) => p.secreta);
  const quadrado = (f) => [Math.floor(f.x), Math.floor(f.y)];

  /** Basta uma fresta: se a ficha enxerga qualquer ponto de dentro, achou. */
  function enxergaASala() {
    if (!passagem().aberta) return false;
    const v = Mesa.visao(planta, fichas.bia);
    const s = lugar.secreta;
    for (let y = s.y0 + 0.25; y < s.y1; y += 0.25) for (let x = s.x0 + 0.25; x < s.x1; x += 0.25) if (Mesa.dentro(v, x, y)) return true;
    return false;
  }

  const bases = new Map();
  function base(chave, m) {
    if (!bases.has(chave)) bases.set(chave, Mesa.pintar(m, { semPortas: true }));
    return bases.get(chave);
  }
  function montarPlantas() {
    const def = { ...lugar.def, portas };
    planta = Mesa.planta(def);
    plantaDoJogador = achou ? planta : Mesa.planta({
      ...def, linhas: def.linhas.map((l) => l.replace(/x/g, ' ')), portas: portas.filter((p) => !p.secreta), moveis: def.moveis.filter((o) => def.linhas[Math.floor(o.y)][Math.floor(o.x)] !== 'x'),
    });
    baseDoMestre = base(lugar.cena, planta);
    baseDoJogador = achou ? baseDoMestre : base(lugar.cena + ' sem a sala', plantaDoJogador);
  }
  function porPortas() {
    imgMestre = Mesa.comPortas(baseDoMestre, planta, (p) => p.aberta);
    imgJogador = Mesa.comPortas(baseDoJogador, plantaDoJogador, (p) => (portasDela.has(p) ? portasDela.get(p) : null));
  }

  function olhar() {
    if (!achou && enxergaASala()) {
      achou = true;
      montarPlantas();
      // ela se lembrava de paisagem ali: a lembrança velha sai e não revela a sala inteira
      const s = lugar.secreta;
      for (const m of [chaoVisto, ceuVisto]) m.tirar(s.x0 + 0.12, s.y0 - 0.15, s.x1 + 0.15, s.y1 + 0.15);
    }
    vista = Mesa.visao(plantaDoJogador, fichas.bia);
    chaoVisto.ver(vista, plantaDoJogador);
    ceuVisto.ver(vista, plantaDoJogador);
    for (let y = 0; y < planta.h; y += 1) for (let x = 0; x < planta.w; x += 1) if (plantaDoJogador.em(x, y) !== ' ' && plantaDoJogador.em(x, y + 1) === ' ' && Mesa.dentro(vista, x + 0.5, y + 1.2)) paredeVista.add(x + ',' + y);
    let mudouPorta = false;
    for (const p of plantaDoJogador.portas) {
      if (portasDela.get(p) === p.aberta || !Mesa.ladosDaPorta(p).some((l) => Mesa.dentro(vista, l.x, l.y))) continue;
      portasDela.set(p, p.aberta);
      mudouPorta = true;
    }
    if (mudouPorta || !imgJogador) porPortas();
  }

  /** O jogador já tinha passeado por estes pontos antes de a cena abrir. */
  function lembrarDe(pontos) {
    chaoVisto = Mesa.memoria(planta);
    ceuVisto = Mesa.memoria(planta, { escala: 12, folga: 24, contorno: 0 });
    paredeVista = new Set();
    portasDela = new Map();
    const agora = [fichas.bia.x, fichas.bia.y];
    for (const [x, y] of [...pontos, agora]) { Object.assign(fichas.bia, { x, y }); olhar(); }
    porPortas();
  }

  /** O que a tela da Bia mostra neste ponto é paisagem? A resposta sai só do que ela já tem. */
  function paisagemNaTelaDela(x, y) {
    if (!E.liga || plantaDoJogador.em(Math.floor(x), Math.floor(y)) !== ' ') return false;
    return E.onde === 'lembra' ? ceuVisto.viu(x, y) : Mesa.dentro(vista, x, y);
  }

  /* ------------------------------------------------------------ a paisagem */

  const paisagens = new Map();
  function paisagemCrua(nome) {
    if (nome === 'minha') return minhaImagem;
    if (!paisagens.has(nome)) paisagens.set(nome, PAISAGENS[nome]());
    return paisagens.get(nome);
  }

  const LADRILHO = { w: 1200, h: 830 };
  const CRESCE = { ceu: 1.45, telhados: 1.45, mar: 1.45, minha: 1.3 };
  let pronta = { chave: '', canvas: null };
  /** A paisagem já desfocada e escurecida, espelhada para nunca acabar na borda. */
  function paisagemPronta() {
    const chave = [E.paisagem, E.desfoque, E.escuro, minhaImagem ? minhaImagem.width : 0].join('|');
    if (pronta.chave === chave) return pronta.canvas;
    const { w, h } = LADRILHO;
    const crua = paisagemCrua(E.paisagem);
    const um = tela(w, h);
    const u = um.getContext('2d');
    const k = Math.max(w / crua.width, h / crua.height) * 1.08;
    u.filter = E.desfoque > 0 ? 'blur(' + E.desfoque + 'px)' : 'none';
    u.drawImage(crua, (w - crua.width * k) / 2, (h - crua.height * k) / 2, crua.width * k, crua.height * k);
    u.filter = 'none';
    u.fillStyle = 'rgba(7,9,16,' + E.escuro / 100 + ')';
    u.fillRect(0, 0, w, h);
    const c = tela(w * 2, h * 2);
    const ctx = c.getContext('2d');
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      ctx.setTransform(sx, 0, 0, sy, sx < 0 ? w * 2 : 0, sy < 0 ? h * 2 : 0);
      ctx.drawImage(um, 0, 0);
    }
    pronta = { chave, canvas: c };
    return c;
  }

  function pintarPaisagem(ctx, t, cam, casa) {
    const mexe = Movimento.reduzido ? 0 : E.mexe / 100;
    const z = Math.pow(cam.z / casa.z, mexe);
    const s = Math.max(t.w / LADRILHO.w, t.h / LADRILHO.h) * CRESCE[E.paisagem] * (E.tamanho / 100) * z;
    const x = t.w / 2 - (cam.x - casa.x) * cam.z * mexe - LADRILHO.w * s * 0.5;
    const y = t.h / 2 - (cam.y - casa.y) * cam.z * mexe - LADRILHO.h * s * 0.5;
    const padrao = ctx.createPattern(paisagemPronta(), 'repeat');
    padrao.setTransform(new DOMMatrix([s, 0, 0, s, x, y]));
    ctx.fillStyle = padrao;
    ctx.fillRect(0, 0, t.w, t.h);
  }

  /* ------------------------------------------------------------ a beirada: a parede do prédio descendo */

  const R = 32; // px por quadrado da folha da beirada
  const FOLGA = 4;
  function silhueta(m, cor, serve, cresce) {
    const c = tela((m.w + FOLGA * 2) * R, (m.h + FOLGA * 2) * R);
    const ctx = c.getContext('2d');
    ctx.setTransform(R, 0, 0, R, FOLGA * R, FOLGA * R);
    ctx.fillStyle = cor;
    for (let y = 0; y < m.h; y += 1) for (let x = 0; x < m.w; x += 1) if (m.em(x, y) !== ' ' && serve(x, y)) ctx.fillRect(x - cresce, y - cresce, 1 + cresce * 2, 1 + cresce * 2);
    return c;
  }

  function fazerBeirada(m, serve) {
    const passos = 30;
    const fundo = (E.fundura / 100) * 2.6;
    const c = tela((m.w + FOLGA * 2) * R, (m.h + FOLGA * 2) * R);
    const ctx = c.getContext('2d');
    const sombra = silhueta(m, '#04060b', serve, 0.08);
    ctx.filter = 'blur(21px)';
    ctx.globalAlpha = 0.85;
    ctx.drawImage(sombra, 0, fundo * R * 0.5);
    ctx.drawImage(sombra, 0, 6);
    ctx.filter = 'none';
    const tons = ['#7b6f64', '#6a5f57', '#584f4b', '#464044', '#33323b', '#22242e'].map((cor) => silhueta(m, cor, serve, 0.09));
    const junta = silhueta(m, '#2c2728', serve, 0.09);
    for (let k = passos; k >= 1; k -= 1) {
      const t = k / passos;
      ctx.globalAlpha = t > 0.55 ? Math.pow(1 - (t - 0.55) / 0.45, 1.4) * 0.5 : 1;
      ctx.drawImage(k % 5 === 0 ? junta : tons[Math.min(5, Math.floor(t * 7))], 0, t * fundo * R);
    }
    ctx.globalAlpha = 1;
    return c;
  }

  const guardadas = {};
  function guardada(nome, chave, fazer) {
    if (!guardadas[nome] || guardadas[nome].chave !== chave) guardadas[nome] = { chave, canvas: fazer() };
    return guardadas[nome].canvas;
  }
  const colarFolha = (ctx, c) => ctx.drawImage(c, -FOLGA, -FOLGA, c.width / R, c.height / R);

  /* ------------------------------------------------------------ por onde ela já olhou para fora */

  /** A máscara da paisagem. A borda amolece só para dentro: nunca aparece céu onde a ficha não olhou. */
  function mascara() {
    const so = E.onde === 'vista';
    return guardada('mascara', [lugar.cena, so, E.borda, chaoVisto.versao, ceuVisto.versao].join('|'), () => {
      const { escala, folga } = ceuVisto;
      const c = tela(ceuVisto.canvas.width, ceuVisto.canvas.height);
      const ctx = c.getContext('2d');
      if (so) {
        ctx.setTransform(escala, 0, 0, escala, folga * escala, folga * escala);
        ctx.fillStyle = '#000';
        Mesa.trilha(ctx, vista);
        ctx.fill();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      } else ctx.drawImage(ceuVisto.canvas, 0, 0);
      if (E.borda > 0) {
        const avesso = tela(c.width, c.height);
        const a = avesso.getContext('2d');
        a.fillStyle = '#000';
        a.fillRect(0, 0, c.width, c.height);
        a.globalCompositeOperation = 'destination-out';
        a.drawImage(c, 0, 0);
        ctx.globalCompositeOperation = 'destination-out';
        ctx.filter = 'blur(' + E.borda * escala * 0.5 + 'px)';
        for (let k = 0; k < 3; k += 1) ctx.drawImage(avesso, 0, 0);
        ctx.filter = 'none';
      }
      return c;
    });
  }

  let folhaDeFora = null;
  function pintarForaDaBia(ctx) {
    const { width, height } = tj.canvas;
    if (!folhaDeFora || folhaDeFora.width !== width || folhaDeFora.height !== height) folhaDeFora = tela(width, height);
    const f = folhaDeFora.getContext('2d');
    f.globalCompositeOperation = 'source-over';
    f.setTransform(1, 0, 0, 1, 0, 0);
    f.clearRect(0, 0, width, height);
    Mesa.naTela(f, tj);
    pintarPaisagem(f, tj, J.cam, J.casa);
    Mesa.noMapa(f, J.cam, tj);
    if (E.beirada) {
      const visto = (x, y) => chaoVisto.chao.has(x + ',' + y) || paredeVista.has(x + ',' + y);
      colarFolha(f, guardada('beiradaJogador', [lugar.cena, E.fundura, chaoVisto.chao.size, paredeVista.size, achou].join('|'), () => fazerBeirada(plantaDoJogador, visto)));
    }
    // o que ela só lembra fica mais apagado, como o chão
    f.save();
    f.filter = 'blur(' + 0.12 * J.cam.z * tj.dpr + 'px)';
    f.fillStyle = 'rgba(8,9,14,.5)';
    f.beginPath();
    f.rect(-60, -60, 160, 160);
    vista.forEach(([x, y], i) => f[i === 0 ? 'moveTo' : 'lineTo'](x, y));
    f.closePath();
    f.fill('evenodd');
    f.restore();
    f.globalCompositeOperation = 'destination-in';
    const { folga, escala, canvas } = ceuVisto;
    f.drawImage(mascara(), -folga, -folga, canvas.width / escala, canvas.height / escala);
    // debaixo do chão que ela conhece não passa paisagem nenhuma
    f.globalCompositeOperation = 'destination-out';
    f.fillStyle = '#000';
    f.beginPath();
    for (let y = 0; y < plantaDoJogador.h; y += 1) for (let x = 0; x < plantaDoJogador.w; x += 1) if (plantaDoJogador.em(x, y) !== ' ') f.rect(x, y, 1, 1);
    f.fill();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(folhaDeFora, 0, 0);
  }

  /* ------------------------------------------------------------ as duas telas */

  const CINZA = '#2b2b2b';
  const ESCURO = '#0a0b0f';

  function desenharMestre() {
    const { ctx } = tm;
    const s = lugar.secreta;
    const soEu = !achou;
    Mesa.limpar(tm, CINZA);
    Mesa.naTela(ctx, tm);
    if (E.liga) pintarPaisagem(ctx, tm, M.cam, M.casa);
    Mesa.noMapa(ctx, M.cam, tm);
    if (E.liga && E.beirada) colarFolha(ctx, guardada('beiradaMestre', E.fundura + '|' + lugar.cena, () => fazerBeirada(planta, () => true)));
    Mesa.colar(ctx, imgMestre);
    if (soEu) {
      ctx.fillStyle = 'rgba(10,10,16,.34)';
      ctx.fillRect(s.x0, s.y0, s.x1 - s.x0, s.y1 - s.y0);
      ctx.strokeStyle = '#f3ba66';
      ctx.lineWidth = 2 / M.cam.z;
      ctx.setLineDash([0.16, 0.12]);
      ctx.strokeRect(s.x0 + 0.06, s.y0 + 0.06, s.x1 - s.x0 - 0.12, s.y1 - s.y0 - 0.12);
      ctx.setLineDash([]);
    }
    Mesa.naTela(ctx, tm);
    for (const f of Object.values(fichas)) Mesa.ficha(ctx, M.cam, tm, f);
    if (soEu) {
      const [x, y] = Mesa.paraTela(M.cam, tm, (s.x0 + s.x1) / 2, s.y0);
      etiqueta(ctx, 'Só você vê', x, y - 5);
    }
  }

  function etiqueta(ctx, texto, x, y) {
    ctx.save();
    ctx.font = '500 11.5px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(texto).width + 14;
    ctx.fillStyle = 'rgba(19,16,12,.94)';
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 18, w, 19, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(224,164,74,.5)';
    ctx.stroke();
    ctx.fillStyle = '#f3ba66';
    ctx.textAlign = 'center';
    ctx.fillText(texto, x, y - 4.6);
    ctx.restore();
  }

  function desenharJogador() {
    const { ctx } = tj;
    Mesa.limpar(tj, ESCURO);
    if (E.liga) pintarForaDaBia(ctx);
    else {
      Mesa.noMapa(ctx, J.cam, tj);
      ctx.fillStyle = '#17171b';
      Mesa.trilha(ctx, vista);
      ctx.fill();
    }
    Mesa.comMemoria(ctx, tj, J.cam, imgJogador, chaoVisto, vista);
    Mesa.naTela(ctx, tj);
    // num lugar que ela não conhece, a ficha do Caio também não sai
    if (plantaDoJogador.em(...quadrado(fichas.caio)) !== ' ' && Mesa.dentro(vista, fichas.caio.x, fichas.caio.y)) Mesa.ficha(ctx, J.cam, tj, fichas.caio);
    Mesa.ficha(ctx, J.cam, tj, fichas.bia);
  }

  let pedido = 0;
  function pintar() {
    if (pedido) return;
    pedido = requestAnimationFrame(() => {
      pedido = 0;
      if (!tm.w || !tj.w || !M.cam || !J.cam) return;
      desenharMestre();
      desenharJogador();
    });
  }

  function enquadrar() {
    if (!tm.w || !tj.w) return;
    const esq = tm.canvas.parentElement.querySelector('.livro').getBoundingClientRect().width + 18;
    M.cam = Mesa.enquadrar(planta, tm, { esq, dir: 10, cima: 52, baixo: 62 }, 66);
    J.cam = Mesa.enquadrar(planta, tj, { esq: 12, dir: 12, cima: 20, baixo: 24 }, 64);
    M.casa = { ...M.cam };
    J.casa = { ...J.cam };
    seguir(true);
    pintar();
  }

  /** A câmera do jogador acompanha a ficha, sem largar o andar. Pelo relógio, para dar no mesmo em qualquer tela. */
  let ultimoPasso = 0;
  function seguir(jaLa) {
    const agora = performance.now();
    const ms = Math.min(50, agora - ultimoPasso);
    ultimoPasso = agora;
    if (J.cam.solta) return;
    const ax = J.casa.x + (fichas.bia.x - J.casa.x) * 0.24;
    const ay = J.casa.y + (fichas.bia.y - J.casa.y) * 0.2;
    const k = jaLa || Movimento.reduzido ? 1 : 1 - Math.exp(-ms / 170);
    J.cam.x += (ax - J.cam.x) * k;
    J.cam.y += (ay - J.cam.y) * k;
  }

  let assentando = 0;
  function assentar() {
    cancelAnimationFrame(assentando);
    const ate = performance.now() + 750;
    const quadro = () => { seguir(false); pintar(); if (performance.now() < ate) assentando = requestAnimationFrame(quadro); };
    assentando = requestAnimationFrame(quadro);
  }

  /* ------------------------------------------------------------ andar e abrir porta */

  function levarBia(x, y, { direto = false, aoChegar = mostrarLugar } = {}) {
    const rota = Mesa.caminho(plantaDoJogador, fichas.bia, { x, y });
    if (!rota) { avisar('Não há caminho até lá.'); return; }
    avisar('');
    J.cam.solta = false;
    const chegou = () => { aoChegar(); assentar(); };
    if (direto || rota.length === 0) { Object.assign(fichas.bia, { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 }); olhar(); chegou(); return; }
    Mesa.andar(fichas.bia, rota, { passo: () => { olhar(); seguir(false); pintar(); }, fim: chegou });
  }

  function trocarPorta(p) {
    p.aberta = !p.aberta;
    porPortas();
    olhar();
    mostrarPassagem();
    pintar();
  }

  /** A Bia vai até a porta e mexe nela. */
  function usarPorta(p) {
    const ida = Mesa.ladosDaPorta(p).map((l) => ({ l, rota: Mesa.caminho(plantaDoJogador, fichas.bia, l) })).filter((k) => k.rota).sort((a, b) => a.rota.length - b.rota.length)[0];
    if (!ida) { avisar('Não há caminho até lá.'); return; }
    levarBia(ida.l.x, ida.l.y, { aoChegar: () => {
      trocarPorta(p);
      recado(!p.aberta ? 'Bia fechou a porta. O que ela já viu continua na tela, mais apagado.'
        : p.ala ? 'Bia abriu a porta da ala. O chão aparece onde era escuro, nunca onde era céu. Clique no corredor para entrar.' : 'Bia abriu a porta e já vê um pedaço do outro lado.');
    } });
  }

  function mostrarLugar() {
    const l = plantaDoJogador.em(...quadrado(fichas.bia));
    no.lugar.textContent = lugar.nomes[l] || 'Salão';
    const textos = {
      s: 'Bia está na sacada. O vazio começa no parapeito e a ficha não passa dele.',
      a: 'Bia está no salão. O céu que ela já viu continua lá, mais apagado.',
      b: 'Bia está no quarto. Pela janela ela vê mais um pedaço do lado de fora.',
      c: achou ? 'Bia está na oficina, ao lado da passagem aberta.' : 'Bia está na oficina, ao lado da sala secreta. A tela dela não mostra nada diferente.',
      d: 'Bia está na despensa. Sem janela, ela não vê nada lá de fora.',
      g: 'Bia está no corredor da ala. O que ela ainda não viu continua escuro.',
      e: 'Bia está no dormitório. Só pela janela aparece céu.',
      f: 'Bia está no arsenal. Sem janela, sem céu.',
      h: 'Bia está na capela. Só pela janela aparece céu.',
      x: 'Bia entrou na sala secreta. Só agora ela existe na tela da jogadora.',
    };
    recado(textos[l] || '');
  }

  /* ------------------------------------------------------------ parece chão? */

  // Uma falha só já engana. Arrumar mexe apenas no que está errado.
  const ENGANOS = [
    { porque: 'ela anda junto com o mapa', tem: () => E.mexe > 55, campo: 'mexe' },
    { porque: 'está nítida', tem: () => E.desfoque < 1.5, campo: 'desfoque' },
    { porque: 'está tão clara quanto o andar', tem: () => E.escuro < 15, campo: 'escuro' },
    { porque: 'falta a beirada', tem: () => !E.beirada, campo: 'beirada' },
  ];
  const juntar = (lista) => (lista.length < 2 ? lista.join('') : lista.slice(0, -1).join(', ') + ' e ' + lista[lista.length - 1]);

  function mostrarRisco() {
    const enganos = ENGANOS.filter((e) => e.tem());
    const ruim = enganos.length > 0;
    no.risco.className = 'gr-nota ' + (ruim ? 'gr-nota--ruim' : 'gr-nota--bom');
    no.risco.textContent = ruim ? 'Parece chão: ' + juntar(enganos.map((e) => e.porque)) + '.' : 'Os ajustes estão bons. Confira na tela da Bia.';
    no.arrumar.hidden = !ruim;
  }

  function arrumar() {
    const enganos = ENGANOS.filter((e) => e.tem());
    for (const e of enganos) E[e.campo] = PADRAO[e.campo];
    atualizar();
    const feito = { mexe: 'quase parada', desfoque: 'desfocada', escuro: 'mais escura', beirada: 'com a beirada' };
    mudou('Arrumado: ' + juntar(enganos.map((e) => feito[e.campo])) + '. Confira na tela da Bia.');
  }

  function mudou(texto) {
    mostrarRisco();
    no.resumo.textContent = E.liga ? { ceu: 'Céu alto', telhados: 'Telhados', mar: 'Mar', minha: 'A sua' }[E.paisagem] : 'Desligado';
    no.corpo.hidden = !E.liga;
    if (texto) recado(texto);
    pintar();
  }

  /** Devolve verdadeiro se a Bia estava dentro quando a sala sumiu. */
  function trocarPassagem() {
    const p = passagem();
    p.aberta = !p.aberta;
    let tirada = false;
    if (!p.aberta) {
      achou = false;
      montarPlantas();
      if (plantaDoJogador.em(...quadrado(fichas.bia)) === ' ') { fichas.bia.rumo = (fichas.bia.rumo || 0) + 1; Object.assign(fichas.bia, { x: lugar.foraDela[0], y: lugar.foraDela[1] }); tirada = true; }
      // a tela dela volta a ser a de antes, sem a sala
      lembrarDe(lugar.passeio);
    } else {
      porPortas();
      if (enxergaASala()) olhar(); // sem ver a sala, a tela dela nem é refeita
    }
    mostrarPassagem();
    J.cam.solta = false;
    assentar();
    mostrarLugar();
    recado(achou ? 'Você abriu a passagem. A Bia está de frente para ela e já vê um pedaço da sala.' : p.aberta ? 'Você abriu a passagem. Na tela da Bia nada muda até a ficha olhar para dentro.'
      : 'Você escondeu a sala de novo: na tela da jogadora ela não existe mais.' + (tirada ? ' A Bia estava dentro e foi para a oficina.' : ''));
  }
  function mostrarPassagem() {
    const aberta = passagem().aberta;
    no.passagem.replaceChildren(ic(aberta ? 'olhoFechado' : 'olho'), aberta ? 'Esconder a sala de novo' : 'Abrir a passagem secreta');
  }

  /* ------------------------------------------------------------ a página */

  const ESCOLHAS = [['ceu', 'Céu alto'], ['telhados', 'Telhados à noite'], ['mar', 'Mar com neblina']];

  function miniaturas() {
    const id = novoId();
    const entrada = el('input.so-leitor', { type: 'file', accept: 'image/*', tabindex: '-1', 'aria-label': 'Imagem da paisagem' });
    const minha = el('span.miniatura__vazia', null, ic('mais'));
    const botoes = ESCOLHAS.map(([valor, nome]) => {
      const mini = tela(150, 96);
      const crua = paisagemCrua(valor);
      mini.getContext('2d').drawImage(crua, crua.width * 0.2, crua.height * 0.2, crua.width * 0.55, crua.height * 0.55, 0, 0, 150, 96);
      return el('button.miniatura', { role: 'radio', 'data-valor': valor, aoClicar: () => { E.paisagem = valor; atualizar(); mudou('A paisagem agora é ' + nome.toLowerCase() + '. Mudou nas duas telas.'); } }, mini, nome);
    });
    const sua = el('button.miniatura', { role: 'radio', 'data-valor': 'minha', aoClicar: () => { if (minhaImagem && E.paisagem !== 'minha') { E.paisagem = 'minha'; atualizar(); mudou('Voltou a sua imagem.'); } else entrada.click(); } }, minha, 'Enviar a minha');
    entrada.addEventListener('change', () => {
      const arquivo = entrada.files[0];
      if (!arquivo) return;
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1440 / Math.max(img.width, img.height));
        minhaImagem = tela(Math.max(2, Math.round(img.width * k)), Math.max(2, Math.round(img.height * k)));
        minhaImagem.getContext('2d').drawImage(img, 0, 0, minhaImagem.width, minhaImagem.height);
        URL.revokeObjectURL(img.src);
        const mini = tela(150, 96);
        const e = Math.max(150 / minhaImagem.width, 96 / minhaImagem.height);
        mini.getContext('2d').drawImage(minhaImagem, (150 - minhaImagem.width * e) / 2, (96 - minhaImagem.height * e) / 2, minhaImagem.width * e, minhaImagem.height * e);
        sua.replaceChildren(mini, 'A minha');
        pronta.chave = '';
        E.paisagem = 'minha';
        atualizar();
        mudou('A sua imagem virou a paisagem desta cena.');
      };
      img.onerror = () => { URL.revokeObjectURL(img.src); recado('Esse arquivo não abriu como imagem. Nada mudou.'); };
      img.src = URL.createObjectURL(arquivo);
      entrada.value = '';
    });
    const todos = [...botoes, sua];
    const grupo = el('div.miniaturas', { role: 'radiogroup', 'aria-labelledby': id, estilo: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' } }, ...todos);
    setasNoGrupo(grupo, botoes);
    const atualizarEscolha = () => todos.forEach((b) => { const sim = b.dataset.valor === E.paisagem; b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim || b === sua ? 0 : -1; });
    atualizarEscolha();
    return { no: el('div.gr-campo', null, el('span.gr-campo__rot', { id }, 'Paisagem'), grupo, entrada), atualizar: atualizarEscolha };
  }

  const atualizar = () => controles.forEach((c) => c.atualizar());
  const guardar = (campo) => (v) => { E[campo] = v; altura.atualizar(); mudou(); };
  let altura;

  function montar(painel) {
    portas = lugar.def.portas.map((p) => ({ ...p }));
    montarPlantas();
    lembrarDe([]);

    const ligado = liga('Paisagem em volta do andar', { ler: () => E.liga, gravar: (v) => { E.liga = v; mudou(v ? 'A paisagem voltou.' : 'Sem paisagem: o fundo volta a ser o cinza liso de hoje.'); } });
    const minis = miniaturas();
    altura = escolha('Altura', [{ valor: 'baixa', rotulo: 'Baixa' }, { valor: 'media', rotulo: 'Média' }, { valor: 'alta', rotulo: 'Alta' }], {
      ler: () => (Object.entries(ALTURAS).find(([, h]) => Object.entries(h).every(([c, v]) => E[c] === v)) || [null])[0],
      gravar: (v) => { Object.assign(E, ALTURAS[v]); atualizar(); mudou({ baixa: 'Baixa: lá fora está perto, maior e mais nítido.', media: 'Média: mais longe, desfocado e quase parado.', alta: 'Alta: lá fora ficou pequeno e longe, e a parede do prédio desce fundo.' }[v]); },
    });
    const pct = (v) => v + '%';
    const tamanho = faixa('Tamanho da paisagem', { min: 40, max: 250, formato: pct, ler: () => E.tamanho, gravar: guardar('tamanho') });
    const desfoque = faixa('Desfoque', { min: 0, max: 14, passo: 0.5, formato: (v) => (v === 0 ? 'nítida' : String(v).replace('.', ',') + ' px'), ler: () => E.desfoque, gravar: guardar('desfoque') });
    const escuro = faixa('Escuro', { min: 0, max: 85, formato: pct, ler: () => E.escuro, gravar: guardar('escuro') });
    const mexe = faixa('Mexe junto com a vista', { min: 0, max: 100, formato: (v) => (v === 0 ? 'parada' : v + '%'), ler: () => E.mexe, gravar: guardar('mexe') });
    const beirada = liga('Beirada', { ajuda: 'A parede do prédio desce embaixo do andar.', ler: () => E.beirada, gravar: (v) => { E.beirada = v; fundura.campo.disabled = !v; mudou(v ? 'A parede do prédio voltou a descer.' : 'Sem a beirada, o andar parece colado na paisagem.'); } });
    const fundura = faixa('Fundura da beirada', { min: 10, max: 100, formato: pct, ler: () => E.fundura, gravar: guardar('fundura') });
    const onde = escolha('Onde o jogador vê', [{ valor: 'lembra', rotulo: 'Por onde já olhou para fora' }, { valor: 'vista', rotulo: 'Só onde olha agora' }], { classe: '.gr-seg--col', ler: () => E.onde, gravar: (v) => { E.onde = v; mudou(v === 'lembra' ? 'O céu que a ficha já viu fica na tela, mais apagado.' : 'O céu só aparece por onde a ficha olha para fora agora.'); } });
    const borda = faixa('Borda do escuro', { min: 0, max: 2, passo: 0.1, formato: (v) => (v === 0 ? 'seca' : String(v).replace('.', ',') + ' quadrados'), ler: () => E.borda, gravar: guardar('borda') });
    controles.push(ligado, minis, altura, tamanho, desfoque, escuro, mexe, beirada, fundura, onde, borda, { atualizar: () => { fundura.campo.disabled = !E.beirada; } });

    no.risco = el('p.gr-nota', { role: 'status' });
    no.arrumar = el('button.gr-bt.gr-bt--latao.gr-bt--largo', { aoClicar: arrumar }, 'Arrumar');
    no.resumo = el('span.gr-ficha__resumo');
    no.corpo = el('div.gr-subgrupo__dentro', { estilo: { paddingTop: '0' } }, minis.no, altura.no, no.risco, no.arrumar,
      el('details.gr-subgrupo', null, el('summary', null, ic('baixo'), 'Ajuste fino'),
        el('div.gr-subgrupo__dentro', null, tamanho.no, desfoque.no, escuro.no, mexe.no, beirada.no, fundura.no, el('hr.gr-divisa'), onde.no, borda.no)));

    no.passagem = el('button.gr-bt', { estilo: { position: 'absolute', right: '10px', bottom: '12px', zIndex: '2' }, aoClicar: trocarPassagem });

    const canvasM = el('canvas.mapa', { 'aria-label': 'Mapa do mestre. Arraste a ficha para mudar de lugar, clique numa porta para abrir, arraste o chão para mover a vista.' });
    const canvasJ = el('canvas.mapa', { tabindex: '0', role: 'application', 'aria-label': 'Tela da Bia. Clique no chão para andar e na porta para abrir, ou use as setas.' });
    no.cena = el('p');
    no.placa = el('span');
    const vidroM = el('div.vidro', null, canvasM,
      el('div.livro', null, lombada([['ficha', 'Ficha'], ['cena', 'Cena'], ['aventura', 'Aventura'], ['acervo', 'Acervo']], 'Cena'),
        el('div.pagina', null, el('div.pagina__topo', null, el('h3', null, 'Cena'), no.cena),
          no.pagina = el('div.pagina__corpo.rola', null,
            el('div.gr-ficha.gr-ficha--fechada', { 'aria-hidden': 'true' }, el('p.gr-ficha__cab', null, 'Ambiente da cena', el('span.gr-ficha__resumo', null, 'Dia'))),
            el('section.gr-ficha', { 'aria-label': 'Lado de fora' }, el('p.gr-ficha__cab', null, el('span.gr-ficha__med', null, ic('janela')), 'Lado de fora', no.resumo), ligado.no, no.corpo),
            el('div.gr-ficha.gr-ficha--fechada', { 'aria-hidden': 'true' }, el('p.gr-ficha__cab', null, 'Camadas')),
          ))),
      el('div.placa', null, no.placa), no.passagem);

    no.lugar = el('span.pp-selo', null, 'Sacada');
    const zoom = (k) => () => { J.cam.z = limitar(J.cam.z * k, 24, 110); pintar(); };
    const vidroJ = el('div.vidro', null, canvasJ, el('div.pp-canto', null, no.lugar),
      el('div.pp-zoom', null,
        el('button', { 'aria-label': 'Aproximar', aoClicar: zoom(1.2) }, ic('mais')),
        el('button', { 'aria-label': 'Afastar', aoClicar: zoom(1 / 1.2) }, ic('menos')),
        el('button', { 'aria-label': 'Voltar para a minha ficha', aoClicar: () => { J.cam.solta = false; J.cam.z = J.casa.z; assentar(); } }, ic('mira'))));

    painel.append(
      el('section.tela', { 'aria-label': 'Tela do mestre' }, el('div.tela__cab', null, el('h2', null, 'Tela do mestre'), el('small', null, 'a configuração mora na página Cena')), vidroM),
      el('section.tela', { 'aria-label': 'Tela do jogador' }, el('div.tela__cab', null, el('h2', null, 'Tela da Bia'), el('small', null, 'clique no chão para andar e na porta para abrir')), vidroJ));
    avisar = aviso(vidroJ);

    tm = telaViva(canvasM, enquadrar);
    tj = telaViva(canvasJ, enquadrar);

    Mesa.mexer(tm, () => M.cam, {
      fichas: () => Object.values(fichas), aoMexer: pintar,
      aoClicar: (x, y, f) => {
        const p = f ? null : Mesa.portaPerto(planta, x, y);
        if (!p) return;
        if (p.secreta) { trocarPassagem(); return; }
        trocarPorta(p);
        const sabe = portasDela.get(p) === p.aberta;
        recado('Você ' + (p.aberta ? 'abriu' : 'fechou') + ' a porta. ' + (sabe ? 'A Bia está vendo e a tela dela mudou junto.' : 'A Bia não está vendo: a tela dela não mudou.'));
      },
      aoArrastar: (f, x, y) => { f.rumo = (f.rumo || 0) + 1; f.casa = f.casa || { x: f.x, y: f.y }; f.x = x; f.y = y; pintar(); },
      aoSoltar: (f, x, y) => {
        const cx = Math.floor(x);
        const cy = Math.floor(y);
        const m = f.id === 'bia' && !passagem().aberta ? plantaDoJogador : planta;
        if (!m.pisavel(cx, cy)) {
          Object.assign(f, f.casa);
          recado(planta.pisavel(cx, cy) ? 'Abra a passagem antes de pôr a Bia ali.' : 'Ali é o lado de fora: não tem chão. A ficha voltou.');
        } else { f.x = cx + 0.5; f.y = cy + 0.5; if (f.id === 'bia') { olhar(); mostrarLugar(); J.cam.solta = false; assentar(); } else recado('Você pôs o Caio em outro lugar.'); }
        delete f.casa;
        pintar();
      },
    });
    const portaVista = (p) => p && portasDela.has(p);
    Mesa.mexer(tj, () => J.cam, {
      aoMexer: pintar,
      aoClicar: (x, y) => {
        const p = Mesa.portaPerto(plantaDoJogador, x, y);
        if (portaVista(p)) usarPorta(p);
        else if (chaoVisto.chao.has(Math.floor(x) + ',' + Math.floor(y)) && chaoVisto.viu(x, y)) levarBia(x, y);
        else avisar(paisagemNaTelaDela(x, y) ? 'Ali é o lado de fora. Não dá para pisar.' : 'Você ainda não viu o que tem ali.');
      },
    });
    canvasJ.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      const [x, y] = quadrado(fichas.bia);
      const [ax, ay] = [x + d[0], y + d[1]];
      if (plantaDoJogador.passa(x, y, ax, ay)) { fichas.bia.rumo = (fichas.bia.rumo || 0) + 1; J.cam.solta = false; levarBia(ax + 0.5, ay + 0.5, { direto: true }); return; }
      const p = Mesa.portaPerto(plantaDoJogador, x + 0.5 + d[0] / 2, y + 0.5 + d[1] / 2, 0.2);
      if (p) usarPorta(p);
      else if (plantaDoJogador.em(ax, ay) === ' ' && plantaDoJogador.sacadas.has(plantaDoJogador.em(x, y))) avisar('O parapeito segura. Depois dele é só o vazio.');
    });
    document.addEventListener('movimento', pintar);
    mostrarPassagem();
    mudou();
  }

  function comecar(mudancas, { onde = 'forte', em, lembra, caio }, texto) {
    E = { ...PADRAO, ...mudancas };
    achou = false;
    lugar = LUGARES[onde];
    lugar.passeio = lembra;
    portas = lugar.def.portas.map((p) => ({ ...p }));
    montarPlantas();
    for (const f of Object.values(fichas)) { f.rumo = (f.rumo || 0) + 1; delete f.casa; }
    Object.assign(fichas.bia, { x: em[0], y: em[1] });
    Object.assign(fichas.caio, { x: caio[0], y: caio[1] });
    lembrarDe(lembra);
    atualizar();
    mostrarPassagem();
    no.cena.textContent = lugar.cena;
    no.placa.textContent = lugar.cena;
    no.pagina.scrollTop = 0;
    enquadrar();
    mostrarLugar();
    mudou(texto);
  }

  window.Abas = window.Abas || {};
  window.Abas.fora = {
    montar,
    limpar: () => { minhaImagem = null; const b = document.querySelector('#painel-fora [data-valor=minha]'); if (b) b.replaceChildren(el('span.miniatura__vazia', null, ic('mais')), 'Enviar a minha'); },
    fingido: 'Fingido aqui: a rede entre as telas, o resto da página Cena e as paisagens, desenhadas por código. A visão da ficha e o que ela já viu são calculados de verdade.',
    situacoes: [
      { nome: 'Sacada no céu alto', aplicar: () => comecar({}, { em: [9.5, 7.5], lembra: [[3.5, 5.5], [2.5, 1.5], [5.5, 0.5], [4.5, 9.5]], caio: [4.6, 3.6] }, 'Bia está na sacada e vê o vale lá embaixo. O céu só aparece por onde ela já olhou para fora; o resto fica escuro.') },
      { nome: 'Telhados à noite', aplicar: () => comecar({ paisagem: 'telhados', ...ALTURAS.baixa }, { em: [8.5, 8.5], lembra: [[3.5, 4.5], [10.5, 4.5]], caio: [5.5, 5.5] }, 'Mesma planta, outra cena: a cidade dorme lá embaixo, pequena e longe.') },
      { nome: 'Andar grande', aplicar: () => comecar({}, { onde: 'grande', em: [3.5, 7.5], lembra: [[8.5, 7.5], [13.5, 6.5], [12.5, 8.5]], caio: [5.5, 6.5] }, 'Falta explorar a ala de cima. Na tela da Bia ela é só escuro, sem céu. Clique na porta que leva para lá.') },
      { nome: 'O erro: parece chão', aplicar: () => comecar({ paisagem: 'telhados', tamanho: 140, desfoque: 0, escuro: 0, mexe: 100, beirada: false, borda: 0 }, { em: [8.5, 8.5], lembra: [[3.5, 4.5], [10.5, 4.5]], caio: [5.5, 5.5] }, 'Sem cuidado, os telhados parecem chão. O programa avisa na página do mestre. Clique em Arrumar.') },
      { nome: 'Sala secreta', aplicar: () => comecar({}, { em: [8.5, 4.5], lembra: [[3.5, 5.5], [5.5, 1.5], [10.5, 8.5]], caio: [4.6, 3.6] }, 'A sala secreta fica colada na sacada. Na tela da Bia a paisagem passa reta: nem sombra, nem recorte.') },
    ],
  };
})();

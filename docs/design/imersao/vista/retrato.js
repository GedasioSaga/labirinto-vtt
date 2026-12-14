/* Aba 1: o retrato do prédio. O mestre marca os andares na imagem; cada jogador recebe uma imagem montada só com o que ele conhece. */
(function () {
  'use strict';

  const { el, ic, faixa, escolha, liga, lombada, aviso, recado, setasNoGrupo, novoId, telaViva, Movimento } = window.UI;
  const { tela, RETRATOS, RETRATO_L, RETRATO_A, limitar, suave, ruido } = window.Arte;
  const Mesa = window.Mesa;
  const JOGADORES = ['bia', 'caio', 'nina'];
  const nomeDe = (j) => Mesa.FICHAS[j].nome;
  const MAX_ANDARES = 20;
  const FAIXA_MINIMA = 0.04; // altura mínima de um andar na imagem: com 20 andares ainda sobra espaço para arrastar

  const PADRAO = { liga: true, modo: 'visitados', ate: 0, esconder: true, fumaca: 78, acende: 60, colegas: false, mexe: true, abre: true, segundos: 4, nomes: 'iguais' };
  let E = { ...PADRAO };
  let predio = 'farol';
  let titulo = RETRATOS.farol.titulo;
  let andares = []; // de cima para baixo: { id, nome, fim (0 a 1), secreto }
  let visto = {};
  let mando = {};
  let onde = {};
  let quem = 'bia';
  let sel = null;
  let guia = 'retrato';
  let lembrando = null; // andar que o jogador está olhando de memória
  let proximoId = 1;

  /* ------------------------------------------------------------ as imagens: cada uma com o seu ajuste e a sua marcação */

  const INTEIRA = { cx: 0.5, cy: 0.5, k: 1 }; // k = 1 é a imagem inteira dentro do quadro
  const imagens = new Map(); // nome: { titulo, fonte, ajuste, quadro }
  const marcacoes = new Map(); // nome: as divisas, os nomes e quem já foi aonde
  function imagemDe(nome) {
    if (!imagens.has(nome)) imagens.set(nome, { titulo: RETRATOS[nome].titulo, fonte: RETRATOS[nome].pintar(), ajuste: { ...INTEIRA }, quadro: null });
    return imagens.get(nome);
  }
  /** Onde a imagem fica no quadro, em px. */
  function lugarDaImagem({ fonte, ajuste }) {
    const k = Math.min(RETRATO_L / fonte.width, RETRATO_A / fonte.height) * ajuste.k;
    const w = fonte.width * k;
    const h = fonte.height * k;
    return { x: ajuste.cx * RETRATO_L - w / 2, y: ajuste.cy * RETRATO_A - h / 2, w, h };
  }
  /** A imagem inteira no quadro. O que sobra em volta é a própria borda dela, esticada e desfocada: nada é cortado sem querer. */
  function quadroDe(nome) {
    const img = imagemDe(nome);
    if (img.quadro) return img.quadro;
    const { fonte } = img;
    const { x, y, w, h } = lugarDaImagem(img);
    const c = tela(RETRATO_L, RETRATO_A);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#171c26';
    ctx.fillRect(0, 0, RETRATO_L, RETRATO_A);
    const tira = Math.max(1, Math.round(fonte.width * 0.015));
    if (x > 0) ctx.drawImage(fonte, 0, 0, tira, fonte.height, 0, y, x + 1, h);
    if (x + w < RETRATO_L) ctx.drawImage(fonte, fonte.width - tira, 0, tira, fonte.height, x + w - 1, y, RETRATO_L - x - w + 1, h);
    ctx.drawImage(fonte, x, y, w, h);
    const cima = Math.ceil(y);
    const pe = Math.floor(y + h);
    if (cima > 0) ctx.drawImage(c, 0, cima + 1, RETRATO_L, 3, 0, 0, RETRATO_L, cima + 1);
    if (pe < RETRATO_A) ctx.drawImage(c, 0, pe - 4, RETRATO_L, 3, 0, pe - 1, RETRATO_L, RETRATO_A - pe + 1);
    const q = tela(RETRATO_L, RETRATO_A);
    const p = q.getContext('2d');
    p.filter = 'blur(12px) brightness(.72)';
    p.drawImage(c, -16, -16, RETRATO_L + 32, RETRATO_A + 32);
    p.filter = 'none';
    p.drawImage(fonte, x, y, w, h);
    img.quadro = q;
    return q;
  }
  const imagemAtual = () => quadroDe(predio);

  const indice = (id) => andares.findIndex((a) => a.id === id);
  const andar = (id) => andares[indice(id)];
  const porNome = (nome) => andares.find((a) => a.nome === nome);
  const faixaDe = (i) => [i === 0 ? 0 : andares[i - 1].fim, andares[i].fim];
  /** O clique do mestre vence; sem clique, vale ter estado lá. */
  const sabe = (j, id) => (mando[j][id] === 'mostrar' ? true : mando[j][id] === 'esconder' ? false : visto[j].has(id));

  /* ------------------------------------------------------------ os nomes que o jogador lê */

  const CHAO = new Set(['T', 'TR', 'TER', 'TERR', 'S', 'SOLO', 'G', 'RC', 'RDC']);
  const SUBSOLO = new Set(['SUB', 'SUBS', 'SS']);
  const DESCE_ANTES = /^(B|S|SB|SS|SUB)$/; // B1, S2, SUB2
  const DESCE_DEPOIS = /^(S|SB|SS|SUB)$/; // 2SS
  /** A altura que o nome conta: SOLO e T são o chão, SUB é um para baixo, B2 e SUB2 são dois, N07 e 7F são sete para cima. Nome sem altura (L, COB) não conta nada. */
  function nivelDe(nome) {
    const n = nome.toUpperCase();
    if (CHAO.has(n)) return 0;
    if (SUBSOLO.has(n)) return -1;
    const m = /^([A-Z]*)(\d+)([A-Z]*)$/.exec(n);
    if (!m) return null;
    return DESCE_ANTES.test(m[1]) || DESCE_DEPOIS.test(m[3]) ? -Number(m[2]) : Number(m[2]);
  }
  const escondidosDe = (j) => andares.filter((a) => a.secreto && !sabe(j, a.id));

  /** O mesmo para os três jogadores: renomear só para quem não achou o secreto já seria uma pista. SUB, SOLO e L não têm número e ficam. */
  const nomesNaTela = () => new Map(andares.map((a) => [a.id, E.nomes === 'semNumero' && /\d/.test(a.nome) ? '' : a.nome]));

  /** Onde a conta dos andares acesos pula na tela dele: [de, para], de baixo para cima. Fumaça sem medida não conta nada. */
  function puloNaContaDe(j) {
    if (!escondidosDe(j).length) return null;
    const nomes = nomesNaTela();
    let acima = null;
    let entre = 0;
    for (const p of compor(j)) {
      const nivel = p.tipo === 'aceso' ? nivelDe(nomes.get(p.id)) : null;
      if (p.tipo === 'fumaca' && E.esconder) acima = null;
      else if (nivel === null) entre += p.andares;
      else {
        if (acima && acima.nivel - nivel - 1 > entre) return [nomes.get(p.id), acima.nome];
        acima = { nivel, nome: nomes.get(p.id) };
        entre = 0;
      }
    }
    return null;
  }

  /** Andares tapados pela fumaça, mas que ele conta pelos números de cima e de baixo dela. */
  function contaPeloNumero(j) {
    const nomes = nomesNaTela();
    let acima = null;
    let soma = 0;
    let temFumaca = false;
    for (const p of compor(j)) {
      if (p.tipo === 'fumaca') { temFumaca = true; continue; }
      const nivel = p.tipo === 'aceso' ? nivelDe(nomes.get(p.id)) : null;
      if (nivel === null) { acima = null; continue; }
      if (acima !== null && temFumaca) soma += acima - nivel - 1;
      acima = nivel;
      temFumaca = false;
    }
    return soma;
  }

  /* ------------------------------------------------------------ a imagem que sai para cada jogador */

  const W = 480;
  const H = 750;
  const FUMACA = 0.24; // altura da fumaça, sempre esta
  const ZOOM_MAX = 1.75;

  /** Que pedaço de cada andar entra, e onde. O que o jogador não conhece vira fumaça sem medida. */
  function compor(j) {
    const nomes = nomesNaTela();
    const pedacos = [];
    andares.forEach((a, i) => {
      const [y0, y1] = faixaDe(i);
      const conhece = sabe(j, a.id);
      if (a.secreto && !conhece) return;
      const tipo = conhece ? 'aceso' : E.modo === 'todos' || (E.modo === 'altura' && i >= E.ate) ? 'vulto' : 'fumaca';
      const ant = pedacos[pedacos.length - 1];
      if (tipo === 'fumaca' && ant && ant.tipo === 'fumaca') { ant.h += y1 - y0; ant.andares += 1; return; }
      pedacos.push({ tipo, id: tipo === 'fumaca' ? null : a.id, nome: tipo === 'aceso' ? nomes.get(a.id) : null, y0, h: y1 - y0, andares: 1 });
    });
    const fumacas = pedacos.filter((p) => p.tipo === 'fumaca');
    const claro = Math.max(0.001, pedacos.filter((p) => p.tipo !== 'fumaca').reduce((s, p) => s + p.h, 0));
    const ultimo = pedacos[pedacos.length - 1];
    let y = 0;
    let zoom = 1;
    if (E.esconder && fumacas.length) {
      // A fumaça tem altura fixa e o que é conhecido preenche o resto: nada aqui depende de quantos andares faltam.
      zoom = limitar((1 - fumacas.length * FUMACA) / claro, 0.1, ZOOM_MAX);
      const total = claro * zoom + fumacas.length * FUMACA;
      const emCima = pedacos[0].tipo === 'fumaca';
      const embaixo = ultimo.tipo === 'fumaca';
      y = emCima && !embaixo ? 1 - total : embaixo && !emCima ? 0 : (1 - total) / 2;
      for (const p of pedacos) p.alto = p.tipo === 'fumaca' ? FUMACA : p.h * zoom;
    } else {
      zoom = 1 / pedacos.reduce((s, p) => s + p.h, 0);
      for (const p of pedacos) p.alto = p.h * zoom;
    }
    for (const p of pedacos) {
      p.zoom = Math.max(1, zoom);
      p.d0 = y;
      y += p.alto;
      p.d1 = y;
      p.some = E.esconder ? (p === pedacos[0] ? -1 : p === ultimo ? 1 : 0) : 0; // para que lado a fumaça se desfaz
      p.semTopo = p === pedacos[0];
      p.semPe = p === ultimo;
    }
    return pedacos;
  }

  const FUNDO = '#0f1218';
  function cozinhar(j) {
    const pedacos = compor(j);
    const img = imagemAtual();
    const c = tela(W, H);
    const ctx = c.getContext('2d');
    ctx.fillStyle = FUNDO;
    ctx.fillRect(0, 0, W, H);
    const k = E.acende / 100;
    // andares vizinhos na imagem saem num desenho só: sem risco entre um e outro
    const faixas = [];
    pedacos.forEach((p, i) => {
      if (p.tipo === 'fumaca') return;
      const ant = pedacos[i - 1];
      const dep = pedacos[i + 1];
      const encosta = ant && ant.tipo !== 'fumaca' && Math.abs(ant.y0 + ant.h - p.y0) < 0.001;
      if (encosta && ant.tipo === p.tipo) Object.assign(faixas[faixas.length - 1], { h: p.y0 + p.h - faixas[faixas.length - 1].y0, d1: p.d1, dep });
      else faixas.push({ tipo: p.tipo, zoom: p.zoom, y0: p.y0, h: p.h, d0: p.d0, d1: p.d1, ant, dep, emenda: ant && ant.tipo !== 'fumaca' && !encosta ? 26 : 0 });
    });
    const recorte = (p, filtro, sobe, folga = 0) => {
      const s = tela(W, Math.ceil((p.d1 - p.d0) * H) + sobe + 1);
      const f = s.getContext('2d');
      const largo = RETRATO_L / p.zoom;
      const colar = (onde2, ...alvo) => onde2.drawImage(img, (RETRATO_L - largo) / 2, p.y0 * RETRATO_A, largo, p.h * RETRATO_A, ...alvo);
      if (folga) {
        // a sobra em volta é do próprio pedaço: o desfoque não puxa vazio, nem o andar vizinho
        const e = tela(W + folga * 2, s.height + folga * 2);
        const x = e.getContext('2d');
        colar(x, 0, 0, e.width, e.height);
        colar(x, folga, folga, W, s.height);
        f.filter = filtro;
        f.drawImage(e, -folga, -folga);
      } else { f.filter = filtro; colar(f, 0, 0, W, s.height); }
      f.filter = 'none';
      return [s, f];
    };
    for (const p of faixas) {
      const vulto = p.tipo === 'vulto';
      const [s, f] = recorte(p, vulto ? 'blur(7px) saturate(.25) brightness(.5)' : 'brightness(' + (0.7 + k * 0.26) + ')', p.emenda, vulto ? 20 : 0);
      if (vulto) { f.globalCompositeOperation = 'source-atop'; f.fillStyle = 'rgba(24,32,50,.34)'; f.fillRect(0, 0, W, s.height); }
      if (p.emenda) {
        // no lugar do andar secreto, as duas faixas se fundem usando só o que é delas
        const g = f.createLinearGradient(0, 0, 0, p.emenda);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, '#000');
        f.globalCompositeOperation = 'destination-in';
        f.fillStyle = g;
        f.fillRect(0, 0, W, s.height);
      }
      const topo = Math.floor(p.d0 * H);
      ctx.drawImage(s, 0, topo - p.emenda);
      // encostado na fumaça ou no vulto, o andar se apaga antes da borda
      const apaga = (y0, y1, cor, forca) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(' + cor + ',' + forca + ')'); g.addColorStop(1, 'rgba(' + cor + ',0)'); ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); };
      const borda = Math.min(44, (p.d1 - p.d0) * H * 0.4);
      const tomDe = (viz) => (!viz ? null : viz.tipo === 'fumaca' ? ['15,18,24', 1] : !vulto && viz.tipo === 'vulto' ? ['26,31,43', 0.86] : null);
      const emCima = tomDe(p.ant);
      const embaixo = tomDe(p.dep);
      if (emCima) apaga(topo - (emCima[1] === 1 ? 1 : 0), topo + borda, ...emCima);
      if (embaixo) apaga(Math.ceil(p.d1 * H) + (embaixo[1] === 1 ? 1 : 0), p.d1 * H - borda, ...embaixo);
    }
    // o andar em que ele está brilha mais no meio e se iguala aos vizinhos nas bordas
    const aqui = pedacos.find((p) => p.tipo === 'aceso' && p.id === onde[j]);
    if (aqui) {
      const [s, f] = recorte(aqui, 'brightness(' + (1 + k * 0.26) + ')', 0);
      const g = f.createLinearGradient(0, 0, 0, s.height);
      for (const [t, a] of [[0, 0], [0.12, 0.1], [0.34, 0.95], [0.66, 0.95], [0.88, 0.1], [1, 0]]) g.addColorStop(t, 'rgba(0,0,0,' + a + ')');
      f.globalCompositeOperation = 'destination-in';
      f.fillStyle = g;
      f.fillRect(0, 0, W, s.height);
      ctx.drawImage(s, 0, Math.floor(aqui.d0 * H));
    }
    return { canvas: c, pedacos };
  }

  let nuvem = null;
  function nuvemDeFumaca() {
    if (nuvem) return nuvem;
    const n = ruido(77);
    const w = 320;
    const h = 320;
    nuvem = tela(w, h);
    const ctx = nuvem.getContext('2d');
    const img = ctx.createImageData(w, h);
    const alto = (x, y) => {
      const d = n(x / 90 + 7, y / 80, 2) * 1.3;
      return n(x / 74 + d, y / 60 + d, 4);
    };
    // as bordas se encontram, para poder repetir
    const v = (x, y) => {
      const bx = suave(0, 90, x);
      const by = suave(0, 90, y);
      const a = alto(x, y) * bx + alto(x + w, y) * (1 - bx);
      const b = alto(x, y + h) * bx + alto(x + w, y + h) * (1 - bx);
      return a * by + b * (1 - by);
    };
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        const t = suave(0.3, 0.78, v(x, y));
        img.data[i] = 104 + t * 74;
        img.data[i + 1] = 114 + t * 72;
        img.data[i + 2] = 134 + t * 66;
        img.data[i + 3] = t * 220;
      }
    }
    ctx.putImageData(img, 0, 0);
    return nuvem;
  }

  const folhaDaFumaca = tela(W, H);
  /** `quanto` de 0 a 1 cobre a imagem inteira (a baforada da troca). `tempo` em segundos move a fumaça. */
  function pintarFumaca(ctx, pedacos, tempo, quanto) {
    const f = folhaDaFumaca.getContext('2d');
    f.globalCompositeOperation = 'source-over';
    f.globalAlpha = 1;
    f.clearRect(0, 0, W, H);
    const TOM = [42, 49, 64];
    const tom = (a) => 'rgba(' + TOM.join(',') + ',' + a + ')';
    const solta = 46;
    for (const p of pedacos) {
      if (p.tipo !== 'fumaca') continue;
      const a = p.semTopo ? p.d0 * H : p.d0 * H - solta;
      const b = p.semPe ? p.d1 * H : p.d1 * H + solta;
      const g = f.createLinearGradient(0, a, 0, b);
      const t = Math.min(0.49, (solta * 1.5) / (b - a));
      const ponta = (livre, borda) => (borda ? (livre ? [0, 0.5, 0.92] : [1, 1, 1]) : [0, 0.34, 0.9]);
      const [c0, c1, c2] = ponta(p.some === -1, p.semTopo);
      const [e0, e1, e2] = ponta(p.some === 1, p.semPe);
      g.addColorStop(0, tom(c0)); g.addColorStop(t * 0.5, tom(c1)); g.addColorStop(t, tom(c2));
      g.addColorStop(1 - t, tom(e2)); g.addColorStop(1 - t * 0.5, tom(e1)); g.addColorStop(1, tom(e0));
      f.fillStyle = g;
      f.fillRect(0, a, W, b - a);
      // por baixo, fecha de vez o miolo: nada da imagem passa
      f.globalCompositeOperation = 'destination-over';
      f.fillStyle = tom(1);
      if (!(p.semTopo && p.some) && !(p.semPe && p.some)) f.fillRect(0, a + (b - a) * t, W, (b - a) * (1 - 2 * t));
      f.globalCompositeOperation = 'source-over';
    }
    if (quanto > 0) { f.globalAlpha = quanto * 0.9; f.fillStyle = tom(1); f.fillRect(0, 0, W, H); f.globalAlpha = 1; }
    f.globalCompositeOperation = 'source-atop';
    const n = nuvemDeFumaca();
    const camada = (escala, dx, dy, alfa) => {
      const pad = f.createPattern(n, 'repeat');
      pad.setTransform(new DOMMatrix([escala * 1.35, 0, 0, escala, dx, dy]));
      f.globalAlpha = alfa * (E.fumaca / 100);
      f.fillStyle = pad;
      f.fillRect(0, 0, W, H);
    };
    camada(1.5, tempo * 15, 40 - tempo * 4, 0.7);
    camada(0.85, 90 - tempo * 24, tempo * 5, 0.5);
    f.globalAlpha = 1;
    ctx.drawImage(folhaDaFumaca, 0, 0);
  }

  /* ------------------------------------------------------------ o retrato aberto na tela do jogador */

  const R = { aberto: false, de: null, para: null, p: 1, tempo: 0, relogio: 0, quadro: 0, fim: 0, inicio: 0 };
  const no = {};
  const controles = [];
  let tj;
  let avisar;

  function pintarRetrato() {
    const ctx = no.quadro.getContext('2d');
    ctx.globalAlpha = 1;
    if (!R.para) return;
    if (R.p < 1 && R.de) {
      const e = R.p < 0.5 ? 2 * R.p * R.p : 1 - Math.pow(-2 * R.p + 2, 2) / 2;
      const baforada = Movimento.reduzido ? 0 : Math.sin(Math.PI * R.p);
      ctx.drawImage(R.de.canvas, 0, 0);
      pintarFumaca(ctx, R.de.pedacos, R.tempo, 0);
      const c = tela(W, H);
      const x = c.getContext('2d');
      x.drawImage(R.para.canvas, 0, 0);
      pintarFumaca(x, R.para.pedacos, R.tempo, 0);
      ctx.globalAlpha = e;
      ctx.drawImage(c, 0, 0);
      ctx.globalAlpha = baforada * 0.8;
      if (baforada > 0.01) { const b = tela(W, H); pintarFumaca(b.getContext('2d'), [], R.tempo, 1); ctx.drawImage(b, 0, 0); }
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(R.para.canvas, 0, 0);
      pintarFumaca(ctx, R.para.pedacos, R.tempo, 0);
    }
  }

  /** A fumaça anda um pouco ao abrir e para sozinha: depois disso a tela não gasta mais nada. */
  function animarRetrato(troca) {
    cancelAnimationFrame(R.quadro);
    const comeco = performance.now();
    const tempo0 = R.tempo;
    const anda = E.mexe && !Movimento.reduzido ? Math.min(4.5, Math.max(2.5, E.segundos)) : 0;
    const dura = troca ? (Movimento.reduzido ? 200 : 1100) : 0;
    const atraso = troca && !Movimento.reduzido ? 420 : 0;
    const passo = (agora) => {
      const t = (agora - comeco) / 1000;
      R.p = dura ? limitar(((agora - comeco) - atraso) / dura, 0, 1) : 1;
      const k = anda ? limitar(t / anda, 0, 1) : 1;
      R.tempo = tempo0 + (anda ? anda * 0.62 * (1 - Math.pow(1 - k, 2)) : 0);
      pintarRetrato();
      if (R.aberto && (k < 1 || R.p < 1)) R.quadro = requestAnimationFrame(passo);
    };
    R.quadro = requestAnimationFrame(passo);
  }

  function centroDe(pedacos, id) {
    const p = pedacos.find((k) => k.id === id);
    if (p) return (p.d0 + p.d1) / 2;
    const i = indice(id);
    if (i < 0 || andares[i].secreto) return null;
    const f = pedacos.filter((k) => k.tipo === 'fumaca');
    return f.length ? (f[0].d0 + f[0].d1) / 2 : null;
  }

  const bola = (j, titulo2) => el('span.bola', { estilo: { background: Mesa.FICHAS[j].cor }, title: titulo2 || nomeDe(j) }, nomeDe(j)[0]);

  function etiquetasDoRetrato() {
    const { pedacos } = R.para;
    no.andaresDoRetrato.replaceChildren();
    for (const p of pedacos) {
      if (p.tipo !== 'aceso') continue;
      const aqui = onde[quem] === p.id;
      const colegas = E.colegas ? JOGADORES.filter((j) => j !== quem && !aqui && onde[j] === p.id) : [];
      no.andaresDoRetrato.append(el('button.pp-retrato__andar' + (aqui ? '.aqui' : ''), {
        estilo: { top: p.d0 * 100 + '%', height: (p.d1 - p.d0) * 100 + '%' }, 'aria-label': (p.nome ? 'Andar ' + p.nome : 'Andar sem número') + (aqui ? ', você está aqui' : ', ver como você lembra'),
        aoClicar: () => verAndar(p.id),
      }, p.nome ? el('b', null, p.nome) : null, colegas.length ? el('span.banda__quem', null, ...colegas.map((j) => bola(j))) : null));
    }
    const y = centroDe(pedacos, onde[quem]);
    const juntos = JOGADORES.filter((j) => onde[j] === onde[quem]);
    no.aqui.hidden = y === null;
    if (y !== null) {
      no.aqui.replaceChildren(el('span.bolas', null, ...juntos.map((j) => bola(j))), juntos.length > 1 ? 'Vocês estão aqui' : 'Você está aqui');
      no.aqui.style.transform = 'translateY(' + (no.caixaDoQuadro.clientHeight * y - 14) + 'px)';
    }
    no.peDoRetrato.textContent = y === null ? 'Você está num lugar que este retrato não mostra.' : 'Clique num andar aceso para ver como você lembra dele.';
  }

  function tempoDeFechar(automatico) {
    clearTimeout(R.relogio);
    if (automatico) R.relogio = setTimeout(fecharRetrato, E.segundos * 1000 + (Movimento.reduzido ? 0 : 500));
  }

  /** Ao abrir, o "vocês estão aqui" já nasce no lugar; ele só desliza quando alguém muda de andar. */
  function marcarSemCorrer() {
    no.aqui.style.transition = 'none';
    etiquetasDoRetrato();
    void no.aqui.offsetWidth;
    no.aqui.style.transition = '';
  }

  function abrirRetrato({ automatico = false } = {}) {
    if (!E.liga) return;
    if (!R.para) R.para = cozinhar(quem);
    R.aberto = true;
    no.retrato.classList.add('aberto');
    no.retrato.removeAttribute('inert');
    marcarSemCorrer();
    tempoDeFechar(automatico);
    animarRetrato(false);
    if (!automatico) no.fechar.focus({ preventScroll: true });
  }
  function fecharRetrato() {
    clearTimeout(R.relogio);
    const tinhaFoco = no.retrato.contains(document.activeElement);
    R.aberto = false;
    no.retrato.classList.remove('aberto');
    no.retrato.setAttribute('inert', '');
    if (tinhaFoco && !no.mini.hidden) no.mini.focus({ preventScroll: true });
  }

  /** Refaz a imagem do jogador. Com `troca`, a fumaça cobre a mudança e se abre. */
  function refazer({ troca = false } = {}) {
    const nova = cozinhar(quem);
    R.de = troca ? R.para : null;
    R.para = nova;
    const m = no.miniCanvas.getContext('2d');
    m.drawImage(nova.canvas, 0, 0, no.miniCanvas.width, no.miniCanvas.height);
    m.save();
    m.scale(no.miniCanvas.width / W, no.miniCanvas.height / H);
    pintarFumaca(m, nova.pedacos, 0, 0);
    m.restore();
    if (!R.aberto) return;
    clearTimeout(R.etiquetas);
    const suave2 = troca && !Movimento.reduzido;
    no.andaresDoRetrato.classList.toggle('mudando', suave2);
    // os nomes e o "vocês estão aqui" trocam no meio da fumaça, junto com a imagem
    if (suave2) R.etiquetas = setTimeout(() => { etiquetasDoRetrato(); no.andaresDoRetrato.classList.remove('mudando'); }, 900);
    else marcarSemCorrer();
    animarRetrato(troca);
  }

  /* ------------------------------------------------------------ o mapa atrás, um por andar */

  const FORMAS = {
    farol: ['  aaaa  ', ' aaaaaa ', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', 'aaaaaaaa', ' aaaaaa ', '  aaaa  '],
    mina: ['    aaaa      ', 'aaaaaaaaaaaaaa', 'aaaaaaaaaaaaaa', '   aaaaaaaa   ', '      aaaaa   ', '       aaa    '],
    observatorio: ['  aaaaa  ', ' aaaaaaa ', 'aaaaaaaaa', 'aaaaaaaaa', 'aaaaaaaaa', ' aaaaaaa ', '  aaaaa  '],
    minha: ['aaaaaaaaaa', 'aaaaaaaaaa', 'aaaaaaaaaa', 'aaaaaaaaaa', 'aaaaaaaaaa', 'aaaaaaaaaa'],
  };
  const JOGOS_DE_MOVEIS = [
    [{ tipo: 'mesa', x: 3, y: 2.4, w: 2, h: 1.2 }, { tipo: 'barril', x: 5.6, y: 1.2 }, { tipo: 'escada', x: 6, y: 2, w: 1, h: 1.5 }],
    [{ tipo: 'tapete', x: 2.6, y: 1.5, w: 3, h: 2 }, { tipo: 'cama', x: 4.2, y: 1.3, w: 1.2, h: 1.9 }, { tipo: 'bau', x: 2, y: 2 }, { tipo: 'escada', x: 6, y: 2, w: 1, h: 1.5 }],
    [{ tipo: 'estante', x: 3, y: 1.06, w: 3, h: 0.6 }, { tipo: 'mesa', x: 2.2, y: 2.6, w: 2, h: 1.1 }, { tipo: 'vaso', x: 5.4, y: 2.4 }, { tipo: 'escada', x: 6, y: 2, w: 1, h: 1.5 }],
    [{ tipo: 'caixa', x: 2.4, y: 1.4 }, { tipo: 'caixa', x: 3.4, y: 1.2 }, { tipo: 'barril', x: 4.6, y: 1.4 }, { tipo: 'escada', x: 6, y: 2, w: 1, h: 1.5 }],
    [{ tipo: 'brasa', x: 3.6, y: 1.8, w: 1, h: 1 }, { tipo: 'tapete', x: 2.6, y: 3, w: 3, h: 1 }, { tipo: 'escada', x: 6, y: 2, w: 1, h: 1.5 }],
  ];
  const PISOS = ['madeira', 'madeiraEscura', 'pedra', 'madeira', 'pedraFria'];
  const mapas = new Map();
  function mapaDo(id) {
    const i = indice(id);
    const chave = predio + '|' + id;
    if (!mapas.has(chave)) {
      const k = (andares.length - 1 - i) % 5;
      const fundo = predio === 'mina' ? 'terra' : i === andares.length - 1 && andares[i].secreto ? 'pedra' : PISOS[k];
      const planta = Mesa.planta({ linhas: FORMAS[predio] || FORMAS.minha, pisos: { a: fundo }, semente: 20 + id * 3, moveis: JOGOS_DE_MOVEIS[k] });
      mapas.set(chave, { planta, img: Mesa.pintar(planta) });
    }
    return mapas.get(chave);
  }

  let pedido = 0;
  function pintarMapa() {
    if (pedido) return;
    pedido = requestAnimationFrame(() => {
      pedido = 0;
      if (!tj || !tj.w) return;
      const { ctx } = tj;
      Mesa.limpar(tj, '#0a0b0f');
      const id = lembrando || onde[quem];
      if (indice(id) < 0) return;
      const { planta, img } = mapaDo(id);
      const cam = Mesa.enquadrar(planta, tj, { esq: 20, dir: 20, cima: Math.max(60, no.abas.offsetHeight + 22), baixo: 30 }, 62);
      Mesa.noMapa(ctx, cam, tj);
      ctx.filter = lembrando ? 'brightness(.5) saturate(.55)' : 'none';
      Mesa.colar(ctx, img);
      ctx.filter = 'none';
      Mesa.naTela(ctx, tj);
      if (lembrando) return;
      const aqui = JOGADORES.filter((j) => onde[j] === id);
      const meio = planta.w / 2;
      aqui.forEach((j, i) => Mesa.ficha(ctx, cam, tj, { id: j, x: meio - 1.2 + i * 1.2, y: planta.h / 2 + 0.4 }));
    });
  }

  /** Sem número, a aba mostra o pedaço do retrato daquele andar, que ele já conhece. */
  function retalho(a) {
    const [y0, y1] = faixaDe(indice(a.id));
    const c = tela(52, 34);
    const alto = RETRATO_L * 0.42 * (34 / 52);
    c.getContext('2d').drawImage(imagemAtual(), RETRATO_L * 0.29, limitar(((y0 + y1) / 2) * RETRATO_A - alto / 2, 0, RETRATO_A - alto), RETRATO_L * 0.42, alto, 0, 0, 52, 34);
    return c;
  }
  function abasDeAndar() {
    const nomes = nomesNaTela();
    const meus = andares.filter((a) => visto[quem].has(a.id) && mando[quem][a.id] !== 'esconder');
    const agora = lembrando || onde[quem];
    no.abas.replaceChildren(...meus.map((a) => el('button.pp-floors__tab' + (onde[quem] === a.id ? '.pp-floors__tab--here' : ''), { role: 'tab', 'aria-selected': String(agora === a.id), 'aria-label': nomes.get(a.id) ? null : 'Andar sem número', aoClicar: () => verAndar(a.id) }, nomes.get(a.id) || retalho(a))));
    no.dica.hidden = !lembrando;
    if (lembrando && andar(lembrando)) no.dica.textContent = (nomes.get(lembrando) || 'Este andar') + ' como você lembra';
  }

  function verAndar(id) {
    if (!visto[quem].has(id)) { avisar('Você nunca esteve nesse andar.'); return; }
    lembrando = id === onde[quem] ? null : id;
    fecharRetrato();
    abasDeAndar();
    pintarMapa();
    recado(lembrando ? nomeDe(quem) + ' está olhando o andar ' + andar(id).nome + ' de memória. Quem está lá agora não aparece.' : nomeDe(quem) + ' voltou a olhar o andar em que está.');
  }

  /* ------------------------------------------------------------ o lado do mestre */

  function bandas() {
    no.bandas.replaceChildren();
    andares.forEach((a, i) => {
      const [y0, y1] = faixaDe(i);
      const aqui = JOGADORES.filter((j) => onde[j] === a.id);
      no.bandas.append(el('button.banda', { 'aria-pressed': String(sel === a.id), 'aria-label': 'Andar ' + a.nome, estilo: { top: y0 * 100 + '%', height: (y1 - y0) * 100 + '%' }, aoClicar: () => { sel = a.id; atualizar(); no.bandas.children[indice(a.id)].focus({ preventScroll: true }); } },
        el('span.banda__esq', null, el('span.banda__rot', null, a.nome), a.secreto ? el('span.banda__secreto', null, ic('olhoFechado'), 'Secreto') : null),
        aqui.length ? el('span.banda__quem', null, ...aqui.map((j) => bola(j))) : null));
    });
    for (let i = 0; i < andares.length - 1; i += 1) no.bandas.append(linhaDeAndar(i));
  }
  /** Só o lugar das faixas e das linhas, sem refazer nada: quem está sendo arrastado continua na mão. */
  function bandasNoLugar() {
    const n = andares.length;
    andares.forEach((a, i) => {
      const [y0, y1] = faixaDe(i);
      Object.assign(no.bandas.children[i].style, { top: y0 * 100 + '%', height: (y1 - y0) * 100 + '%' });
      if (i === n - 1) return;
      const linha = no.bandas.children[n + i];
      linha.style.top = y1 * 100 + '%';
      linha.setAttribute('aria-valuenow', String(Math.round(y1 * 100)));
    });
  }

  /** Põe a divisa `i` em `v`. As vizinhas que estiverem no caminho são empurradas: em prédio alto, cada linha vai direto ao seu andar. */
  function comDivisaEm(fins, i, v) {
    const n = fins.length;
    const novos = [...fins];
    novos[i] = limitar(v, (i + 1) * FAIXA_MINIMA, 1 - (n - 1 - i) * FAIXA_MINIMA);
    for (let k = i - 1; k >= 0; k -= 1) novos[k] = Math.min(novos[k], novos[k + 1] - FAIXA_MINIMA);
    for (let k = i + 1; k < n - 1; k += 1) novos[k] = Math.max(novos[k], novos[k - 1] + FAIXA_MINIMA);
    return novos;
  }
  const fins = () => andares.map((a) => a.fim);
  const porFins = (novos) => andares.forEach((a, i) => { a.fim = novos[i]; });

  function linhaDeAndar(i) {
    const linha = el('div.linha-de-andar', { role: 'slider', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': 'Linha entre ' + andares[i].nome + ' e ' + andares[i + 1].nome, 'aria-valuemin': '0', 'aria-valuemax': '100', estilo: { top: andares[i].fim * 100 + '%' } });
    const por = (v, base) => { porFins(comDivisaEm(base, i, v)); bandasNoLugar(); refazer(); };
    linha.setAttribute('aria-valuenow', String(Math.round(andares[i].fim * 100)));
    let dono = null;
    let antes = null; // as divisas quando o arrasto começou: voltou a mão, as empurradas voltam também
    linha.addEventListener('pointerdown', (e) => { if (dono !== null) return; dono = e.pointerId; antes = fins(); linha.setPointerCapture(dono); linha.classList.add('puxando'); });
    linha.addEventListener('pointermove', (e) => { if (dono !== e.pointerId) return; const b = no.bandas.getBoundingClientRect(); por((e.clientY - b.top) / b.height, antes); });
    const fim = (e) => { if (dono !== e.pointerId) return; dono = null; linha.classList.remove('puxando'); recado('A linha entre ' + andares[i].nome + ' e ' + andares[i + 1].nome + ' está no lugar novo.'); };
    linha.addEventListener('pointerup', fim);
    linha.addEventListener('pointercancel', fim);
    linha.addEventListener('keydown', (e) => { const d = { ArrowUp: -0.01, ArrowDown: 0.01 }[e.key]; if (d) { e.preventDefault(); por(andares[i].fim + d, fins()); } });
    return linha;
  }

  function corteDeHoje() {
    no.corte.replaceChildren(...andares.map((a, i) => el('div.corte__andar', null, el('span.corte__n', null, String(andares.length - i)), el('span.corte__nome', null, titulo + ': ' + a.nome), ...JOGADORES.filter((j) => onde[j] === a.id).map((j) => bola(j)))));
  }

  function contaDoJogador() {
    const p = compor(quem);
    const acesos = p.filter((k) => k.tipo === 'aceso').length;
    const vultos = p.filter((k) => k.tipo === 'vulto').length;
    const fumaca = p.filter((k) => k.tipo === 'fumaca');
    const segredo = escondidosDe(quem).length;
    const pulo = puloNaContaDe(quem);
    const noMeio = contaPeloNumero(quem);
    const faltam = fumaca.reduce((s, k) => s + k.andares, 0);
    const soNoMeio = fumaca.every((k) => !k.semTopo && !k.semPe);
    const linhas = [['Acesos', String(acesos), '']];
    if (vultos) linhas.push(['Vultos para contar', String(vultos), 'ruim']);
    if (noMeio && E.esconder) linhas.push(['Na fumaça do meio', noMeio + (noMeio > 1 ? ' andares' : ' andar') + ', pelo número', '']);
    if (faltam && E.esconder) { if (!noMeio || !soNoMeio) linhas.push(['Quanto falta', 'não dá para saber', 'bom']); } else if (faltam) linhas.push(['Quanto falta', 'uns ' + faltam + (faltam > 1 ? ' andares' : ' andar'), 'ruim']);
    else if (!vultos) linhas.push(['Quanto falta', segredo ? 'nada à vista' : 'nada, viu tudo', '']);
    if (pulo) linhas.push(['Secreto', 'o número entrega', 'ruim']);
    no.emenda.hidden = !segredo || Boolean(pulo);
    mostrarPulo();
    no.contaTitulo.textContent = 'O que ' + nomeDe(quem) + ' descobre pela imagem';
    no.conta.replaceChildren(...linhas.flatMap(([a, b, c]) => [el('dt', null, a), el('dd' + (c ? '.' + c : ''), null, b)]));
  }

  /** O aviso vale para qualquer jogador, mesmo com a tela de outro aberta. */
  function mostrarPulo() {
    const j = [quem, ...JOGADORES].find((k) => puloNaContaDe(k));
    no.pulo.hidden = !j;
    if (!j) return;
    const [de, para] = puloNaContaDe(j);
    no.puloTexto.textContent = (j === quem ? 'O' : 'Na tela ' + (j === 'caio' ? 'do ' : 'da ') + nomeDe(j) + ', o') + ' número pula de ' + de + ' para ' + para + '. Dá para notar que falta um andar.';
  }
  function trocarNomes(modo) {
    E.nomes = modo;
    atualizar();
    recado(modo === 'iguais' ? 'Todos os jogadores leem os mesmos nomes que você.' : 'Os números saíram da tela dos três jogadores, iguais para todos. Nas abas, cada andar aparece pelo pedaço dele no retrato.');
  }

  function atualizar() {
    controles.forEach((c) => c.atualizar());
    const a = andar(sel);
    no.nomeDoAndar.textContent = 'Andar ' + a.nome;
    if (document.activeElement !== no.entradaNome) no.entradaNome.value = a.nome;
    no.mando.querySelector('.gr-campo__rot').textContent = 'Para ' + nomeDe(quem) + ', este andar';
    no.alturaCampo.hidden = E.modo !== 'altura';
    no.corpoDoJogador.hidden = !E.liga;
    no.esconder.hidden = E.modo === 'todos';
    no.deModo.textContent = { visitados: 'O resto é só fumaça.', todos: 'Ele sabe o tamanho do prédio, mas não o que tem dentro.', altura: 'Até ali em vulto; daí para cima, fumaça.' }[E.modo];
    no.tirar.disabled = andares.length <= 2;
    no.mais.disabled = andares.length >= MAX_ANDARES;
    no.sobreAFaixa.textContent = no.mais.disabled ? 'O limite é de ' + MAX_ANDARES + ' andares.' : 'Para mudar a altura do andar, arraste a linha na imagem.';
    no.mini.hidden = !E.liga;
    if (!E.liga && R.aberto) fecharRetrato();
    no.tituloJogador.textContent = 'Tela ' + (quem === 'caio' ? 'do ' : 'da ') + nomeDe(quem);
    no.tituloDoRetrato.textContent = titulo;
    no.telaRetrato.hidden = guia !== 'retrato';
    no.corte.hidden = guia !== 'andares';
    bandas();
    corteDeHoje();
    contaDoJogador();
    abasDeAndar();
    refazer();
    pintarMapa();
  }

  function levar(quemVai, id) {
    const a = andar(id);
    const eraNovo = quemVai.includes(quem) && !visto[quem].has(id);
    const mudouDeLugar = onde[quem] !== id && quemVai.includes(quem);
    const antesEm = onde[quem];
    if (!quemVai.some((j) => onde[j] !== id)) { recado('Eles já estão no andar ' + a.nome + '.'); return; }
    for (const j of quemVai) { onde[j] = id; visto[j].add(id); }
    lembrando = null;
    const abre = E.liga && E.abre && eraNovo && mudouDeLugar;
    if (abre && !R.aberto) { R.aberto = true; no.aqui.style.transition = 'none'; no.aqui.style.transform = 'translateY(' + (no.caixaDoQuadro.clientHeight * (centroDe(R.para.pedacos, antesEm) || 0.5) - 14) + 'px)'; void no.aqui.offsetWidth; no.aqui.style.transition = ''; no.retrato.classList.add('aberto'); no.retrato.removeAttribute('inert'); }
    bandas();
    corteDeHoje();
    contaDoJogador();
    controles.forEach((c) => c.atualizar());
    abasDeAndar();
    pintarMapa();
    refazer({ troca: R.aberto });
    if (abre) tempoDeFechar(true);
    const sujeito = quemVai.length > 1 ? 'O grupo chegou' : nomeDe(quemVai[0]) + ' chegou';
    recado(sujeito + ' no andar ' + a.nome + '. ' + (mando[quem][id] === 'esconder' ? 'Você mandou esconder este andar, então ele continua na fumaça.' : abre ? 'O retrato abriu sozinho e a fumaça desse andar saiu.' : eraNovo ? 'O retrato já mudou; ele não abre sozinho porque você desligou.' : 'Ele já conhecia esse andar, então nada abriu.'));
  }

  /** O próximo nome livre, no jeito dos que já existem: num prédio de N01 a N11, é N12. */
  function nomeLivre() {
    const modelo = [andar(sel), ...andares].map((a) => /^([A-Z]*)(\d+)$/i.exec(a.nome)).find((m) => m && nivelDe(m[0]) > 0);
    const monta = (n) => (modelo ? modelo[1] + String(n).padStart(modelo[2].length, '0') : String(n));
    let n = 1;
    while (porNome(monta(n))) n += 1;
    if (monta(n).length <= 4) return monta(n);
    n = 1;
    while (porNome(String(n))) n += 1;
    return String(n);
  }
  function maisAndar() {
    const i = indice(sel);
    const [y0, y1] = faixaDe(i);
    const novo = { id: proximoId, nome: nomeLivre(), fim: 0, secreto: false };
    proximoId += 1;
    andares.splice(i, 0, novo);
    porFins(comDivisaEm(fins(), i, (y0 + y1) / 2));
    sel = novo.id;
    E.ate = limitar(E.ate, 0, andares.length - 1);
    atualizar();
    recado('Dividiu o andar em dois. O de cima se chama ' + novo.nome + ': troque o nome e arraste a linha.');
  }
  function tirarAndar() {
    const i = indice(sel);
    const some = andares[i];
    const outro = andares[i + 1] || andares[i - 1];
    if (i === andares.length - 1) andares[i - 1].fim = 1;
    andares.splice(i, 1);
    for (const j of JOGADORES) { if (onde[j] === some.id) { onde[j] = outro.id; visto[j].add(outro.id); } visto[j].delete(some.id); delete mando[j][some.id]; }
    if (lembrando === some.id) lembrando = null;
    sel = outro.id;
    E.ate = limitar(E.ate, 0, andares.length - 1);
    atualizar();
    recado('O andar ' + some.nome + ' saiu do retrato. A faixa dele foi para o andar ' + outro.nome + '.');
  }

  /* ------------------------------------------------------------ trocar de prédio */

  const guardarMarcacao = () => { if (imagens.has(predio)) marcacoes.set(predio, { andares, visto, mando, onde, sel }); };
  /** A imagem enviada é o mesmo prédio com outra cara: mesmos andares, nomes, secretos e quem já foi aonde. Só as divisas nascem iguais, em cima do desenho. */
  function marcacaoParaImagem(img) {
    const n = andares.length;
    const lugar = lugarDaImagem(img);
    // imagem deitada fica fina no quadro: as divisas abrem além dela, para os nomes não caírem um em cima do outro
    const h = Math.min(RETRATO_A, Math.max(lugar.h, RETRATO_A * n * 0.062));
    const y = limitar(lugar.y + (lugar.h - h) / 2, 0, RETRATO_A - h);
    const porJogador = (f) => Object.fromEntries(JOGADORES.map((j) => [j, f(j)]));
    return {
      andares: andares.map((a, i) => ({ ...a, fim: i === n - 1 ? 1 : (y + (h * (i + 1)) / n) / RETRATO_A })),
      visto: porJogador((j) => new Set(visto[j])), mando: porJogador((j) => ({ ...mando[j] })), onde: { ...onde }, sel,
    };
  }
  /** Sem marcação guardada, a imagem vem com as faixas dela. */
  function porPredio(nome) {
    const img = imagemDe(nome);
    predio = nome;
    titulo = img.titulo;
    const volta = marcacoes.get(nome);
    if (volta) ({ andares, visto, mando, onde, sel } = volta);
    else {
      andares = RETRATOS[nome].andares.map(([n, fim]) => { const a = { id: proximoId, nome: n, fim, secreto: false }; proximoId += 1; return a; });
      visto = { bia: new Set(), caio: new Set(), nina: new Set() };
      mando = { bia: {}, caio: {}, nina: {} };
      onde = {};
    }
    lembrando = null;
    R.para = null;
    desenharMarcar();
    return Boolean(volta);
  }
  function desenharMarcar() {
    if (!no.marcarCanvas) return;
    const ctx = no.marcarCanvas.getContext('2d');
    ctx.clearRect(0, 0, RETRATO_L, RETRATO_A);
    ctx.drawImage(imagemAtual(), 0, 0);
  }

  /* ------------------------------------------------------------ ajustar a imagem no quadro */

  let ajustando = null; // onde cada divisa caía dentro da imagem quando o ajuste começou
  const AGORA_AS_LINHAS = 'Agora arraste cada linha até o andar dela.';
  function ajustar(sim) {
    const { y, h } = lugarDaImagem(imagemDe(predio));
    ajustando = sim ? andares.map((a) => (a.fim * RETRATO_A - y) / h) : null;
    no.ajuste.hidden = !sim;
    no.bandas.inert = sim; // as linhas e os nomes ficam à vista, mas quem recebe o arrasto é a imagem
    no.caixaDaConta.hidden = sim;
    no.painelDoAjuste.hidden = !sim;
    no.botaoAjustar.setAttribute('aria-pressed', String(sim));
    tamanhoDaImagem.atualizar();
    if (sim) no.ajuste.focus({ preventScroll: true });
    else contaDoJogador();
  }
  /** Muda o lugar ou o tamanho; as divisas vão junto com o desenho. */
  function mexerNaImagem(novo) {
    const img = imagemDe(predio);
    Object.assign(img.ajuste, novo);
    img.ajuste.k = limitar(img.ajuste.k, 0.5, 4);
    const { w, h } = lugarDaImagem(img);
    img.ajuste.cx = limitar(img.ajuste.cx, 0.25 - w / RETRATO_L / 2, 0.75 + w / RETRATO_L / 2);
    img.ajuste.cy = limitar(img.ajuste.cy, 0.25 - h / RETRATO_A / 2, 0.75 + h / RETRATO_A / 2);
    img.quadro = null;
    const lugar = lugarDaImagem(img);
    const n = andares.length;
    for (let i = 0; i < n - 1; i += 1) andares[i].fim = limitar((lugar.y + ajustando[i] * lugar.h) / RETRATO_A, (i === 0 ? 0 : andares[i - 1].fim) + 0.035, 1 - (n - 1 - i) * 0.035);
    tamanhoDaImagem.atualizar();
    desenharMarcar();
    bandasNoLugar();
    refazer();
    abasDeAndar();
  }
  const tamanhoDaImagem = faixa('Tamanho da imagem', { min: 50, max: 400, formato: (v) => (v === 100 ? 'inteira' : v + '%'), ler: () => Math.round(imagens.has(predio) ? imagemDe(predio).ajuste.k * 100 : 100), gravar: (v) => mexerNaImagem({ k: v / 100 }) });
  function ligarOAjuste() {
    let dono = null;
    let de = null;
    const a = () => imagemDe(predio).ajuste;
    no.ajuste.addEventListener('pointerdown', (e) => { if (dono !== null) return; dono = e.pointerId; de = { x: e.clientX, y: e.clientY, cx: a().cx, cy: a().cy }; no.ajuste.setPointerCapture(dono); no.ajuste.classList.add('puxando'); });
    no.ajuste.addEventListener('pointermove', (e) => { if (dono !== e.pointerId) return; const b = no.ajuste.getBoundingClientRect(); mexerNaImagem({ cx: de.cx + (e.clientX - de.x) / b.width, cy: de.cy + (e.clientY - de.y) / b.height }); });
    const fim = (e) => { if (dono !== e.pointerId) return; dono = null; no.ajuste.classList.remove('puxando'); recado('Imagem no lugar novo. As linhas foram junto.'); };
    no.ajuste.addEventListener('pointerup', fim);
    no.ajuste.addEventListener('pointercancel', fim);
    no.ajuste.addEventListener('wheel', (e) => { e.preventDefault(); mexerNaImagem({ k: a().k * Math.exp(-e.deltaY * 0.0012) }); }, { passive: false });
    no.ajuste.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key];
      if (d) { e.preventDefault(); mexerNaImagem({ cx: a().cx + d[0], cy: a().cy + d[1] }); } else if (e.key === '+' || e.key === '=') mexerNaImagem({ k: a().k * 1.05 });
      else if (e.key === '-') mexerNaImagem({ k: a().k / 1.05 });
      else if (e.key === 'Escape' || e.key === 'Enter') { ajustar(false); no.botaoAjustar.focus({ preventScroll: true }); recado(AGORA_AS_LINHAS); }
    });
  }
  function juntos(lista, aqui) {
    for (const j of JOGADORES) { visto[j] = new Set(lista.map((n) => porNome(n).id)); onde[j] = porNome(aqui).id; }
  }

  const COMECO = {
    farol: () => { porNome('B1').secreto = true; juntos(['T', '1', '2'], '2'); sel = porNome('3').id; return 'O farol, com 7 andares marcados e o porão como secreto.'; },
    mina: () => { juntos(['S', 'B1'], 'B1'); sel = porNome('B2').id; return 'A mesma ideia para baixo: a mina desce, e a fumaça fica embaixo.'; },
    observatorio: () => { porNome('N07').secreto = true; juntos(['SUB', 'SOLO', 'N01', 'N02', 'N03', 'N04', 'N05', 'N06', 'N08'], 'N08'); visto.caio = new Set(andares.map((a) => a.id)); sel = porNome('N07').id; return 'O prédio alto, com 13 andares marcados e o N07 como secreto.'; },
  };
  function escolherPredio(nome, texto = 'As linhas e os nomes desta imagem estão como você deixou.') {
    if (ajustando) ajustar(false);
    guardarMarcacao();
    const diz = porPredio(nome) ? texto : COMECO[nome]();
    E.ate = limitar(E.ate, 0, andares.length - 1);
    atualizar();
    recado(diz);
  }

  function miniaturas() {
    const id = novoId();
    const entrada = el('input.so-leitor', { type: 'file', accept: 'image/*', tabindex: '-1', 'aria-label': 'Imagem do prédio' });
    const altoDaMini = RETRATO_L * (92 / 120);
    const mini = (nome) => {
      const c = tela(120, 92);
      const meio = imagemDe(nome).ajuste.cy * RETRATO_A;
      c.getContext('2d').drawImage(quadroDe(nome), 0, RETRATOS[nome] ? RETRATO_A * 0.06 : limitar(meio - altoDaMini / 2, 0, RETRATO_A - altoDaMini), RETRATO_L, altoDaMini, 0, 0, 120, 92);
      return c;
    };
    const botao = (nome, rotulo) => el('button.miniatura', { role: 'radio', 'data-valor': nome, aoClicar: () => { if (nome !== predio) escolherPredio(nome); } }, mini(nome), rotulo);
    const DA_CASA = Object.keys(RETRATOS);
    const botoes = DA_CASA.map((n) => botao(n, RETRATOS[n].nome));
    const enviar = el('button.miniatura', { aoClicar: () => entrada.click() }, el('span.miniatura__vazia', null, ic('mais')), 'Enviar a minha');
    let enviadas = 0;
    no.esquecerEnviadas = () => { for (const b of botoes.splice(DA_CASA.length)) { imagens.delete(b.dataset.valor); b.remove(); } enviadas = 0; };
    entrada.addEventListener('change', () => {
      const arquivo = entrada.files[0];
      if (!arquivo) return;
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 2400 / Math.max(img.width, img.height));
        const fonte = tela(Math.max(2, Math.round(img.width * k)), Math.max(2, Math.round(img.height * k)));
        fonte.getContext('2d').drawImage(img, 0, 0, fonte.width, fonte.height);
        URL.revokeObjectURL(img.src);
        enviadas += 1;
        const nome = 'minha' + enviadas;
        imagens.set(nome, { titulo, fonte, ajuste: { ...INTEIRA }, quadro: null });
        marcacoes.set(nome, marcacaoParaImagem(imagens.get(nome)));
        const novo = botao(nome, 'Minha ' + enviadas);
        botoes.push(novo);
        enviar.before(novo);
        escolherPredio(nome, 'A sua imagem entrou com os mesmos ' + andares.length + ' andares e nomes. Arraste cada linha até o andar dela, ou ajuste a imagem antes.');
      };
      img.onerror = () => { URL.revokeObjectURL(img.src); recado('Esse arquivo não abriu como imagem. Nada mudou.'); };
      img.src = URL.createObjectURL(arquivo);
      entrada.value = '';
    });
    const grupo = el('div.miniaturas', { role: 'radiogroup', 'aria-labelledby': id }, ...botoes, enviar);
    setasNoGrupo(grupo, botoes);
    const at = () => botoes.forEach((b) => { const sim = b.dataset.valor === predio; b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; });
    no.botaoAjustar = el('button.gr-bt.gr-bt--largo', { 'aria-pressed': 'false', aoClicar: () => { ajustar(!ajustando); recado(ajustando ? 'Arraste a imagem ou mude o tamanho. As linhas vão junto com o desenho.' : AGORA_AS_LINHAS); } }, ic('imagem'), 'Ajustar a imagem no quadro');
    return { no: el('div.gr-campo', null, el('span.gr-campo__rot', { id }, 'Imagem do prédio'), grupo, no.botaoAjustar, entrada), atualizar: at };
  }

  /* ------------------------------------------------------------ a página */

  function montar(painel) {
    porPredio('farol');
    juntos(['T'], 'T');
    sel = porNome('1').id;
    no.ajuste = el('div.ajuste', { tabindex: '0', role: 'application', hidden: true, 'aria-label': 'Imagem do prédio. Arraste para mover, role para aumentar, ou use as setas e as teclas mais e menos.' });
    ligarOAjuste();
    no.painelDoAjuste = el('div.conta.conta--ajuste', { hidden: true }, el('p.gr-nota', null, 'Arraste a imagem. Role a roda do mouse para aumentar.'), tamanhoDaImagem.no,
      el('div.gr-linha', null, el('button.gr-bt.gr-bt--p', { aoClicar: () => { mexerNaImagem({ ...INTEIRA }); recado('A imagem voltou a caber inteira no quadro.'); } }, 'Caber inteira'), el('button.gr-bt.gr-bt--p.gr-bt--primario.empurra', { aoClicar: () => { ajustar(false); recado(AGORA_AS_LINHAS); } }, 'Pronto')));
    no.puloTexto = el('p.gr-nota.gr-nota--ruim');
    no.puloBotao = el('button.gr-bt.gr-bt--latao.gr-bt--largo', { aoClicar: () => trocarNomes('semNumero') }, 'Mostrar sem números');
    no.emenda = el('p.gr-nota', { hidden: true }, el('span.gr-nota--bom', null, 'Os números não entregam. '), 'Confira a emenda do desenho na tela ao lado.');
    no.pulo = el('div.gr-campo', { role: 'status', hidden: true }, no.puloTexto, no.puloBotao);
    const reg = (c) => { controles.push(c); return c.no; };
    const cartao = (icone, nome, resumo, ...filhos) => el('section.gr-ficha', null, el('p.gr-ficha__cab', null, el('span.gr-ficha__med', null, ic(icone)), nome, resumo), ...filhos);

    no.marcarCanvas = el('canvas', { width: RETRATO_L, height: RETRATO_A, 'aria-hidden': 'true' });
    no.bandas = el('div', { role: 'group', 'aria-label': 'Faixa de cada andar na imagem', estilo: { position: 'absolute', inset: '0' } });
    no.conta = el('dl.conta', { estilo: { margin: '0' } });
    no.caixaDaConta = el('div.gr-campo', { role: 'group' });
    no.contaTitulo = el('p.gr-campo__rot', { estilo: { margin: '0' } });
    no.deModo = el('p.gr-nota');
    no.nomeDoAndar = el('span');
    const idNome = novoId();
    no.entradaNome = el('input.gr-entrada', { id: idNome, maxlength: '4', autocomplete: 'off', spellcheck: 'false', estilo: { width: '74px', textAlign: 'center' } });
    no.entradaNome.addEventListener('input', () => {
      // como no programa de hoje: até 4 letras ou números, sempre maiúsculos
      const v = no.entradaNome.value.trim().toUpperCase();
      if (!v) return;
      if (!/^[A-Z0-9]+$/.test(v)) { recado('O nome do andar leva só letras sem acento e números, até 4.'); return; }
      if (andares.some((a) => a.nome === v && a.id !== sel)) { recado('Já existe um andar ' + v + '.'); return; }
      andar(sel).nome = v;
      atualizar();
    });
    no.entradaNome.addEventListener('blur', () => { no.entradaNome.value = andar(sel).nome; });

    const modo = escolha('O que aparece', [{ valor: 'visitados', rotulo: 'Só os andares visitados' }, { valor: 'todos', rotulo: 'Todos, em vulto' }, { valor: 'altura', rotulo: 'Só até certa altura' }], { classe: '.gr-seg--col', ler: () => E.modo, gravar: (v) => { E.modo = v; if (v === 'altura') E.ate = limitar(indice(onde[quem]) - 1, 0, andares.length - 1); atualizar(); recado({ visitados: 'Só o que o jogador já pisou aparece aceso.', todos: 'Agora dá para contar os andares. Os secretos continuam de fora.', altura: 'O prédio aparece em vulto até o andar que você escolher.' }[v]); } });
    const ate = faixa('Vulto até o andar', { min: 0, max: 11, formato: (v) => (andares.length ? andares[limitar(andares.length - 1 - v, 0, andares.length - 1)].nome : ''), ler: () => andares.length - 1 - E.ate, gravar: (v) => { E.ate = limitar(andares.length - 1 - v, 0, andares.length - 1); contaDoJogador(); refazer(); } });
    const ateAntes = ate.atualizar;
    ate.atualizar = () => { ate.campo.max = String(Math.max(1, andares.length - 1)); ateAntes(); };
    no.alturaCampo = ate.no;
    const esconder = liga('Esconder quanto falta', { ajuda: 'A fumaça tem sempre o mesmo tamanho, falte um andar ou faltem vários.', ler: () => E.esconder, gravar: (v) => { E.esconder = v; atualizar(); recado(v ? 'A fumaça voltou a não ter medida.' : 'Cuidado: agora a altura da fumaça entrega quantos andares faltam.'); } });
    no.esconder = esconder.no;
    const nomesDele = escolha('Nomes na tela do jogador', [{ valor: 'iguais', rotulo: 'Iguais aos seus' }, { valor: 'semNumero', rotulo: 'Sem número' }], { ler: () => E.nomes, gravar: trocarNomes });
    const colegas = liga('Mostrar onde estão os colegas', { ajuda: 'Só nos andares que o jogador já conhece. Fora deles, ninguém é citado.', ler: () => E.colegas, gravar: (v) => { E.colegas = v; atualizar(); recado(v ? 'Agora ' + nomeDe(quem) + ' vê os colegas que estão em andares que ela conhece.'.replace('ela', quem === 'caio' ? 'ele' : 'ela') : 'O retrato voltou a mostrar só quem está no mesmo andar.'); } });
    const mandoPara = escolha('Para', [{ valor: 'auto', rotulo: 'Automático' }, { valor: 'mostrar', rotulo: 'Mostrar' }, { valor: 'esconder', rotulo: 'Esconder' }], { ler: () => mando[quem][sel] || 'auto', gravar: (v) => { if (v === 'auto') delete mando[quem][sel]; else mando[quem][sel] = v; const antes = R.para; atualizar(); R.para = antes; refazer({ troca: R.aberto }); recado({ auto: 'De volta ao automático: aceso se ' + nomeDe(quem) + ' já esteve lá.', mostrar: 'Você acendeu o andar ' + andar(sel).nome + ' para ' + nomeDe(quem) + '. Os outros não mudaram.', esconder: 'Você apagou o andar ' + andar(sel).nome + ' para ' + nomeDe(quem) + ', mesmo que ela já tenha ido lá.'.replace('ela', quem === 'caio' ? 'ele' : 'ela') }[v]); } });
    no.mando = mandoPara.no;

    no.mais = el('button.gr-bt.gr-bt--p', { aoClicar: maisAndar }, ic('mais'), 'Dividir em dois');
    no.tirar = el('button.gr-bt.gr-bt--p', { aoClicar: tirarAndar }, 'Tirar andar');
    no.corpoDoJogador = el('div.gr-subgrupo__dentro', { estilo: { paddingTop: '0' } }, reg(modo), no.deModo, reg(ate), reg(esconder), reg(nomesDele), reg(colegas));
    no.caixaDaConta.append(no.contaTitulo, no.conta, no.emenda, no.pulo);
    const guiaSeg = escolha('Janela', [{ valor: 'andares', rotulo: 'Andares' }, { valor: 'retrato', rotulo: 'Retrato do jogador' }], { mostrarRotulo: false, ler: () => guia, gravar: (v) => { guia = v; no.telaRetrato.hidden = v !== 'retrato'; no.corte.hidden = v !== 'andares'; recado(v === 'andares' ? 'Este é o Corte da torre de hoje. Só você vê.' : 'Aqui você marca os andares e escolhe o que o jogador vê.'); } });

    no.telaRetrato = el('div.janela__corpo', null,
      el('div.marcar', null, el('div.marcar__quadro', null, el('div.marcar__imagem', null, no.marcarCanvas, no.bandas, no.ajuste)), no.caixaDaConta, no.painelDoAjuste),
      el('div.opcoes.rola', null,
        cartao('torre', no.nomeDoAndar, null,
          el('div.gr-linha', null, el('button.gr-bt.gr-bt--primario', { estilo: { flex: '1 1 auto' }, aoClicar: () => levar(JOGADORES, sel) }, 'Levar o grupo para cá'), no.soEste = el('button.gr-bt', { aoClicar: () => levar([quem], sel) })),
          no.mando,
          reg(liga('Andar secreto', { ajuda: 'Sai da imagem de quem ainda não achou.', ler: () => andar(sel).secreto, gravar: (v) => { andar(sel).secreto = v; atualizar(); recado(v ? 'O andar ' + andar(sel).nome + ' virou secreto e saiu da imagem de quem não achou. Confira a emenda na tela ao lado.' : 'O andar ' + andar(sel).nome + ' não é mais secreto.'); } })),
          el('details.gr-subgrupo', null, el('summary', null, ic('baixo'), 'Nome e faixa'), el('div.gr-subgrupo__dentro', null, el('div.gr-linha', null, el('label.gr-campo__rot', { for: idNome }, 'Nome'), no.entradaNome, no.mais, no.tirar), no.sobreAFaixa = el('p.gr-nota')))),
        cartao('olho', 'O que o jogador vê', null, reg(liga('Jogador tem o retrato', { ler: () => E.liga, gravar: (v) => { E.liga = v; atualizar(); recado(v ? 'O retrato voltou para o canto da tela dos jogadores.' : 'Sem retrato: o jogador fica só com as abas de andar, como hoje.'); } })), no.corpoDoJogador),
        cartao('imagem', 'Imagem', null, reg(miniaturas())),
        cartao('janela', 'Quando aparece', null,
          reg(liga('Abre sozinho em andar novo', { ler: () => E.abre, gravar: (v) => { E.abre = v; recado(v ? 'O retrato vai abrir sozinho quando chegarem num andar novo.' : 'O retrato só abre se o jogador clicar, ou se você mostrar.'); } })),
          reg(faixa('Fica aberto por', { min: 2, max: 5, passo: 0.5, formato: (v) => String(v).replace('.', ',') + ' s', ler: () => E.segundos, gravar: (v) => { E.segundos = v; } })),
          el('button.gr-bt.gr-bt--latao.gr-bt--largo', { aoClicar: () => { if (!E.liga) { recado('Ligue o retrato antes de mostrar.'); return; } abrirRetrato({ automatico: true }); recado('O retrato abriu na tela de todos por ' + String(E.segundos).replace('.', ',') + ' segundos.'); } }, ic('torre'), 'Mostrar agora a todos')),
        cartao('luz', 'Fumaça e luz', null,
          reg(faixa('Fumaça', { min: 20, max: 100, formato: (v) => v + '%', ler: () => E.fumaca, gravar: (v) => { E.fumaca = v; refazer(); } })),
          reg(faixa('Andar conhecido acende', { min: 0, max: 100, formato: (v) => v + '%', ler: () => E.acende, gravar: (v) => { E.acende = v; refazer(); } })),
          reg(liga('Fumaça se mexe ao abrir', { ajuda: 'Uns segundos só, e para.', ler: () => E.mexe, gravar: (v) => { E.mexe = v; } })))));
    controles.push(mandoPara, { atualizar: () => { no.soEste.textContent = 'Só ' + (quem === 'caio' ? 'o ' : 'a ') + nomeDe(quem); } });
    no.corte = el('div.corte.rola', { hidden: true });

    const vidroM = el('div.vidro', null, el('div.fundo-do-editor'), lombada([['grupo', 'Grupo'], ['chat', 'Chat'], ['cenas', 'Cenas'], ['som', 'Sons']], 'Cenas', 'dir'),
      el('div.janela', { role: 'group', 'aria-label': 'Corte da torre' }, el('div.janela__topo', null, el('h3', null, 'Corte da torre'), reg(guiaSeg)), no.telaRetrato, no.corte));

    // a tela do jogador
    const cMapa = el('canvas.mapa', { 'aria-label': 'Mapa do andar' });
    no.abas = el('div.pp-floors__list', { role: 'tablist', 'aria-label': 'Andares que você conhece' });
    no.dica = el('span.pp-floors__hint', { hidden: true });
    no.miniCanvas = el('canvas', { width: 112, height: 175 });
    no.mini = el('button.pp-retrato-mini', { 'aria-label': 'Abrir o retrato do prédio', aoClicar: () => { abrirRetrato(); recado(nomeDe(quem) + ' abriu o retrato no canto da tela.'); } }, no.miniCanvas);
    no.quadro = el('canvas', { width: W, height: H, 'aria-hidden': 'true' });
    no.andaresDoRetrato = el('div.pp-retrato__andares', { estilo: { position: 'absolute', inset: '0' } });
    no.aqui = el('div.pp-retrato__aqui');
    no.caixaDoQuadro = el('div.pp-retrato__quadro', null, no.quadro, no.andaresDoRetrato, no.aqui);
    const trilho = el('div.pp-retrato__trilho', null, no.caixaDoQuadro);
    no.peDoRetrato = el('p.pp-retrato__pe');
    no.tituloDoRetrato = el('h3');
    no.fechar = el('button.gr-bt.gr-bt--p', { aoClicar: fecharRetrato }, ic('x'), 'Fechar');
    no.retrato = el('div.pp-retrato', { role: 'dialog', 'aria-label': 'Retrato do prédio', inert: '' },
      el('div.pp-retrato__caixa', null, el('div.pp-retrato__cab', null, no.tituloDoRetrato, no.fechar), trilho, no.peDoRetrato));
    no.retrato.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharRetrato(); });
    no.retrato.addEventListener('click', (e) => { if (e.target === no.retrato) fecharRetrato(); });
    const vidroJ = el('div.vidro', null, cMapa, el('div.pp-canto', null, no.abas, no.dica, no.mini), no.retrato);
    no.tituloJogador = el('h2');
    const verComo = el('div.gr-linha.empurra', { role: 'group', 'aria-label': 'Ver como' }, el('small', null, 'ver como'), ...JOGADORES.map((j) => el('button.gr-chip.gr-chip--p', { 'data-j': j, aoClicar: () => { quem = j; lembrando = null; R.para = null; atualizar(); recado('Agora você vê a tela ' + (j === 'caio' ? 'do ' : 'da ') + nomeDe(j) + '. Cada um recebe a sua própria imagem.'); } }, nomeDe(j))));
    controles.push({ atualizar: () => verComo.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.j === quem))) });

    painel.append(
      el('section.tela', { 'aria-label': 'Tela do mestre' }, el('div.tela__cab', null, el('h2', null, 'Tela do mestre'), el('small', null, 'a configuração mora em Cenas, no Corte da torre')), vidroM),
      el('section.tela', { 'aria-label': 'Tela do jogador' }, el('div.tela__cab', null, no.tituloJogador, verComo), vidroJ));
    avisar = aviso(vidroJ);
    tj = telaViva(cMapa, () => { pintarMapa(); if (R.para && R.aberto) etiquetasDoRetrato(); });
  }

  function comecar(preparar, texto, { aberto = true, como = 'bia', nome = 'farol' } = {}) {
    clearTimeout(R.relogio);
    clearTimeout(R.etiquetas);
    cancelAnimationFrame(R.quadro);
    if (ajustando) ajustar(false);
    E = { ...PADRAO };
    guia = 'retrato';
    quem = como;
    R.tempo = 0;
    // a situação pronta refaz só o prédio dela: as imagens enviadas guardam a marcação
    guardarMarcacao();
    marcacoes.delete(nome);
    mapas.clear();
    porPredio(nome);
    COMECO[nome]();
    preparar();
    atualizar();
    if (aberto) abrirRetrato({ automatico: false }); else fecharRetrato();
    if (document.activeElement === no.fechar) no.fechar.blur();
    recado(texto);
  }

  window.Abas = window.Abas || {};
  window.Abas.retrato = {
    montar,
    padrao: 1,
    limpar: () => { if (ajustando) ajustar(false); no.esquecerEnviadas(); predio = 'farol'; marcacoes.clear(); imagens.clear(); },
    fingido: 'Fingido aqui: a rede entre as telas, os três prédios e os mapas de trás, desenhados por código. A imagem de cada jogador é montada de verdade, só com os andares que ele conhece.',
    situacoes: [
      { nome: 'Chegada', aplicar: () => comecar(() => { juntos(['T'], 'T'); sel = porNome('1').id; }, 'O grupo acabou de entrar: só o térreo está aceso. Leve o grupo para o andar 1.') },
      { nome: 'No meio da subida', aplicar: () => comecar(() => { juntos(['T', '1', '2'], '2'); sel = porNome('3').id; }, 'O grupo está no 2. O andar 3 já está escolhido: clique em Levar o grupo para cá e olhe a tela da Bia.') },
      { nome: 'Grupo dividido', aplicar: () => comecar(() => { juntos(['T', '1'], '1'); for (const j of ['bia', 'nina']) { for (const n of ['2', '3']) visto[j].add(porNome(n).id); onde[j] = porNome('3').id; } sel = porNome('1').id; }, 'Bia e Nina subiram para o 3 e Caio ficou no 1. Troque em "ver como": na tela do Caio não há sinal delas.') },
      { nome: 'Porão secreto', aplicar: () => comecar(() => { juntos(['T', '1', '2'], '2'); visto.caio.add(porNome('B1').id); onde.caio = porNome('B1').id; sel = porNome('B1').id; }, 'Caio achou o porão. Na tela da Bia o farol termina no térreo. Troque para Caio em "ver como" e compare a emenda do desenho.') },
      { nome: 'Secreto no meio', aplicar: () => comecar(() => { porNome('B1').secreto = false; porNome('3').secreto = true; juntos(['T', '1', '2', '4'], '4'); visto.caio.add(porNome('3').id); sel = porNome('3').id; }, 'O andar 3 é secreto, mas na tela da Bia o número pula de 2 para 4 e entrega. O aviso está embaixo do retrato, com o conserto.') },
      { nome: 'Prédio alto', aplicar: () => comecar(() => {}, 'Aqui são 13 andares e o N07 é secreto. Na tela da Bia o número pula de N06 para N08. Caio já viu todos: compare em "ver como".', { nome: 'observatorio' }) },
    ],
  };
})();

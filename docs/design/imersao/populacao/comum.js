/* Peças da tela com a cara do programa: ícones, controles do livro, o recado e o "menos movimento".
 * Cópia de docs/design/imersao/rotina/comum.js, com os ícones da População no fim da lista. */
(function () {
  'use strict';

  const p = (d) => '<path d="' + d + '"/>';
  const c = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
  // Os mesmos traços do programa (docs/design/consolidado/prototipo/js/icones.js).
  const ICONES = {
    cena: p('M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z M9 4.5v13 M15 6.5v13'),
    ficha: p('M6 3.5h12v17H6z M9 8h6 M9 11.5h6 M9 15h3.5'),
    acervo: p('M4 4.5h16v15H4z M4 12h16 M10 8.2h4 M10 15.7h4'),
    grupo: c(9, 9, 3) + c(16.5, 8.2, 2.4) + p('M3.5 18.5c.8-2.8 2.8-4.3 5.5-4.3s4.7 1.5 5.5 4.3 M15.6 13.3c2.4-.2 4.2 1.1 4.9 3.7'),
    som: p('M4.5 9.5h3.5l4.5-4v13l-4.5-4H4.5z M15.5 9a4.2 4.2 0 0 1 0 6 M18 6.5a7.8 7.8 0 0 1 0 11'),
    mudo: p('M4.5 9.5h3.5l4.5-4v13l-4.5-4H4.5z M16 9.5l5 5M21 9.5l-5 5'),
    mais: p('M12 5v14 M5 12h14'), menos: p('M5 12h14'), x: p('M6.5 6.5l11 11M17.5 6.5l-11 11'), baixo: p('M6 9l6 6 6-6'), certo: p('M5 12.5l4.5 4.5L19 7.5'),
    olho: p('M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z') + c(12, 12, 2.8),
    inteiro: p('M4.5 9V4.5H9 M15 4.5h4.5V9 M19.5 15v4.5H15 M9 19.5H4.5V15'),
    recolher: p('M12.5 6.5L7 12l5.5 5.5 M18 6.5L12.5 12l5.5 5.5'), abrir: p('M6 6.5l5.5 5.5L6 17.5 M11.5 6.5L17 12l-5.5 5.5'),
    voltar: p('M9 7L4.5 11.5 9 16 M4.5 11.5h9a5 5 0 0 1 0 10H11'),
    inicio: p('M4.5 12a7.5 7.5 0 1 0 2.4-5.5 M4.5 4.5v4h4'),
    dia: c(12, 12, 3.8) + p('M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M5.6 18.4l1.6-1.6M16.8 7.2l1.6-1.6'),
    tarde: p('M3 17h18 M6.5 17a5.5 5.5 0 0 1 11 0 M12 5v3 M4.5 10.5l2 1.5 M19.5 10.5l-2 1.5 M7 20.5h10'),
    noite: p('M19.5 14.2A8 8 0 1 1 9.8 4.5a6.6 6.6 0 0 0 9.7 9.7z'),
    pausa: p('M8.5 6v12 M15.5 6v12'), tocar: p('M8 5.5l10.5 6.5L8 18.5z'),
    rumo: p('M5 5l14.5 7L5 19l3.5-7z'),
    seta: p('M6 3.5l12 8-5.3 1.2 3 5.8-2.6 1.3-2.9-5.9L6 17.5z'),
    onda: c(12, 12, 1.6) + p('M8 8a5.6 5.6 0 0 0 0 8 M16 8a5.6 5.6 0 0 1 0 8 M5 5a10 10 0 0 0 0 14 M19 5a10 10 0 0 1 0 14'),
    sino: p('M6 16.5c1.3-1.4 1.6-3 1.6-5.5a4.4 4.4 0 0 1 8.8 0c0 2.5.3 4.1 1.6 5.5z M10.3 19.5a1.9 1.9 0 0 0 3.4 0 M12 4v2.4'),
    espadas: p('M5 4.5l11 11 M19 4.5l-11 11 M13.5 17.5l4-4 M6.5 13.5l4 4 M16.5 16.5l3 3 M7.5 16.5l-3 3'),
    mao: p('M8 12V6.2a1.3 1.3 0 0 1 2.6 0V11 M10.6 10.5V4.8a1.3 1.3 0 0 1 2.6 0v5.7 M13.2 10.7V6a1.3 1.3 0 0 1 2.6 0v6 M15.8 11.5V8.4a1.3 1.3 0 0 1 2.6 0v5.3c0 3.8-2.2 6.3-5.6 6.3-2.6 0-4-1-5.4-3.4L5 13.4c-.6-1.2.8-2.2 1.8-1.3L8 13.4'),
    pedra: p('M5 15.5l2.5-7 6-2 5.5 4 .5 5-4 3h-7z M7.5 8.5l4 3.5 7.5-1.5 M11.5 12l-1 6.5'),
    esconder: p('M3.5 3.5l17 17 M10.6 5.6A10 10 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.6 16.6 0 0 1-2.6 3.4 M6.4 6.9C3.9 8.6 2.5 12 2.5 12s3.5 6.5 9.5 6.5a9.6 9.6 0 0 0 4.2-1'),
    lanterna: p('M9 4.5h6 M8 7.5h8l-1 3.5v7.5H9V11z M12 12v3 M9.5 21h5'),
    tesoura: c(6.5, 7, 2.5) + c(6.5, 17, 2.5) + p('M8.7 8.3L19.5 16 M8.7 15.7L19.5 8'),
    relogio: c(12, 12, 8) + p('M12 7.5V12l3 2'),
    rota: c(6, 18, 2) + c(18, 6, 2) + p('M8 18h6a3.5 3.5 0 0 0 0-7h-4a3.5 3.5 0 0 1 0-7h5.8'),
    lapis: p('M5 19l1-4L16.5 4.5l3 3L9 18z M14.5 6.5l3 3'),
    regua: p('M4 15.5L15.5 4 20 8.5 8.5 20z M8 11.5l2 2 M11 8.5l2 2 M14 5.5l2 2'),
    escudo: p('M12 3.5l7 2.5v5.5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z'),
    martelo: p('M5 8.5l5-4.5 5 5-2 2-1.5-1.5L5 16l-1.5 3.5L7 18l6.5-6.5'),
    balcao: p('M4 10.5l1.5-5h13l1.5 5z M5.5 10.5v9h13v-9 M9.5 10.5v9 M14.5 10.5v9'),
    pessoa: c(12, 8, 3.4) + p('M5.5 20c.6-4 3-6 6.5-6s5.9 2 6.5 6'),
    bicho: c(7, 9, 1.7) + c(12, 6.6, 1.7) + c(17, 9, 1.7) + p('M12 11.5c3 0 5 3 4.5 5.2-.4 2-2.4 1.5-4.5 1.5s-4.1.5-4.5-1.5C7 14.5 9 11.5 12 11.5z'),
    robo: p('M6 8.5h12v10H6z M12 8.5V5 M3.5 12v3.5 M20.5 12v3.5 M9.5 15.5h5') + c(12, 4, 1) + c(9.5, 12, 0.8) + c(14.5, 12, 0.8),
    perigo: p('M12 4l9 15.5H3z M12 10v4.5 M12 17v.2'),
    lixo: p('M5.5 7h13 M9.5 7V4.5h5V7 M7 7l.8 12.5h8.4L17 7 M10.3 10.5v6 M13.7 10.5v6'),
    casa: p('M4 11l8-6.5 8 6.5 M6 9.8V19.5h12V9.8 M10 19.5v-5h4v5'),
    pincel: p('M14.5 4.5l5 5-7.5 7.5-5-5z M7 12l-2.5 2.5c-1 1-1 3.5-1 5.5 2 0 4.5 0 5.5-1l2.5-2.5'),
    borracha: p('M8.5 19.5l-4-4a1.5 1.5 0 0 1 0-2.1l8.9-8.8a1.5 1.5 0 0 1 2.1 0l4 4a1.5 1.5 0 0 1 0 2.1L11 19.5z M9 9l6 6 M11 19.5h8.5'),
    predio: p('M6 20.5V5.5h8v15 M14 9.5h4.5v11 M4 20.5h16 M8.5 8.5h3 M8.5 12h3 M8.5 15.5h3'),
    fogo: p('M12 3.5c1 3.5 5.5 5.5 5.5 10a5.5 5.5 0 0 1-11 0c0-2.5 1.5-4 2.5-5 0 2 1 3 2 3 0-3 0-5 1-8z'),
    festa: p('M3.5 6c5 3 12 3 17 0 M6 7.4l1 3.6 2-3 M11 8.3l1 3.7 1.6-3.6 M16 7.6l1.3 3.4 1.8-3.4 M7 20.5l5-7 5 7'),
    feira: p('M3.5 9.5l2-5h13l2 5z M3.5 9.5c0 2.6 4.8 2.6 4.8 0 0 2.6 4.8 2.6 4.8 0 0 2.6 4.8 2.6 4.8 0 M5.5 11.5v8h13v-8 M10 19.5V15h4v4.5'),
    caneca: p('M5.5 6.5h10V19h-10z M15.5 9.5H17a2.5 2.5 0 0 1 0 5h-1.5 M8.5 9.5V16 M12.5 9.5V16'),
    peixe: p('M3.5 12c3-4.5 8.5-5.5 13-1.5l4-3v9l-4-3c-4.5 4-10 3-13-1.5z') + c(8, 11, 0.8),
    cama: p('M3.5 18.5v-11 M3.5 14.5h17v4 M3.5 11.5H10v3 M10 11.5h7.5a3 3 0 0 1 3 3'),
    lista: p('M9 6.5h11 M9 12h11 M9 17.5h11') + c(5, 6.5, 1) + c(5, 12, 1) + c(5, 17.5, 1),
    docs: p('M6.5 3.5h8l4 4v13h-12z M14.5 3.5v4h4 M9.5 12h6 M9.5 15.5h6'),
    roteiro: p('M7 4.5h11.5V18a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2v-2h11 M7 4.5a2 2 0 0 0-2 2V16 M10 8.5h5.5 M10 12h5.5'),
    populacao: c(8, 8, 2.4) + c(16, 8, 2.4) + c(12, 13, 2.4) + p('M3.5 19c.6-2.6 2.4-4 4.5-4 M20.5 19c-.6-2.6-2.4-4-4.5-4 M7.5 21c.7-2.4 2.4-3.6 4.5-3.6s3.8 1.2 4.5 3.6'),
    proxima: p('M5 5.5l7 6.5-7 6.5z M12.5 5.5l7 6.5-7 6.5z'),
    moeda: c(12, 12, 7.5) + p('M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5 M12 6.5V8 M12 16v1.5'),
    boato: p('M4.5 6.5h15V16h-8l-4.5 3.5V16H4.5z M8 10h8 M8 13h5'),
    coroa: p('M4.5 17.5l-1-9 5 4L12 6l3.5 6.5 5-4-1 9z M5 20.5h14'),
    andares: p('M6 20.5v-16h12v16 M6 8.5h12 M6 12.5h12 M6 16.5h12'),
    janela: p('M5 4.5h14v15H5z M12 4.5v15 M5 12h14'),
  };

  function ic(nome) {
    const caixa = document.createElement('span');
    caixa.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (ICONES[nome] || '') + '</svg>';
    return caixa.firstChild;
  }

  /** el('button.gr-bt', { aoClicar }, 'texto', filho...) */
  function el(seletor, atributos, ...filhos) {
    const [tag, ...classes] = seletor.split('.');
    const no = document.createElement(tag || 'div');
    if (classes.length) no.className = classes.join(' ');
    if (tag === 'button') no.type = 'button';
    for (const [nome, valor] of Object.entries(atributos || {})) {
      if (valor === undefined || valor === null || valor === false) continue;
      if (nome === 'aoClicar') no.addEventListener('click', valor);
      else if (nome === 'estilo') Object.assign(no.style, valor);
      else if (nome in no && nome !== 'list' && typeof valor !== 'string') no[nome] = valor;
      else no.setAttribute(nome, valor === true ? '' : valor);
    }
    no.append(...filhos.filter((f) => f !== null && f !== undefined && f !== false));
    return no;
  }

  let conta = 0;
  const novoId = () => 'r' + (conta += 1);

  /** Controle deslizante com o valor escrito ao lado do nome. */
  function faixa(rotulo, { min, max, passo = 1, formato = (v) => String(v), ler, gravar, ajuda }) {
    const id = novoId(), saida = el('output', { for: id });
    const campo = el('input.gr-faixa', { id, type: 'range', min: String(min), max: String(max), step: String(passo) });
    const mostrar = () => { saida.textContent = formato(Number(campo.value)); campo.setAttribute('aria-valuetext', saida.textContent); };
    const atualizar = () => { if (document.activeElement !== campo || Number(campo.value) !== ler()) campo.value = String(ler()); mostrar(); };
    campo.addEventListener('input', () => { gravar(Number(campo.value)); mostrar(); });
    const no = el('div.gr-campo', null, el('label.gr-campo__rot', { for: id }, rotulo, saida), campo, ajuda && el('p.gr-nota', null, ajuda));
    atualizar();
    return { no, campo, atualizar };
  }

  /** Escolha única em pastilhas: as setas trocam, como no programa. */
  function escolha(rotulo, opcoes, { ler, gravar, classe = '', mostrarRotulo = true }) {
    const id = novoId();
    const botoes = opcoes.map((o) => el('button.gr-seg__op', { role: 'radio', title: o.dica, 'aria-label': o.dica, aoClicar: () => { gravar(o.valor); atualizar(); } }, o.icone ? ic(o.icone) : null, o.rotulo));
    const grupo = el('div.gr-seg' + classe, { role: 'radiogroup', 'aria-labelledby': id }, ...botoes);
    const atualizar = () => { const agora = ler(); botoes.forEach((b, i) => { const sim = opcoes[i].valor === agora; b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; }); if (!botoes.some((b) => b.tabIndex === 0)) botoes[0].tabIndex = 0; };
    setasNoGrupo(grupo, botoes);
    const no = el('div.gr-campo', null, el('span.' + (mostrarRotulo ? 'gr-campo__rot' : 'so-leitor'), { id }, rotulo), grupo);
    atualizar();
    return { no, botoes, atualizar };
  }

  function setasNoGrupo(grupo, botoes) {
    grupo.addEventListener('keydown', (e) => {
      const passo = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (passo === 0) return;
      e.preventDefault(); e.stopPropagation();
      const vivos = botoes.filter((b) => !b.disabled);
      const alvo = vivos[(vivos.indexOf(document.activeElement) + passo + vivos.length) % vivos.length];
      alvo.focus(); alvo.click();
    });
  }

  function liga(rotulo, { ler, gravar, ajuda }) {
    const t = el('span.gr-liga__ajuda');
    const no = el('button.gr-liga', { role: 'switch', aoClicar: () => { gravar(!ler()); atualizar(); } }, el('span.gr-liga__rot', null, rotulo), el('span.gr-liga__trilho', { 'aria-hidden': 'true' }), t);
    const atualizar = () => { no.setAttribute('aria-checked', String(ler())); t.textContent = typeof ajuda === 'function' ? ajuda() : ajuda || ''; t.hidden = t.textContent === ''; };
    atualizar();
    return { no, atualizar };
  }

  function lista(rotulo, opcoes, { ler, gravar, mostrarRotulo = true }) {
    const id = novoId();
    const campo = el('select.gr-entrada', { id }, ...opcoes.map((o) => el('option', { value: o.valor }, o.rotulo)));
    campo.addEventListener('change', () => gravar(campo.value));
    const atualizar = () => { campo.value = ler(); };
    atualizar();
    return { no: el('div.gr-campo', null, el('label.' + (mostrarRotulo ? 'gr-campo__rot' : 'so-leitor'), { for: id }, rotulo), campo), campo, atualizar };
  }

  /** Cartão do livro que abre e fecha, como os da ficha no programa. */
  function cartao({ id, icone, rotulo, resumo, corpo, aberto, aoAbrir }) {
    const r = el('span.gr-ficha__resumo');
    const cab = el('button.gr-ficha__cab', { id: 'cab-' + id, 'aria-controls': 'corpo-' + id }, el('span.gr-ficha__med', null, ic(icone)), el('span', null, rotulo), r, ic('baixo'));
    const dentro = el('div.gr-ficha__corpo', { id: 'corpo-' + id }, ...corpo.map((q) => q.no || q));
    const no = el('section.gr-ficha', null, cab, dentro);
    const por = (sim) => { cab.setAttribute('aria-expanded', String(sim)); dentro.hidden = !sim; no.classList.toggle('gr-ficha--fechada', !sim); };
    cab.addEventListener('click', () => { const sim = cab.getAttribute('aria-expanded') !== 'true'; por(sim); aoAbrir(id, sim); });
    por(aberto);
    return { no, atualizar: () => { r.textContent = resumo ? resumo() : ''; for (const q of corpo) if (q.atualizar) q.atualizar(); } };
  }

  /**
   * Botão que pergunta antes. O primeiro clique troca o rótulo pelo que vai acontecer; o segundo faz. Volta sozinho em 5 segundos.
   * `pergunta` devolve a frase, ou null quando não há o que perguntar. Se a resposta muda no meio, ele pergunta de novo.
   */
  const ESPERA_RESPOSTA = 5000, CLIQUE_DUPLO = 400;
  function botaoQuePergunta(seletor, rotulo, pergunta, faz, icone) {
    let em = 0, relogio = 0;
    const txt = el('span', null, rotulo), dizendo = () => txt.textContent;
    const volta = () => { clearTimeout(relogio); em = 0; txt.textContent = rotulo; no.classList.remove('gr-bt--pergunta'); };
    const no = el(seletor, { aoClicar: () => {
      const q = pergunta(), agora = performance.now();
      if (em && agora - em < CLIQUE_DUPLO) return;
      if (!q || (em && dizendo() === q)) { volta(); faz(); return; }
      em = agora; txt.textContent = q; no.classList.add('gr-bt--pergunta'); clearTimeout(relogio); relogio = setTimeout(volta, ESPERA_RESPOSTA);
    } }, icone ? ic(icone) : null, txt);
    no.addEventListener('blur', volta);
    no.addEventListener('keydown', (e) => { if (e.key === 'Escape' && em) { e.stopPropagation(); volta(); } });
    return no;
  }

  const recadoNo = () => document.getElementById('recado');
  function recado(texto, tom) {
    const caixa = recadoNo();
    caixa.dataset.tom = tom || '';
    caixa.classList.add('troca');
    caixa.firstElementChild.textContent = texto;
    void caixa.offsetWidth;
    caixa.classList.remove('troca');
  }
  /**
   * "Desfazer" ao lado do recado. Não some com o tempo: fica até a próxima mudança, que passa a ser a desfeita primeiro.
   * O botão diz o que ele desfaz, porque o recado ao lado pode mudar no meio. Guarda as últimas 30.
   */
  const Desfazer = { pilha: [], max: 30 };
  Desfazer.vivo = () => Desfazer.pilha.length > 0;
  Desfazer.mostrar = () => {
    const bt = document.getElementById('desfazer'), q = Desfazer.pilha[Desfazer.pilha.length - 1];
    bt.hidden = !q; if (!q) return;
    bt.lastChild.textContent = 'Desfazer: ' + q.oque; bt.title = q.txt + ' Desfazer: Ctrl+Z.';
  };
  Desfazer.guardar = (oque, txt, volta) => { recado(txt, ''); Desfazer.pilha.push({ oque, txt, volta }); if (Desfazer.pilha.length > Desfazer.max) Desfazer.pilha.shift(); Desfazer.mostrar(); };
  Desfazer.fazer = () => { const q = Desfazer.pilha.pop(); if (!q) return false; const dito = q.volta(); Desfazer.mostrar(); recado(dito, 'bom'); return true; };
  Desfazer.limpar = () => { Desfazer.pilha = []; const bt = document.getElementById('desfazer'); if (bt) bt.hidden = true; };

  const preferencia = window.matchMedia('(prefers-reduced-motion: reduce)');
  const Movimento = { reduzido: preferencia.matches };
  Movimento.definir = (sim) => { Movimento.reduzido = sim; document.documentElement.classList.toggle('pouco-movimento', sim); document.dispatchEvent(new Event('movimento')); };
  preferencia.addEventListener('change', (e) => Movimento.definir(e.matches));
  Movimento.definir(preferencia.matches);

  /** Canvas do tamanho da caixa, nítido em qualquer tela. */
  function telaViva(canvas, aoMudar) {
    const t = { canvas, ctx: canvas.getContext('2d'), w: 0, h: 0, dpr: 1 };
    const medir = () => {
      const q = canvas.getBoundingClientRect();
      if (q.width < 2 || q.height < 2) return;
      t.dpr = Math.min(2, window.devicePixelRatio || 1); t.w = q.width; t.h = q.height;
      const w = Math.round(t.w * t.dpr), h = Math.round(t.h * t.dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      aoMudar();
    };
    new ResizeObserver(medir).observe(canvas);
    t.medir = medir;
    return t;
  }

  window.UI = { el, ic, faixa, escolha, liga, lista, cartao, botaoQuePergunta, recado, Desfazer, minusculo: (s) => s.replace(/^./, (c) => c.toLowerCase()), setasNoGrupo, novoId, telaViva, Movimento };
})();

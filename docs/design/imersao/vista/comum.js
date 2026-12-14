/* O que as três abas dividem: ícones, controles com a cara do programa, o recado e o "menos movimento". */
(function () {
  'use strict';

  const p = (d) => '<path d="' + d + '"/>';
  // Os mesmos traços do programa (docs/design/consolidado/prototipo/js/icones.js).
  const ICONES = {
    cenas: p('M12 3.5l8.5 4.5L12 12.5 3.5 8z M3.5 12.3l8.5 4.5 8.5-4.5 M3.5 16.3l8.5 4.5 8.5-4.5'),
    cena: p('M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z M9 4.5v13 M15 6.5v13'),
    ficha: p('M6 3.5h12v17H6z M9 8h6 M9 11.5h6 M9 15h3.5'),
    aventura: p('M5 6.5a2 2 0 0 1 2-2h11.5v13H7a2 2 0 0 0-2 2z M5 19.5a2 2 0 0 1 2-2h11.5v2.5H7 M9 8.5h6'),
    acervo: p('M4 4.5h16v15H4z M4 12h16 M10 8.2h4 M10 15.7h4'),
    grupo: '<circle cx="9" cy="9" r="3"/><circle cx="16.5" cy="8.2" r="2.4"/>' + p('M3.5 18.5c.8-2.8 2.8-4.3 5.5-4.3s4.7 1.5 5.5 4.3 M15.6 13.3c2.4-.2 4.2 1.1 4.9 3.7'),
    chat: p('M4.5 5.5h15v10.5H10l-4 3.5v-3.5H4.5z'),
    som: p('M4.5 9.5h3.5l4.5-4v13l-4.5-4H4.5z M15.5 9a4.2 4.2 0 0 1 0 6 M18 6.5a7.8 7.8 0 0 1 0 11'),
    voltar: p('M10.5 5.5L4 12l6.5 6.5 M4.5 12H20'),
    desfazer: p('M9 6.5L4.5 11 9 15.5 M4.5 11H14a5 5 0 0 1 0 10h-2.5'),
    mais: p('M12 5v14 M5 12h14'),
    menos: p('M5 12h14'),
    x: p('M6.5 6.5l11 11M17.5 6.5l-11 11'),
    baixo: p('M6 9l6 6 6-6'),
    imagem: p('M4.5 5.5h15v13h-15z M4.5 15.5l4-4 3.5 3.5 2.5-2.5 5 5') + '<circle cx="15.5" cy="9" r="1.5"/>',
    olho: p('M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z') + '<circle cx="12" cy="12" r="2.8"/>',
    olhoFechado: p('M3.5 3.5l17 17 M10.6 5.6A10 10 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.6 16.6 0 0 1-2.6 3.4 M6.4 6.9C3.9 8.6 2.5 12 2.5 12s3.5 6.5 9.5 6.5a9.6 9.6 0 0 0 4.2-1 M9.9 10a2.8 2.8 0 0 0 4 4'),
    mira: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.5"/>' + p('M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3'),
    luz: '<circle cx="12" cy="12" r="3.5"/>' + p('M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8'),
    janela: p('M5 4.5h14v15H5z M12 4.5v15 M5 12h14'),
    buraco: '<ellipse cx="12" cy="13" rx="8.5" ry="5.5"/>' + p('M5.5 11.5c1.5 2.6 4 3.8 6.5 3.8s5-1.2 6.5-3.8'),
    torre: p('M8 20.5l1-13h6l1 13z M8 7.5h8 M9 7.5V4.5h6v3 M10.5 4.5L12 2.5l1.5 2 M11 20.5v-3.5h2v3.5 M11.3 11h1.4'),
    foto: p('M4 7.5h3.5l1.5-2h6l1.5 2H20v11H4z') + '<circle cx="12" cy="13" r="3.3"/>',
    seguir: p('M4.5 12h10 M10.5 7l5 5-5 5 M19.5 5v14'),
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
  const novoId = () => 'v' + (conta += 1);

  /** Controle deslizante com o valor escrito. `ler` devolve o valor de agora; `atualizar()` relê. */
  function faixa(rotulo, { min, max, passo = 1, formato = (v) => String(v), ler, gravar }) {
    const id = novoId();
    const saida = el('output', { for: id });
    const campo = el('input.gr-faixa', { id, type: 'range', min: String(min), max: String(max), step: String(passo) });
    const atualizar = () => {
      campo.value = String(ler());
      saida.textContent = formato(Number(campo.value));
      campo.setAttribute('aria-valuetext', saida.textContent);
    };
    campo.addEventListener('input', () => { gravar(Number(campo.value)); saida.textContent = formato(Number(campo.value)); campo.setAttribute('aria-valuetext', saida.textContent); });
    const no = el('div.gr-campo', null, el('label.gr-campo__rot', { for: id }, rotulo, saida), campo);
    atualizar();
    return { no, campo, atualizar };
  }

  /** Escolha única em pastilhas (rádios): setas trocam, como no programa. */
  function escolha(rotulo, opcoes, { ler, gravar, classe = '', mostrarRotulo = true }) {
    const id = novoId();
    const botoes = opcoes.map((o) => el('button.gr-seg__op', { role: 'radio', aoClicar: () => { gravar(o.valor); atualizar(); } }, o.rotulo));
    const grupo = el('div.gr-seg' + classe, { role: 'radiogroup', 'aria-labelledby': id }, ...botoes);
    const atualizar = () => {
      const agora = ler();
      botoes.forEach((b, i) => { const sim = opcoes[i].valor === agora; b.setAttribute('aria-checked', String(sim)); b.tabIndex = sim ? 0 : -1; });
      if (!opcoes.some((o) => o.valor === agora)) botoes[0].tabIndex = 0; // ajustado à mão: nenhuma marcada, mas o teclado ainda chega
    };
    setasNoGrupo(grupo, botoes);
    const no = el('div.gr-campo', null, el('span.' + (mostrarRotulo ? 'gr-campo__rot' : 'so-leitor'), { id }, rotulo), grupo);
    atualizar();
    return { no, botoes, atualizar };
  }

  function setasNoGrupo(grupo, botoes) {
    grupo.addEventListener('keydown', (e) => {
      const passo = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (passo === 0) return;
      e.preventDefault();
      const vivos = botoes.filter((b) => !b.disabled);
      const alvo = vivos[(vivos.indexOf(document.activeElement) + passo + vivos.length) % vivos.length];
      alvo.focus();
      alvo.click();
    });
  }

  /** Liga e desliga, com a ajuda embaixo. `ajuda` pode ser função (muda com o estado). */
  function liga(rotulo, { ler, gravar, ajuda, travado }) {
    const textoDaAjuda = el('span.gr-liga__ajuda');
    const no = el('button.gr-liga', { role: 'switch', aoClicar: () => { gravar(!ler()); atualizar(); } },
      el('span.gr-liga__rot', null, rotulo), el('span.gr-liga__trilho', { 'aria-hidden': 'true' }), textoDaAjuda);
    const atualizar = () => {
      no.setAttribute('aria-checked', String(ler()));
      no.disabled = travado ? travado() : false;
      const t = typeof ajuda === 'function' ? ajuda() : ajuda || '';
      textoDaAjuda.textContent = t;
      textoDaAjuda.hidden = t === '';
    };
    atualizar();
    return { no, atualizar };
  }

  /** Um controle por lugar: `todos.atualizar()` relê o estado inteiro depois de uma situação pronta. */
  function lombada(itens, aberta, lado) {
    return el('div.lombada' + (lado === 'dir' ? '.lombada--dir' : ''), { 'aria-hidden': 'true' },
      ...itens.map(([icone, nome]) => el('span.lombada__marca' + (nome === aberta ? '.lombada__marca--aberta' : ''), null, ic(icone), nome)));
  }

  function aviso(vidro) {
    const no = el('p.pp-aviso', { role: 'status' });
    vidro.append(no);
    let relogio = 0;
    // sem texto, some: a ficha já está fazendo outra coisa
    return (texto, ms = 2600) => {
      clearTimeout(relogio);
      if (!texto) { no.classList.remove('visivel'); return; }
      no.textContent = texto;
      no.classList.add('visivel');
      relogio = setTimeout(() => no.classList.remove('visivel'), ms);
    };
  }

  const recadoNo = () => document.getElementById('recado');
  function recado(texto) {
    const caixa = recadoNo();
    caixa.classList.add('troca');
    caixa.firstElementChild.textContent = texto;
    void caixa.offsetWidth;
    caixa.classList.remove('troca');
  }

  const preferencia = window.matchMedia('(prefers-reduced-motion: reduce)');
  const Movimento = { reduzido: preferencia.matches };
  Movimento.definir = (sim) => { Movimento.reduzido = sim; document.documentElement.classList.toggle('pouco-movimento', sim); };
  preferencia.addEventListener('change', (e) => { Movimento.definir(e.matches); document.dispatchEvent(new Event('movimento')); });
  Movimento.definir(preferencia.matches);

  /** Canvas do tamanho da caixa, nítido em qualquer tela. `pintar(ctx, largura, altura)` em px de tela. */
  function telaViva(canvas, aoMudar) {
    const t = { canvas, ctx: canvas.getContext('2d'), w: 0, h: 0, dpr: 1 };
    const medir = () => {
      const caixa = canvas.getBoundingClientRect();
      if (caixa.width < 2 || caixa.height < 2) return;
      t.dpr = Math.min(2, window.devicePixelRatio || 1);
      t.w = caixa.width;
      t.h = caixa.height;
      const w = Math.round(t.w * t.dpr);
      const h = Math.round(t.h * t.dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      aoMudar();
    };
    new ResizeObserver(medir).observe(canvas);
    t.medir = medir;
    return t;
  }

  window.UI = { el, ic, faixa, escolha, liga, lombada, aviso, recado, setasNoGrupo, novoId, telaViva, Movimento };
})();

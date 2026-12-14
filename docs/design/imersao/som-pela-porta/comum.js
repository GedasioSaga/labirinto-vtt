/* Peças da tela com a cara do programa: ícones, controles do livro, o recado e o "menos movimento". */
(function () {
  'use strict';

  const p = (d) => '<path d="' + d + '"/>';
  const c = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
  // Os mesmos traços do programa (docs/design/consolidado/prototipo/js/icones.js).
  const ICONES = {
    cena: p('M3.5 6.5l5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z M9 4.5v13 M15 6.5v13'),
    som: p('M4.5 9.5h3.5l4.5-4v13l-4.5-4H4.5z M15.5 9a4.2 4.2 0 0 1 0 6 M18 6.5a7.8 7.8 0 0 1 0 11'),
    mudo: p('M4.5 9.5h3.5l4.5-4v13l-4.5-4H4.5z M16 9.5l5 5M21 9.5l-5 5'),
    x: p('M6.5 6.5l11 11M17.5 6.5l-11 11'),
    baixo: p('M6 9l6 6 6-6'),
    certo: p('M5 12.5l4.5 4.5L19 7.5'),
    inicio: p('M4.5 12a7.5 7.5 0 1 0 2.4-5.5 M4.5 4.5v4h4'),
    pausa: p('M8.5 6v12 M15.5 6v12'),
    tocar: p('M8 5.5l10.5 6.5L8 18.5z'),
    relogio: c(12, 12, 8) + p('M12 7.5V12l3 2'),
    lapis: p('M5 19l1-4L16.5 4.5l3 3L9 18z M14.5 6.5l3 3'),
    pessoa: c(12, 8, 3.4) + p('M5.5 20c.6-4 3-6 6.5-6s5.9 2 6.5 6'),
    mais: p('M12 5v14 M5 12h14'),
    sala: p('M4.5 5.5h15v13h-15z M4.5 12h5 M12.5 12h7 M12.5 5.5v3'),
    nota: p('M9 18V6.5l10-2.5V15.5 M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M9 10l10-2.5'),
    onda: p('M3.5 12h1.5 M7.5 9v6 M11 5.5v13 M14.5 8.5v7 M18 10.5v3 M20.5 12h0'),
    parar: p('M7 7h10v10H7z'),
    repetir: p('M17 4.5l2.5 2.5L17 9.5 M19.5 7H8a3.5 3.5 0 0 0-3.5 3.5v1 M7 19.5L4.5 17 7 14.5 M4.5 17H16a3.5 3.5 0 0 0 3.5-3.5v-1'),
    estrela: p('M12 4l2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.7 9.6 9z'),
    busca: c(10.5, 10.5, 6) + p('M15 15l5 5'),
    cadeado: p('M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3'),
    porta: p('M6.5 20.5V4h11v16.5 M4 20.5h16 M14.5 12.5v.2'),
    voltar: p('M11 6l-6 6 6 6 M5 12h14'),
    lado: p('M12 19.5V5 M6 11l6-6 6 6'),
    ouvido: p('M7 10a5 5 0 0 1 10 0c0 3.5-3.5 4-3.5 7a2.7 2.7 0 0 1-5 1.3 M10 10.5a2 2 0 0 1 4 0c0 1.4-1.6 1.6-1.6 3'),
    parede: p('M4 5.5h16v13H4z M4 10h16 M4 14.2h16 M10 5.5V10 M15 10v4.2 M8 14.2v4.3'),
  };

  /** O mesmo ícone como traço de canvas, para desenhar dentro do mapa. */
  function tracoDe(nome) {
    const lista = [], txt = ICONES[nome];
    for (const m of txt.matchAll(/ d="([^"]+)"/g)) lista.push(new Path2D(m[1]));
    for (const m of txt.matchAll(/cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/g)) { const q = new Path2D(); q.arc(Number(m[1]), Number(m[2]), Number(m[3]), 0, Math.PI * 2); lista.push(q); }
    return lista;
  }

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

  let ultimoRecado = 0;
  /** Puxando um controle os recados vêm em fila: aí só o texto troca, sem piscar. */
  function recado(texto, tom) {
    const caixa = document.getElementById('recado'), agora = performance.now(), calmo = agora - ultimoRecado < 700;
    ultimoRecado = agora;
    if (caixa.firstElementChild.textContent === texto) return;
    caixa.dataset.tom = tom || '';
    if (calmo) { caixa.firstElementChild.textContent = texto; return; }
    caixa.classList.add('troca');
    caixa.firstElementChild.textContent = texto;
    void caixa.offsetWidth;
    caixa.classList.remove('troca');
  }

  const preferencia = window.matchMedia('(prefers-reduced-motion: reduce)');
  const Movimento = { reduzido: preferencia.matches };
  Movimento.definir = (sim) => { Movimento.reduzido = sim; document.documentElement.classList.toggle('pouco-movimento', sim); };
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

  window.UI = { el, ic, faixa, escolha, liga, lista, cartao, recado, setasNoGrupo, novoId, telaViva, tracoDe, Movimento };
})();

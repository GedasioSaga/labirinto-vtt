/*
 * O JOGADOR MUDA O MUNDO, protótipo: as peças repetidas. Ícones, campos do livro do mestre e a troca de HTML
 * que não perde o foco, a rolagem nem a transição.
 */
;(function () {
  'use strict'

  // ------------------------------------------------------------------ ícones (os do livro do mestre)

  const ICONES = {
    alavanca: '<path d="M5 19.5h14M12 19.5l4-12.5"/><circle cx="16.6" cy="5.6" r="2"/>',
    puzzle: '<path d="M5 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H5z"/>',
    porta: '<path d="M6.5 20.5V4.5h11v16M4 20.5h16"/>',
    luz: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    npc: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-3.8 3.6-5.6 7-5.6s6 1.8 7 5.6"/>',
    pino: '<path d="M6.5 3.5h11v17h-11zM12 3.5v17M8.3 9.5l1.2-1.4 1.2 1.4M13.3 14.5l1.2 1.4 1.2-1.4"/>',
    desfazer: '<path d="M9 6.5L4.5 11 9 15.5M4.5 11H14a5 5 0 0 1 0 10h-2.5"/>',
    comeco: '<path d="M6 5.5v13M18.5 6v12L9.5 12z"/>',
    olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    oculto: '<path d="M3.5 3.5l17 17M10.6 5.6A10 10 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.6 16.6 0 0 1-2.6 3.4M6.4 6.9C3.9 8.6 2.5 12 2.5 12s3.5 6.5 9.5 6.5a9.6 9.6 0 0 0 4.2-1"/>',
    ficha: '<path d="M6 3.5h12v17H6zM9 8h6M9 11.5h6M9 15h3.5"/>',
    aventura: '<path d="M5 6.5a2 2 0 0 1 2-2h11.5v13H7a2 2 0 0 0-2 2zM5 19.5a2 2 0 0 1 2-2h11.5v2.5H7M9 8.5h6"/>',
    recolher: '<path d="M13 7l-5 5 5 5M18 7l-5 5 5 5"/>',
    relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    cadeado: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
    seta: '<path d="M4.5 12h14M13 6.5l5.5 5.5-5.5 5.5"/>',
    baixo: '<path d="M6 9l6 6 6-6"/>',
    cima: '<path d="M6 15l6-6 6 6"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    ok: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    igual: '<path d="M6 12h12"/>',
    mao: '<path d="M8 12.5V6a1.5 1.5 0 0 1 3 0v5M11 10.5V4.8a1.5 1.5 0 0 1 3 0v5.7M14 11V6.5a1.5 1.5 0 0 1 3 0V14c0 4-2.3 6.5-5.5 6.5-2.6 0-4-1.2-5.2-3.4L4.6 14c-.8-1.5 1-2.8 2.2-1.6L8 13.6"/>',
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    lugar: '<path d="M12 20.5s6.5-5.6 6.5-10.5a6.5 6.5 0 0 0-13 0c0 4.9 6.5 10.5 6.5 10.5z"/><circle cx="12" cy="10" r="2.2"/>',  }
  const ic = (nome, extra = '') => `<svg class="ic ${extra}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome]}</svg>`

  // ------------------------------------------------------------------ pintar sem perder o foco, a rolagem nem a transição

  const chaveDe = (no) => (no.nodeType === 1 ? no.getAttribute('data-chave') ?? (no.id || null) : null)

  function casar(velho, novo) {
    for (const { name } of [...velho.attributes]) if (!novo.hasAttribute(name) && name !== 'style') velho.removeAttribute(name)
    for (const { name, value } of novo.attributes) if (velho.getAttribute(name) !== value) velho.setAttribute(name, value)
    if (velho.tagName === 'INPUT') velho.checked = novo.hasAttribute('checked')
    casarFilhos(velho, novo)
    if (velho.tagName === 'SELECT') velho.value = novo.value
  }
  function casarFilhos(velho, novo) {
    const porChave = new Map([...velho.childNodes].filter((n) => chaveDe(n) !== null).map((n) => [chaveDe(n), n]))
    let atual = velho.firstChild
    for (const filho of [...novo.childNodes]) {
      const chave = chaveDe(filho)
      let par = chave !== null ? porChave.get(chave) : atual !== null && chaveDe(atual) === null ? atual : undefined
      if (par !== undefined && par !== null && par.nodeName !== filho.nodeName) par = undefined
      if (par === undefined || par === null) {
        velho.insertBefore(filho, atual)
        continue
      }
      if (par === atual) atual = atual.nextSibling
      else velho.insertBefore(par, atual)
      if (par.nodeType === 1) casar(par, filho)
      else if (par.nodeValue !== filho.nodeValue) par.nodeValue = filho.nodeValue
    }
    while (atual !== null) {
      const proximo = atual.nextSibling
      atual.remove()
      atual = proximo
    }
  }
  function por(elemento, html) {
    const molde = document.createElement('template')
    molde.innerHTML = html
    casarFilhos(elemento, molde.content)
  }

  // ------------------------------------------------------------------ campos do livro

  const seg = (rotulo, opcoes, atual, acao, id = '') =>
    `<div class="gr-seg" role="radiogroup" aria-label="${rotulo}">${opcoes
      .map(([valor, nome]) => `<button type="button" role="radio" class="gr-seg__op" aria-checked="${valor === atual}" data-acao="${acao}" data-valor="${valor}" data-id="${id}" data-chave="${acao}-${id}${valor}">${nome}</button>`)
      .join('')}</div>`
  const campo = (rotulo, miolo) => `<div class="gr-campo"><span class="gr-campo__rot">${rotulo}</span>${miolo}</div>`
  const liga = (rotulo, ligado, acao, ajuda) =>
    `<button type="button" class="gr-liga" role="switch" aria-checked="${ligado}" data-acao="${acao}" data-chave="${acao}"><span>${rotulo}</span><span class="gr-liga__trilho" aria-hidden="true"></span>${ajuda ? `<span class="gr-liga__ajuda">${ajuda}</span>` : ''}</button>`
  const numero = (rotulo, texto, acao, min, max) =>
    `<div class="gr-num" role="group" aria-label="${rotulo}"><button type="button" class="gr-num__passo" data-acao="${acao}" data-valor="-1" data-chave="${acao}-menos" aria-label="Menos" ${min ? 'disabled' : ''}>−</button><output>${texto}</output><button type="button" class="gr-num__passo" data-acao="${acao}" data-valor="1" data-chave="${acao}-mais" aria-label="Mais" ${max ? 'disabled' : ''}>+</button></div>`
  /** Botão pequeno. `dados` vira data-*. */
  const bt = (nome, acao, { classe = 'gr-bt--p', icone = '', dados = {}, extra = '', chave = acao } = {}) =>
    `<button type="button" class="gr-bt ${classe}" data-acao="${acao}" ${Object.entries(dados).map(([k, v]) => `data-${k}="${v}"`).join(' ')} data-chave="b-${chave}" ${extra}>${icone ? ic(icone) : ''}${nome}</button>`

  window.Pecas = { ic, por, seg, campo, liga, numero, bt }
})()

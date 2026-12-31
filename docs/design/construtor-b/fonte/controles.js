/** As peças de painel que a gaveta, a barrinha e a ficha dividem. Tudo o que ele escreve entra como texto, nunca como HTML. */
import { icone } from './icones.js'

/** `props`: `on...` vira ouvinte, `dados` vira data-*, o resto vira atributo. */
export function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v)
    else if (k === 'dados') Object.assign(e.dataset, v)
    else if (k === 'estilo') for (const [p, valor] of Object.entries(v)) e.style.setProperty(p, valor)
    else e.setAttribute(k, v === true ? '' : v)
  }
  e.append(...filhos.flat(Infinity).filter((f) => f !== null && f !== undefined && f !== false))
  return e
}
export const botao = (texto, aoClicar, { ic, tom, k, liga, desliga, dica } = {}) => el('button', { type: 'button', class: `bt${tom ? ` bt--${tom}` : ''}`, onclick: aoClicar, dados: { k: k || texto }, disabled: desliga, title: dica, 'aria-pressed': liga === undefined ? undefined : String(liga) }, ic && icone(ic), texto && el('span', {}, texto))
export const campo = (nome, ...filhos) => el('div', { class: 'campo' }, el('p', { class: 'campo__nome' }, nome), ...filhos)

/** Uma escolha entre poucas. `opcoes`: `[[valor, nome, icone?]]`. */
export function escolher(nome, opcoes, valor, aoEscolher, { colunas, semNome } = {}) {
  const lista = el('div', { class: 'seg', role: 'radiogroup', 'aria-label': nome, estilo: colunas ? { '--colunas': colunas } : {} }, opcoes.map(([v, texto, ic]) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(v === valor), class: `seg__op${ic ? ' seg__op--ic' : ''}`, dados: { k: `${nome}.${v}` }, onclick: () => aoEscolher(v) }, ic && icone(ic), el('span', {}, texto))))
  lista.addEventListener('keydown', (e) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!passo) return
    e.preventDefault()
    const i = opcoes.findIndex(([v]) => v === valor)
    aoEscolher(opcoes[(i + passo + opcoes.length) % opcoes.length][0])
  })
  return semNome ? lista : campo(nome, lista)
}

/** `aoVivo` a cada passo do dedo, `aoFim` quando ele solta. */
export function regua(nome, valor, { de = 0, ate = 1, passo = 0.05, diz = (v) => `${Math.round(v * 100)}%` }, aoFim, aoVivo) {
  const saida = el('output', {}, diz(valor))
  const e = el('input', { type: 'range', min: de, max: ate, step: passo, value: valor, class: 'faixa', 'aria-label': nome, dados: { k: nome } })
  const cheio = () => e.style.setProperty('--cheio', `${((Number(e.value) - de) / (ate - de)) * 100}%`)
  cheio()
  e.addEventListener('input', () => { cheio(); saida.textContent = diz(Number(e.value)); aoVivo?.(Number(e.value)) })
  e.addEventListener('change', () => aoFim(Number(e.value)))
  return el('label', { class: 'campo' }, el('span', { class: 'campo__nome' }, nome, saida), e)
}
export const chave = (nome, ligada, aoTrocar, ajuda) => el('button', { type: 'button', role: 'switch', 'aria-checked': String(ligada), class: 'liga', dados: { k: nome }, onclick: () => aoTrocar(!ligada) }, el('span', {}, nome), el('i', { class: 'liga__trilho' }), ajuda && el('small', {}, ajuda))
export const contador = (nome, valor, aoTrocar, { de = 0, ate = 99 } = {}) => el('div', { class: 'conta', role: 'group', 'aria-label': nome }, el('span', { class: 'conta__nome' }, nome), el('button', { type: 'button', 'aria-label': `Menos: ${nome}`, dados: { k: `${nome}-` }, disabled: valor <= de, onclick: () => aoTrocar(valor - 1) }, icone('menos')), el('b', {}, String(valor)), el('button', { type: 'button', 'aria-label': `Mais: ${nome}`, dados: { k: `${nome}+` }, disabled: valor >= ate, onclick: () => aoTrocar(valor + 1) }, icone('mais')))
export const lista = (nome, opcoes, valor, aoTrocar, semNome) => { const s = el('select', { class: 'caixa', 'aria-label': nome, dados: { k: nome }, onchange: () => aoTrocar(s.value) }, opcoes.map(([v, t]) => el('option', { value: v, selected: v === valor }, t))); return semNome ? s : campo(nome, s) }
export function texto(nome, valor, aoTrocar, classe = 'caixa') {
  const e = el('input', { type: 'text', value: valor, class: classe, 'aria-label': nome, maxlength: 60, spellcheck: 'false', dados: { k: nome } })
  e.addEventListener('change', () => { const v = e.value.trim(); if (v && v !== valor) aoTrocar(v); else e.value = valor })
  e.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === 'Escape') { if (ev.key === 'Escape') e.value = valor; e.blur() } ev.stopPropagation() })
  return e
}

/** Troca o miolo sem perder a rolagem nem o foco: a ficha se refaz a cada gesto e ele não pode ser jogado para o começo. */
export function trocarMiolo(casa, filhos) {
  const rolam = [casa, ...casa.querySelectorAll('.rola')].map((r) => r.scrollTop)
  const k = casa.contains(document.activeElement) ? document.activeElement.dataset.k : null
  casa.replaceChildren(...filhos.flat(Infinity).filter(Boolean));
  [casa, ...casa.querySelectorAll('.rola')].forEach((r, i) => { r.scrollTop = rolam[i] || 0 })
  if (k) [...casa.querySelectorAll('[data-k]')].find((e) => e.dataset.k === k)?.focus({ preventScroll: true })
}

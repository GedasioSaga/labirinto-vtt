/** As peças da página, com o mesmo jeito das do programa: botão, chave, faixa, lista. Cada uma devolve o elemento pronto. */
import { icone } from './icones.js'

export function el(tag, atributos = {}, ...filhos) {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(atributos)) { if (v === undefined || v === null || v === false) continue; if (k === 'classe') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v) }
  e.append(...filhos.flat().filter((f) => f !== null && f !== undefined))
  return e
}
export const botao = (texto, aoClicar, op = {}) => el('button', { type: 'button', classe: `gr-bt ${op.classe || ''}`, title: op.dica, 'aria-label': op.rotulo, onclick: aoClicar, disabled: op.parado || false }, op.icone ? el('span', { classe: 'gr-bt__ic', html: icone(op.icone) }) : null, texto)
export function faixa(nome, valor, { min, max, passo, texto = (v) => v, aoMudar, aoSoltar, dica }) {
  const saida = el('output', {}, texto(valor)), i = el('input', { type: 'range', classe: 'gr-faixa', min: String(min), max: String(max), step: String(passo), 'aria-label': nome })
  i.value = valor
  i.addEventListener('input', () => { saida.textContent = texto(Number(i.value)); aoMudar(Number(i.value)) })
  if (aoSoltar) i.addEventListener('change', aoSoltar)
  const c = el('label', { classe: 'gr-campo', title: dica }, el('span', { classe: 'gr-campo__rot' }, nome, saida), i)
  c.trocar = (v) => { i.value = v; saida.textContent = texto(v) }
  return c
}
export function chave(nome, ligada, aoMudar, dica) {
  const b = el('button', { type: 'button', classe: 'gr-liga', role: 'switch', 'aria-checked': String(ligada), title: dica, onclick: () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); aoMudar(v) } }, el('span', { classe: 'gr-liga__rot' }, nome), el('span', { classe: 'gr-liga__trilho', 'aria-hidden': 'true' }))
  b.trocar = (v) => b.setAttribute('aria-checked', String(v))
  return b
}
export function lista(nome, valor, opcoes, aoMudar) {
  const s = el('select', { classe: 'gr-texto', 'aria-label': nome, onchange: () => aoMudar(s.value) }, opcoes.map(([v, t]) => el('option', { value: v }, t)))
  s.value = valor
  const c = el('label', { classe: 'gr-campo' }, el('span', { classe: 'gr-campo__rot' }, nome), s)
  c.trocar = (v) => { s.value = v }
  return c
}
/** Poucas opções à vista, uma escolhida. As setas andam entre elas. */
export function escolha(nome, valor, opcoes, aoMudar, classe = '') {
  const bs = opcoes.map(([v, t, dica]) => el('button', { type: 'button', role: 'radio', classe: 'gr-seg__op', 'aria-checked': String(v === valor), tabIndex: v === valor ? 0 : -1, title: dica, onclick: () => { c.trocar(v); aoMudar(v) } }, t))
  const c = el('div', { classe: `gr-seg ${classe}`, role: 'radiogroup', 'aria-label': nome, onkeydown: (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (bs.indexOf(document.activeElement) + d + bs.length) % bs.length; bs[i].focus(); bs[i].click() } }, bs)
  c.trocar = (v) => opcoes.forEach(([o], i) => { bs[i].setAttribute('aria-checked', String(o === v)); bs[i].tabIndex = o === v ? 0 : -1 })
  return c
}

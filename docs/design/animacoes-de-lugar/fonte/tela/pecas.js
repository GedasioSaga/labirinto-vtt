// Peças de página, no jeito do protótipo dos pinos: el() cria, as outras montam os controles `gr-`.
export function el(marca, props = {}, ...filhos) {
  const no = document.createElement(marca)
  for (const [nome, v] of Object.entries(props)) {
    if (v === undefined || v === null || (v === false && !nome.startsWith('aria-'))) continue
    if (nome === 'class') no.className = v
    else if (nome === 'texto') no.textContent = v
    else if (nome === 'estilo') for (const [p, x] of Object.entries(v)) no.style.setProperty(p, x)
    else if (nome === 'ao') for (const [ev, fn] of Object.entries(v)) no.addEventListener(ev, fn)
    else if (nome === 'k') no.dataset.k = v
    else if (nome === 'value') no.value = v
    else no.setAttribute(nome, v === true ? '' : v)
  }
  no.append(...filhos.flat(3).filter((f) => f !== null && f !== undefined && f !== false))
  if (marca === 'select' && props.value !== undefined) no.value = props.value
  return no
}
/** Troca o miolo de um painel e devolve o foco para onde estava. */
export function repor(no, ...filhos) {
  const foco = no.contains(document.activeElement) ? document.activeElement : null
  const [k, de, ate] = foco ? [foco.dataset.k, foco.selectionStart, foco.selectionEnd] : []
  const topo = no.scrollTop
  no.replaceChildren(...filhos.flat(3).filter(Boolean))
  no.scrollTop = topo
  if (!k) return
  const novo = no.querySelector(`[data-k="${CSS.escape(k)}"]`)
  novo?.focus({ preventScroll: true })
  if (novo && de !== null && de !== undefined && novo.setSelectionRange) { try { novo.setSelectionRange(de, ate) } catch { /* número e cor não têm seleção */ } }
}
const TRACOS = {
  som: 'M4 10v4h4l5 4V6L8 10ZM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11', mudo: 'M4 10v4h4l5 4V6L8 10ZM17 9.500l5 5M22 9.500l-5 5', foto: 'M4 5h16v14H4ZM4 16l5-5 4 4 3-3 4 4M15.500 9h.01', baixo: 'M6 9l6 6 6-6', tocar: 'M7 4.500v15l12-7.500Z',
  repete: 'M4 11a7 7 0 0 1 12-4l3 3M19 4v6h-6M20 13a7 7 0 0 1-12 4l-3-3M5 20v-6h6', pula: 'M5 5v14l9-7ZM18 5v14', cheia: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', duas: 'M3 5h8v14H3ZM13 5h8v14h-8Z', uma: 'M3 5h18v14H3Z', cego: 'M4 4l16 16M9.500 5.400A9 9 0 0 1 12 5c3.500 0 6.500 2 9.500 7a18 18 0 0 1-3 3.800M6 7.600A18 18 0 0 0 2.500 12c3 5 6 7 9.500 7 1.500 0 3-.4 4.400-1.200',
  mapa: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2ZM9 4v14M15 6v14', fechar: 'M6 6l12 12M18 6L6 18',
}
export function ic(nome) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true')
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  p.setAttribute('d', TRACOS[nome])
  s.append(p)
  return s
}
export const botao = (texto, icone, fn, props = {}) => el('button', { type: 'button', class: 'gr-bt', ...props, ao: { click: fn, ...props.ao } }, icone ? ic(icone) : null, texto)
export const liga = (texto, ligado, fn, props = {}) => el('button', { type: 'button', role: 'switch', 'aria-checked': String(ligado), class: 'gr-liga', ...props, ao: { click: () => fn(!ligado) } }, el('span', { texto }), el('span', { class: 'gr-liga__trilho' }), props.ajuda ? el('span', { class: 'gr-liga__ajuda', texto: props.ajuda }) : null)
/** Uma escolha entre poucas. As setas andam entre elas, como em todo grupo de rádio. */
export const seg = (nome, opcoes, valor, fn, k = nome) => el('div', { class: 'gr-seg', role: 'radiogroup', 'aria-label': nome, ao: { keydown: andarNoGrupo } }, opcoes.map(([v, ...miolo]) => el('button', { type: 'button', role: 'radio', class: 'gr-seg__op', 'aria-checked': String(v === valor), tabindex: v === valor ? '0' : '-1', k: `${k}-${v}`, ao: { click: () => fn(v) } }, miolo)))
export function andarNoGrupo(e) {
  const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!passo) return
  e.preventDefault()
  const ops = [...e.currentTarget.querySelectorAll('[role="radio"]')]
  const novo = ops[(ops.indexOf(document.activeElement) + passo + ops.length) % ops.length]
  novo.focus()
  novo.click()
}
export const campo = (nome, controle, valor) => el('label', { class: 'campo' }, el('span', { class: 'campo__rot' }, el('span', { texto: nome }), valor === undefined ? null : el('output', { class: 'campo__valor', texto: valor })), controle)
/** Uma régua. `mudar` a cada passo (escreve o número); `soltar` quando a mão larga (mostra o resultado). */
export function regua(nome, { min, max, passo, valor, diz, mudar, soltar, k = nome }) {
  const fora = campo(nome, el('input', { type: 'range', class: 'gr-faixa', min, max, step: passo, value: valor, k, ao: { input: (e) => { fora.querySelector('output').textContent = diz(Number(e.target.value)); mudar(Number(e.target.value)) }, change: soltar } }), diz(valor))
  return fora
}
export const escolha = (nome, opcoes, valor, fn, k = nome) => campo(nome, el('select', { class: 'gr-texto', k, value: valor, ao: { change: (e) => fn(e.target.value) } }, opcoes.map(([v, t]) => el('option', { value: v, texto: t }))))

// O que as telas dividem: o mundo, o Desfazer, quem está olhando, e as peças de montar página. Quem muda o mapa é só `fazer`; quem faz o jogo
// andar é só `evento`. Cada tela ouve e se redesenha.
import { mundoDeExemplo } from '../conta/exemplo.js'
import { criarHistorico } from '../conta/historico.js'
import { acontecer } from '../conta/regras.js'

export const imagens = JSON.parse(document.getElementById('imagens').textContent)
const GUARDADO = 'prototipo-pinos-1'
const LADO_DA_IMAGEM = 1280
const FOTOS_DO_COMECO = { temperos: 'mesa', ponte: 'nevoa', capela: 'vitral', trilha: 'moinho', lago: 'lua' }
const comeco = () => mundoDeExemplo(7, Object.fromEntries(Object.entries(FOTOS_DO_COMECO).map(([pino, foto]) => [pino, imagens[`foto:${foto}`]])))

function lerGuardado() {
  try { const m = JSON.parse(localStorage.getItem(GUARDADO)); return m?.mapa?.pinos && m?.jogo?.pessoas ? m : null } catch { return null }
}
const guardado = lerGuardado()
const historico = criarHistorico((guardado ?? comeco()).mapa)
export const app = {
  mundo: guardado ?? comeco(), tela: 'mestre', quem: 'azul', cena: 'vila',
  sel: new Set(), aberto: null, gaveta: null, lista: false, espelho: false,
  mao: null, ligando: null, estilo: null, calmo: matchMedia('(prefers-reduced-motion: reduce)').matches,
}

const ouvintes = new Set()
const ouvintesDeEfeito = new Set()
export const ouvir = (fn) => ouvintes.add(fn)
export const ouvirEfeitos = (fn) => ouvintesDeEfeito.add(fn)
let aGuardar = 0
/** `porQue`: 'texto' enquanto se escreve ou puxa uma régua: o painel que está com a mão dentro não se remonta. */
export function avisar(porQue = 'tudo') {
  for (const fn of ouvintes) fn(porQue)
  clearTimeout(aGuardar)
  aGuardar = setTimeout(() => { try { localStorage.setItem(GUARDADO, JSON.stringify(app.mundo)) } catch { /* cheio ou proibido: a página segue sem guardar */ } }, 700)
}
export function fazer(mapa, gesto = null, porQue = 'tudo') {
  app.mundo = { ...app.mundo, mapa: historico.fazer(mapa, gesto) }
  avisar(porQue)
}
export const acabouGesto = () => historico.acabouGesto()
function voltar(qual) {
  if (!historico[qual]()) return
  app.mundo = { ...app.mundo, mapa: historico.agora }
  const { pinos } = app.mundo.mapa
  app.sel = new Set([...app.sel].filter((id) => pinos[id]))
  if (app.aberto && !pinos[app.aberto]) { app.aberto = null; app.gaveta = null }
  avisar()
}
export const desfazer = () => voltar('desfazer')
export const refazer = () => voltar('refazer')
export const podeDesfazer = () => historico.podeDesfazer
export const podeRefazer = () => historico.podeRefazer
export function trocarMundo(mundo) {
  app.mundo = mundo
  historico.trocar(mundo.mapa)
  Object.assign(app, { sel: new Set(), aberto: null, gaveta: null, mao: null, ligando: null })
  avisar()
}
export const recomecar = () => trocarMundo(comeco())

/** Uma coisa acontece na mesa: a conta decide, as telas mostram. */
export function evento(e, porQue = 'tudo') {
  const r = acontecer(app.mundo, e)
  app.mundo = r.mundo
  if (r.efeitos.length) soltar(r.efeitos)
  avisar(r.efeitos.length ? 'tudo' : porQue)
}
export const soltar = (efeitos) => { for (const fn of ouvintesDeEfeito) fn(efeitos) }
/** Muda só o andamento do jogo (nota dela, resolvido): não entra no Desfazer do mestre. */
export function noJogo(pedaco) { app.mundo = { ...app.mundo, jogo: { ...app.mundo.jogo, ...pedaco } }; avisar() }

// ---------------------------------------------------------------- peças de página
/** Cria um elemento. `props`: `class`, `texto`, `estilo`, `ao` (ouvintes), `k` (nome para o foco voltar) e atributos. */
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
/** Troca o miolo de um painel e devolve o foco e a rolagem para onde estavam. */
export function repor(no, ...filhos) {
  const foco = no.contains(document.activeElement) ? document.activeElement : null
  const [k, de, ate] = foco ? [foco.dataset.k, foco.selectionStart, foco.selectionEnd] : []
  const rolagens = [...no.querySelectorAll('[data-rola]')].map((r) => [r.dataset.rola, r.scrollTop])
  no.replaceChildren(...filhos.flat(3).filter(Boolean))
  for (const [qual, topo] of rolagens) { const r = no.querySelector(`[data-rola="${qual}"]`); if (r) r.scrollTop = topo }
  if (!k) return
  const novo = no.querySelector(`[data-k="${CSS.escape(k)}"]`)
  novo?.focus({ preventScroll: true })
  if (novo && de !== null && de !== undefined && novo.setSelectionRange) { try { novo.setSelectionRange(de, ate) } catch { /* número e cor não têm seleção */ } }
}

const TRACOS = {
  desfazer: 'M8 5L4 9l4 4M4 9h9a6 6 0 0 1 0 12h-3', refazer: 'M16 5l4 4-4 4M20 9h-9a6 6 0 0 0 0 12h3', som: 'M4 10v4h4l5 4V6L8 10ZM16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11', mudo: 'M4 10v4h4l5 4V6L8 10ZM17 9.500l5 5M22 9.500l-5 5',
  fechar: 'M6 6l12 12M18 6L6 18', mais: 'M12 5v14M5 12h14', lista: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', olho: 'M2.500 12c3-5 6-7 9.500-7s6.500 2 9.500 7c-3 5-6 7-9.500 7s-6.500-2-9.500-7ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z', cego: 'M4 4l16 16M9.500 5.400A9 9 0 0 1 12 5c3.500 0 6.500 2 9.500 7a18 18 0 0 1-3 3.800M6 7.600A18 18 0 0 0 2.500 12c3 5 6 7 9.500 7 1.500 0 3-.4 4.400-1.200',
  lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', copia: 'M8 8h12v12H8ZM16 8V4H4v12h4', pincel: 'M20 4c-6 2-10 6-12 10l2 2c4-2 8-6 10-12ZM7 15c-2 0-3 1.500-3 5 3 0 5-1 5-3', estrela: 'M12 3l2.700 5.800 6.300.7-4.700 4.300 1.300 6.200L12 16.900 6.400 20l1.300-6.200L3 9.500l6.300-.7Z',
  busca: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13ZM15.500 15.500L20 20', foto: 'M4 5h16v14H4ZM4 16l5-5 4 4 3-3 4 4M15.500 9h.01', baixo: 'M6 9l6 6 6-6', mira: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z', tocar: 'M7 4.500v15l12-7.500Z', livro: 'M4 5c3-1 6-.6 8 1v14c-2-1.600-5-2-8-1ZM20 5c-3-1-6-.6-8 1v14c2-1.600 5-2 8-1Z',
  camadas: 'M12 3l9 5-9 5-9-5ZM4 12.500l8 4.500 8-4.500M4 16.500l8 4.500 8-4.500', ajuda: 'M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500h.01', certo: 'M5 12.500l4.500 4.500L19 7', cadeado: 'M6 11h12v9H6ZM8.500 11V8a3.500 3.500 0 0 1 7 0v3', repete: 'M4 11a7 7 0 0 1 12-4l3 3M19 4v6h-6M20 13a7 7 0 0 1-12 4l-3-3M5 20v-6h6',
  fio: 'M5 18a2 2 0 1 0 0-.01M19 6a2 2 0 1 0 0-.01M7 17c5-1 1-9 10-10', chama: 'M12 21s-6-5.500-6-10a6 6 0 0 1 12 0c0 4.500-6 10-6 10ZM12 9v.01M12 8a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5Z', experimentar: 'M9 3h6M10 3v6l-5 9c-.8 1.600 0 3 2 3h10c2 0 2.800-1.400 2-3l-5-9V3M8 15h8', espelho: 'M4 5h16v11H4ZM9 20h6M12 16v4', bolsa: 'M9 4h6l-1.500 3.500h-3ZM10.500 7.500C7 10 5 13 5 16c0 3 2.500 4.500 7 4.500s7-1.500 7-4.500c0-3-2-6-5.500-8.500',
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
/** Só o desenho, com o nome para quem não vê e na dica do mouse. */
export const botaoIc = (nome, icone, fn, props = {}) => el('button', { type: 'button', class: 'bt-ic', 'aria-label': nome, title: nome, ...props, ao: { click: fn, ...props.ao } }, ic(icone))
export const liga = (texto, ligado, fn, props = {}) => el('button', { type: 'button', role: 'switch', 'aria-checked': String(ligado), class: 'gr-liga', ...props, ao: { click: () => fn(!ligado) } }, el('span', { texto }), el('span', { class: 'gr-liga__trilho' }), props.ajuda ? el('span', { class: 'gr-liga__ajuda', texto: props.ajuda }) : null)
/** Uma escolha entre poucas. `opcoes`: [valor, texto]. */
export const seg = (nome, opcoes, valor, fn, k) => el('div', { class: 'gr-seg', role: 'radiogroup', 'aria-label': nome }, opcoes.map(([v, ...miolo]) => el('button', { type: 'button', role: 'radio', class: 'gr-seg__op', 'aria-checked': String(v === valor), k: `${k ?? nome}-${v}`, ao: { click: () => fn(v) } }, miolo)))
/** Uma palavra da frase que se troca: um select sem cara de caixa. */
export const palavra = (nome, opcoes, valor, fn, k) => el('select', { class: 'palavra', 'aria-label': nome, k: k ?? nome, value: valor, ao: { change: (e) => fn(e.target.value) } }, opcoes.map(([v, t]) => el('option', { value: v, texto: t })))

// ---------------------------------------------------------------- recado
const recadoNo = el('div', { class: 'recado', role: 'status' })
document.body.append(recadoNo)
let some = 0
export function recado(texto, tom = 'bom') {
  recadoNo.textContent = texto
  recadoNo.dataset.tom = tom
  recadoNo.dataset.visivel = 'true'
  clearTimeout(some)
  some = setTimeout(() => { recadoNo.dataset.visivel = 'false' }, 2600)
}

// ---------------------------------------------------------------- imagem do mestre
/** Encolhe a imagem e devolve um endereço que mora no próprio pino. `null`: não era imagem. */
export async function lerImagem(arquivo) {
  if (!arquivo?.type.startsWith('image/')) return null
  try {
    const b = await createImageBitmap(arquivo)
    const e = Math.min(1, LADO_DA_IMAGEM / Math.max(b.width, b.height))
    const c = new OffscreenCanvas(Math.round(b.width * e), Math.round(b.height * e))
    c.getContext('2d').drawImage(b, 0, 0, c.width, c.height)
    b.close()
    const saida = await c.convertToBlob({ type: 'image/webp', quality: 0.84 })
    return await new Promise((pronto, ruim) => { const l = new FileReader(); l.onload = () => pronto(l.result); l.onerror = ruim; l.readAsDataURL(saida) })
  } catch { return null }
}
export const escolherImagem = (fn) => { const i = el('input', { type: 'file', accept: 'image/*' }); i.addEventListener('change', async () => { const url = await lerImagem(i.files[0]); if (url) fn(url, i.files[0].name); else if (i.files[0]) recado('Esse arquivo não abriu como imagem.', 'ruim') }); i.click() }

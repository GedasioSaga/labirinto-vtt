// O que as duas telas dividem: o mundo, o relógio, o Desfazer e as peças de montar página. Quem muda o mundo é só `fazer`.
import { agir, criarMundo } from '../conta/loja.js'
import { recorteDe } from '../conta/recorte.js'
import { acervoDeExemplo } from '../conta/acervo.js'

const DESFAZERES = 60
/** Estes não entram no Desfazer: são olhar e relógio, não decisão. */
const SEM_VOLTA = new Set(['olhar', 'tempo'])
/** Arrastar um controle manda dezenas de valores: os seguidos do mesmo controle contam como um só. */
const JUNTA_MS = 700
const doMesmoControle = (a) => (a.t.startsWith('mudar') || a.t === 'configurar' ? [a.t, a.m, a.quem, a.chave, a.id, Object.keys(a).join()].join('|') : null)

export function criarNucleo(comeco) {
  const ouvintes = new Set()
  const passado = []
  let atraso = 0
  let anterior = { chave: null, quando: 0 }
  const nucleo = {
    mundo: criarMundo(comeco), acervo: acervoDeExemplo(), quem: 'garoa', tela: 'mestre', lista: false, calmo: matchMedia('(prefers-reduced-motion: reduce)').matches,
    agora: () => Math.round(performance.now() - atraso),
    recorte: () => recorteDe(nucleo.mundo, nucleo.quem),
    ouvir(fn) { ouvintes.add(fn) },
    avisar(eventos = [], acao = null, erro = null) { for (const fn of ouvintes) fn(eventos, acao, erro) },
    fazer(acao) {
      const antes = nucleo.mundo
      const passo = agir(antes, { agora: nucleo.agora(), ...acao })
      if (passo.mundo !== antes && !SEM_VOLTA.has(acao.t)) {
        const chave = doMesmoControle(acao)
        const segue = chave !== null && chave === anterior.chave && performance.now() - anterior.quando < JUNTA_MS
        if (!segue) { passado.push({ mundo: antes, agora: nucleo.agora() }); if (passado.length > DESFAZERES) passado.shift() }
        anterior = { chave, quando: performance.now() }
      }
      nucleo.mundo = passo.mundo
      if (passo.mundo !== antes || passo.eventos.length || passo.erro) nucleo.avisar(passo.eventos, acao, passo.erro)
      return passo
    },
    podeDesfazer: () => passado.length > 0,
    desfazer() {
      const volta = passado.pop()
      if (!volta) return
      nucleo.mundo = volta.mundo
      // O lance de vela conta tempo: o relógio volta junto, senão a vela já estaria apagada.
      atraso = performance.now() - volta.agora
      nucleo.avisar([{ t: 'desfez' }])
    },
  }
  return nucleo
}

// ---------------------------------------------------------------- peças de página
/** Cria um elemento. `props`: `class`, `texto`, `style` (objeto), `ao` (ouvintes), `k` (nome para o foco voltar) e atributos. */
export function el(marca, props = {}, ...filhos) {
  const no = document.createElement(marca)
  for (const [nome, v] of Object.entries(props)) {
    if (v === undefined || v === null || (v === false && !nome.startsWith('aria-'))) continue
    if (nome === 'class') no.className = v
    else if (nome === 'texto') no.textContent = v
    else if (nome === 'style') for (const [p, x] of Object.entries(v)) no.style.setProperty(p, x)
    else if (nome === 'ao') for (const [ev, fn] of Object.entries(v)) no.addEventListener(ev, fn)
    else if (nome === 'k') no.dataset.k = v
    else if (nome === 'valor') no.value = v
    else no.setAttribute(nome, v === true && !/^(aria|data)-/.test(nome) ? '' : v)
  }
  no.append(...filhos.flat(Infinity).filter((f) => f !== null && f !== undefined && f !== false))
  return no
}
/** Troca o miolo só quando o que ele mostra mudou, e devolve o foco a quem o tinha. */
export function trocar(no, chave, fazer) {
  const s = JSON.stringify(chave)
  if (no.dataset.s === s) return false
  no.dataset.s = s
  const foco = no.contains(document.activeElement) ? document.activeElement.dataset.k : undefined
  no.replaceChildren(...[fazer()].flat(Infinity).filter(Boolean))
  if (foco) no.querySelector(`[data-k="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true })
  return true
}

const TRACOS = {
  moeda: '<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="5.2"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  som: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  mudo: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  desfazer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h9.5a5.5 5.5 0 0 1 0 11H9"/>',
  dado: '<path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z"/><path d="M12 2.8L7 14.6h10zM7 14.6L4 7.4M17 14.6l3-7.2M7 14.6l5 6.6 5-6.6"/>',
  vela: '<path d="M8.5 11h7v9h-7zM6 20h12M12 11V9"/><path d="M12 9c-2-1.6-1.6-3.6 0-5.5 1.6 1.9 2 3.9 0 5.5z"/>',
  caderno: '<path d="M7 4h11v16H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4v16M12 8.5h3.5M12 12h3.5"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  cena: '<path d="M4 20V9l2-5h12l2 5v11M4 9h16M4 14.5h16"/>',
  porta: '<path d="M6 21V3.5h10V21M3.5 21h17M12.8 12.2h.01"/>',
  mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>',
  seta: '<path d="M9 6l6 6-6 6"/>',
  olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  lixo: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>',
  sorte: '<path d="M4 8h3.5l9 8H20M4 16h3.5l2.5-2.2M14 10.2L16.500 8H20M17.500 5.500L20 8l-2.500 2.500M17.500 13.500L20 16l-2.500 2.500"/>',
  oculto: '<path d="M4 11h16v3H4zM6 14v6M18 14v6"/><path d="M9 7.500l3-3 3 3"/>',
  boca: '<path d="M4 5h16v11h-8l-4.500 4v-4H4z"/>',
  martelo: '<path d="M8 4l7 7M5.500 6.500l7 7M6 8l4.500-4.500M11 13l4.500-4.500M12 12l8 8M4 20h7"/>',
  estrela: '<path d="M12 3.6l2.6 5.4 5.9.8-4.300 4.100 1 5.900L12 17l-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z"/>',
  pasta: '<path d="M3.500 6.500h6l2 2.500h9v10h-17z"/>',
  busca: '<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/>',
  subir: '<path d="M12 15.500V4.500M7.500 9L12 4.500 16.500 9M4.500 15v4.500h15V15"/>',
  certo: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  modelo: '<path d="M6.500 4h11v16l-5.500-4-5.500 4z"/>',
  semOlho: '<path d="M4 4l16 16M9.500 6A9.800 9.800 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a16 16 0 0 1-3 3.700M6.300 7.900A15.500 15.500 0 0 0 2.500 12S6 18.500 12 18.500c1.300 0 2.400-.3 3.500-.7"/>',
}
export function icone(nome) {
  const no = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  no.setAttribute('viewBox', '0 0 24 24')
  no.setAttribute('class', 'ic')
  no.setAttribute('aria-hidden', 'true')
  no.innerHTML = TRACOS[nome]
  return no
}
/** Um valor em moedas: o número e a moeda desenhada. */
export const moedas = (valor, classe = '') => el('span', { class: `moedas ${classe}`, 'aria-label': `${valor} ${valor === 1 ? 'moeda' : 'moedas'}` }, el('i', { class: 'moeda' }), el('span', { texto: String(valor) }))
export const botao = (props, ...filhos) => el('button', { type: 'button', ...props }, ...filhos)
/** Clique de mouse ou dedo. Pelo teclado (`detail` 0) nada voa: quem usa tecla quer a coisa feita na hora. */
export const foiMouse = (e) => e.detail > 0

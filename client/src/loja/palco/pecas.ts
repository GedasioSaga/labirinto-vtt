/** As peças de montar o palco à mão. O palco não é do React: ele se mexe a cada gesto, e só o que mudou nele se refaz. */
import { TRACOS, type NomeDoIcone } from './tracos'

type Filho = Node | string | null | undefined | false
export type Filhos = Filho | readonly Filhos[]
interface Props {
  class?: string
  texto?: string
  /** Nome para o foco voltar a ele quando o miolo em volta se refaz. */
  k?: string
  style?: Readonly<Record<string, string>>
  /** Atributos. Os falsos e os ausentes não saem. */
  attr?: Readonly<Record<string, string | number | boolean | undefined>>
  aoClicar?: (e: MouseEvent) => void
}

const ehLista = (f: Filhos): f is readonly Filhos[] => Array.isArray(f)
const achatar = (f: Filhos): (Node | string)[] => (ehLista(f) ? f.flatMap(achatar) : f === null || f === undefined || f === false ? [] : [f])

export function el<K extends keyof HTMLElementTagNameMap>(marca: K, props: Props = {}, ...filhos: Filhos[]): HTMLElementTagNameMap[K] {
  const no = document.createElement(marca)
  if (props.class !== undefined) no.className = props.class
  if (props.texto !== undefined) no.textContent = props.texto
  if (props.k !== undefined) no.dataset.k = props.k
  for (const [nome, valor] of Object.entries(props.style ?? {})) no.style.setProperty(nome, valor)
  for (const [nome, valor] of Object.entries(props.attr ?? {})) if (valor !== undefined && (valor !== false || /^(aria|data)-/.test(nome))) no.setAttribute(nome, valor === true && !/^(aria|data)-/.test(nome) ? '' : String(valor))
  // Pelo tipo geral: com a marca ainda em aberto (`K`), o `addEventListener` não sabe que o evento do clique é do mouse.
  const alvo: HTMLElement = no
  if (props.aoClicar !== undefined) alvo.addEventListener('click', props.aoClicar)
  no.append(...achatar(filhos))
  return no
}
export function botao(props: Props, ...filhos: Filhos[]): HTMLButtonElement {
  const no = el('button', props, ...filhos)
  no.type = 'button'
  return no
}

/** Troca o miolo só quando o que ele mostra mudou, e devolve o foco a quem o tinha. */
export function trocar(no: HTMLElement, chave: unknown, fazer: () => Filhos): void {
  const s = JSON.stringify(chave) ?? ''
  if (no.dataset.s === s) return
  no.dataset.s = s
  const ativo = document.activeElement
  const foco = ativo instanceof HTMLElement && no.contains(ativo) ? ativo.dataset.k : undefined
  no.replaceChildren(...achatar(fazer()))
  if (foco !== undefined) no.querySelector<HTMLElement>(`[data-k="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true })
}

const SVG = 'http://www.w3.org/2000/svg'
export function icone(nome: NomeDoIcone): SVGSVGElement {
  const no = document.createElementNS(SVG, 'svg')
  no.setAttribute('viewBox', '0 0 24 24')
  no.setAttribute('class', 'ic')
  no.setAttribute('aria-hidden', 'true')
  for (const d of TRACOS[nome]) {
    const traco = document.createElementNS(SVG, 'path')
    traco.setAttribute('d', d)
    no.append(traco)
  }
  return no
}
/** Um valor em moedas: a moeda desenhada e o número. */
export const moedas = (valor: number): HTMLSpanElement => el('span', { class: 'moedas', attr: { 'aria-label': `${valor} ${valor === 1 ? 'moeda' : 'moedas'}` } }, el('i', { class: 'moeda' }), el('span', { texto: String(valor) }))

/** `null` onde o navegador não anima (o teste em jsdom). */
export const animar = (no: Element, quadros: Keyframe[], opcoes: KeyframeAnimationOptions): Animation | null => (typeof no.animate === 'function' ? no.animate(quadros, opcoes) : null)

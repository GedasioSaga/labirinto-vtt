/**
 * ARRASTAR NA TELA DO MESTRE: do Acervo para a loja, de um lugar da vitrine para outro, uma prateleira para antes da outra. O que vai na mão é
 * uma cópia do que se pegou; onde vai cair aparece antes de soltar.
 */
import type { Fotos } from './fotos'
import { el } from './pecas'

const FOLGA_DO_CLIQUE = 6
const LADO_NA_MAO = 92
const VISTAS_NA_MAO = 3
/** O clique que o navegador manda logo depois de soltar não é um clique. */
const SEM_CLIQUE_MS = 60

export interface NaMao<Carga> {
  carga: Carga
  quadros: readonly HTMLCanvasElement[]
  quantas: number
  texto?: string
}
interface ComoArrasta<Carga, Alvo> {
  /** Onde cairia agora; `null` = lugar nenhum. */
  alvoEm: (e: PointerEvent, carga: Carga) => Alvo | null
  mostrar: (alvo: Alvo | null) => void
  soltar: (carga: Carga, alvo: Alvo) => void
}
export interface Arrasto<Carga> {
  /** `pegar` só roda se o arrasto começar mesmo; `null` = nada a levar. */
  comecar(e: { button: number; pointerId: number; clientX: number; clientY: number }, pegar: () => NaMao<Carga> | null): void
  fechar(): void
}

export function criarArrasto<Carga extends { tipo: string }, Alvo>(raiz: HTMLElement, fotos: Pick<Fotos, 'copia'>, { alvoEm, mostrar, soltar }: ComoArrasta<Carga, Alvo>): Arrasto<Carga> {
  let gesto: { dedo: number; x: number; y: number; pegar: () => NaMao<Carga> | null; carga: Carga | null; alvo: Alvo | null } | null = null
  let semCliqueAte = 0
  const mao = el('div', { class: 'mao', attr: { 'aria-hidden': 'true' } })
  const fim = new AbortController()
  const { signal } = fim

  function encherAMao({ quadros, quantas, texto }: NaMao<Carga>): void {
    const vistas = quadros.slice(0, VISTAS_NA_MAO).map((quadro, i) => {
      const { width, height } = quadro.getBoundingClientRect()
      const escala = LADO_NA_MAO / Math.max(1, width, height)
      const copia = fotos.copia(quadro)
      Object.assign(copia.style, { width: `${width * escala}px`, height: `${height * escala}px`, transform: `translate(calc(-50% + ${i * 11}px), calc(-60% + ${i * 7}px)) rotate(${i * 5}deg)`, zIndex: String(VISTAS_NA_MAO - i) })
      return copia
    })
    mao.replaceChildren(...vistas, ...(texto === undefined ? [] : [el('span', { class: 'mao__texto', texto })]), ...(quantas > 1 ? [el('b', { class: 'mao__conta', texto: String(quantas) })] : []))
    raiz.append(mao)
  }
  function acabar(valeu: boolean): void {
    if (gesto === null) return
    const { carga, alvo } = gesto
    gesto = null
    if (carga === null) return
    mao.remove()
    delete raiz.dataset.puxando
    mostrar(null)
    semCliqueAte = performance.now() + SEM_CLIQUE_MS
    if (valeu && alvo !== null) soltar(carga, alvo)
  }
  window.addEventListener('pointermove', (e) => {
    if (gesto === null || e.pointerId !== gesto.dedo) return
    if (gesto.carga === null) {
      if (Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) < FOLGA_DO_CLIQUE) return
      const pega = gesto.pegar()
      if (pega === null) return void (gesto = null)
      gesto.carga = pega.carga
      encherAMao(pega)
      raiz.dataset.puxando = pega.carga.tipo
    }
    mao.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
    gesto.alvo = alvoEm(e, gesto.carga)
    mostrar(gesto.alvo)
  }, { signal })
  window.addEventListener('pointerup', (e) => gesto?.dedo === e.pointerId && acabar(true), { signal })
  window.addEventListener('pointercancel', (e) => gesto?.dedo === e.pointerId && acabar(false), { signal })
  window.addEventListener('click', (e) => {
    if (performance.now() >= semCliqueAte) return
    e.stopPropagation()
    e.preventDefault()
  }, { capture: true, signal })
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || gesto === null || gesto.carga === null) return
    e.stopPropagation()
    e.preventDefault()
    acabar(false)
  }, { capture: true, signal })

  return {
    comecar(e, pegar) {
      if (e.button === 0 && gesto === null) gesto = { dedo: e.pointerId, x: e.clientX, y: e.clientY, pegar, carga: null, alvo: null }
    },
    fechar() {
      acabar(false)
      fim.abort()
    },
  }
}

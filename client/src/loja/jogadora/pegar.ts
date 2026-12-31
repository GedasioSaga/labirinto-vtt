/**
 * PEGAR COM O MOUSE, na tela dela: da vitrine e da mochila para a bandeja, e da bandeja para fora. O que vai na mão é uma cópia do que se
 * pegou. Aqui só se move a mão; quem decide o que o gesto vale é quem chama, e quem grava é o mestre.
 */
import type { Lugar } from '../palco/movimento'
import type { Palco } from '../palco/palco'
import { el } from '../palco/pecas'

/** Solta antes disto é clique, não arrasto. */
const FOLGA_DO_CLIQUE = 7
/** A coisa na mão não passa desta altura: maior que isso, ela tampa a bandeja. */
const NA_MAO = 190
/** O clique que o navegador manda logo depois de soltar não conta. */
const SEM_CLIQUE_MS = 60

export interface CoisaPega {
  lado: 'loja' | 'mochila' | 'bandeja'
  id: string
  /** De onde ela sai, com o quadro dela dentro. */
  no: HTMLElement
}
interface QuemDecide {
  /** O que há ali para pegar agora; `null` = nada, ou está presa. */
  oQuePega: (alvo: Element) => CoisaPega | null
  aoPegar: () => void
  /** Devolve se o gesto valeu. Não valeu: a coisa volta para onde estava. */
  aoSoltar: (coisa: CoisaPega, foto: HTMLCanvasElement, de: Lugar, naBandeja: boolean) => boolean
}

export function criarPegar(palco: Palco, { oQuePega, aoPegar, aoSoltar }: QuemDecide): () => void {
  let pega: (CoisaPega & { dedo: number; x: number; y: number }) | null = null
  let mao: { foto: HTMLCanvasElement; caixa: HTMLDivElement } | null = null
  let semCliqueAte = 0
  const fim = new AbortController()
  const { signal } = fim
  const { no, cena, voo, fotos, movimento, som } = palco

  /** Onde a coisa na mão está, com o dedo um pouco abaixo do meio dela. */
  function naMao(foto: HTMLCanvasElement, p: { x: number; y: number }): Lugar & { s: number } {
    const { w, h } = fotos.tamanhoDe(foto)
    const s = Math.min(1, NA_MAO / h)
    return { s, x: p.x - (w * s) / 2, y: p.y - h * s * 0.6, w: w * s, h: h * s }
  }
  function soltar(e: PointerEvent, valeu: boolean): void {
    if (pega === null || e.pointerId !== pega.dedo) return
    const [x, m] = [pega, mao]
    pega = null
    mao = null
    if (m === null) return
    const p = palco.ponto(e)
    const de = naMao(m.foto, p)
    m.caixa.remove()
    delete x.no.dataset.puxada
    delete cena.dataset.puxando
    delete cena.dataset.alvo
    semCliqueAte = performance.now() + SEM_CLIQUE_MS
    if ((valeu && aoSoltar(x, m.foto, de, palco.caiNaBandeja(p))) || !x.no.isConnected) return
    const casa = x.no.querySelector('canvas')
    if (casa === null) return
    casa.dataset.espera = ''
    movimento.voar(m.foto, de, movimento.lugarDe(casa), () => void delete casa.dataset.espera, { arco: 0, ms: 200 })
  }

  no.addEventListener('click', (e) => {
    if (performance.now() >= semCliqueAte) return
    e.stopPropagation()
    e.preventDefault()
  }, { capture: true, signal })
  no.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || pega !== null || !(e.target instanceof Element)) return
    const coisa = oQuePega(e.target)
    if (coisa === null) return
    pega = { ...coisa, dedo: e.pointerId, x: e.clientX, y: e.clientY }
    coisa.no.setPointerCapture(e.pointerId)
  }, { signal })
  no.addEventListener('pointermove', (e) => {
    if (pega === null || e.pointerId !== pega.dedo) return
    if (mao === null) {
      if (Math.hypot(e.clientX - pega.x, e.clientY - pega.y) < FOLGA_DO_CLIQUE) return
      const quadro = pega.no.querySelector('canvas')
      if (quadro === null) return
      const foto = fotos.copia(quadro)
      mao = { foto, caixa: el('div', { class: 'voo__coisa voo__coisa--mao' }, foto) }
      voo.append(mao.caixa)
      pega.no.dataset.puxada = ''
      cena.dataset.puxando = pega.lado
      aoPegar()
      som.tocar('pega')
    }
    const p = palco.ponto(e)
    const m = naMao(mao.foto, p)
    mao.caixa.style.transform = `translate(${m.x}px, ${m.y}px) scale(${m.s})`
    cena.dataset.alvo = palco.caiNaBandeja(p) ? 'bandeja' : ''
  }, { signal })
  no.addEventListener('pointerup', (e) => soltar(e, true), { signal })
  no.addEventListener('pointercancel', (e) => soltar(e, false), { signal })
  return () => fim.abort()
}

import { useLayoutEffect, useRef, type JSX, type RefObject } from 'react'
import type { MaquinaDoCassino, TamanhoDaFesta } from '../../../regras/cassino/maquinas'
import { adiantarChuva, alturaNoMonte, lugarDoVoo, planejarChuva, type PlanoDaChuva } from '../chuva'
import { LARGURA, MEDIDAS } from './corpos'
import { porFicha } from './desenhoDaFicha'

/**
 * AS FICHAS DA FESTA, num canvas por cima da tela inteira (o prêmio grande passa de quinhentas): o vidro estoura, a bandeja jorra
 * e enche, e a tela chove. O monte na bandeja fica até a próxima puxada. Com movimento reduzido, ele já aparece cheio.
 */

interface ChuvaDeFichasProps {
  maquina: MaquinaDoCassino
  tamanho: TamanhoDaFesta
  /** De 0 a 1. */
  forca: number
  contagemMs: number
  /** O valor ainda sobe. `false` antes da hora = ela mandou acabar. */
  contando: boolean
  /** Os rolos giram de novo: o monte vai embora. */
  some: boolean
  calmo: boolean
  /** A tela do cassino, que o canvas cobre. */
  raiz: RefObject<HTMLElement | null>
}

/** Mais que isto custa quadro e não se vê numa ficha em movimento. */
const DPR_MAX = 1.5

/** O lugar da máquina dentro da tela, sem o que o movimento dela muda. */
function lugarDaMaquina(raiz: HTMLElement): { x: number; y: number; escala: number } | null {
  const maquina = raiz.querySelector<HTMLElement>('.cas-palco .cas-maquina')
  if (maquina === null) return null
  let [x, y] = [0, 0]
  for (let no: Element | null = maquina; no instanceof HTMLElement && no !== raiz; no = no.offsetParent) {
    x += no.offsetLeft
    y += no.offsetTop
  }
  return { x, y, escala: maquina.offsetWidth / LARGURA }
}

export function ChuvaDeFichas({ maquina, tamanho, forca, contagemMs, contando, some, calmo, raiz }: ChuvaDeFichasProps): JSX.Element {
  const tela = useRef<HTMLCanvasElement>(null)
  const cena = useRef<{ plano: PlanoDaChuva; comeco: number; refazer: () => void } | null>(null)

  useLayoutEffect(() => {
    const [canvas, caixa] = [tela.current, raiz.current]
    const c = canvas?.getContext('2d') ?? null
    if (canvas === null || caixa === null || c === null) return undefined
    const comeco = performance.now()
    const dpr = Math.min(DPR_MAX, window.devicePixelRatio || 1)
    let quadro = 0
    const planejar = (): PlanoDaChuva | null => {
      const [w, h] = [caixa.clientWidth, caixa.clientHeight]
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const lugar = lugarDaMaquina(caixa)
      if (lugar === null) return null
      const { vidro, bandeja } = MEDIDAS[maquina]
      const { x, y, escala } = lugar
      return planejarChuva({
        tamanho, forca, contagemMs, escala, tela: { w, h },
        vidro: { x: x + (vidro.x + vidro.w / 2) * escala, y: y + (vidro.y + vidro.h / 2) * escala },
        bandeja: { x: x + bandeja.x * escala, y: y + bandeja.y * escala, w: bandeja.w * escala },
      })
    }
    const pintar = (t: number, plano: PlanoDaChuva): void => {
      const [w, h] = [canvas.width, canvas.height]
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, w, h)
      for (const ficha of plano.monte) {
        const alto = alturaNoMonte(ficha, t, plano.raioNoMonte)
        // Deitada na bandeja: um terço da virada, como as fichas do desenho da máquina.
        if (alto !== null) porFicha(c, ficha.cor, 0.25 + (alto === 0 ? 0 : alto * 0.02), ficha.x, ficha.y - alto, plano.raioNoMonte, ficha.torta, dpr)
      }
      for (const voo of plano.voos) {
        const lugar = lugarDoVoo(voo, t, h / dpr)
        if (lugar !== null) porFicha(c, voo.cor, voo.vira * lugar.s, lugar.x, lugar.y, voo.raio, voo.gira * lugar.s, dpr)
      }
    }
    const andar = (): void => {
      cancelAnimationFrame(quadro)
      const passo = () => {
        if (cena.current === null) return
        const t = calmo ? Infinity : performance.now() - comeco
        pintar(t, calmo ? { ...cena.current.plano, voos: [] } : cena.current.plano)
        if (t < cena.current.plano.acabaEm + 80) quadro = requestAnimationFrame(passo)
      }
      passo()
    }
    const refazer = (): void => {
      const plano = planejar()
      cena.current = plano === null ? null : { plano, comeco, refazer }
      andar()
    }
    refazer()
    const medida = new ResizeObserver(() => {
      if (canvas.width !== Math.round(caixa.clientWidth * dpr) || canvas.height !== Math.round(caixa.clientHeight * dpr)) refazer()
    })
    medida.observe(caixa)
    return () => {
      medida.disconnect()
      cancelAnimationFrame(quadro)
      cena.current = null
    }
  }, [calmo, contagemMs, forca, maquina, raiz, tamanho])

  useLayoutEffect(() => {
    const agora = cena.current
    if (contando || agora === null || calmo) return
    agora.plano = adiantarChuva(agora.plano, contagemMs, performance.now() - agora.comeco, raiz.current?.clientHeight ?? 0)
  }, [calmo, contagemMs, contando, raiz])

  return <canvas className="cas-chuva" ref={tela} data-some={some || undefined} aria-hidden="true" />
}

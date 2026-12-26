import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { createPortal } from 'react-dom'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import type { MiraNaTela, TiroNaTela } from '../../lib/canhao/desenhoDoTiro'
import type { Caixa } from '../../lib/canhao/lugarDaPilula'
import { desvioDoTremor, type Tremor } from '../../lib/canhao/pesoDoCanhao'
import type { Ouvidos } from '../../lib/canhao/somDoCanhao'
import { aquecerAsNuvens } from '../../lib/canhao/tintaDoCanhao'
import { noOcioso } from '../../lib/noOcioso'
import type { FichaNoChao } from '../../regras/canhao'
import type { Prop } from '../../types/map'
import { criarQuadroDoPalco } from './quadroDoPalco'
import { useSonsDoCanhao } from './useSonsDoCanhao'
import './canhao.css'

/**
 * O PALCO DO CANHÃO (ideia 18): um canvas 2D posto ao lado do canvas do mapa (o mesmo pai), do mesmo tamanho, sem
 * toque. Lê a câmera que o mapa publica (`data-camera`: x, y e escala em px de tela) a cada quadro e desenha o alcance, a
 * mira, o clarão, a bala em voo e a queda (`quadroDoPalco.ts`). No disparo e na queda, treme o pai do mapa (o mapa e o
 * palco juntos), menos com movimento reduzido. Igual no mestre (`doApp/canhaoNoEditor.tsx`) e na jogadora
 * (`player/main.tsx`).
 *
 * Prova: `data-tiros-vistos` conta os tiros com alguma queda desenhada; `data-ultima-queda` = "x,y" da última, em px
 * do mundo; `data-tiros-saindo` conta os que caem todos fora da vista e só mostram o disparo; `data-movimento` é o
 * gráfico do movimento (`ProvaDoQuadro.movimento`).
 */
export interface PalcoDoCanhaoProps {
  /** O canvas do mapa (com `data-camera`). */
  readonly seletorDoMapa: string
  readonly tiros: readonly TiroNaTela[]
  readonly grid: number
  /** A mira do canhão pego, lida a cada quadro. */
  readonly miraRef?: MutableRefObject<MiraNaTela | null>
  /** De onde esta tela ouve: as fichas dela. Ausente = o mestre, de perto. */
  readonly ouvidos?: Ouvidos
  /** As fichas que esta tela mostra: a fumaça abre em volta de quem está embaixo dela. */
  readonly fichas?: readonly FichaNoChao[]
  /** Os objetos que esta tela mostra: o canhão que mira ou atira vira e recua. */
  readonly pecas?: readonly Prop[]
}

/** De quanto em quanto tempo o palco procura o canvas do mapa (ele pode nascer ou trocar depois). */
const PROCURA_DO_MAPA_MS = 500
const QUADROS_POR_S = 60
/** As nuvens esperam a página folgar até isto. */
const AQUECE_ATE_MS = 2000
const SEM_PECAS: readonly Prop[] = []

/** O tremor vai pronto para o navegador, um quadro a cada 1/60 s; o coice e a queda se somam. */
function tremer(el: HTMLElement, tremor: Tremor): void {
  if (typeof el.animate !== 'function' || tremor.px <= 0 || tremor.s <= 0) return
  const n = Math.max(2, Math.ceil(tremor.s * QUADROS_POR_S))
  const quadros = Array.from({ length: n + 1 }, (_, i) => {
    const { x, y } = desvioDoTremor(tremor, (i / n) * tremor.s)
    return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)` }
  })
  el.animate(quadros, { duration: tremor.s * 1000, easing: 'linear', composite: 'add' })
}

/** A barra, as cartas do tiro e os recados, que ficam por cima do palco nas duas telas, em px dele. */
function caixasPorCima(alvo: HTMLCanvasElement): Caixa[] {
  const base = alvo.getBoundingClientRect()
  return [...document.querySelectorAll('.lb-canhao-topo > *, .lb-canhao-dela > *')].map((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left - base.left, y: r.top - base.top, largura: r.width, altura: r.height }
  })
}

/** Escreve a prova só quando ela muda. */
function anotar(palco: HTMLCanvasElement, nome: string, valor: string): void {
  if (palco.dataset[nome] !== valor) palco.dataset[nome] = valor
}

export function PalcoDoCanhao({ seletorDoMapa, tiros, grid, miraRef, ouvidos = 'perto', fichas, pecas = SEM_PECAS }: PalcoDoCanhaoProps) {
  useSonsDoCanhao(tiros, ouvidos, grid)
  const [alvo, setAlvo] = useState<HTMLCanvasElement | null>(null)
  const palcoRef = useRef<HTMLCanvasElement | null>(null)
  const naTelaRef = useRef({ tiros, fichas, pecas })
  naTelaRef.current = { tiros, fichas, pecas }

  useEffect(() => {
    let quadro = 0
    const achar = () => {
      const el = document.querySelector<HTMLCanvasElement>(seletorDoMapa)
      if (el !== null && el.isConnected) setAlvo((antes) => (antes === el ? antes : el))
      quadro = window.setTimeout(achar, PROCURA_DO_MAPA_MS)
    }
    achar()
    return () => window.clearTimeout(quadro)
  }, [seletorDoMapa])

  useEffect(() => {
    if (alvo === null) return
    const quadroDoPalco = criarQuadroDoPalco()
    const menosMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    // As nuvens são pintadas com a página parada: o primeiro tiro não engasga.
    const desistir = noOcioso(aquecerAsNuvens, AQUECE_ATE_MS)
    let quadro = 0
    let sujo = false
    const desenhar = () => {
      quadro = requestAnimationFrame(desenhar)
      const palco = palcoRef.current
      const c = palco?.getContext('2d') ?? null
      const cam = cameraDoCanvas(alvo)
      if (palco === null || c === null || cam === null) return
      const agora = performance.now()
      const naTela = naTelaRef.current
      const mira = miraRef?.current ?? null
      if (!quadroDoPalco.vivo(naTela.tiros, mira, agora)) {
        if (sujo) c.clearRect(0, 0, palco.width, palco.height)
        sujo = false
        return
      }
      const dpr = window.devicePixelRatio || 1
      const w = alvo.clientWidth
      const h = alvo.clientHeight
      if (palco.width !== Math.round(w * dpr) || palco.height !== Math.round(h * dpr)) {
        palco.width = Math.round(w * dpr)
        palco.height = Math.round(h * dpr)
      }
      palco.style.left = `${alvo.offsetLeft}px`
      palco.style.top = `${alvo.offsetTop}px`
      palco.style.width = `${w}px`
      palco.style.height = `${h}px`
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      c.clearRect(0, 0, w, h)
      sujo = true
      const prova = quadroDoPalco.desenhar({
        c, cam, grid, agora, mira, ...naTela,
        tela: { largura: w, altura: h },
        calmo: menosMovimento?.matches === true,
        caixas: () => caixasPorCima(alvo),
        tremer: (tremor) => {
          if (alvo.parentElement !== null) tremer(alvo.parentElement, tremor)
        },
      })
      anotar(palco, 'tirosVistos', String(prova.vistos))
      if (prova.saindo > 0) anotar(palco, 'tirosSaindo', String(prova.saindo))
      if (prova.ultimaQueda !== null) anotar(palco, 'ultimaQueda', `${Math.round(prova.ultimaQueda.x)},${Math.round(prova.ultimaQueda.y)}`)
      anotar(palco, 'movimento', prova.movimento)
    }
    quadro = requestAnimationFrame(desenhar)
    return () => {
      cancelAnimationFrame(quadro)
      desistir()
      quadroDoPalco.soltar()
    }
  }, [alvo, grid, miraRef])

  if (alvo === null || alvo.parentElement === null) return null
  return createPortal(<canvas ref={palcoRef} className="lb-canhao-palco" aria-hidden="true" data-tiros-vistos="0" />, alvo.parentElement)
}

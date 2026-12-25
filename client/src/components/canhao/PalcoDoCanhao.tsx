import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { createPortal } from 'react-dom'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { desenharAlcance, desenharMira, desenharTiro, duracaoDoTiro, type MiraNaTela, type TiroNaTela } from '../../lib/canhao/desenhoDoTiro'
import type { Caixa } from '../../lib/canhao/lugarDaPilula'
import type { Ouvidos } from '../../lib/canhao/somDoCanhao'
import type { FichaNoChao } from '../../regras/canhao'
import * as R from './rotulosDoCanhao'
import { useSonsDoCanhao } from './useSonsDoCanhao'
import './canhao.css'

/**
 * O PALCO DO CANHÃO (ideia 18): um canvas 2D posto ao lado do canvas do mapa (o mesmo pai), do mesmo tamanho, sem
 * toque. Lê a câmera que o mapa publica (`data-camera`: x, y e escala em px de tela) a cada quadro e desenha a mira do
 * mestre, a bala em voo, a queda e a fumaça. Na queda de um tiro com tremor, treme o pai do mapa (o mapa e o palco
 * juntos), menos com movimento reduzido. Igual no mestre (`doApp/canhaoNoEditor.tsx`) e na jogadora (`player/main.tsx`).
 *
 * Prova: `data-tiros-vistos` conta os tiros com alguma queda desenhada; `data-ultima-queda` = "x,y" da última, em px
 * do mundo; `data-tiros-saindo` conta os que caem todos fora da vista e só mostram o disparo.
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
}

const TREMOR_HZ = 13
const TREMOR_PASSOS_MIN = 3
/** A vertical treme a 70%; nos quadros fora do ritmo de 3, a metade disso. */
const TREMOR_VERTICAL = 0.7
const TREMOR_VERTICAL_FORA_DO_RITMO = 0.5
/** De quanto em quanto tempo o palco procura o canvas do mapa (ele pode nascer ou trocar depois). */
const PROCURA_DO_MAPA_MS = 500

/** Tremor de 13 Hz que perde força até o fim (`contas.js:159-163`), com a vertical a 70%. */
function tremer(el: HTMLElement, px: number, s: number): void {
  if (typeof el.animate !== 'function' || px <= 0 || s <= 0) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true) return
  const passos = Math.max(TREMOR_PASSOS_MIN, Math.round(s * TREMOR_HZ))
  const quadros = Array.from({ length: passos + 1 }, (_, i) => {
    const resta = 1 - i / passos
    const lado = i % 2 === 0 ? 1 : -1
    const vertical = -lado * px * TREMOR_VERTICAL * resta * (i % 3 === 0 ? 1 : TREMOR_VERTICAL_FORA_DO_RITMO)
    return { transform: `translate(${(lado * px * resta).toFixed(2)}px, ${vertical.toFixed(2)}px)` }
  })
  quadros[quadros.length - 1] = { transform: 'translate(0px, 0px)' }
  el.animate(quadros, { duration: s * 1000, easing: 'linear' })
}

/** A barra, as cartas do tiro e os recados, que ficam por cima do palco nas duas telas, em px dele. */
function caixasPorCima(alvo: HTMLCanvasElement): Caixa[] {
  const base = alvo.getBoundingClientRect()
  return [...document.querySelectorAll('.lb-canhao-topo > *, .lb-canhao-dela > *')].map((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left - base.left, y: r.top - base.top, largura: r.width, altura: r.height }
  })
}

export function PalcoDoCanhao({ seletorDoMapa, tiros, grid, miraRef, ouvidos = 'perto', fichas }: PalcoDoCanhaoProps) {
  useSonsDoCanhao(tiros, ouvidos, grid)
  const [alvo, setAlvo] = useState<HTMLCanvasElement | null>(null)
  const palcoRef = useRef<HTMLCanvasElement | null>(null)
  const tirosRef = useRef(tiros)
  tirosRef.current = tiros
  const fichasRef = useRef(fichas)
  fichasRef.current = fichas
  const tremidos = useRef(new Set<string>())
  const vistos = useRef(new Set<string>())
  const saindo = useRef(new Set<string>())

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
    let quadro = 0
    let sujo = false
    const desenhar = () => {
      quadro = requestAnimationFrame(desenhar)
      const palco = palcoRef.current
      const c = palco?.getContext('2d') ?? null
      const cam = cameraDoCanvas(alvo)
      if (palco === null || c === null || cam === null) return
      const agora = performance.now()
      const vivos = tirosRef.current.filter((t) => (agora - t.inicio) / 1000 < duracaoDoTiro(t))
      const mira = miraRef?.current ?? null
      if (vivos.length === 0 && mira === null) {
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
      if (mira !== null) desenharAlcance(c, cam, mira, grid)
      for (const tiro of vivos) {
        const t = (agora - tiro.inicio) / 1000
        const caidas = desenharTiro(c, cam, tiro, grid, t, mira === null ? R.VAI_CAIR_CORRA : R.ESC_E_CORRA, fichasRef.current)
        if (caidas > 0 && !vistos.current.has(tiro.id)) {
          vistos.current.add(tiro.id)
          palco.dataset.tirosVistos = String(vistos.current.size)
          const q = tiro.quedas[0]
          palco.dataset.ultimaQueda = `${Math.round(q.x)},${Math.round(q.y)}`
        }
        if (tiro.quedas.length === 0 && tiro.saidas !== undefined && !saindo.current.has(tiro.id)) {
          saindo.current.add(tiro.id)
          palco.dataset.tirosSaindo = String(saindo.current.size)
        }
        // A queda fora da luz dela não chega: o chão treme na hora em que ela seria.
        const tremeu = caidas > 0 || (tiro.quedas.length === 0 && t >= tiro.voo)
        if (tremeu && tiro.tremor !== undefined && !tremidos.current.has(tiro.id)) {
          tremidos.current.add(tiro.id)
          if (alvo.parentElement !== null) tremer(alvo.parentElement, tiro.tremor.px, tiro.tremor.s)
        }
      }
      if (mira !== null) desenharMira(c, cam, mira, grid, agora / 1000, { largura: w, altura: h }, mira.recusa === null ? [] : caixasPorCima(alvo))
    }
    quadro = requestAnimationFrame(desenhar)
    return () => cancelAnimationFrame(quadro)
  }, [alvo, grid, miraRef])

  if (alvo === null || alvo.parentElement === null) return null
  return createPortal(<canvas ref={palcoRef} className="lb-canhao-palco" aria-hidden="true" data-tiros-vistos="0" />, alvo.parentElement)
}

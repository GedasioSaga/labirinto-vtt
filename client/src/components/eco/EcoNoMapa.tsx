import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { aquecerAsNuvens } from '../../lib/canhao/tintaDoCanhao'
import { tremerOMapa } from '../../lib/canhao/tremerOMapa'
import { desenharEco, ecoVivo, pedacosDoEco, type EcoNaTela } from '../../lib/eco/desenhoDoEco'
import { tocarEco } from '../../lib/eco/somDoEco'
import './eco.css'

/**
 * O ECO DO MECANISMO NO MAPA (27/12/2026): a poeira que cai onde a porta, a comporta, a grade, a jaula ou o portão se mexeu, um
 * tremor curto e a pedra raspando. Um canvas ao lado do canvas do mapa, no molde do `components/canhao/PalcoDoCanhao.tsx`, que
 * lê a câmera que ele publica (`data-camera`) e só gasta quadro com um eco no ar. Igual no mestre e na jogadora.
 *
 * Prova: `data-ecos` conta os ecos que esta tela desenhou.
 */
export interface EcoNoMapaProps {
  /** O canvas do mapa (com `data-camera`). */
  readonly seletorDoMapa: string
  readonly ecos: readonly EcoNaTela[]
  readonly grid: number
}

/** O tremor é um só por eco, mesmo com quatro coisas se mexendo. */
const TREMOR = { px: 3, s: 0.9 } as const // literal: a força do mestre multiplica o `px`
/** Um eco que chegou há mais que isto (aba escondida, volta de uma queda) não soa nem treme atrasado. */
const VELHO_DEMAIS_MS = 400

const menosMovimento = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

export function EcoNoMapa({ seletorDoMapa, ecos, grid }: EcoNoMapaProps) {
  const [alvo, setAlvo] = useState<HTMLCanvasElement | null>(null)
  const palcoRef = useRef<HTMLCanvasElement | null>(null)
  const sentidos = useRef(new Set<string>())
  const vistos = useRef(new Set<string>())

  // O tremor e o som, uma vez por eco, na hora em que ele chega.
  useEffect(() => {
    if (ecos.length === 0) return
    const mapa = document.querySelector<HTMLCanvasElement>(seletorDoMapa)
    setAlvo(mapa)
    aquecerAsNuvens()
    for (const { id, inicio, tremor = 1, som = 1 } of ecos) {
      if (sentidos.current.has(id)) continue
      sentidos.current.add(id)
      if (performance.now() - inicio > VELHO_DEMAIS_MS) continue
      tocarEco('raspa', som)
      if (mapa?.parentElement != null && !menosMovimento()) tremerOMapa(mapa.parentElement, { px: TREMOR.px * tremor, s: TREMOR.s })
    }
  }, [ecos, seletorDoMapa])

  useEffect(() => {
    const palco = palcoRef.current
    const c = palco?.getContext('2d') ?? null
    if (alvo === null || palco === null || c === null || ecos.length === 0) return undefined
    const calmo = menosMovimento()
    const listas = ecos.map((eco) => ({ eco, pedacos: pedacosDoEco(eco, grid, calmo) }))
    let quadro = 0
    const desenhar = () => {
      const agora = performance.now()
      const vivos = listas.filter(({ eco }) => ecoVivo((agora - eco.inicio) / 1000, calmo))
      const cam = cameraDoCanvas(alvo)
      const dpr = window.devicePixelRatio || 1
      const [w, h] = [alvo.clientWidth, alvo.clientHeight]
      if (palco.width !== Math.round(w * dpr) || palco.height !== Math.round(h * dpr)) {
        palco.width = Math.round(w * dpr)
        palco.height = Math.round(h * dpr)
      }
      Object.assign(palco.style, { left: `${alvo.offsetLeft}px`, top: `${alvo.offsetTop}px`, width: `${w}px`, height: `${h}px` })
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      c.clearRect(0, 0, w, h)
      if (vivos.length === 0) return
      quadro = requestAnimationFrame(desenhar)
      if (cam === null) return
      for (const { eco, pedacos } of vivos) {
        desenharEco(c, cam, pedacos, grid, (agora - eco.inicio) / 1000, eco.poeira)
        vistos.current.add(eco.id)
      }
      palco.dataset.ecos = String(vistos.current.size)
    }
    quadro = requestAnimationFrame(desenhar)
    return () => cancelAnimationFrame(quadro)
  }, [alvo, ecos, grid])

  if (alvo === null || alvo.parentElement === null || ecos.length === 0) return null
  return createPortal(<canvas ref={palcoRef} className="lb-eco-no-mapa" aria-hidden="true" data-ecos="0" />, alvo.parentElement)
}

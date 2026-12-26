import { useEffect, useRef } from 'react'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { lugarDaFesta } from '../../regras/cassino/noMapa'
import type { TamanhoDaFesta } from '../../regras/cassino/maquinas'
import type { Prop } from '../../types/map'

/**
 * A FESTA NO MAPA (26/12/2026): alguém ganhou numa máquina que esta tela vê. Fichas pulam do objeto e uma luz abre em volta
 * dele, sem nome nem valor. Um canvas por cima do mapa, sem toque, que lê a câmera publicada (`data-camera`), no molde do
 * `components/canhao/PalcoDoCanhao.tsx`. Só roda com festa no ar; com movimento reduzido fica a luz, parada.
 */

export interface FestaDoMapa {
  id: number
  propId: string
  tamanho: TamanhoDaFesta
  /** Quando o último rolo para, contado de quando a festa chegou. */
  emMs: number
  /** De 0 a 100. */
  forca: number
}

interface FestaDoCassinoNoMapaProps {
  festas: readonly FestaDoMapa[]
  props: readonly Prop[]
  /** O canvas do mapa desta tela. */
  mapa: string
}

const DURA_MS: Readonly<Partial<Record<TamanhoDaFesta, number>>> = { bom: 1600, otimo: 2800, grande: 4500 }
const FICHAS: Readonly<Partial<Record<TamanhoDaFesta, number>>> = { bom: 8, otimo: 20, grande: 44 }
const VOO_MS = 1100

export function FestaDoCassinoNoMapa({ festas, props, mapa }: FestaDoCassinoNoMapaProps) {
  const palcoRef = useRef<HTMLCanvasElement | null>(null)
  const nascidas = useRef(new Map<number, number>())
  const propsRef = useRef(props)
  useEffect(() => {
    propsRef.current = props
  }, [props])
  const temFesta = festas.length > 0

  useEffect(() => {
    const palco = palcoRef.current
    const c = palco?.getContext('2d') ?? null
    if (palco === null || c === null || !temFesta) return undefined
    const parada = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    for (const { id } of festas) if (!nascidas.current.has(id)) nascidas.current.set(id, performance.now())
    for (const id of [...nascidas.current.keys()]) if (!festas.some((festa) => festa.id === id)) nascidas.current.delete(id)
    let quadro = 0
    const desenhar = (agora: number) => {
      quadro = requestAnimationFrame(desenhar)
      const alvo = document.querySelector<HTMLCanvasElement>(mapa)
      const cam = alvo === null ? null : cameraDoCanvas(alvo)
      const dpr = window.devicePixelRatio || 1
      const [w, h] = [alvo?.clientWidth ?? 0, alvo?.clientHeight ?? 0]
      if (palco.width !== Math.round(w * dpr) || palco.height !== Math.round(h * dpr)) {
        palco.width = Math.round(w * dpr)
        palco.height = Math.round(h * dpr)
        palco.style.width = `${w}px`
        palco.style.height = `${h}px`
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      c.clearRect(0, 0, w, h)
      if (cam === null) return
      for (const { id, propId, tamanho, emMs, forca } of festas) {
        const dura = DURA_MS[tamanho]
        const prop = propsRef.current.find((um) => um.id === propId)
        const t = agora - (nascidas.current.get(id) ?? agora) - emMs
        if (dura === undefined || prop === undefined || t < 0 || t > dura || forca === 0) continue
        const { x, y, lado } = lugarDaFesta(prop, cam)
        const intensidade = (forca / 100) * Math.min(1, t / 160, (dura - t) / 500)
        const raio = lado * (parada ? 1.1 : 0.8 + 0.45 * (1 - Math.pow(1 - Math.min(1, t / 700), 3)))
        // Uma coroa em volta do objeto: no meio a luz é fraca, para a máquina acesa continuar à vista.
        const luz = c.createRadialGradient(x, y, 0, x, y, raio)
        luz.addColorStop(0, `rgba(255, 214, 110, ${0.12 * intensidade})`)
        luz.addColorStop(0.28, `rgba(255, 214, 110, ${0.18 * intensidade})`)
        luz.addColorStop(0.5, `rgba(255, 214, 110, ${0.6 * intensidade})`)
        luz.addColorStop(1, 'rgba(255, 190, 70, 0)')
        c.fillStyle = luz
        c.beginPath()
        c.arc(x, y, raio, 0, Math.PI * 2)
        c.fill()
        if (parada) continue
        const quantas = Math.round((FICHAS[tamanho] ?? 0) * (forca / 100))
        const ficha = Math.max(3, Math.min(11, lado * 0.075))
        for (let i = 0; i < quantas; i++) {
          const s = (t - ((dura - VOO_MS) * i) / quantas) / VOO_MS
          if (s < 0 || s > 1) continue
          const angulo = i * 2.399
          const longe = lado * (0.55 + 0.5 * ((i * 0.377) % 1)) * s
          const fx = x + Math.cos(angulo) * longe
          const fy = y + Math.sin(angulo) * longe * 0.7 - 4 * lado * 0.55 * s * (1 - s)
          c.globalAlpha = s > 0.8 ? (1 - s) / 0.2 : 1
          c.beginPath()
          // Rodando no ar, a ficha fica de lado e volta.
          c.ellipse(fx, fy, ficha, ficha * (0.35 + 0.65 * Math.abs(Math.cos(s * 9 + i))), angulo, 0, Math.PI * 2)
          c.fillStyle = '#e9b233'
          c.fill()
          c.lineWidth = Math.max(1, ficha * 0.2)
          c.strokeStyle = '#7c5412'
          c.stroke()
          c.globalAlpha = 1
        }
      }
    }
    quadro = requestAnimationFrame(desenhar)
    return () => {
      cancelAnimationFrame(quadro)
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, palco.width, palco.height)
    }
  }, [festas, mapa, temFesta])
  return <canvas ref={palcoRef} data-festa-do-cassino={temFesta || undefined} aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />
}

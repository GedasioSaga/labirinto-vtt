import { useEffect, useRef } from 'react'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { VOO_DA_PEDRA_MS } from '../../regras/vida/furtividade'
import type { RespostaDaPedra } from '../conexao/pedidosDaFurtividade'
import { MAPA_DA_JOGADORA } from './seletorDoMapa'
import { movimentoReduzido } from '../../lib/movimento'

/**
 * A PEDRA NO MAPA (23/12/2026): enquanto ela mira, o círculo tracejado de até onde a pedra vai; jogada, a pedra voa em
 * arco até o ponto e um anel se abre onde caiu. Um canvas por cima do mapa, sem toque, que lê a câmera que o mapa
 * publica (`data-camera`), no molde do `components/canhao/PalcoDoCanhao.tsx`. Só roda mirando ou com a pedra no ar.
 * Com movimento reduzido, sem voo nem anel: a marca onde caiu, e só.
 */
/** O anel da queda: quanto dura (ms) e até que tamanho abre (em casas). */
const ANEL_DA_QUEDA_MS = 450
const ANEL_DA_QUEDA_CASAS = 0.9
/** A altura do arco, como parte da distância na tela, e o teto dela (px). */
const ARCO_POR_DISTANCIA = 0.28
const ARCO_MAXIMO_PX = 70
const TRACO_DO_ALCANCE: [number, number] = [7, 6]
const COR_DA_MIRA = 'rgba(240, 220, 160, 0.95)'

interface Props {
  /** Mirando: de onde sai e até quantas casas vai. `null` = sem mira. */
  alcance: { x: number; y: number; casas: number } | null
  pedra: RespostaDaPedra | undefined
  grid: number
}

function desenharPedra(c: CanvasRenderingContext2D, x: number, y: number, raio: number): void {
  c.beginPath()
  c.ellipse(x, y, raio, raio * 0.82, 0.4, 0, Math.PI * 2)
  c.fillStyle = '#8d8a83'
  c.fill()
  c.lineWidth = 1.5
  c.strokeStyle = '#2b2925'
  c.stroke()
}

export function PedraNoMapa({ alcance, pedra, grid }: Props) {
  const palcoRef = useRef<HTMLCanvasElement | null>(null)
  const alcanceRef = useRef(alcance)
  alcanceRef.current = alcance
  const voo = pedra?.resposta.type === 'furtiva.pedraFoi' ? pedra : undefined
  const mirando = alcance !== null

  useEffect(() => {
    const palco = palcoRef.current
    const c = palco?.getContext('2d') ?? null
    if (palco === null || c === null || (!mirando && voo === undefined)) return undefined
    const parada = movimentoReduzido()
    let quadro = 0
    const desenhar = () => {
      const alvo = document.querySelector<HTMLCanvasElement>(MAPA_DA_JOGADORA)
      const cam = alvo === null ? null : cameraDoCanvas(alvo)
      const dpr = window.devicePixelRatio || 1
      const w = alvo?.clientWidth ?? 0
      const h = alvo?.clientHeight ?? 0
      if (palco.width !== Math.round(w * dpr) || palco.height !== Math.round(h * dpr)) {
        palco.width = Math.round(w * dpr)
        palco.height = Math.round(h * dpr)
        palco.style.width = `${w}px`
        palco.style.height = `${h}px`
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      c.clearRect(0, 0, w, h)
      if (cam === null) {
        quadro = requestAnimationFrame(desenhar)
        return
      }
      const naTela = (x: number, y: number) => ({ x: cam.x + x * cam.escala, y: cam.y + y * cam.escala })
      const casa = grid * cam.escala
      const mira = alcanceRef.current
      if (mira !== null) {
        const p = naTela(mira.x, mira.y)
        c.beginPath()
        c.arc(p.x, p.y, mira.casas * casa, 0, Math.PI * 2)
        c.fillStyle = 'rgba(240, 220, 160, 0.07)'
        c.fill()
        c.setLineDash(TRACO_DO_ALCANCE)
        // O traço escuro por baixo: o círculo se lê no chão claro e no escuro.
        c.lineWidth = 4
        c.strokeStyle = 'rgba(10, 14, 20, 0.55)'
        c.stroke()
        c.lineWidth = 2
        c.strokeStyle = COR_DA_MIRA
        c.stroke()
        c.setLineDash([])
      }
      const passou = voo === undefined ? Number.POSITIVE_INFINITY : performance.now() - voo.em
      const noAr = passou < VOO_DA_PEDRA_MS + ANEL_DA_QUEDA_MS
      if (voo !== undefined && voo.resposta.type === 'furtiva.pedraFoi' && noAr) {
        const de = naTela(...voo.resposta.de)
        const para = naTela(...voo.resposta.para)
        const raio = Math.max(4, casa * 0.12)
        const t = parada ? 1 : Math.min(1, passou / VOO_DA_PEDRA_MS)
        const arco = Math.min(ARCO_MAXIMO_PX, Math.hypot(para.x - de.x, para.y - de.y) * ARCO_POR_DISTANCIA)
        const x = de.x + (para.x - de.x) * t
        const y = de.y + (para.y - de.y) * t
        desenharPedra(c, x, y - arco * 4 * t * (1 - t), raio)
        if (t >= 1 && !parada) {
          // Sai rápido e para devagar (ease-out): a onda da pedra que bateu no chão.
          const q = Math.min(1, (passou - VOO_DA_PEDRA_MS) / ANEL_DA_QUEDA_MS)
          c.beginPath()
          c.arc(para.x, para.y, raio + ANEL_DA_QUEDA_CASAS * casa * (1 - (1 - q) ** 3), 0, Math.PI * 2)
          c.lineWidth = 2.5
          c.strokeStyle = `rgba(240, 220, 160, ${(0.9 * (1 - q)).toFixed(3)})`
          c.stroke()
        }
      }
      if (mira !== null || noAr) quadro = requestAnimationFrame(desenhar)
    }
    quadro = requestAnimationFrame(desenhar)
    return () => {
      cancelAnimationFrame(quadro)
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, palco.width, palco.height)
    }
  }, [mirando, voo, grid])

  if (!mirando && voo === undefined) return null
  return <canvas ref={palcoRef} className="lb-pedra-no-mapa" aria-hidden="true" data-pedras={voo?.n ?? 0} />
}

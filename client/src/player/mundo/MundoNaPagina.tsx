import { useEffect, useRef, useState } from 'react'
import '../../components/mundo/mundo.css'
import type { MundoRecebido } from '../conexao/despachoDoMundo'
import type { ZoomStepRequest } from '../playerZoom'
import { criarPalcoDaJogadora } from './palcoDaJogadora'

const DEGRAU = 1.3
const SETAS: Readonly<Record<string, readonly [number, number] | undefined>> = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }

interface DoMundoNaPagina {
  mundo: MundoRecebido
  zoomStep: ZoomStepRequest
  /** Com o foco nele, as setas andam. */
  comSetas?: boolean
  /** Pintado e guardado atrás da cena: os botões + e − ainda são dela. */
  guardado?: boolean
}
/** O mapa do mundo na tela da jogadora, por cima do mapa da cena e por baixo dos painéis dela. */
export default function MundoNaPagina({ mundo, zoomStep, comSetas = false, guardado = false }: DoMundoNaPagina) {
  const tela = useRef<HTMLCanvasElement>(null), palco = useRef<ReturnType<typeof criarPalcoDaJogadora> | null>(null), visto = useRef(zoomStep.seq)
  const [erro, setErro] = useState<string | null>(null), [pintou, setPintou] = useState(false)
  useEffect(() => {
    if (!tela.current) return
    const meu = criarPalcoDaJogadora(tela.current, () => setPintou(true), setErro)
    palco.current = meu
    return () => { palco.current = null; meu.fechar() }
  }, [])
  useEffect(() => palco.current?.mostrar(mundo), [mundo])
  useEffect(() => {
    if (visto.current === zoomStep.seq) return
    visto.current = zoomStep.seq
    if (!guardado) palco.current?.aproximar(zoomStep.direction > 0 ? DEGRAU : 1 / DEGRAU)
  }, [zoomStep, guardado])
  return (
    <div className="lb-mundo-vidro lb-mundo-vidro--dela">
      <canvas
        ref={tela} className="lb-mundo-mapa" tabIndex={comSetas ? 0 : undefined} aria-label={`Mapa do mundo: só o que o grupo conhece.${comSetas ? ' As setas andam.' : ''}`}
        onKeyDown={(e) => { const seta = comSetas ? SETAS[e.key] : undefined; if (!seta) return; e.preventDefault(); palco.current?.mover(...seta) }}
      />
      {!pintou && !erro && <div className="lb-mundo-espera" role="status" data-visivel><i aria-hidden="true" />Abrindo o mapa</div>}
      {erro && <p className="lb-mundo-falha" role="alert">{erro}</p>}
    </div>
  )
}

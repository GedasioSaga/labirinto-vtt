import { useEffect, useRef, useState } from 'react'
import '../../components/mundo/mundo.css'
import type { MundoRecebido } from '../conexao/despachoDoMundo'
import type { ZoomStepRequest } from '../playerZoom'
import { criarPalcoDaJogadora } from './palcoDaJogadora'

const DEGRAU = 1.3
const SETAS: Readonly<Record<string, readonly [number, number] | undefined>> = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] }

/** O mapa do mundo na tela da jogadora, por cima do mapa da cena e por baixo dos painéis dela. `comSetas`: com o foco nele, as setas andam. */
export default function MundoNaPagina({ mundo, zoomStep, comSetas = false }: { mundo: MundoRecebido; zoomStep: ZoomStepRequest; comSetas?: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null), palco = useRef<ReturnType<typeof criarPalcoDaJogadora> | null>(null), visto = useRef(zoomStep.seq)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => {
    if (!tela.current) return
    const meu = criarPalcoDaJogadora(tela.current, setErro)
    palco.current = meu
    return () => { palco.current = null; meu.fechar() }
  }, [])
  useEffect(() => palco.current?.mostrar(mundo), [mundo])
  useEffect(() => {
    if (visto.current === zoomStep.seq) return
    visto.current = zoomStep.seq
    palco.current?.aproximar(zoomStep.direction > 0 ? DEGRAU : 1 / DEGRAU)
  }, [zoomStep])
  return (
    <div className="lb-mundo-vidro lb-mundo-vidro--dela">
      <canvas
        ref={tela} className="lb-mundo-mapa" tabIndex={comSetas ? 0 : undefined} aria-label={`Mapa do mundo: só o que o grupo conhece.${comSetas ? ' As setas andam.' : ''}`}
        onKeyDown={(e) => { const seta = comSetas ? SETAS[e.key] : undefined; if (!seta) return; e.preventDefault(); palco.current?.mover(...seta) }}
      />
      {erro && <p className="lb-mundo-falha" role="alert">{erro}</p>}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import '../../components/mundo/mundo.css'
import type { MundoRecebido } from '../conexao/despachoDoMundo'
import type { ZoomStepRequest } from '../playerZoom'
import { criarPalcoDaJogadora } from './palcoDaJogadora'

const DEGRAU = 1.3

/** O mapa do mundo na tela da jogadora, por cima do mapa da cena e por baixo dos painéis dela. */
export default function MundoNaPagina({ mundo, zoomStep }: { mundo: MundoRecebido; zoomStep: ZoomStepRequest }) {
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
      <canvas ref={tela} className="lb-mundo-mapa" aria-label="Mapa do mundo: só o que o grupo conhece." />
      {erro && <p className="lb-mundo-falha" role="alert">{erro}</p>}
    </div>
  )
}

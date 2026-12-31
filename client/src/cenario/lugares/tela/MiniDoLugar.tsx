import { useEffect, useRef, useState } from 'react'
import type { IdDoLugar } from '../dados'
import './escolhas.css'

/** Uma miniatura. O motor que a pinta só baixa quando a primeira aparece; até lá, e sem placa de vídeo, fica o fundo escuro do quadro. */
export function MiniDoLugar({ id, imagem, cor }: { id: IdDoLugar; imagem: string | null; cor?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [pronta, setPronta] = useState(false)
  useEffect(() => {
    let vivo = true
    let desistir = (): void => undefined
    const aoFicarPronta = (mini: HTMLCanvasElement): void => {
      const tela = ref.current
      if (!vivo || tela === null) return
      tela.width = mini.width
      tela.height = mini.height
      tela.getContext('2d')?.drawImage(mini, 0, 0)
      setPronta(true)
    }
    void import('./miniaturas').then(
      ({ pedirMiniatura }) => {
        if (vivo) desistir = pedirMiniatura({ id, imagem, cor, aoFicarPronta })
      },
      () => undefined,
    )
    return () => {
      vivo = false
      desistir()
    }
  }, [id, imagem, cor])
  return (
    <span className="lb-mini-lugar" aria-hidden="true">
      <canvas ref={ref} className="lb-mini-lugar__tela" data-pronta={pronta} />
    </span>
  )
}

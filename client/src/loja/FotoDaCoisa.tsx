import { useLayoutEffect, useRef } from 'react'
import type { Fotos } from './palco/fotos'
import type { CoisaNoPalco, JeitoDeExpor, ModoDaFoto } from './palco/pedidos'

interface Props {
  fotos: Fotos
  coisa: CoisaNoPalco
  /** Na régua de onde ela está: a do palco, ou a da tela. */
  lado: number
  modo?: ModoDaFoto
  jeito?: JeitoDeExpor
}

/** Uma coisa num quadro, pintada pelo pintor de fundo. */
export function FotoDaCoisa({ fotos, coisa, lado, modo = 'mini', jeito }: Props) {
  const quadro = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    if (quadro.current !== null) fotos.mostrar(quadro.current, coisa, lado, lado, { modo, jeito })
  }, [fotos, coisa, lado, modo, jeito])
  return <canvas ref={quadro} className="foto-da-coisa" aria-hidden="true" />
}

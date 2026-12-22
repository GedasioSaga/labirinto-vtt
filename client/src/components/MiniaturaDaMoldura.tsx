import { useEffect, useRef } from 'react'
import { miniaturaDaMoldura } from '../pixi/fichas/moldura/miniatura'
import type { IdDaMoldura } from '../types/mapa/visualDasFichas'

/** Lado da miniatura, em px do CSS. */
const LADO = 48
/** Tela densa: o canvas dobra, e não mais. */
const DENSIDADE_MAXIMA = 2

/** O aro da moldura, parado: o menu da ficha e a página Cena mostram o mesmo. */
export function MiniaturaDaMoldura({ id }: { id: IdDaMoldura }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const lado = Math.round(LADO * Math.min(DENSIDADE_MAXIMA, window.devicePixelRatio || 1))
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx === null || ctx === undefined) return
    ctx.clearRect(0, 0, lado, lado)
    ctx.drawImage(miniaturaDaMoldura(id, lado), 0, 0)
  }, [id, lado])
  return <canvas ref={ref} width={lado} height={lado} data-moldura={id} />
}

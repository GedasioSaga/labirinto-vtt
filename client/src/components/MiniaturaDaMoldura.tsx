import { useEffect, useRef } from 'react'
import { noOcioso } from '../lib/noOcioso'
import { miniaturaDaMoldura, miniaturaJaPintada } from '../pixi/fichas/moldura/miniatura'
import type { IdDaMoldura } from '../types/mapa/visualDasFichas'

/** Lado da miniatura, em px do CSS. */
const LADO = 48
/** Tela densa: o canvas dobra, e não mais. */
const DENSIDADE_MAXIMA = 2
/** A máquina ocupada não pode deixar o menu vazio. */
const PRAZO_DO_OCIOSO_MS = 1000

/**
 * O aro da moldura, parado: o menu da ficha e a página Cena mostram o mesmo. Cada uma é pintada quando a página folga: as
 * oito da página Cena, juntas, somavam 70 ms à primeira tarefa de abrir um mapa (24/12/2026).
 */
export function MiniaturaDaMoldura({ id }: { id: IdDaMoldura }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const lado = Math.round(LADO * Math.min(DENSIDADE_MAXIMA, window.devicePixelRatio || 1))
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx === null || ctx === undefined) return
    const mostrar = (miniatura: HTMLCanvasElement): void => {
      ctx.clearRect(0, 0, lado, lado)
      ctx.drawImage(miniatura, 0, 0)
    }
    const pintada = miniaturaJaPintada(id, lado)
    if (pintada === null) return noOcioso(() => mostrar(miniaturaDaMoldura(id, lado)), PRAZO_DO_OCIOSO_MS)
    mostrar(pintada)
  }, [id, lado])
  return <canvas ref={ref} width={lado} height={lado} data-moldura={id} />
}

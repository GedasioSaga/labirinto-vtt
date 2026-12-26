import { useLayoutEffect, useRef, type JSX } from 'react'
import type { TamanhoDaFesta } from '../../../regras/cassino/maquinas'
import { FESTA_MS } from '../som'
import { imagemDoSimbolo } from './simbolos'

/** A FESTA DO TAMANHO DO PRÊMIO: no pequeno só a linha acende; do bom em diante as fichas pulam da bandeja, e o grande enche a tela. */

const FICHAS: Readonly<Record<TamanhoDaFesta, number>> = { nada: 0, devolveu: 0, pequeno: 0, bom: 9, otimo: 24, grande: 56 }
const TITULO: Readonly<Partial<Record<TamanhoDaFesta, string>>> = { bom: 'Bom prêmio', otimo: 'Que sorte!', grande: 'Prêmio grande!' }
const QUADROS_DA_FICHA = 7
const PLACA_ENTRA_MS = 160
const PLACA_SAI_MS = 140

interface FestaProps {
  tamanho: TamanhoDaFesta
  premio: number
  /** O nome do item do Acervo que saiu junto. */
  item?: string
  /** De 0 a 1. */
  forca: number
  calmo: boolean
  /** De onde as fichas pulam, em % da máquina. */
  bandeja: { x: number; y: number }
}

export function Festa({ tamanho, premio, item, forca, calmo, bandeja }: FestaProps): JSX.Element | null {
  const chuva = useRef<HTMLDivElement>(null)
  const placa = useRef<HTMLDivElement>(null)
  const quantas = calmo ? 0 : Math.round(FICHAS[tamanho] * forca)
  useLayoutEffect(() => {
    const caixa = chuva.current
    if (caixa === null || quantas === 0) return
    const alto = caixa.clientHeight
    const dura = FESTA_MS[tamanho]
    const voos = Array.from(caixa.children, (ficha, i) => {
      // Espalhada pela conta do índice: a festa é sempre igual, e a prova mede sempre a mesma.
      const lado = ((i * 0.618) % 1) * 2 - 1
      const sobe = alto * (0.42 + 0.5 * ((i * 0.377) % 1))
      const quadros = Array.from({ length: QUADROS_DA_FICHA }, (_, q) => {
        const s = q / (QUADROS_DA_FICHA - 1)
        const y = -4 * sobe * s * (1 - s) + alto * 0.35 * s
        return { transform: `translate(-50%, -50%) translate(${(lado * alto * 0.62 * s).toFixed(0)}px, ${y.toFixed(0)}px) rotate(${(lado * 540 * s).toFixed(0)}deg)`, opacity: s > 0.85 ? 0 : 1 }
      })
      return ficha.animate(quadros, { duration: 1150 + 300 * ((i * 0.71) % 1), delay: (Math.max(0, dura - 1500) * i) / quantas, easing: 'linear', fill: 'both' })
    })
    return () => voos.forEach((voo) => voo.cancel())
  }, [quantas, tamanho])
  // A placa entra e sai com a festa: sumir de uma vez pareceria defeito.
  useLayoutEffect(() => {
    const dura = FESTA_MS[tamanho]
    if (dura === 0) return
    const vida = placa.current?.animate([{ opacity: 0 }, { opacity: 1, offset: PLACA_ENTRA_MS / dura }, { opacity: 1, offset: 1 - PLACA_SAI_MS / dura }, { opacity: 0 }], { duration: dura, fill: 'both' })
    return () => vida?.cancel()
  }, [tamanho])
  if (forca === 0 || TITULO[tamanho] === undefined) return null
  return (
    <div className={`cas-festa ${tamanho}`} aria-hidden="true">
      <div className="cas-festa__chuva" ref={chuva} style={{ left: `${bandeja.x}%`, top: `${bandeja.y}%` }}>
        {Array.from({ length: quantas }, (_, i) => (
          <img key={i} src={imagemDoSimbolo('moeda')} alt="" />
        ))}
      </div>
      {/* O prêmio menor não tapa os rolos: a placa dele fica na bandeja, de onde as fichas saem. */}
      <div className="cas-festa__placa" ref={placa} style={tamanho === 'bom' ? { top: `${bandeja.y}%` } : undefined}>
        <strong>{TITULO[tamanho]}</strong>
        <span>+{premio.toLocaleString('pt-BR')} fichas</span>
        {item !== undefined && <span className="cas-festa__item">e {item} na mochila</span>}
      </div>
    </div>
  )
}

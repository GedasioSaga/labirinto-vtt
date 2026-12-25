import type { TipoDeCaixa } from '../../lib/preparo/fluxo'
import './cores.css'

/** O desenho de cada tipo de caixa: um pino no mapa, a bifurcação, as espadas, a lupa e a bandeira. */
const DESENHO: Readonly<Record<TipoDeCaixa, string>> = {
  cena: 'M10 17s5-4.6 5-8.6A5 5 0 0 0 5 8.4C5 12.4 10 17 10 17zM10 10.2a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8z',
  escolha: 'M10 17v-5M10 12C10 8.5 5 9 5 4.5M10 12c0-3.5 5-3 5-7.5M3 6.5l2-2.5 2 2.5M13 6.5l2-2.5 2 2.5',
  encontro: 'M4 3.5l9 9.5M16 3.5L7 13M11 15l4-4M14 14l2.5 2.5M9 15l-4-4M6 14l-2.5 2.5',
  pista: 'M8.5 13.5a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12.2 12.2L17 17',
  fim: 'M5.5 17V3.5M5.5 4.5c3-1.8 6 1.8 9.5 0v6.5c-3.5 1.8-6.5-1.8-9.5 0',
}

export function IconeDaCaixa({ tipo }: { tipo: TipoDeCaixa }) {
  return (
    <svg className="fx-icone" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d={DESENHO[tipo]} />
    </svg>
  )
}

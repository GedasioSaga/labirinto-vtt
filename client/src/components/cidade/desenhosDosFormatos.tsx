import type { FormatoDaCidade } from '../../types/mapa/formatoDaCidade'

/** O DESENHO PEQUENO de cada formato (P66), como um mapa visto de muito alto. As cores vêm de `formato.css`, pela classe de cada traço. */
const [W, H] = [48, 38]
type Traco = readonly [classe: 'terra' | 'agua' | 'casas' | 'muro' | 'rua' | 'pedra' | 'ponte' | 'sombra', d: string, grossura?: number]

const roda = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`
const murada = (x: number, y: number, r: number): readonly Traco[] => [['casas', roda(x, y, r)], ['muro', roda(x, y, r)]]
const TUDO = `M0 0H${W}V${H}H0z`
/** A altura e o raio de cada degrau, do de fora para o de cima. */
const DEGRAUS = [[19, 17], [19, 12.4], [19, 8]] as const // as const: pares, e não listas
const ILHAS = ['M3 3h13l3 11-14 4z', 'M20 2h12l-2 13-8-1z', 'M36 3h10v13l-12-1z', 'M3 22l13-4 4 9-6 9H3z', 'M23 18l9 1 1 9-10 8-4-6z', 'M36 19l10 1v15H28z']

/** De baixo para cima. */
const DESENHOS: Readonly<Record<FormatoDaCidade, readonly Traco[]>> = {
  centro: [['terra', TUDO], ...murada(24, 19, 14.5), ['rua', `${roda(24, 19, 7.5)}M24 4.5v29M9.5 19h29`], ['pedra', roda(24, 19, 2.6)]],
  rio: [['terra', TUDO], ...murada(24, 19, 15), ['rua', 'M9 19h30M15 8c-3 7-3 15 0 22M34 8c3 7 3 15 0 22'], ['agua', 'M20-2c9 10-5 27 6 42', 7], ['ponte', 'M18.5 11h11M17 26.5h11']],
  volta: [['terra', TUDO], ['casas', 'M10-1c22 1 36 8 34 24s-14 16-22 16', 6], ['casas', 'M2 14c0 9-1 14 1 25', 6], ['agua', 'M-2 7c14-5 40-3 39 14S17 32 11 40', 5], ...murada(21, 19, 8.5), ['rua', 'M21 10.5v17M12.5 19h17'], ['pedra', roda(21, 19, 2)], ['ponte', 'M29 14l9-4M27 26l7 7']],
  circulos: [['terra', TUDO], ...murada(15, 14, 10.5), ...murada(35, 11, 7), ...murada(35, 28, 8), ...murada(15, 31.5, 5), ['agua', 'M25-2c-2 12 3 17-1 42', 3], ['pedra', `${roda(15, 14, 2.6)}${roda(35, 11, 1.8)}${roda(35, 28, 2)}`], ['ponte', 'M21.5 16h7']],
  degraus: [['terra', TUDO], ...DEGRAUS.flatMap(([y, r], k): readonly Traco[] => [['sombra', roda(25, 22 - k * 1.4, r)], ['casas', roda(23, y - k * 0.6, r)], ['muro', roda(23, y - k * 0.6, r)]]), ['pedra', roda(23, 17, 3.4)], ['ponte', 'M39 27l10 6']],
  fortaleza: [['agua', TUDO], ['terra', `${roda(3, 3, 11)}${roda(45, 3, 10)}${roda(3, 36, 11)}${roda(46, 36, 10)}`], ['casas', `${roda(3, 3, 8)}${roda(45, 3, 7)}${roda(3, 36, 8)}${roda(46, 36, 7)}`], ...murada(24, 19, 8.5), ['pedra', roda(24, 19, 2.8)], ['ponte', 'M18 13l-7-5M30 13l7-5M18 25l-7 5M30 25l7 5']],
  peninsula: [['agua', TUDO], ['terra', 'M-1-1h22c1 8 23 3 24 17s-16 19-25 15c-9-4-11 2-21 0z'], ['casas', 'M2 3h13c5 8 24 4 25 14s-13 13-20 10c-7-3-11 0-18-1z'], ['muro', 'M2 3h13c5 8 24 4 25 14s-13 13-20 10c-7-3-11 0-18-1'], ['rua', 'M2 14c10 2 24 1 38 3M20 9v18']],
  separados: [['agua', TUDO], ...ILHAS.flatMap((d): readonly Traco[] => [['casas', d], ['muro', d]]), ['ponte', 'M17 9h5M31 9h5M17 26l5 1M32 24l5 1M26 14v6']],
}

export function DesenhoDoFormato({ qual }: { readonly qual: FormatoDaCidade }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="lb-formato__mapa" aria-hidden="true">
      {DESENHOS[qual].map(([classe, d, grossura], i) => <path key={i} className={`lb-m-${classe}${grossura === undefined ? '' : ' lb-m-traco'}`} d={d} strokeWidth={grossura} />)}
    </svg>
  )
}

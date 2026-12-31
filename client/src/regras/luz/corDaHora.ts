/**
 * A COR DA HORA (31/12/2026): quanto a tarde e a noite pintam a cena. De 0 (a tinta de sempre) a 1 (a da cidade do protótipo aprovado: tarde
 * dourada e de sombra comprida, noite azul funda com o casario aceso). Mora na cidade da cena (`CidadeDoMapa.corDaHora`), e a que não a tem
 * aparece como antes. Pura.
 */
import type { MapData } from '../../types/map'
import { entre } from '../cidade/contas'

/** A da cidade que nasce do botão. A que já estava no mapa fica como está até o mestre mexer na régua. */
export const COR_DA_HORA_DE_FABRICA = 1

/** Na força de cada período (60% à tarde, 85% à noite), dão as tintas do protótipo: 230, 178, 146 e 58, 70, 112. */
const COR_FORTE = { tarde: 0xd57f49, noite: 0x172557 } as const // as const: as duas horas que têm tinta

/** O sol baixo estica a sombra tantas vezes, com a cor da hora inteira. */
const SOMBRA_DA_TARDE = 2.4

export const lerCorDaHora = (v: unknown): { readonly corDaHora?: number } => (typeof v === 'number' && Number.isFinite(v) ? { corDaHora: entre(v, 0, 1) } : {})

/** Serve ao mapa do mestre e ao recorte da jogadora: ela só a recebe quando já conhece alguma coisa da cidade. */
export const corDaHoraDaCena = ({ cidade, estiloDasCasas }: Pick<MapData, 'cidade' | 'estiloDasCasas'>): number => entre((cidade === undefined ? estiloDasCasas?.corDaHora : cidade.corDaHora) ?? 0, 0, 1)

const canal = (cor: number, bits: number): number => (cor >> bits) & 255

/** `suave` = a cor de sempre deste período, em `#rrggbb`. */
export function corNaHora(periodo: 'tarde' | 'noite', suave: string, quanto: number): string {
  if (quanto <= 0) return suave
  const [de, ate] = [Number.parseInt(suave.slice(1), 16), COR_FORTE[periodo]]
  return `#${[16, 8, 0].map((bits) => Math.round(canal(de, bits) + (canal(ate, bits) - canal(de, bits)) * Math.min(1, quanto)).toString(16).padStart(2, '0')).join('')}`
}

/** O chão debaixo de uma lanterna clareia isto, em cada canal, por cima da tinta: na pintura, `chão x (tinta + luz)`. */
const LUZ_NO_CHAO = [0.78, 0.58, 0.32] as const // as const: três canais

/**
 * O que a luz ainda clareia depois que a tinta chegou ao branco, em cada canal. À tarde o chão já está dourado, e sem isto a poça de luz sumia
 * nele; de noite a luz inteira cabe na tinta, e isto é zero.
 */
export function ganhoDaLuz(tinta: readonly [number, number, number], quanto: number): readonly [number, number, number] {
  const [r, g, b] = LUZ_NO_CHAO.map((luz, i) => (Math.max(0, tinta[i] / 255 + luz - 1) / luz) * Math.min(1, quanto))
  return [r, g, b]
}

/** Quantas vezes a sombra da cidade fica mais comprida que a do meio-dia. */
export const esticaDaSombra = (quanto: number): number => 1 + (SOMBRA_DA_TARDE - 1) * quanto

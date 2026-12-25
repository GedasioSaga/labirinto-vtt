import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { opcoesDaPlanta, type OpcoesDaPlanta } from './limitesDaPlanta'
import { PROGRAMAS, serveOTipo, TIPOS_DE_CASA, type TipoDeCasa } from './programa'

/*
 * O TIPO DA CASA (§2.2, fim): o sugerido da tela hoje e o da zona na V4. `uso` é texto opcional até o tipo de uso da
 * V4 existir (ele troca o texto quando nascer).
 */

/** Os tipos que servem a esta casa, na ordem da tela; a casa de um cômodo só até `casasDoUmComodo`. */
export function tiposQueServem(epoca: Epoca, padrao: PadraoDaZona, casas: number, opcoes: OpcoesDaPlanta = {}): TipoDeCasa[] {
  const limite = opcoesDaPlanta(opcoes).casasDoUmComodo
  return TIPOS_DE_CASA.filter((t) => serveOTipo(t, epoca, padrao) && (t !== 'umComodo' || casas <= limite))
}

/**
 * A maior casa que vira apartamento, em casas da grade: sem quintal, o que passa dos cômodos dele não tem para onde ir.
 * Medido nas casas de 8x8 a 18x14 (24/12/2026): até aqui quase toda planta sai sem falta; acima, o corredor vira túnel ou
 * nenhuma fecha.
 */
const CASAS_DO_APARTAMENTO: Readonly<Record<PadraoDaZona, number>> = { pobre: 100, medio: 110, rico: 156 }

/** Por que o tipo não serve aqui; `ate` = a maior casa, em casas da grade, em que ele cabe. */
export type TipoParado =
  | { readonly motivo: 'epoca'; readonly so: Epoca }
  | { readonly motivo: 'riqueza'; readonly so: readonly PadraoDaZona[] }
  | { readonly motivo: 'epocaERiqueza'; readonly so: Epoca; readonly riquezas: readonly PadraoDaZona[] }
  | { readonly motivo: 'grande'; readonly ate: number }

/** `null` = o tipo serve a esta época, riqueza e tamanho. A época e a riqueza respondem juntas, e antes do tamanho. */
export function porQueNaoServe(tipo: TipoDeCasa, epoca: Epoca, padrao: PadraoDaZona, casas: number, opcoes: OpcoesDaPlanta = {}): TipoParado | null {
  const { epocas, riquezas } = PROGRAMAS[tipo]
  const servem = (['pobre', 'medio', 'rico'] as const).filter((p) => riquezas[p] !== undefined)
  if (!epocas.includes(epoca)) return riquezas[padrao] === undefined ? { motivo: 'epocaERiqueza', so: epocas[0], riquezas: servem } : { motivo: 'epoca', so: epocas[0] }
  if (riquezas[padrao] === undefined) return { motivo: 'riqueza', so: servem }
  const ate = tipo === 'umComodo' ? opcoesDaPlanta(opcoes).casasDoUmComodo : tipo === 'apartamento' ? CASAS_DO_APARTAMENTO[padrao] : Number.POSITIVE_INFINITY
  return casas > ate ? { motivo: 'grande', ate } : null
}

/** O uso que pede a Casa do mercador: `comercio`, ou um texto (o nome da sala) que diz loja. */
const pedeLoja = (uso: string): boolean => uso === 'comercio' || /\bloja\b/i.test(uso)

/**
 * O tipo sugerido: com uso de comércio (ou o nome dizendo loja) no medieval, a Casa do mercador (se serve à riqueza);
 * senão, moderno → Apartamento; rico → Casa do senhor; pobre medieval → Casa de um cômodo só se couber (sem `casas`,
 * cabe), senão Casa de família; o resto, Casa de família.
 */
export function tipoDaCasaPara(uso: string | undefined, padrao: PadraoDaZona, epoca: Epoca, casas?: number, opcoes: OpcoesDaPlanta = {}): TipoDeCasa {
  if (uso !== undefined && epoca === 'medieval' && pedeLoja(uso) && serveOTipo('mercador', epoca, padrao)) return 'mercador'
  if (epoca === 'moderno') return 'apartamento'
  if (padrao === 'rico') return 'senhor'
  if (padrao === 'pobre') {
    const cabe = casas === undefined || casas <= opcoesDaPlanta(opcoes).casasDoUmComodo
    return cabe ? 'umComodo' : 'familia'
  }
  return 'familia'
}

/**
 * A NUVEM DO FRASCO DE GÁS (a alquimia, 25/12/2026): o gás que estourou num golpe aparece no mapa como o gás pintado
 * (`types/mapa/gas.ts`), com a mesma fumaça e o mesmo recorte da jogadora, e se desfaz sozinho. É só desenho: quem pega, quanto e por
 * quantos turnos já saiu no golpe. Pura. Quem chama está no `CLAUDE.md` desta pasta.
 */
import type { GasDaCena } from '../types/mapa/gas'
import { bytesDe, gradeQueCabe, gravarBits, porBit, TETO_DE_GASES, type Casa, type MedidaDaGrade } from './gas'

export interface NuvemDoGas {
  id: string
  /** `#rrggbb`. */
  cor: string
  /** De 0 a 1. */
  forca: number
  piso: number
  /** O quadrado que o golpe pegou, em px do mundo. */
  area: { x: number; y: number; lado: number }
}

/** A cena com a nuvem. Com o id já no mapa, só a força muda; sem vaga na lista de gases, fica como estava. */
export function comNuvem(gas: GasDaCena | undefined, { id, cor, forca, piso, area }: NuvemDoGas, medida: MedidaDaGrade): GasDaCena | undefined {
  if (gas?.gases.some((g) => g.id === id) === true) return { ...gas, gases: gas.gases.map((g) => (g.id === id ? { ...g, nuvem: forca } : g)) }
  if (gas !== undefined && gas.gases.length >= TETO_DE_GASES) return gas
  const grade = gradeQueCabe(gas, [], medida)
  const { casa, colunas, linhas } = grade
  // A grade do gás pode ser outra: entra a casa cujo centro está no quadrado.
  const dentro = (inicio: number, teto: number): number[] => Array.from({ length: teto }, (_, i) => i).filter((i) => (i + 0.5) * casa > inicio && (i + 0.5) * casa < inicio + area.lado)
  const casas: Casa[] = dentro(area.y, linhas).flatMap((y) => dentro(area.x, colunas).map((x): Casa => [x, y]))
  if (casas.length === 0) return gas
  const bits = new Uint8Array(bytesDe(colunas * linhas))
  for (const [x, y] of casas) porBit(bits, y * colunas + x, true)
  return { ...grade, gases: [...grade.gases, { id, cor, nuvem: forca, casas: [{ ...(piso === 0 ? {} : { piso }), bits: gravarBits(bits) }] }] }
}

/** O gás sem nuvem nenhuma: o que vai ao arquivo do mapa (ela some em segundos). */
export function gasSemNuvens(gas: GasDaCena | undefined): GasDaCena | undefined {
  if (gas === undefined || !gas.gases.some((g) => g.nuvem !== undefined)) return gas
  const gases = gas.gases.filter((g) => g.nuvem === undefined)
  return gases.length === 0 ? undefined : { ...gas, gases }
}

export function semNuvem(gas: GasDaCena | undefined, id: string): GasDaCena | undefined {
  if (gas === undefined || !gas.gases.some((g) => g.id === id)) return gas
  const gases = gas.gases.filter((g) => g.id !== id)
  return gases.length === 0 ? undefined : { ...gas, gases }
}

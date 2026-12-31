/**
 * O TELHADO QUE SOME COM A FICHA DENTRO (P57): os prédios dos monumentos em px de mundo, cada um com os corpos que se encostam. O recorte
 * da jogadora fecha o que está debaixo deles enquanto nenhum olho dela está lá dentro, e as duas telas abrem o telhado do prédio em que há
 * uma ficha à vista. Pura.
 */
import type { MapData, RegionPoint } from '../../../types/map'
import type { ObraDaCapital } from '../../../types/mapa/cidade'
import type { MonumentoDoMapa } from '../../../types/mapa/imperio'
import { dentroDoContorno } from '../contas'
import { cantosDoMonumento } from './obstaculos'
import { gruposDePredios, obrasDoMapa, partesDePe } from './obrasDePe'

/** Os corpos de um prédio: estar em qualquer um deles é estar nele. */
export interface PredioDaObra {
  readonly contornos: readonly (readonly RegionPoint[])[]
}

const NENHUM: readonly PredioDaObra[] = []
const prontos = new WeakMap<readonly ObraDaCapital[], { readonly grade: number; readonly predios: readonly PredioDaObra[] }>()

export function prediosDoMapa(map: Pick<MapData, 'grid'> & Partial<Pick<MapData, 'cidade' | 'casasVistas' | 'gradeDasCasas'>>): readonly PredioDaObra[] {
  const obras = obrasDoMapa(map)
  if (obras.length === 0) return NENHUM
  const grade = map.cidade?.grade ?? map.gradeDasCasas ?? map.grid
  const antes = prontos.get(obras)
  if (antes !== undefined && antes.grade === grade) return antes.predios
  const predios = gruposDePredios(partesDePe(obras, [])).map((g): PredioDaObra => ({ contornos: g.map((p) => p.contorno.map(([x, y]) => ({ x: x * grade, y: y * grade }))) }))
  prontos.set(obras, { grade, predios })
  return predios
}

const contem = (contorno: readonly RegionPoint[], { x, y }: RegionPoint): boolean => dentroDoContorno(contorno.map((p) => [p.x, p.y] as const), x, y) // as const: o par de cada canto

export const dentroDoPredio = ({ contornos }: PredioDaObra, p: RegionPoint): boolean => contornos.some((c) => contem(c, p))

/** Os prédios em que há alguém. */
export const prediosComGente = (predios: readonly PredioDaObra[], quem: readonly RegionPoint[]): readonly PredioDaObra[] => predios.filter((p) => quem.some((f) => dentroDoPredio(p, f)))

/** Os prédios deste monumento. */
export function prediosNoMonumento(map: MapData, m: MonumentoDoMapa): readonly PredioDaObra[] {
  const [P, grade] = [cantosDoMonumento(m), map.cidade?.grade ?? map.grid]
  return prediosDoMapa(map).filter(({ contornos: [[p]] }) => dentroDoContorno(P, p.x / grade, p.y / grade))
}

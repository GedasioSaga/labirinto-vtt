/**
 * A ÁGUA QUE NÃO É O MAR DA CIDADE: o rio, o canal, o lago e o mar desenhado sem terra. Com o Construtor na cidade, a rua que passa por cima
 * deles também vira ponte, e o muro para neles. A lava não entra, nem a água secreta: a ponte em cima dela contaria onde ela está. Puro.
 */
import { larguraDoRio } from '../../../lib/agua/dados'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { MapData } from '../../../types/map'
import type { Ponto } from '../contas'
import type { CenaDaCidade } from '../terreno'
import { aguaEm, medidorDaForma, type FormaDoMar } from './campo'
import { campoDaCena } from './campoDaCena'

/** Quantas casas de água há neste ponto, da beira para dentro. Negativo = terra. */
export type Fundura = (x: number, y: number) => number

export function aguasDeDentro({ aguas = [], grid }: Pick<MapData, 'aguas' | 'grid'>, grade: number): readonly FormaDoMar[] {
  return aguas.flatMap((a): FormaDoMar[] => {
    if (pisoDe(a) !== 0 || a.secret === true || a.liquido === 'lava' || a.ilhas !== undefined || a.pontos.length < 2) return []
    const p = a.pontos.map((v): Ponto => [v.x / grade, v.y / grade])
    if (a.tipo === 'rio') return [{ faz: 'agua', p, raio: (larguraDoRio(a) * grid) / grade / 2, beira: 'praia' }]
    return p.length < 3 ? [] : [{ faz: 'agua', p, folga: 0, beira: 'praia', ...(a.reto === true ? { reta: true } : {}) }]
  })
}

const SECO = -99
const medidas = new WeakMap<readonly FormaDoMar[], Fundura>()
/** `null` = esta cidade não conta estas águas. Sem nenhuma, tudo é terra: é assim que a ponte sai quando o rio sai. */
export function funduraDeDentro({ aguasDeDentro: formas }: Pick<CenaDaCidade, 'aguasDeDentro'>): Fundura | null {
  if (formas === undefined) return null
  const pronta = medidas.get(formas)
  if (pronta !== undefined) return pronta
  const medidores = formas.map(medidorDaForma)
  const nova: Fundura = (x, y) => medidores.reduce((mais, mede) => Math.max(mais, mede(x, y)), SECO)
  medidas.set(formas, nova)
  return nova
}

/** O mar e as águas de dentro, juntos. `null` = nenhuma água nesta cena. */
export function funduraDaCena(cena: Pick<CenaDaCidade, 'mar' | 'ruas' | 'aguasDeDentro'>): Fundura | null {
  const [campo, deDentro] = [campoDaCena(cena), funduraDeDentro(cena)]
  if (campo === null) return deDentro
  return deDentro === null ? (x, y) => aguaEm(campo, x, y) : (x, y) => Math.max(aguaEm(campo, x, y), deDentro(x, y))
}

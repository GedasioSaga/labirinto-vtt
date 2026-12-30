/**
 * OS ARREDORES DO BAIRRO (P45): o que o mestre põe, tira ou muda de lugar em volta dele depois de pronto. As casas ficam onde
 * estão; o campo em volta se refaz ali, senão o lago novo ficaria por baixo das roças. Puro.
 */
import { pieceBounds } from '../../lib/floorSdf'
import { pisoDe } from '../../lib/pisos'
import type { MapData } from '../../types/map'
import { casasAbertas, comAsCasasFechadas } from './abertas'
import { ALCANCE_DA_ROCA, LARGURA_DO_CAMPO, temCampo } from './campo'
import { caixaDosPontos, caixasSeTocam, type Caixa, type Ponto } from './contas'
import { obstaculosDoCampo, obstaculosDoMapa } from './obstaculos'
import { semMudar, type ResultadoDoGesto } from './resultado'
import { serveDeRua } from './ruas'
import type { CenaDaCidade } from './terreno'

/** O que a conta da cidade lê do mapa, menos ficha e pino, que só seguram uma casa de nascer em cima deles. */
const LISTAS = [
  'grid', 'width', 'height', 'floor', 'walls', 'regions', 'props', 'stairs', 'aguas', 'abismos', 'abismoPintado', 'trilhos', 'penhascos', 'barranco', 'estacoes', 'pocas', 'plataformas', 'drawings',
] as const satisfies readonly (keyof MapData)[]

export const mesmosArredores = (a: MapData, b: MapData): boolean => LISTAS.every((lista) => a[lista] === b[lista])

/** Cada coisa que o campo respeita, com a caixa dela em casas. O que não mudou tem a mesma chave nos dois mapas. */
function oQueHa(map: MapData): ReadonlyMap<unknown, Caixa> {
  const grade = map.cidade?.grade ?? map.grid
  const fechado = comAsCasasFechadas(map, casasAbertas(map))
  const coisas = new Map<unknown, Caixa>()
  for (const { linhas, areas } of [obstaculosDoMapa(fechado, grade), obstaculosDoCampo(fechado, grade)]) {
    for (const { p, r, passageiro } of linhas) if (passageiro !== true) coisas.set(`${r}|${p.join()}`, caixaDosPontos(p, r))
    for (const { p } of areas) coisas.set(`area|${p.join()}`, caixaDosPontos(p))
  }
  // A rua tem o gesto dela (`gestosDaRua.ts`).
  for (const peca of map.floor) {
    if (pisoDe(peca) !== 0 || serveDeRua(peca) || peca.obra !== undefined) continue
    const b = pieceBounds(peca)
    coisas.set(peca, [b.minX / grade, b.minY / grade, b.maxX / grade, b.maxY / grade])
  }
  return coisas
}

const cantos = ([x0, y0, x1, y1]: Caixa): Ponto[] => [[x0, y0], [x1, y1]]

/** A caixa do que mudou de um mapa para o outro; `null` = nada que importe a um campo. */
export function ondeMudou(antes: MapData, agora: MapData): Caixa | null {
  if (agora.cidade?.bairros.some(temCampo) !== true || mesmosArredores(antes, agora)) return null
  const [a, b] = [oQueHa(antes), oQueHa(agora)]
  const caixas = [...[...a].filter(([chave]) => !b.has(chave)), ...[...b].filter(([chave]) => !a.has(chave))].map(([, caixa]) => caixa)
  return caixas.length === 0 ? null : caixaDosPontos(caixas.flatMap(cantos))
}

export interface GestoDosArredores {
  readonly tipo: 'arredoresMudaram'
  /** Onde, em casas (`ondeMudou`). */
  readonly onde: Caixa
}

export function arredoresMudaram(cena: CenaDaCidade, { onde }: GestoDosArredores): ResultadoDoGesto {
  const mexida = caixaDosPontos(cantos(onde), ALCANCE_DA_ROCA)
  if (!cena.bairros.some((b) => temCampo(b) && caixasSeTocam(caixaDosPontos(b.contorno, LARGURA_DO_CAMPO), mexida))) return semMudar(cena)
  return { ...semMudar({ ...cena }), mexida }
}

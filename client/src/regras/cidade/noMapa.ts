/**
 * A CIDADE NO MAPA (P30): lê do mapa o que o gesto do bairro precisa saber, faz a conta e devolve o mapa com a cidade e o
 * chão trocados juntos. A conta corre no worker (`conta.worker.ts`) ou aqui mesmo, com o mesmo resultado. Pura.
 */
import type { FloorPiece, MapData } from '../../types/map'
import type { BlocoDoQuintal, CasaLeve, CidadeDoMapa } from '../../types/mapa/cidade'
import { gravarQuintal } from './blocoDoQuintal'
import { fazerGesto, type GestoDoBairro } from './gestos'
import { N } from './modelos'
import { obstaculosDoMapa } from './obstaculos'
import { quintalDaCidade } from './quintal'
import { ruasDoMapa } from './ruas'
import type { CenaDaCidade } from './terreno'

export interface RespostaDaCidade {
  /** `null` = a cena ficou sem bairro nenhum. */
  readonly cidade: CidadeDoMapa | null
  readonly ruasNovas: readonly FloorPiece[]
  readonly ruasQueSaem: readonly string[]
  readonly nasceram: number
  readonly sairam: number
  readonly avisos: readonly string[]
  /** O bairro que o gesto criou ou mexeu, e quantos pátios couberam nele. */
  readonly bairro?: number
  readonly patios: number
  /** O gesto não mudou nada: nenhum passo no desfazer. */
  readonly igual: boolean
}

export function cenaDoMapa(map: MapData): CenaDaCidade {
  const { cidade } = map
  const grade = cidade?.grade ?? map.grid
  const bairros = cidade?.bairros ?? []
  return { grade, proximo: cidade?.proximo ?? 1, bairros, casas: cidade?.casas ?? [], ruas: ruasDoMapa(map, bairros, grade), barrado: obstaculosDoMapa(map, grade) }
}

/** O gesto inteiro: as casas, as ruas e o quintal. */
export function contaDoGesto(cena: CenaDaCidade, gesto: GestoDoBairro): RespostaDaCidade {
  const r = fazerGesto(cena, gesto)
  const { ruasNovas, ruasQueSaem, nasceram, sairam, avisos, bairro } = r
  const comum = { ruasNovas, ruasQueSaem, nasceram, sairam, avisos, ...(bairro === undefined ? {} : { bairro }), igual: r.cena === cena }
  const { grade, proximo, bairros, casas } = r.cena
  if (bairros.length === 0 && casas.length === 0) return { ...comum, cidade: null, patios: 0 }
  const quintal = quintalDaCidade(r.cena)
  return { ...comum, cidade: { grade, proximo, bairros, casas, quintal: gravarQuintal(quintal.pecas) }, patios: bairro === undefined ? 0 : (quintal.patios.get(bairro) ?? 0) }
}

/** A casa que não mudou continua a MESMA tupla: a resposta do worker chega em cópia, e o desenho só refaz o que é outro. */
function mesmasCasas(antes: readonly CasaLeve[], agora: readonly CasaLeve[]): readonly CasaLeve[] {
  if (antes.length === 0) return agora
  const porNumero = new Map(antes.map((c) => [c[N], c]))
  return agora.map((c) => {
    const velha = porNumero.get(c[N])
    return velha !== undefined && velha.every((v, i) => v === c[i]) ? velha : c
  })
}

function mesmosBlocos(antes: readonly BlocoDoQuintal[], agora: readonly BlocoDoQuintal[]): readonly BlocoDoQuintal[] {
  const porId = new Map(antes.map((b) => [b.id, b]))
  return agora.map((b) => {
    const velho = porId.get(b.id)
    return velho !== undefined && velho.p === b.p ? velho : b
  })
}

/** O beco entra debaixo das ruas do mestre: na esquina, o calçamento cobre a ponta de terra dele. */
function comAsRuas(floor: FloorPiece[], { ruasNovas, ruasQueSaem }: RespostaDaCidade): FloorPiece[] {
  if (ruasNovas.length === 0 && ruasQueSaem.length === 0) return floor
  const saem = new Set(ruasQueSaem)
  const ficam = floor.filter((p) => !saem.has(p.id))
  const primeira = ficam.findIndex((p) => p.shape.kind === 'corridor' && p.material !== undefined)
  const onde = primeira < 0 ? ficam.length : primeira
  return [...ficam.slice(0, onde), ...ruasNovas, ...ficam.slice(onde)]
}

/** O mapa com a cidade e o chão da resposta. */
export function comACidade(map: MapData, resposta: RespostaDaCidade): MapData {
  if (resposta.igual) return map
  const floor = comAsRuas(map.floor, resposta)
  if (resposta.cidade === null) {
    const { cidade: _saiu, ...resto } = map
    return { ...resto, floor }
  }
  const { casas, quintal } = resposta.cidade
  return { ...map, floor, cidade: { ...resposta.cidade, casas: mesmasCasas(map.cidade?.casas ?? [], casas), quintal: mesmosBlocos(map.cidade?.quintal ?? [], quintal) } }
}

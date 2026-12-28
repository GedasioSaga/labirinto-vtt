/**
 * OS TRENS NA IMAGEM EXPORTADA (28/12/2026): que carros saem, e que pedaço de cada um. O lugar vem sempre do mapa sem corte: na linha
 * cortada pela zona oculta o trem pararia noutro ponto, e a diferença contaria que há algo ali.
 */
import type { MapData, RegionPoint } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { PARTES_DO_CARRO } from '../regras/ferrovia/composicao'
import { type CarroNaCena, tremDoMapa } from '../regras/ferrovia/naCena'
import { lugarNoMapa } from '../regras/ferrovia/quemVai'
import { contextoDeCamadas } from './camadas/consulta'
import { isHidden } from './itemTransform'
import { tetosDosJogadores } from './mapImageExport'
import { salasFechadasPara } from './nevoa/escondidoDela'
import { faseDasZonasOcultas } from './nevoa/faseDasZonasOcultas'
import { mapaDoPiso } from './pisos'
import { pointInPolygonInclusive } from './roomNesting'

export interface CarroDaImagem {
  trem: Trem
  carro: CarroNaCena
  /** O pedaço que sai inteiro (`CarroNaCena.parte`); `null` = o carro está todo no túnel, e só o mestre o vê. */
  parte: readonly [number, number] | null
}

/** Os pontos de cada corte do vagão, de um lado ao outro. */
const DE_LADO_A_LADO = [-1, -0.5, 0, 0.5, 1]

/** Onde a imagem dos jogadores mostra outra coisa no lugar: chão liso, sala que eles não conhecem ou telhado. */
function lugarQueNaoSai(andar: MapData): (p: RegionPoint) => boolean {
  const { inConcealZone } = faseDasZonasOcultas({ map: andar, revealedToPlayer: () => false })
  const aneis = [...salasFechadasPara(andar, undefined).secretRooms, ...tetosDosJogadores({ ...andar, regions: andar.regions.filter((r) => !isHidden(r)) })].map((r) => r.points)
  return (p) => inConcealZone(p) || aneis.some((anel) => pointInPolygonInclusive(p, anel))
}

/** O maior pedaço seguido de `carro.parte` em que nenhum corte toca um lugar que não sai. */
function pedacoQueSai(carro: CarroNaCena, naoSai: (p: RegionPoint) => boolean, grid: number): readonly [number, number] | null {
  if (carro.parte === null) return null
  const meia = carro.largura / 2 / grid
  let maior: readonly [number, number] | null = null
  let de: number | null = null
  for (let k = carro.parte[0]; k <= carro.parte[1]; k += 1) {
    const frente = ((k / PARTES_DO_CARRO - 0.5) * carro.comprimento) / grid
    if (DE_LADO_A_LADO.some((lado) => naoSai(lugarNoMapa(carro, { frente, lado: lado * meia }, grid)))) {
      de = null
      continue
    }
    de ??= k
    if (k > de && (maior === null || k - de > maior[1] - maior[0])) maior = [de, k]
  }
  return maior
}

/** `cena`: o mapa sem corte nenhum, com todos os andares. */
export function trensDaImagem(cena: MapData, piso: number, paraJogadores: boolean): CarroDaImagem[] {
  if (cena.trens === undefined || (paraJogadores && !contextoDeCamadas(cena).jogadorVe('terreno'))) return []
  const naoSai = paraJogadores ? lugarQueNaoSai(mapaDoPiso(cena, piso)) : null
  return cena.trens.flatMap((trem) => {
    const naCena = naoSai !== null && trem.secret === true ? null : tremDoMapa(cena, trem)
    if (naCena === null || naCena.piso !== piso) return []
    return naCena.carros.flatMap((carro): CarroDaImagem[] => {
      if (naoSai === null) return [{ trem, carro, parte: carro.parte }]
      const parte = pedacoQueSai(carro, naoSai, cena.grid)
      return parte === null ? [] : [{ trem, carro, parte }]
    })
  })
}

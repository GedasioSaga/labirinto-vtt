/**
 * O TAMANHO DE ANTES: o mapa que cresceu para a megaestrutura caber volta ao que era quando ela sai, se nada mais ficou na parte nova. É a regra das
 * bases da Marinha (`regras/marinha/tamanho.ts`), com o buraco do mestre contando também. As cenas prontas da lista dos lugares usam a mesma (`regras/cenaPronta/cenas.ts`). Puro.
 */
import type { MapData } from '../../types/map'
import type { CrescimentoDoMapa } from '../../types/mapa/marinha'
import { haAlgoAlem } from '../marinha/tamanho'

interface Construcao {
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
  readonly cresceu?: CrescimentoDoMapa
}

const iguais = (a: CrescimentoDoMapa['de'], b: CrescimentoDoMapa['de']): boolean => a[0] === b[0] && a[1] === b[1]
const buracoAlem = ({ abismos = [], grid }: MapData, [largura, altura]: CrescimentoDoMapa['de']): boolean => abismos.some(({ pontos }) => pontos.some((p) => p.x > largura * grid || p.y > altura * grid))

/** Quem fica guarda o tamanho de antes da que saiu: tirada a última, o mapa volta até o começo. `null` = nenhuma delas mora na parte nova. */
function comAHeranca<T extends Construcao>(ficam: readonly T[] | undefined, saiu: CrescimentoDoMapa, grade: number): T[] | null {
  const herda = ficam?.find((b) => b.cresceu !== undefined && iguais(b.cresceu.de, saiu.para)) ?? ficam?.find((b) => b.cresceu === undefined && (b.x + b.largura > saiu.de[0] * grade || b.y + b.altura > saiu.de[1] * grade))
  return herda === undefined || ficam === undefined ? null : ficam.map((b) => (b === herda ? { ...b, cresceu: { de: saiu.de, para: b.cresceu?.para ?? saiu.para } } : b))
}

/** O mapa já sem a megaestrutura, do tamanho que tinha antes dela. Se o mestre o mudou depois, o tamanho é dele. */
export function comOTamanhoDeAntes(map: MapData, { cresceu }: Pick<Construcao, 'cresceu'>): MapData {
  if (cresceu === undefined) return map
  if (iguais([map.width, map.height], cresceu.para) && !haAlgoAlem(map, cresceu.de) && !buracoAlem(map, cresceu.de)) return { ...map, width: cresceu.de[0], height: cresceu.de[1] }
  const megaestruturas = comAHeranca(map.megaestruturas, cresceu, map.grid)
  if (megaestruturas !== null) return { ...map, megaestruturas }
  const basesDaMarinha = comAHeranca(map.basesDaMarinha, cresceu, map.grid)
  return basesDaMarinha === null ? map : { ...map, basesDaMarinha }
}

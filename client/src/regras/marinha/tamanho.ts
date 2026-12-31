/**
 * O TAMANHO DE ANTES (31/12/2026): o mapa que cresceu para a base caber volta ao que era quando ela sai, se nada mais ficou na parte nova. O que só
 * encosta na borda antiga não segura. Se o mestre mudou o tamanho depois, o tamanho é dele, e ninguém mexe. Puro.
 */
import { pecasDeFora } from '../../lib/foraDoMapa/fora'
import { mapaAteABorda } from '../../lib/nevoa/mapaAteABorda'
import type { MapData } from '../../types/map'
import type { BaseNoMapa, CrescimentoDoMapa } from '../../types/mapa/marinha'
import { caixasDoMestre } from '../cidade/pronta/coisasDoMestre'

/** Quanto uma peça pode passar da borda antiga e ainda contar como de dentro, em quadrados. */
const SO_ENCOSTA = 1

const iguais = (a: CrescimentoDoMapa['de'], b: CrescimentoDoMapa['de']): boolean => a[0] === b[0] && a[1] === b[1]

/** Alguma coisa mora além de `largura` por `altura`, em quadrados? */
export function haAlgoAlem(map: MapData, [largura, altura]: CrescimentoDoMapa['de']): boolean {
  const tamanho = { width: largura, height: altura }
  if (pecasDeFora(map, tamanho).fora.length > 0) return true
  if (caixasDoMestre(map, map.grid).some(([, , x1, y1]) => x1 > largura + SO_ENCOSTA || y1 > altura + SO_ENCOSTA)) return true
  const alem = (x: number, y: number): boolean => x > largura * map.grid || y > altura * map.grid
  if ([...(map.neblinaPintada ?? []), ...(map.ambientePintado ?? [])].some(({ pontos }) => pontos.some((p) => alem(p.x, p.y)))) return true
  if ((map.gente ?? []).some(({ mancha }) => mancha !== undefined && alem((mancha.coluna + mancha.colunas) * mancha.casa, (mancha.linha + mancha.linhas) * mancha.casa))) return true
  if ((map.plataformas ?? []).some((p) => alem(p.x + p.largura, p.y + p.altura))) return true
  // A cidade, a marca e o bilhete: o corte da borda já sabe onde cada um mora, e devolve a mesma lista quando nada saiu.
  const menor = mapaAteABorda({ ...map, ...tamanho })
  return menor.cidade !== map.cidade || menor.markers !== map.markers || menor.marcas !== map.marcas || menor.cavernas !== map.cavernas
}

/** Quem fica passa a guardar o tamanho de antes da que saiu: tirada a última, o mapa volta até o começo. */
function comAHeranca(bases: readonly BaseNoMapa[], saiu: CrescimentoDoMapa, grade: number): BaseNoMapa[] {
  const depois = bases.find((b) => b.cresceu !== undefined && iguais(b.cresceu.de, saiu.para))
  const naParteNova = depois ?? bases.find((b) => b.cresceu === undefined && (b.x + b.largura > saiu.de[0] * grade || b.y + b.altura > saiu.de[1] * grade))
  return bases.map((b) => (b === naParteNova ? { ...b, cresceu: { de: saiu.de, para: b.cresceu?.para ?? saiu.para } } : b))
}

/** O mapa já sem a base `saiu`, do tamanho que tinha antes dela. */
export function comOTamanhoDeAntes(map: MapData, { cresceu }: BaseNoMapa): MapData {
  if (cresceu === undefined) return map
  if (iguais([map.width, map.height], cresceu.para) && !haAlgoAlem(map, cresceu.de)) return { ...map, width: cresceu.de[0], height: cresceu.de[1] }
  return map.basesDaMarinha === undefined ? map : { ...map, basesDaMarinha: comAHeranca(map.basesDaMarinha, cresceu, map.grid) }
}

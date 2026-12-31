/**
 * A ORDEM DO CHÃO DOS LUGARES (31/12/2026). O mapa junta as peças do mesmo material numa forma só e a põe na altura da mais nova
 * (`lib/terrenoDoChao.ts`): posto no fim da lista, o gramado do segundo lugar subia por cima dos pisos do primeiro. Aqui todos os lugares seguem
 * uma ordem só, do de baixo para o de cima, e o piso novo entra na lista no posto dele. A ordem também vale para o pedaço que a jogadora conhece:
 * com menos peças, quem está por cima é o mesmo. Pura.
 */
import { pieceBounds } from '../../lib/floorSdf'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { temMaterial } from '../../lib/terrenoDoChao'
import type { FloorPiece, MapData } from '../../types/map'

/** Material que uma planta põe por cima de outro vem depois dele. O que não está aqui (os pisos de sala) fica acima de todos. */
const DE_BAIXO_PARA_CIMA = [
  'grama-calma', 'grama-escura', 'rocha-de-caverna', 'terra-batida', 'cascalho', 'lajeado-poligonal', 'arenito-em-lajes', 'paralelepipedo', 'calcada-em-leque',
  'calcada-portuguesa', 'terra', 'areia', 'grama-seca', 'neve', 'grama',
] as const // as const: a lista é a ordem
const POSTOS: ReadonlyMap<string, number> = new Map(DE_BAIXO_PARA_CIMA.map((material, i) => [material, i]))
const postoDe = ({ material }: FloorPiece): number => POSTOS.get(material ?? '') ?? DE_BAIXO_PARA_CIMA.length

/** A peça entra na conta da altura dos materiais: a escondida, a lisa, a que fica embaixo de tudo e a rua da cidade são de outra faixa. */
const contaNaAltura = (p: FloorPiece): boolean => p.op === 'add' && p.hidden !== true && p.noFundo !== true && p.rua !== true && temMaterial(p)

type Caixa = ReturnType<typeof pieceBounds>
const seTocam = (a: Caixa, b: Caixa): boolean => a.minX < b.maxX && b.minX < a.maxX && a.minY < b.maxY && b.minY < a.maxY

/** O chão do mapa com o de um lugar novo, cada peça no posto dela. Nenhuma que já estava muda de ordem. */
export function comOChaoDoLugar({ floor, lugares }: Pick<MapData, 'floor' | 'lugares'>, novas: readonly FloorPiece[], terreno: Caixa): FloorPiece[] {
  if (novas.length === 0) return [...floor]
  const piso = pisoDe(novas[0])
  const dosLugares = new Set((lugares ?? []).flatMap(({ pecas }) => pecas.filter((p) => p.tipo === 'chao').map((p) => p.id)))
  const caixas = floor.map(pieceBounds)
  // O que já forra este terreno fica embaixo do lugar. O caminho não conta: o lugar nasce desviado dele, e a caixa de um torto pega o bairro.
  const forra = (p: FloorPiece, i: number): boolean => (p.op === 'add' ? contaNaAltura(p) : true) && p.shape.kind !== 'corridor' && pisoDe(p) === piso && seTocam(caixas[i], terreno)
  const comeco = floor.reduce((onde, p, i) => (forra(p, i) ? i + 1 : onde), 0)

  /** A primeira peça que o mestre pôs por cima de um pedaço deste material: o piso novo fica embaixo dela, e o que é dele não some. */
  const porCimaDo = new Map<string, number>()
  const primeiraPorCima = (material: string): number => {
    const pronta = porCimaDo.get(material)
    if (pronta !== undefined) return pronta
    const deste: Caixa[] = []
    const i = floor.findIndex((p, k) => {
      if (!contaNaAltura(p)) return false
      if (p.material !== material) return k >= comeco && deste.some((caixa) => seTocam(caixa, caixas[k]))
      deste.push(caixas[k])
      return false
    })
    const onde = i < 0 ? floor.length : i
    porCimaDo.set(material, onde)
    return onde
  }

  // Do de cima para o de baixo: cada um entra embaixo do que já entrou.
  const saida = [...floor]
  let ate = floor.length
  for (const nova of [...novas].sort((a, b) => postoDe(a) - postoDe(b)).reverse()) {
    const maisAlta = floor.findIndex((p, k) => k >= comeco && k < ate && dosLugares.has(p.id) && postoDe(p) > postoDe(nova))
    ate = Math.max(comeco, Math.min(ate, maisAlta < 0 ? ate : maisAlta, primeiraPorCima(nova.material ?? '')))
    saida.splice(ate, 0, nova)
  }
  return saida
}

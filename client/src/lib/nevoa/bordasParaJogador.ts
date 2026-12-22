/**
 * AS BORDAS VIVAS DO JOGADOR (22/12/2026, itens 6 a 9): do mapa do mestre vai só o que a tela dele pinta sozinha, o encontro
 * dos chãos e a margem da água. Nunca a semente, a beira nem o pé da parede: com eles o jogador preveria onde falta uma
 * peça, e a falta aponta o segredo. As peças vão prontas (`bordasVistas`), da conta da mesa. Pura.
 */
import { gravarBloco, lerBloco, pecasDasBordas, type PecaDaBorda } from '../../regras/bordas/pecas'
import { limparParaAMesa, type SegredosDaMesa } from '../../regras/bordas/mesa'
import type { MapData, PinceladaDeTextura, RegionPoint } from '../../types/map'
import type { BlocoDeBordas, BordasDoMapa, EncontroDeChaos } from '../../types/mapa/bordas'
import { texturasUsadas } from '../texturas'

/**
 * `texturas` = as pinceladas DO RECORTE. O ajuste por textura (`encontro.texturas`) só vai para os chãos que elas pintam: a
 * lista inteira diria que chão o mestre pôs numa sala secreta. Sem nenhum, o campo não vai.
 */
export function bordasParaJogador(bordas: BordasDoMapa | undefined, texturas: readonly PinceladaDeTextura[] | undefined): BordasDoMapa | undefined {
  if (bordas === undefined) return undefined
  const { encontro, margem } = bordas
  if (encontro === undefined && margem === undefined) return undefined
  return { ...(encontro === undefined ? {} : { encontro: soComOsChaosDele(encontro, texturas) }), ...(margem === undefined ? {} : { margem }) }
}

function soComOsChaosDele(encontro: EncontroDeChaos, texturas: readonly PinceladaDeTextura[] | undefined): EncontroDeChaos {
  const { texturas: ajustes, ...resto } = encontro
  if (ajustes === undefined) return encontro
  const usadas = texturasUsadas(texturas)
  const dele = Object.entries(ajustes).filter(([id]) => usadas.has(id))
  return dele.length === 0 ? resto : { ...resto, texturas: Object.fromEntries(dele) }
}

export interface OlhosDasBordas extends SegredosDaMesa {
  /** O ponto é conhecido e não é escondido? */
  conhece: (p: RegionPoint) => boolean
}

/** O bloco aberto, uma vez por bloco: o recorte roda a cada passo de cada jogadora. */
const abertos = new WeakMap<BlocoDeBordas, readonly PecaDaBorda[]>()

function pecasDoBloco(bloco: BlocoDeBordas, grid: number): readonly PecaDaBorda[] {
  const antes = abertos.get(bloco)
  if (antes !== undefined) return antes
  const pecas = lerBloco(bloco, grid)
  abertos.set(bloco, pecas)
  return pecas
}

/**
 * As peças que ele conhece, contadas no mapa SEM o segredo (`limparParaAMesa`): o mesmo mapa com e sem um rio secreto dá a
 * mesma lista. O bloco conhecido por inteiro volta o mesmo, e a rede só manda o que mudou.
 */
export function bordasVistasDoJogador(map: MapData, olhos: OlhosDasBordas): BlocoDeBordas[] | undefined {
  if (map.bordas === undefined) return undefined
  const vistas = pecasDasBordas(limparParaAMesa(map, olhos)).flatMap((bloco) => {
    const pecas = pecasDoBloco(bloco, map.grid)
    const dele = pecas.filter((p) => olhos.conhece(p))
    if (dele.length === pecas.length) return [bloco]
    if (dele.length === 0) return []
    const [coluna, linha] = bloco.id.split(',').map(Number)
    return [gravarBloco(coluna, linha, dele, map.grid)]
  })
  return vistas.length === 0 ? undefined : vistas
}

/**
 * AS BORDAS VIVAS DO JOGADOR (22/12/2026, itens 6 a 9): do mapa do mestre vai só o que a tela dele pinta sozinha, o encontro
 * dos chãos e a margem da água. Nunca a semente, a beira nem o pé da parede: com eles o jogador preveria onde falta uma
 * peça, e a falta aponta o segredo. As peças vão prontas (`bordasVistas`), da conta da mesa. Pura.
 */
import { emLinha } from '../../regras/bordas/formas'
import { beirasDoBloco, gravarBloco, lerBloco, pecasDosBlocos, type PecaDaBorda } from '../../regras/bordas/pecas'
import { limparParaAMesa, type SegredosDaMesa } from '../../regras/bordas/mesa'
import { foiTirado } from '../../regras/bordas/semMato'
import { ehCaminhoPintado } from '../../regras/bordas/tabelas'
import type { MapData, PinceladaDeTextura, RegionPoint } from '../../types/map'
import type { BlocoDeBordas, BordasDoMapa, EncontroDeChaos } from '../../types/mapa/bordas'
import { distanciaAoTraco } from '../agua/forma'
import { formaDoBalde } from '../baldeDeTextura'
import { talvezConhecido, type Conhecido } from '../conhecidoPorCaixa'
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
  conhece: Conhecido
  /** O desenho vai neste recorte? E a sala? */
  vaiODesenho: (id: string) => boolean
  vaiASala: (id: string) => boolean
  /** A beira é de uma água que ela ainda não viu ali? (`aguaLembrada.ts`) */
  aguaPorVer?: (beira: RegionPoint) => boolean
}

/** A onda e o arredondamento do lugar da peça cabem aqui, em casas. */
const EM_CIMA_DA_BEIRA = 0.1

/**
 * A beira é de uma trilha que não vai no recorte? O Caminho, o desenho e a sala são julgados pelos pontos deles: com os que
 * ela enxerga dentro de uma sala secreta, ou longe um do outro, a forma não vai (e o balde que a enche também não), e o mato
 * em volta mostraria por onde ela passa.
 */
function deTrilhaQueNaoVai({ regions, drawings, texturas, grid }: MapData, { vaiODesenho, vaiASala }: OlhosDasBordas): (beira: RegionPoint) => boolean {
  const caminhos = drawings.flatMap((d) => (d.kind === 'path' && !vaiODesenho(d.id) ? [{ xy: emLinha(d.points), meia: d.width / 2 }] : []))
  const baldes = (texturas ?? []).flatMap((t) => {
    if (t.tipo !== 'balde' || t.alvo.tipo === 'area' || !ehCaminhoPintado(t.textura)) return []
    const { tipo, id } = t.alvo
    if (tipo === 'desenho' ? vaiODesenho(id) : vaiASala(id)) return []
    const forma = formaDoBalde(t.alvo, regions.filter((r) => r.id === id), drawings.filter((d) => d.id === id))
    return forma === null ? [] : [{ xy: emLinha([...forma.contorno, forma.contorno[0]]), meia: 0 }]
  })
  const faltam = [...caminhos, ...baldes]
  return ({ x, y }) => faltam.some(({ xy, meia }) => distanciaAoTraco(xy, x, y) <= meia + EM_CIMA_DA_BEIRA * grid)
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
 * mesma lista. A peça só vai com a beira que a chamou: sozinho, o mato conta da trilha ou da água que ela ainda não viu. O
 * bloco conhecido por inteiro volta o mesmo, e a rede só manda o que mudou. O mato tirado à mão é o que ela lembra (`terrenoLembrado.ts`), menos o da
 * sala secreta fechada, que para ela é chão.
 */
export function bordasVistasDoJogador(map: MapData, olhos: OlhosDasBordas): BlocoDeBordas[] | undefined {
  if (map.bordas === undefined) return undefined
  const limpo = limparParaAMesa(map, olhos)
  const naoVai = deTrilhaQueNaoVai(limpo, olhos)
  const tirado = foiTirado(map.semMato, map.grid)
  const vistas = pecasDosBlocos(limpo, (caixa) => talvezConhecido(olhos.conhece, caixa)).flatMap((bloco) => {
    const pecas = pecasDoBloco(bloco, map.grid)
    const beiras = beirasDoBloco(bloco)
    const dele = pecas.filter((p, i) => {
      const beira = beiras.at(i)
      return beira !== undefined && olhos.conhece(p) && olhos.conhece(beira) && !naoVai(beira) && olhos.aguaPorVer?.(beira) !== true && (!tirado(p) || (p.x < 0 && olhos.moraEmSalaSecreta([p])))
    })
    if (dele.length === pecas.length) return [bloco]
    if (dele.length === 0) return []
    const [coluna, linha] = bloco.id.split(',').map(Number)
    return [gravarBloco(coluna, linha, dele, map.grid)]
  })
  return vistas.length === 0 ? undefined : vistas
}

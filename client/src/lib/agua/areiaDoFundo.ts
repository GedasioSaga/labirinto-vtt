/**
 * AREIA NO MAR DO FUNDO (28/12/2026): o Mar e o Mar de tempestade do fundo da cena não são peças de água, mas o mestre
 * pinta areia neles com o mesmo pincel (`LadoDeFora.areia`, sempre no térreo). Aqui essa areia vira uma ÁGUA DE MENTIRA
 * (`Agua.doFundo`): um mar um pouco maior que a areia, para o desenho (só a areia e o raso em volta), o recorte da
 * jogadora e a regra de onde é terra serem os mesmos do mar desenhado. Nunca entra em `MapData.aguas` nem no arquivo.
 * No mapa da jogadora ela já chega pronta e cortada (`MapData.areiaDoFundo`).
 */
import { FICHA_DO_FUNDO } from '../../regras/fundoDaCena'
import type { Agua, FloorPiece, MapData, RegionPoint } from '../../types/map'
import type { LadoDeFora } from '../../types/mapa/vista'
import { caixaDosAneis } from './aneis'
import { naAreiaPintada } from './bancos'
import { chavesDasCelulas } from './celulasDoRecorte'
import { pecasDaAreiaDoFundo } from './comoChao'
import { aguaPorCasa } from './porCasa'

export type MapaComFundo = Pick<MapData, 'grid'> & Partial<Pick<MapData, 'ladoDeFora' | 'areiaDoFundo'>>

/** O fundo é um mar em que dá para pintar areia? */
export const fundoComAreia = (fora: LadoDeFora | undefined): fora is LadoDeFora & { paisagem: 'marAberto' | 'marDeTempestade' } =>
  fora !== undefined && fora.desligado !== true && (fora.paisagem === 'marAberto' || fora.paisagem === 'marDeTempestade')

/** O mar de mentira passa da areia por isto, em casas: mais que o raso que se desenha em volta dela. */
const SOBRA_EM_CASAS = 4

const porFundo = new WeakMap<LadoDeFora, { grid: number; agua: Agua | null }>()

/** O mar de mentira com esta areia, ou `null` sem areia nenhuma. */
export function marDaAreia(fora: LadoDeFora, areia: number[][] | undefined, grid: number): Agua | null {
  const caixa = caixaDosAneis(areia ?? [])
  if (areia === undefined || caixa === null || !fundoComAreia(fora)) return null
  const sobra = SOBRA_EM_CASAS * grid
  const [x0, y0, x1, y1] = [caixa.x0 - sobra, caixa.y0 - sobra, caixa.x1 + sobra, caixa.y1 + sobra]
  return {
    id: 'areia-do-fundo',
    tipo: 'mar',
    cor: fora.cor ?? FICHA_DO_FUNDO[fora.paisagem].cor,
    reto: true,
    pontos: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }],
    bancos: areia,
    doFundo: true,
  }
}

/** O mar do fundo ainda sem areia, com o pincel na mão: um grão fora do mapa deixa a água pronta para a prévia do primeiro traço. */
export const marDeEspera = (fora: LadoDeFora, grid: number): Agua | null => marDaAreia(fora, [[-8 * grid, -8 * grid, -7.5 * grid, -8 * grid, -8 * grid, -7.5 * grid]], grid)

/** A areia do fundo desta cena como água de mentira: a do mestre, ou o pedaço que a jogadora recebeu. A mesma areia devolve o mesmo objeto. */
export function aguaDoFundo(map: MapaComFundo): Agua | null {
  if (map.areiaDoFundo !== undefined) return map.areiaDoFundo
  const fora = map.ladoDeFora
  if (!fundoComAreia(fora) || fora.areia === undefined) return null
  const ja = porFundo.get(fora)
  if (ja !== undefined && ja.grid === map.grid) return ja.agua
  const agua = marDaAreia(fora, fora.areia, map.grid)
  porFundo.set(fora, { grid: map.grid, agua })
  return agua
}

/** A areia do fundo do mapa do mestre na forma que o recorte lê (`aguasParaJogador`). */
export function areiaDoFundoNaLista(map: MapaComFundo): Agua[] | undefined {
  const agua = aguaDoFundo(map)
  return agua === null ? undefined : [agua]
}

/** O ponto está na areia do fundo? `null` = a cena não tem areia no fundo. Na tela da jogadora, a que ela conhece. */
export function naAreiaDoFundo(map: MapaComFundo): ((p: RegionPoint) => boolean) | null {
  const agua = aguaDoFundo(map)
  if (agua === null) return null
  const { recorte } = agua
  if (recorte === undefined) return (p) => naAreiaPintada(agua.bancos, map.grid, p.x, p.y)
  const celulas = chavesDasCelulas(recorte.areia ?? {})
  const agua0 = aguaPorCasa(agua, map.grid)
  return (p) => celulas.has(`${Math.floor(p.x / recorte.celula)},${Math.floor(p.y / recorte.celula)}`) && agua0.medida(p.x, p.y) === null
}

const comFundo = new WeakMap<readonly FloorPiece[], { agua: Agua; grid: number; pecas: FloorPiece[] }>()

/**
 * As peças que limitam com a areia do fundo. Só quando a cena já tem o que limite: sem Chão nem água, o mar do fundo é livre,
 * e a ilha pintada não pode virar o único lugar onde se anda.
 */
export function comAreiaDoFundoComoChao(pecas: FloorPiece[], map: Partial<MapaComFundo>): FloorPiece[] {
  const { grid, ladoDeFora, areiaDoFundo } = map
  if (pecas.length === 0 || grid === undefined || grid <= 0) return pecas
  const agua = aguaDoFundo({ grid, ladoDeFora, areiaDoFundo })
  if (agua === null || agua.recorte !== undefined) return pecas
  const ja = comFundo.get(pecas)
  if (ja !== undefined && ja.agua === agua && ja.grid === grid) return ja.pecas
  const juntas = [...pecasDaAreiaDoFundo(agua, grid), ...pecas]
  comFundo.set(pecas, { agua, grid, pecas: juntas })
  return juntas
}

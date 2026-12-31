/**
 * EDITAR A FORMA DO TELHADO (`RoomMeta.telhado`). Puro, com o contrato das outras fábricas da sala: região comum, id que não
 * existe ou nada diferente devolvem o MESMO mapa, e a store não abre passo vazio no desfazer. O valor de fábrica nunca é
 * gravado: voltar ao de sempre tira o campo, e o arquivo de quem não mexe sai igual.
 */
import { materialDaForma } from '../../regras/telhado/catalogo'
import type { MapData, RoomMeta } from '../../types/map'
import { LIMITES_DO_TELHADO, type TelhadoDaSala } from '../../types/mapa/telhados'
import { MODELO_PADRAO_DO_TETO, corDaPaleta, corPadraoDoModelo, corDoTetoValida, type ModeloDoTeto } from './paletas'

/** O que muda: `null` tira a opção (volta ao de fábrica); ausente deixa como está. */
export type MudancaDoTelhado = { readonly [K in keyof TelhadoDaSala]?: TelhadoDaSala[K] | null }

/** Um telhado inteiro num passo só: a forma, o material, a cor e a chaminé. */
export interface TelhadoPronto {
  readonly telhado: TelhadoDaSala
  readonly modelo: ModeloDoTeto
  /** `null` = a cor de fábrica do modelo. */
  readonly cor: string | null
  readonly chamine: boolean
}

/** O telhado sem o que é igual ao de fábrica; `undefined` = nada sobrou. */
function semOQueEDeFabrica(telhado: TelhadoDaSala): TelhadoDaSala | undefined {
  const limpo: TelhadoDaSala = { ...telhado }
  if (limpo.forma === 'quatroAguas') delete limpo.forma
  if (limpo.inclinacao === LIMITES_DO_TELHADO.inclinacao.fabrica) delete limpo.inclinacao
  if (limpo.beiral === LIMITES_DO_TELHADO.beiral.fabrica) delete limpo.beiral
  if (limpo.semNoTerraco?.length === 0) delete limpo.semNoTerraco
  return Object.keys(limpo).length === 0 ? undefined : limpo
}

function comTelhado(map: MapData, id: string, mudar: (room: RoomMeta) => RoomMeta): MapData {
  const antes = map.regions.find((r) => r.id === id)?.room
  if (antes === undefined) return map
  const depois = mudar(antes)
  // As mesmas chaves, na ordem em que cada uma foi gravada: comparar o texto basta e não perde nenhuma opção nova.
  const texto = (room: RoomMeta) => JSON.stringify(Object.entries(room).sort(([a], [b]) => (a < b ? -1 : 1)))
  if (texto(antes) === texto(depois)) return map
  return { ...map, regions: map.regions.map((r) => (r.id === id ? { ...r, room: depois } : r)) }
}

function vestida(room: RoomMeta, telhado: TelhadoDaSala | undefined, modelo: ModeloDoTeto, cor: string | undefined, chamine: boolean): RoomMeta {
  const { telhado: _t, modeloDoTeto: _m, corDoTeto: _c, chamine: _ch, ...resto } = room
  return {
    ...resto,
    ...(modelo === MODELO_PADRAO_DO_TETO ? {} : { modeloDoTeto: modelo }),
    ...(cor === undefined || cor === corPadraoDoModelo(modelo) ? {} : { corDoTeto: cor }),
    ...(chamine ? { chamine: true as const } : {}),
    ...(telhado === undefined ? {} : { telhado }),
  }
}

/** A cor ao trocar de material: a da paleta de antes vira a de fábrica do novo; cor livre continua. */
function corNoMaterialNovo(room: RoomMeta, de: ModeloDoTeto, para: ModeloDoTeto): string | undefined {
  const cor = room.corDoTeto
  if (cor === undefined || de === para) return cor
  return corDaPaleta(de, cor) === null ? cor : undefined
}

/**
 * Muda opções do telhado. A forma que não aceita o material de agora leva o primeiro que ela aceita, no mesmo passo. A
 * cúpula é um material que já é a própria forma: escolher uma forma sai dela.
 */
export function mudarTelhado(map: MapData, id: string, mudanca: MudancaDoTelhado): MapData {
  return comTelhado(map, id, (room) => {
    const telhado: Record<string, unknown> = { ...room.telhado }
    for (const [campo, valor] of Object.entries(mudanca)) {
      if (valor === null) delete telhado[campo]
      else if (valor !== undefined) telhado[campo] = valor
    }
    const limpo = semOQueEDeFabrica(telhado as TelhadoDaSala)
    const de = room.modeloDoTeto ?? MODELO_PADRAO_DO_TETO
    const para = mudanca.forma === undefined ? de : materialDaForma(mudanca.forma ?? 'quatroAguas', de)
    return vestida(room, limpo, para, corNoMaterialNovo(room, de, para), room.chamine === true)
  })
}

/** A sala que desligou a chaminé, sem o que era só dela: a fumaça e quantas são. Não sobrou nada no telhado: o campo sai. */
export function semAsOpcoesDaChamine(room: RoomMeta): RoomMeta {
  const { telhado, ...resto } = room
  if (telhado === undefined) return room
  const { fumaca: _fumaca, quantasChamines: _quantas, ...fica } = telhado
  return Object.keys(fica).length === 0 ? resto : { ...resto, telhado: fica }
}

/** Põe um telhado inteiro (os botões prontos e o Sortear), num passo só. */
export function vestirTelhado(map: MapData, id: string, pronto: TelhadoPronto): MapData {
  const cor = pronto.cor !== null && corDoTetoValida(pronto.cor) ? pronto.cor.toLowerCase() : undefined
  return comTelhado(map, id, (room) => vestida(room, semOQueEDeFabrica(pronto.telhado), pronto.modelo, cor, pronto.chamine))
}

/** Volta às quatro águas de telha barro, sem chaminé e sem enfeite. */
export function telhadoDeFabrica(map: MapData, id: string): MapData {
  return comTelhado(map, id, (room) => vestida(room, undefined, MODELO_PADRAO_DO_TETO, undefined, false))
}

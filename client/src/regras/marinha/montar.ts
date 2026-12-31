/**
 * PÔR, REFAZER E MUDAR UMA BASE DA MARINHA. A planta chega pronta (`planta.ts`, feita fora da tela). Nada do que é do mestre sai, muda ou fica
 * embaixo; o que não coube vira recado. Puro.
 */
import type { MapData } from '../../types/map'
import type { BaseNoMapa, EscolhasDaBase } from '../../types/mapa/marinha'
import type { Ponto } from '../cidade/contas'
import { nomeDaBase } from './escolhas'
import { ladosVirados, levantarABase } from './levantar'
import { ondeCaiABase } from './ondeCabe'
import type { PlantaDaBase } from './obra'
import { semABase } from './tirar'

export interface BasePosta {
  readonly map: MapData
  readonly base: BaseNoMapa
  readonly avisos: readonly string[]
}

export const SEM_ESPACO_PARA_A_BASE = 'Não há espaço para esta base neste mapa, e ele já está do maior tamanho.'
const O_MAPA_CRESCEU = 'O mapa cresceu para a base caber.'

/** O fundo do lado de fora: o mar continua até onde a vista alcança. */
const MAR_ABERTO = { paisagem: 'marAberto', altura: 'rente', vida: 50 } as const // as const: valores das listas do fundo

/** O que não coube, em uma frase. */
function oQueFaltou({ faltou }: PlantaDaBase): string[] {
  if (faltou.length === 0) return []
  const conta = new Map<string, number>()
  for (const f of faltou) conta.set(f, (conta.get(f) ?? 0) + 1)
  return [`Não coube tudo: ficou de fora ${[...conta].map(([nome, n]) => (n === 1 ? nome : `${nome} (${n})`)).join(', ')}.`]
}

export function comABase(map: MapData, piso: number, escolhas: EscolhasDaBase, planta: PlantaDaBase, alvo: { readonly x: number; readonly y: number }, novoId: () => string, nome = ''): BasePosta | null {
  const queda = ondeCaiABase(map, piso, ladosVirados(planta, escolhas.entrada), [alvo.x / map.grid, alvo.y / map.grid])
  if (queda === null) return null
  const mar = planta.terra === null ? null : queda.vazio && piso === 0 ? 'ateABorda' : 'anel'
  const chao = mar === 'ateABorda' && map.ladoDeFora === undefined ? { ...map, ladoDeFora: { ...MAR_ABERTO } } : map
  const { map: feito, base } = levantarABase(chao, { piso, escolhas, planta, origem: queda.em, mar, dados: { id: novoId(), nome: nome.trim() === '' ? nomeDaBase(escolhas) : nome.trim() } }, novoId)
  return { map: feito, base, avisos: [...(queda.cresceu ? [O_MAPA_CRESCEU] : []), ...oQueFaltou(planta)] }
}

/** A mesma base com outras escolhas, a partir do mesmo canto. O que o mestre pôs por cima fica. */
export function comABaseRefeita(map: MapData, base: BaseNoMapa, escolhas: EscolhasDaBase, planta: PlantaDaBase, novoId: () => string, nome = base.nome): BasePosta {
  const piso = base.piso ?? 0
  const ateABorda = (map.aguas ?? []).some((a) => a.reto === true && base.pecas.some((p) => p.id === a.id))
  const origem: Ponto = [Math.round(base.x / map.grid), Math.round(base.y / map.grid)]
  const { map: feito, base: nova } = levantarABase(semABase(map, base), { piso, escolhas, planta, origem, mar: planta.terra === null ? null : ateABorda ? 'ateABorda' : 'anel', dados: { id: base.id, nome: nome.trim() === '' ? nomeDaBase(escolhas) : nome.trim() } }, novoId)
  return { map: feito, base: nova, avisos: oQueFaltou(planta) }
}

/** O nome novo, na lista e na placa do pórtico. */
export function comONome(map: MapData, id: string, nome: string): MapData {
  const placa = map.basesDaMarinha?.find((b) => b.id === id)?.placa
  return {
    ...map,
    basesDaMarinha: (map.basesDaMarinha ?? []).map((b) => (b.id === id ? { ...b, nome } : b)),
    props: placa === undefined ? map.props : map.props.map((p) => (p.id === placa ? { ...p, luminoso: { ...p.luminoso, texto: nome } } : p)),
  }
}

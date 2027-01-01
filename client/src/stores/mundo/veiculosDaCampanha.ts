/** OS VEÍCULOS DA CAMPANHA que servem para viajar pelo mundo: as fichas-veículo de todas as cenas, com quem está a bordo de cada uma. Só lê. */
import { passengersOf } from '../../lib/vehicle'
import { fichasDentro } from '../../lib/veiculo/mapaDeDentro'
import { estaCaido } from '../../regras/veiculo/caido'
import { type VeiculoNaViagem, escondidoDosJogadores, modoDoVeiculo, veiculoNoMapa } from '../../regras/mundo/veiculoNaViagem'
import type { MapData, Token } from '../../types/map'
import type { ModoDeViagem, MundoDaCena, VeiculoNaTela } from '../../types/mapa/mundo'
import { useAdventureStore } from '../adventureStore'
import { type EstadoLido, cenasDe } from '../aventura/fatiaDoMapaDeDentro'
import { useMapStore } from '../mapStore'

export interface VeiculoDaCampanha extends VeiculoNaViagem {
  /** O nome da cena em que a ficha está. */
  cena: string
  modo: ModoDeViagem
  aBordo: readonly Token[]
  /** Destruído: não leva ninguém. */
  caido: boolean
  token: Token
}

export function veiculosDaCampanha(aventura: EstadoLido, map: MapData): VeiculoDaCampanha[] {
  const cenas = cenasDe(aventura, map)
  return cenas.flatMap(({ sceneId, map: m }) => m.tokens.filter((t) => t.veiculo !== undefined).map((token): VeiculoDaCampanha => ({
    ficha: token.id, nome: token.name.trim() || 'Veículo sem nome', ...(token.corpo?.objeto.mobilia && { peca: token.corpo.objeto.mobilia }), cena: aventura.adventure?.scenes.find((c) => c.id === sceneId)?.name ?? m.name,
    modo: modoDoVeiculo(token), aBordo: [...passengersOf(m, token.id), ...fichasDentro(cenas, sceneId, token).map((f) => f.token)], caido: estaCaido(token), token,
  })))
}
export const veiculosDeAgora = (): VeiculoDaCampanha[] => veiculosDaCampanha(useAdventureStore.getState(), useMapStore.getState().map)
/** O veículo como os jogadores o veem, no "Ver como a jogadora": sem quem está a bordo, e sem nada se a ficha está oculta. */
export function veiculoParaEles(cena: Pick<MundoDaCena, 'transporte' | 'semVeiculo'>): { veiculo?: VeiculoNaTela } {
  const veiculo = veiculoNoMapa(cena), { transporte: t } = cena
  return veiculo && t && !escondidoDosJogadores(t, veiculosDeAgora().find((v) => v.ficha === t.ficha)?.token) ? { veiculo } : {}
}

/**
 * A ATMOSFERA NA SESSÃO (31/12/2026): qual vale em cada cena agora, para o recorte, a TV, a visão e o passo. Resolvida aqui dentro, e não no mundo
 * que a ponte entrega: o mapa do mestre e o arquivo dele nunca ganham o campo que é da tela.
 */
import { periodoDaCena } from '../../lib/periodo'
import { atmosferaNaTela, atmosferaQueVale, comAtmosferaNaTela } from '../../regras/atmosfera/vale'
import type { MapData, Periodo } from '../../types/map'
import type { AtmosferaNaTela, JogoDaAtmosfera } from '../../types/mapa/atmosfera'
import type { HostSessionOptions } from './opcoesDaSessao'

type DaAtmosfera = Pick<HostSessionOptions, 'getPeriodo' | 'getAtmosferaDoGrupo'>

const horaDaqui = (options: DaAtmosfera, map: MapData): Periodo => periodoDaCena(map, options.getPeriodo?.() ?? null)

export const atmosferaDaCena = (options: DaAtmosfera, map: MapData): AtmosferaNaTela | null => atmosferaNaTela(map, options.getAtmosferaDoGrupo?.(), horaDaqui(options, map))

/** O mapa como o desenho e o passo o leem. Sem atmosfera, o próprio mapa. */
export const comAAtmosfera = (options: DaAtmosfera, map: MapData): MapData => comAtmosferaNaTela(map, atmosferaDaCena(options, map))

/** O que ela muda no jogo desta cena; `undefined` = nada. */
export const jogoDaAtmosfera = (options: DaAtmosfera, map: MapData): JogoDaAtmosfera | undefined => atmosferaQueVale(map, options.getAtmosferaDoGrupo?.(), horaDaqui(options, map))?.escolha.jogo

/** Entra na chave da tela dela: a do grupo muda sem o mapa mudar, e a visão muda com ela. */
export function chaveDaAtmosfera(options: DaAtmosfera, map: MapData | null): unknown {
  const naTela = map === null ? null : atmosferaDaCena(options, map)
  if (map === null || naTela === null) return null
  const jogo = jogoDaAtmosfera(options, map)
  return [naTela, jogo?.visao, jogo?.escuro]
}

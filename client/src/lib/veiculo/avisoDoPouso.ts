/**
 * O AVISO DO POUSO, SÓ PARA O MESTRE (30/12/2026): o veículo pousa e quem sai dele assenta pelo que a tela dela mostra (`lib/nevoa/pousoDela.ts`), e
 * o mestre lê o que o mapa inteiro tem naquele lugar. Nunca vai ao fio: a sessão o põe na mudança, e quem o mostra é o app do mestre.
 */
import type { MapData, RegionPoint, Token } from '../../types/map'
import { amostrasDoCorpo, temCorpo } from '../../regras/veiculo/corpo'
import { AVISO_DO_POUSO, porQueNaoPousa } from '../../regras/veiculo/pouso'
import { isUsablePolygon, secretRoomsOf, strictlyInside } from '../nevoa/salaSecreta'
import { mapaDoPiso, pisoDe } from '../pisos'

function salaSecretaEm(map: MapData, piso: number, pontos: readonly RegionPoint[]): string | null {
  const sala = secretRoomsOf(mapaDoPiso(map, piso)).find((r) => isUsablePolygon(r.points) && pontos.some((p) => strictlyInside(r.points, p)))
  if (sala === undefined) return null
  const nome = sala.room?.name.trim() ?? ''
  return nome === '' ? 'uma sala secreta' : `a sala secreta ${nome}`
}

/** O que há embaixo do casco pousado; `null` = nada que o mestre precise ler. */
export function avisoDoPouso(map: MapData, veiculo: Token): string | null {
  if (!temCorpo(veiculo)) return null
  const sala = salaSecretaEm(map, pisoDe(veiculo), [veiculo, ...amostrasDoCorpo(veiculo, map.grid)])
  if (sala !== null) return `Embaixo fica ${sala}`
  const porque = porQueNaoPousa(map, veiculo)
  return porque === null ? null : AVISO_DO_POUSO[porque]
}

/** A sala secreta em que ela pisou ao sair do veículo (`ficha` já na casa nova); `null` = nenhuma. */
export const avisoDeQuemDesceu = (map: MapData, ficha: Pick<Token, 'x' | 'y' | 'piso'>): string | null => salaSecretaEm(map, pisoDe(ficha), [ficha])

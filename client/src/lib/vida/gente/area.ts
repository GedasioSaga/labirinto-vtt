import type { MapData, Periodo } from '../../../types/map'
import { AREA_DE_GENTE_LIGADA_PADRAO, type AreaDeGente } from '../../../types/mapa/vida'
import type { Figurante } from '../tipos'
import {
  FAZER_DA_GENTE_PADRAO,
  type FazerDaGente,
  GENTE_NA_HORA_PADRAO,
  type GenteNaHora,
  NIVEIS_DA_GENTE,
  type NivelDaGente,
  QUANTIDADE_DO_NIVEL,
  SENTA_DA_GENTE_PADRAO,
  type SentaDaGente,
  SUSTO_DA_GENTE_PADRAO,
  type SustoDaGente,
} from '../../../types/mapa/genteDeFundo'

/**
 * A ÁREA DE GENTE, a regra pura (R1.1 da rotina de NPC): quantos ficam em cada hora, o nível que a quantidade lê,
 * e as mudanças do mapa que o mestre faz no painel da gente (pôr, mudar, tirar). Quem aplica com desfazer é
 * `stores/mapa/fatiaDaGente.ts`; quem anda é `gente/passo.ts`. Sem React, Pixi, rede nem store.
 */

/** O que a área faz (ausente = passeia). */
export function fazerDaArea(area: AreaDeGente): FazerDaGente {
  return area.fazer ?? FAZER_DA_GENTE_PADRAO
}

/** A hora do dia da área, com o padrão no que falta. */
export function horaDaArea(area: AreaDeGente): GenteNaHora {
  return area.porHora ?? GENTE_NA_HORA_PADRAO
}

/** O susto da área, com o padrão no que falta. */
export function sustoDaArea(area: AreaDeGente): SustoDaGente {
  return area.susto ?? SUSTO_DA_GENTE_PADRAO
}

/** O Senta da área (Cidade viva, C3), com o padrão (desligado) no que falta. */
export function sentaDaArea(area: AreaDeGente): SentaDaGente {
  return area.senta ?? SENTA_DA_GENTE_PADRAO
}

/** Quantos figurantes a área quer agora: a quantidade vezes o % da hora (Dia 100, Tarde 60, Noite 10), arredondado. */
export function quantosNaHora(area: AreaDeGente, periodo: Periodo): number {
  const hora = horaDaArea(area)
  if (!hora.ligada) return area.quantidade
  return Math.round((area.quantidade * hora[periodo]) / 100)
}

/** O nível que a quantidade lê: o de número igual; fora deles, o mais perto (arquivo à mão). */
export function nivelDaArea(area: AreaDeGente): NivelDaGente {
  let melhor: NivelDaGente = 'pouca'
  for (const nivel of NIVEIS_DA_GENTE) {
    if (Math.abs(QUANTIDADE_DO_NIVEL[nivel] - area.quantidade) < Math.abs(QUANTIDADE_DO_NIVEL[melhor] - area.quantidade)) melhor = nivel
  }
  return melhor
}

/** A área de gente da sala, se houver (uma por sala na tela; o arquivo pode ter mais). */
export function areaDaSala(map: Pick<MapData, 'gente'>, salaId: string): AreaDeGente | null {
  return (map.gente ?? []).find((a) => a.sala === salaId) ?? null
}

/** Um id que o mapa ainda não usa nas áreas. */
export function idDaAreaNova(map: Pick<MapData, 'gente'>, salaId: string): string {
  const usados = new Set((map.gente ?? []).map((a) => a.id))
  let n = 1
  while (usados.has(`gente-${salaId}-${n}`)) n += 1
  return `gente-${salaId}-${n}`
}

/** O mapa com gente na sala (a área nova, ou a da sala no nível pedido). Sala que não é Sala: o mesmo mapa. */
export function comGenteNaSala(map: MapData, salaId: string, nivel: NivelDaGente): MapData {
  if (!map.regions.some((r) => r.id === salaId && r.room !== undefined)) return map
  const quantidade = QUANTIDADE_DO_NIVEL[nivel]
  const ja = areaDaSala(map, salaId)
  if (ja !== null) return ja.quantidade === quantidade ? map : comAreaMudada(map, ja.id, { quantidade })
  return { ...map, gente: [...(map.gente ?? []), { id: idDaAreaNova(map, salaId), sala: salaId, quantidade }] }
}

/** O que o painel muda numa área (os campos que o mestre mexe). */
export type MudancaDaArea = Partial<Pick<AreaDeGente, 'quantidade' | 'ligada' | 'fazer' | 'porHora' | 'susto' | 'roupaDoLugar' | 'balanco' | 'senta'>>

/** O mapa com a área mudada; área que não existe ou nada mudou: o mesmo mapa. */
export function comAreaMudada(map: MapData, areaId: string, mudanca: MudancaDaArea): MapData {
  const gente = map.gente ?? []
  const i = gente.findIndex((a) => a.id === areaId)
  const antes = gente[i]
  if (antes === undefined) return map
  const depois: AreaDeGente = { ...antes, ...mudanca }
  if (JSON.stringify(depois) === JSON.stringify(antes)) return map
  return { ...map, gente: gente.map((a, k) => (k === i ? depois : a)) }
}

/** "Tirar a gente": o mapa sem a área; a última que sai tira o campo (o mapa volta a ser o de antes). */
export function semArea(map: MapData, areaId: string): MapData {
  const gente = map.gente ?? []
  if (!gente.some((a) => a.id === areaId)) return map
  const resto = gente.filter((a) => a.id !== areaId)
  if (resto.length > 0) return { ...map, gente: resto }
  const { gente: _sai, ...semCampo } = map
  return semCampo
}

/**
 * Os figurantes cuja área segue no mapa e ligada: a mesma régua do tique (`quemFica` de `gente/passo.ts`, área apagada
 * ou desligada leva todos na hora). A store aplica fora do tique também, porque tirar a última área desliga o relógio
 * e nenhum tique viria levá-los. Ninguém sai: a MESMA lista.
 */
export function genteComAreaViva(map: Pick<MapData, 'gente'>, figurantes: readonly Figurante[]): readonly Figurante[] {
  const vivas = new Set((map.gente ?? []).filter((a) => a.ligada ?? AREA_DE_GENTE_LIGADA_PADRAO).map((a) => a.id))
  const ficam = figurantes.filter((f) => vivas.has(f.area))
  return ficam.length === figurantes.length ? figurantes : ficam
}

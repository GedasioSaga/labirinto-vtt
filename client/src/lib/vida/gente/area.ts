import type { MapData, Periodo } from '../../../types/map'
import { AREA_DE_GENTE_LIGADA_PADRAO, type AreaDeGente } from '../../../types/mapa/vida'
import type { Figurante } from '../tipos'
import { efetivoDaArea, type ZonasDaCampanha } from '../../../regras/populacao/efetivo'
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

/** O que a área faz (ausente = passeia). Com as `zonas` da campanha, o da zona dela pelo efetivo (Cidade viva, B4). */
export function fazerDaArea(area: AreaDeGente, zonas?: ZonasDaCampanha): FazerDaGente {
  return zonas === undefined ? (area.fazer ?? FAZER_DA_GENTE_PADRAO) : efetivoDaArea(area, zonas).fazer
}

/** A hora do dia da área, com o padrão no que falta. Com as `zonas`, a da zona dela pelo efetivo (B4). */
export function horaDaArea(area: AreaDeGente, zonas?: ZonasDaCampanha): Readonly<GenteNaHora> {
  return zonas === undefined ? (area.porHora ?? GENTE_NA_HORA_PADRAO) : efetivoDaArea(area, zonas).porHora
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
export function quantosNaHora(area: AreaDeGente, periodo: Periodo, zonas?: ZonasDaCampanha): number {
  const hora = horaDaArea(area, zonas)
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

/** O resultado do PINCEL DE ZONA: o mapa (o mesmo, se nada mudou) e as salas tocadas sem área de gente. */
export interface ZonaNasSalas {
  map: MapData
  /** As salas tocadas que não têm gente: a ferramenta recusa e diz "ponha a gente primeiro". */
  semGente: string[]
}

/**
 * O PINCEL DE ZONA (Cidade viva, B4): cada sala tocada que tem área de gente passa a apontar para a zona (`zona` = o
 * id; nada da zona é copiado). A sala sem gente é recusada (volta em `semGente`): criar a área por ela mudaria a cena
 * sem o mestre pedir. Sala repetida conta uma vez; a área que já aponta para a zona fica igual.
 */
export function comZonaNasSalas(map: MapData, salaIds: readonly string[], zonaId: string): ZonaNasSalas {
  const tocadas = new Set(salaIds)
  const semGente: string[] = []
  for (const salaId of tocadas) if (areaDaSala(map, salaId) === null) semGente.push(salaId)
  const gente = map.gente ?? []
  let mudou = false
  const depois = gente.map((a) => {
    if (!tocadas.has(a.sala) || a.zona === zonaId || areaDaSala(map, a.sala) !== a) return a
    mudou = true
    return { ...a, zona: zonaId }
  })
  return { map: mudou ? { ...map, gente: depois } : map, semGente }
}

/** "Só esta área": a área solta da zona e volta aos valores dela (os de antes da zona, que nunca foram apagados). */
export function semZonaNaArea(map: MapData, areaId: string): MapData {
  const gente = map.gente ?? []
  const antes = gente.find((a) => a.id === areaId)
  if (antes === undefined || antes.zona === undefined) return map
  const { zona: _sai, ...solta } = antes
  return { ...map, gente: gente.map((a) => (a === antes ? solta : a)) }
}

const mapasComZonas = new WeakMap<object, { zonas: ZonasDaCampanha; gente: AreaDeGente[] }>()

/**
 * O mapa que o PASSO da gente lê (`stores/vidaStore.ts`): cada área com zona leva, só nesta cópia, o que vale agora
 * (`efetivoDaArea`): o que fazem, a % por hora e, desde a parte 6 (fatia b), a lotação, o liga, o senta, o susto e o
 * balanço da zona. Nunca vai ao arquivo nem ao Ctrl+Z: o mapa de verdade segue só com o id. Sem área com zona que
 * exista, o MESMO mapa (o passo de sempre). Guardado por `gente` e `zonas`. O teto dos moradores é da fatia c.
 */
export function mapaComAsZonas(map: MapData, zonas: ZonasDaCampanha): MapData {
  const gente = map.gente
  if (gente === undefined || zonas.size === 0 || !gente.some((a) => a.zona !== undefined && zonas.has(a.zona))) return map
  const antes = mapasComZonas.get(gente)
  if (antes !== undefined && antes.zonas === zonas) return { ...map, gente: antes.gente }
  const efetivas = gente.map((a) => {
    if (a.zona === undefined || !zonas.has(a.zona)) return a
    const e = efetivoDaArea(a, zonas)
    return { ...a, quantidade: e.quantidade, ligada: e.ligada, fazer: e.fazer, porHora: { ...e.porHora }, senta: { ...e.senta }, susto: { ...e.susto }, balanco: { ...e.balanco } }
  })
  mapasComZonas.set(gente, { zonas, gente: efetivas })
  return { ...map, gente: efetivas }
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

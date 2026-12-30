import type { MapData, Periodo } from '../../../types/map'
import { AREA_DE_GENTE_LIGADA_PADRAO, type AreaDeGente } from '../../../types/mapa/vida'
import { type Figurante, TETO_DE_GENTE_NA_RUA, TETO_DE_GENTE_POR_CENA } from '../tipos'
import { efetivoDaArea, type ZonasDaCampanha } from '../../../regras/populacao/efetivo'
import { moradoresComEventos } from '../../../regras/populacao/eventos'
import { casasQueValem } from '../../../regras/populacao/rua/casasDaRua'
import { casasNaGrade, ehRua, pontoNaPintura } from '../../../regras/populacao/rua/mancha'
import { pisoDe } from '../../pisoDaEntidade'
import {
  FAZER_DA_GENTE_PADRAO,
  type FazerDaGente,
  GENTE_NA_HORA_PADRAO,
  type GenteNaHora,
  NIVEIS_DA_GENTE,
  type NivelDaGente,
  QUANTIDADE_DO_NIVEL,
  SENTA_DA_GENTE_PADRAO,
  SENTA_LIGADO,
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

/** Quantas pessoas cabem na área: na rua pintada, uma por casa que é rua agora; no pedaço da Sala, uma por casa pintada. */
function quantosCabem(map: MapData, area: AreaDeGente): number {
  if (area.mancha !== undefined) return casasQueValem(map, area.mancha).casas.length
  return area.pedaco === undefined ? Number.POSITIVE_INFINITY : casasNaGrade(area.pedaco, map.grid).length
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
export type MudancaDaArea = Partial<Pick<AreaDeGente, 'quantidade' | 'ligada' | 'fazer' | 'porHora' | 'susto' | 'roupaDoLugar' | 'balanco' | 'senta' | 'nome'>>

/** A área com o nome aparado; vazio = sem nome, como a de antes. */
function comNomeAparado({ nome = '', ...area }: AreaDeGente): AreaDeGente {
  const aparado = nome.trim()
  return aparado === '' ? area : { ...area, nome: aparado }
}

/** O mapa com a área mudada; área que não existe ou nada mudou: o mesmo mapa. */
export function comAreaMudada(map: MapData, areaId: string, mudanca: MudancaDaArea): MapData {
  const gente = map.gente ?? []
  const i = gente.findIndex((a) => a.id === areaId)
  const antes = gente[i]
  if (antes === undefined) return map
  const mudada: AreaDeGente = { ...antes, ...mudanca }
  const depois = mudanca.nome === undefined ? mudada : comNomeAparado(mudada)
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

/** O resultado do PINCEL DE ZONA: o mapa (o mesmo, se nada mudou) e as salas tocadas que ganharam gente agora. */
export interface ZonaNasSalas {
  map: MapData
  /** As salas tocadas que não tinham gente e ganharam a área da zona nesta pincelada. */
  novas: string[]
}

/**
 * O PINCEL DE ZONA (Cidade viva, B4; desde a parte 6, fatia c, 20/12/2026): cada sala tocada passa a apontar para a
 * zona (`zona` = o id; nada da zona é copiado). A sala SEM gente ganha a área nesta mesma pincelada (decisão 2 do dono,
 * PARTE-6 §8: "o pincel cria a gente na sala vazia"), com a quantidade de fábrica (Média, `quantidadeNova`; vale só se
 * a zona não tiver lotação) e o Senta ligado, como a área que o cartão punha. Até a fatia c ela era recusada, e o dono
 * pintou salas vazias sem ver nada acontecer. A região que não é Sala fica de fora. Sala repetida conta uma vez; a área
 * que já aponta para a zona fica igual.
 */
export function comZonaNasSalas(map: MapData, salaIds: readonly string[], zonaId: string, quantidadeNova: number = QUANTIDADE_DO_NIVEL.media): ZonaNasSalas {
  const tocadas = new Set(salaIds)
  const gente = map.gente ?? []
  let mudou = false
  const depois = gente.map((a) => {
    if (!tocadas.has(a.sala) || a.zona === zonaId || areaDaSala(map, a.sala) !== a) return a
    mudou = true
    return { ...a, zona: zonaId }
  })
  const novas: string[] = []
  const criadas: AreaDeGente[] = []
  for (const salaId of tocadas) {
    if (areaDaSala(map, salaId) !== null || !map.regions.some((r) => r.id === salaId && r.room !== undefined)) continue
    novas.push(salaId)
    criadas.push({ id: idDaAreaNova({ gente: [...depois, ...criadas] }, salaId), sala: salaId, quantidade: quantidadeNova, zona: zonaId, senta: { ...SENTA_LIGADO } })
  }
  if (!mudou && criadas.length === 0) return { map, novas }
  return { map: { ...map, gente: [...depois, ...criadas] }, novas }
}

/** "Só esta área": a área solta da zona e volta aos valores dela (os de antes da zona, que nunca foram apagados). */
export function semZonaNaArea(map: MapData, areaId: string): MapData {
  const gente = map.gente ?? []
  const antes = gente.find((a) => a.id === areaId)
  if (antes === undefined || antes.zona === undefined) return map
  const { zona: _sai, ...solta } = antes
  return { ...map, gente: gente.map((a) => (a === antes ? solta : a)) }
}

/** As áreas (os ids) que estão em feira e em festa agora. */
export interface AreasEmEvento {
  readonly feira: ReadonlySet<string>
  readonly festa: ReadonlySet<string>
}
const mapasComZonas = new WeakMap<object, { zonas: ZonasDaCampanha; gente: AreaDeGente[]; emEvento: AreasEmEvento }>()
const SEM_EVENTO: AreasEmEvento = { feira: new Set(), festa: new Set() }

/**
 * O TETO DOS MORADORES (Cidade viva, parte 6, fatia c; PARTE-6 §3): reparte os `moradores` de uma zona pelas salas dela
 * numa cena. Cada sala pede a lotação dela (`pedidos`, na ordem das áreas no mapa); os moradores vão por igual às salas
 * que ainda pedem, e a que pede menos que a parte fica com o que pede e devolve a sobra às outras. Nenhuma passa do que
 * pediu e a soma nunca passa dos moradores; a sobra de 1 em 1 vai às primeiras. Mesmos pedidos, mesma repartição.
 * Ex.: a vila de 10 com 2 salas Média (24, 24) dá 5 e 5; com uma Pouca de 3 e uma Média, 3 e 7.
 */
export function repartirNoTeto(pedidos: readonly number[], moradores: number): number[] {
  const salas = pedidos.map((pedido) => ({ pedido: Math.max(0, Math.floor(pedido)), dado: 0 }))
  let resta = Math.max(0, Math.floor(moradores))
  let abertas = salas.filter((s) => s.pedido > 0)
  while (abertas.length > 0 && resta > 0) {
    const parte = Math.floor(resta / abertas.length)
    const satisfeitas = abertas.filter((s) => s.pedido - s.dado <= parte)
    if (satisfeitas.length === 0) {
      let sobra = resta - parte * abertas.length
      for (const s of abertas) {
        const extra = sobra > 0 ? 1 : 0
        s.dado += parte + extra
        sobra -= extra
      }
      break
    }
    for (const s of satisfeitas) {
      resta -= s.pedido - s.dado
      s.dado = s.pedido
    }
    abertas = abertas.filter((s) => s.dado < s.pedido)
  }
  return salas.map((s) => s.dado)
}

/** Cada área com zona leva, na cópia, a sua parte dos moradores da zona (`repartirNoTeto`); a desligada não pede. */
function comTetoDosMoradores(efetivas: AreaDeGente[], zonas: ZonasDaCampanha): AreaDeGente[] {
  const porZona = new Map<string, number[]>()
  efetivas.forEach((a, i) => {
    // A área desligada não põe ninguém na tela: fica fora da conta e com a quantidade dela (o cartão ainda a mostra).
    if (a.zona === undefined || !zonas.has(a.zona) || a.ligada === false) return
    const lista = porZona.get(a.zona) ?? []
    lista.push(i)
    porZona.set(a.zona, lista)
  })
  const comTeto = [...efetivas]
  for (const [zonaId, indices] of porZona) {
    const achada = zonas.get(zonaId)
    // Na feira e na festa vem gente de fora da zona (B8): o teto sobe junto.
    const moradores = achada === undefined ? 0 : achada.emEvento === undefined ? achada.zona.moradores : moradoresComEventos(achada.zona, achada.emEvento)
    const pedidos = indices.map((i) => comTeto[i]?.quantidade ?? 0)
    const partes = repartirNoTeto(pedidos, moradores)
    indices.forEach((i, k) => {
      const a = comTeto[i]
      if (a !== undefined) comTeto[i] = { ...a, quantidade: partes[k] ?? 0 }
    })
  }
  return comTeto
}

/**
 * O mapa que o PASSO da gente lê (`stores/vidaStore.ts`): cada área com zona leva, só nesta cópia, o que vale agora
 * (`efetivoDaArea`): o que fazem, a % por hora e, desde a parte 6 (fatia b), a lotação, o liga, o senta, o susto e o
 * balanço da zona; desde a fatia c, a lotação passa pelo TETO dos moradores (as salas da zona nesta cena somam no máximo
 * os moradores dela: a vila de 10 nunca mostra 40). O `passo.ts` não muda: ele só lê a quantidade desta cópia. Nunca vai
 * ao arquivo nem ao Ctrl+Z: o mapa de verdade segue só com o id. Sem área com zona que exista, o MESMO mapa (o passo de
 * sempre). Guardado por `gente` e `zonas`.
 */
export function mapaComAsZonas(map: MapData, zonas: ZonasDaCampanha): MapData {
  const gente = map.gente
  if (gente === undefined || zonas.size === 0 || !gente.some((a) => a.zona !== undefined && zonas.has(a.zona))) return map
  const antes = mapasComZonas.get(gente)
  if (antes !== undefined && antes.zonas === zonas) return { ...map, gente: antes.gente }
  const emEvento = { feira: new Set<string>(), festa: new Set<string>() }
  const efetivas = gente.map((a) => {
    if (a.zona === undefined || !zonas.has(a.zona)) return a
    const e = efetivoDaArea(a, zonas)
    // A festa na mesma zona vence: a gente assiste em vez de fazer compras.
    if (e.eventos.includes('festa')) emEvento.festa.add(a.id)
    else if (e.eventos.includes('feira')) emEvento.feira.add(a.id)
    return { ...a, quantidade: e.quantidade, ligada: e.ligada, fazer: e.fazer, porHora: { ...e.porHora }, senta: { ...e.senta }, susto: { ...e.susto }, balanco: { ...e.balanco }, ...(a.mancha === undefined ? {} : { passagem: { ...e.passagem } }) }
  })
  const comTeto = comTetoDosMoradores(efetivas, zonas)
  mapasComZonas.set(gente, { zonas, gente: comTeto, emEvento })
  return { ...map, gente: comTeto }
}

/**
 * As áreas em feira e em festa agora, para o passo repartir a gente pelas bancas e pela roda: numa Sala com um pedaço de cada zona, só a gente da
 * zona do evento participa dele. O `map` é o de verdade, o mesmo que entra em `mapaComAsZonas`.
 */
export function areasEmEvento(map: MapData, zonas: ZonasDaCampanha): AreasEmEvento {
  mapaComAsZonas(map, zonas)
  const guardado = map.gente === undefined ? undefined : mapasComZonas.get(map.gente)
  return guardado !== undefined && guardado.zonas === zonas ? guardado.emEvento : SEM_EVENTO
}

/**
 * Quantos cada área põe na cena nesta hora (pelo id dela), com as zonas já aplicadas (`mapaComAsZonas`): o que ela quer, até o que cabe nela e
 * até a parte dela no teto da cena. As Salas repartem o teto delas por igual e as ruas o das ruas (`repartirNoTeto`). A área desligada, a da
 * Sala que saiu do mapa e a rua sem casa que valha ficam de fora. É a conta do passo e a dos painéis: o número da tela é o que a cena segura.
 */
export function quantosCadaArea(map: MapData, periodo: Periodo): ReadonlyMap<string, number> {
  const salas = new Set(map.regions.flatMap((r) => (r.room !== undefined && r.points.length >= 3 ? [r.id] : [])))
  const cada = new Map<string, number>()
  const vivas = (map.gente ?? []).filter((a) => (a.ligada ?? AREA_DE_GENTE_LIGADA_PADRAO) && (ehRua(a) || salas.has(a.sala)))
  const repartir = (areas: readonly AreaDeGente[], teto: number): void => {
    const partes = repartirNoTeto(areas.map((a) => Math.min(quantosNaHora(a, periodo), quantosCabem(map, a))), teto)
    areas.forEach((a, i) => cada.set(a.id, partes[i] ?? 0))
  }
  repartir(vivas.filter((a) => !ehRua(a)), TETO_DE_GENTE_POR_CENA)
  repartir(vivas.filter(ehRua), TETO_DE_GENTE_NA_RUA)
  return cada
}

/**
 * Quantos a sala mostra agora: a MESMA conta do passo (`quantosCadaArea` na cópia `mapaComAsZonas`, com a zona, o teto dos moradores e o
 * da cena, e a % da hora). O cartão da sala e a aba População dizem este número; sem área ou desligada, 0. Quem sobra ainda pode estar saindo.
 */
export function quantosAgoraNaSala(map: MapData, salaId: string, periodo: Periodo, zonas: ZonasDaCampanha): number {
  const cada = quantosCadaArea(mapaComAsZonas(map, zonas), periodo)
  // A Sala com um pedaço de cada zona soma todos.
  return (map.gente ?? []).reduce((soma, a) => soma + (a.sala === salaId ? (cada.get(a.id) ?? 0) : 0), 0)
}

/** O mesmo, só destas áreas. */
export function quantosAgoraNasAreas(map: MapData, areas: readonly AreaDeGente[], periodo: Periodo, zonas: ZonasDaCampanha): number {
  const cada = quantosCadaArea(mapaComAsZonas(map, zonas), periodo)
  return areas.reduce((soma, a) => soma + (cada.get(a.id) ?? 0), 0)
}

/**
 * Os figurantes cuja área segue no mapa e ligada: a mesma régua do tique (`quemFica` de `gente/passo.ts`, área apagada
 * ou desligada leva todos na hora). A store aplica fora do tique também, porque tirar a última área desliga o relógio
 * e nenhum tique viria levá-los. Ninguém sai: a MESMA lista.
 */
export function genteComAreaViva(map: Pick<MapData, 'gente' | 'moradia'>, figurantes: readonly Figurante[]): readonly Figurante[] {
  const vivas = new Set((map.gente ?? []).filter((a) => a.ligada ?? AREA_DE_GENTE_LIGADA_PADRAO).map((a) => a.id))
  // O morador segue a casa dele, e não uma área: tirada a casa da lista, ele sai na hora. A casa que se juntou a outra leva
  // as camas para ela: quem dorme numa delas fica, e o passo lhe dá o número novo.
  const casas = map.moradia?.casas ?? []
  const [ids, camas] = [new Set(casas.map((c) => c.id)), new Set(casas.flatMap((c) => c.camas ?? []))]
  const ficam = figurantes.filter((f) => (f.morador === undefined ? vivas.has(f.area) : ids.has(f.morador.casa) || camas.has(f.morador.cama ?? '-')))
  return ficam.length === figurantes.length ? figurantes : ficam
}

/**
 * A pincelada juntou duas ruas, a borracha cortou uma, ou o Ctrl+Z desfez isso: quem está numa casa que agora é de outra rua da mesma
 * zona e andar passa a ela, no mesmo lugar. Sem isto a rua sumia e a gente dela sumia junto, à vista da jogadora. Ninguém muda: a MESMA lista.
 */
export function genteNaRuaCerta(antes: Pick<MapData, 'gente'>, depois: Pick<MapData, 'gente'>, figurantes: readonly Figurante[]): readonly Figurante[] {
  const [eram, sao] = [new Map((antes.gente ?? []).filter(ehRua).map((a) => [a.id, a] as const)), (depois.gente ?? []).filter(ehRua)]
  let mudou = false
  const certos = figurantes.map((f) => {
    const era = eram.get(f.area)
    if (era === undefined || sao.some((a) => a.id === f.area && (a.mancha === era.mancha || pontoNaPintura(a.mancha, f)))) return f
    const agora = sao.find((a) => a.zona === era.zona && pisoDe(a.mancha) === pisoDe(era.mancha) && pontoNaPintura(a.mancha, f))
    if (agora === undefined) return f
    mudou = true
    return { ...f, area: agora.id }
  })
  return mudou ? certos : figurantes
}

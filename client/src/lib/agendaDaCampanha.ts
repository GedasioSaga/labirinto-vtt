/**
 * AGENDA DA CAMPANHA — eventos datados por dia e apito ("Disparo dos Gêmeos,
 * dia 7, Meio") que disparam quando a hora da mesa chega. Plano:
 * `docs/planos/feat-agenda-da-campanha.md`.
 *
 * Mora na aventura (`Adventure.agenda`), nunca no `MapData`: o host só serve
 * mapas de cena ao jogador, então nem o título, nem o momento marcado, nem a
 * hora da mesa chegam a ele. Quem dispara é o mestre, avançando a hora; o
 * disparo vira aviso na Caixa dele (`components/AgendaSection.tsx`) e, se o
 * evento tem alarme, soa o alarme nas cenas marcadas — só então o texto do
 * alarme sai da janela do mestre.
 */

import { clampAlarmText } from '../net/protocol'
import { textoCurtoDaData, textoDaHora } from '../regras/calendario/data'
import { lerCalendario } from '../regras/calendario/leitor'
import { DIA_MAXIMO, MINUTOS_DO_DIA } from '../regras/calendario/limitesDaAgenda'
import type { CalendarioDaCampanha } from '../regras/calendario/tipos'

/** Os quatro apitos do dia, na ordem em que soam. */
export type Apito = 'aurora' | 'meio' | 'brasa' | 'sombra'

export const APITOS: readonly Apito[] = ['aurora', 'meio', 'brasa', 'sombra']

export const NOME_DO_APITO: Readonly<Record<Apito, string>> = { aurora: 'Aurora', meio: 'Meio', brasa: 'Brasa', sombra: 'Sombra' }

/** Um momento da campanha: o dia (inteiro, a partir de 1) e o apito dele. */
export interface MomentoDaMesa {
  dia: number
  apito: Apito
  /**
   * CALENDÁRIO (22/12/2026, item 44): a hora do relógio em minutos, 0 a 1439. Ausente = só o apito, como antes. Com ele, o
   * `apito` gravado é sempre o desta hora (`apitoDoMinuto`): o app de antes continua lendo a agenda.
   */
  minuto?: number
}

/**
 * O alarme que o evento soa quando dispara (`hostBridge.sceneAlarm`): o texto
 * vai à tela de quem está nas `cenas` SÓ no disparo — antes disso ele mora na
 * aventura, que o host nunca serve ao jogador. As cenas não vão a ninguém.
 */
export interface EfeitoAlarme {
  tipo: 'alarme'
  /** Ids das cenas da aventura, sem repetição, na ordem da lista. */
  cenas: string[]
  /** Já limpo e no teto do alarme (`ALARM_MAX_LENGTH`). */
  texto: string
}

/** O que o evento faz além de avisar o mestre. Estado do mundo entra aqui quando existir na base. */
export type EfeitoDoEvento = EfeitoAlarme

export interface EventoDaAgenda {
  /** Estável: é o que remover cita. */
  id: string
  /** "Disparo dos Gêmeos" — só do mestre; nunca vai ao jogador. */
  titulo: string
  quando: MomentoDaMesa
  /** Já disparou: não dispara de novo. Ausente = ainda por vir. */
  disparado?: true
  /** Ausente = o evento só avisa o mestre na Caixa. */
  efeito?: EfeitoDoEvento
}

export interface AgendaDaCampanha {
  /** A hora da mesa agora. */
  agora: MomentoDaMesa
  /** Na ordem em que o mestre marcou. */
  eventos: EventoDaAgenda[]
  /** CALENDÁRIO DO MESTRE (22/12/2026, item 44). Ausente = "Dia N" e os 4 apitos, e a luz não segue a hora. */
  calendario?: CalendarioDaCampanha
}

/** Até que minuto do dia vale cada apito: Aurora antes das 10h, Meio antes das 17h, Brasa antes das 20h30, Sombra no resto. */
const FIM_DO_APITO: Readonly<Record<Exclude<Apito, 'sombra'>, number>> = { aurora: 600, meio: 1020, brasa: 1230 }

/** O apito em que a hora do relógio cai. */
export function apitoDoMinuto(minuto: number): Apito {
  if (minuto < FIM_DO_APITO.aurora) return 'aurora'
  if (minuto < FIM_DO_APITO.meio) return 'meio'
  return minuto < FIM_DO_APITO.brasa ? 'brasa' : 'sombra'
}

/** Um momento com a hora do relógio: o apito gravado é sempre o desta hora. */
export function momentoNoMinuto(dia: number, minuto: number): MomentoDaMesa {
  return { dia, apito: apitoDoMinuto(minuto), minuto }
}

/** A hora de um momento que só tem o apito (marcado antes do calendário). */
const MINUTO_DO_APITO: Readonly<Record<Apito, number>> = { aurora: 360, meio: 720, brasa: 1080, sombra: 1260 }

export function minutoDoMomento({ apito, minuto }: MomentoDaMesa): number {
  return minuto ?? MINUTO_DO_APITO[apito]
}

/** Campanha nova começa no primeiro apito do primeiro dia. */
export const PRIMEIRO_MOMENTO: MomentoDaMesa = { dia: 1, apito: 'aurora' }

/** Teto do dia que o formulário aceita. */
export { DIA_MAXIMO }

/** Título do evento no painel: uma linha curta. */
export const TITULO_MAX = 80

export function novaAgenda(): AgendaDaCampanha {
  return { agora: { ...PRIMEIRO_MOMENTO }, eventos: [] }
}

export function isApito(value: unknown): value is Apito {
  return APITOS.some((apito) => apito === value)
}

export function isDiaValido(dia: number): boolean {
  return Number.isInteger(dia) && dia >= 1 && dia <= DIA_MAXIMO
}

/** O momento como número que cresce com o tempo: os minutos desde o começo da campanha. */
function posicao(momento: MomentoDaMesa): number {
  return (momento.dia - 1) * MINUTOS_DO_DIA + minutoDoMomento(momento)
}

/** Negativo quando `a` vem antes de `b`, zero no mesmo momento, positivo depois. */
export function compararMomentos(a: MomentoDaMesa, b: MomentoDaMesa): number {
  return posicao(a) - posicao(b)
}

/** `quando` já chegou (é o agora ou veio antes dele)? */
export function jaPassou(agora: MomentoDaMesa, quando: MomentoDaMesa): boolean {
  return compararMomentos(quando, agora) <= 0
}

/** O apito seguinte; depois da Sombra, a Aurora do dia seguinte. */
export function proximoApito(momento: MomentoDaMesa): MomentoDaMesa {
  const indice = APITOS.indexOf(momento.apito)
  const seguinte = APITOS[indice + 1]
  return seguinte === undefined ? { dia: momento.dia + 1, apito: APITOS[0] } : { dia: momento.dia, apito: seguinte }
}

/** A Aurora do dia seguinte. */
export function proximoDia(momento: MomentoDaMesa): MomentoDaMesa {
  return { dia: momento.dia + 1, apito: APITOS[0] }
}

/** Como o mestre lê: "dia 7, Meio", ou "7 de Vindima, 12h00" com calendário. */
export function formatarMomento(momento: MomentoDaMesa, calendario?: CalendarioDaCampanha): string {
  if (calendario === undefined) return `dia ${momento.dia}, ${NOME_DO_APITO[momento.apito]}`
  return `${textoCurtoDaData(calendario, momento.dia)}, ${textoDaHora(minutoDoMomento(momento))}`
}

/** O texto do aviso na Caixa: "Disparo dos Gêmeos — dia 7, Meio". */
export function avisoDoEvento(evento: EventoDaAgenda, calendario?: CalendarioDaCampanha): string {
  return `${evento.titulo} — ${formatarMomento(evento.quando, calendario)}`
}

/**
 * O alarme do evento, limpo: cenas sem vazio nem repetição, texto aparado e
 * cortado no teto do alarme. `null` sem cena ou sem texto — o host recusaria.
 */
export function criarEfeitoAlarme(cenas: readonly string[], texto: string): EfeitoAlarme | null {
  const unicas = [...new Set(cenas.filter((cena) => cena.length > 0))]
  const limpo = clampAlarmText(texto.trim())
  if (unicas.length === 0 || limpo.length === 0) return null
  return { tipo: 'alarme', cenas: unicas, texto: limpo }
}

function efeitoOuNull(raw: unknown): EfeitoDoEvento | null {
  if (!isRecord(raw) || raw.tipo !== 'alarme') return null
  const { cenas, texto } = raw
  if (!Array.isArray(cenas) || typeof texto !== 'string') return null
  const ids = cenas.filter((cena): cena is string => typeof cena === 'string')
  // Uma cena que não é texto estraga a lista inteira: soar em parte das cenas seria pior que não soar.
  if (ids.length !== cenas.length) return null
  return criarEfeitoAlarme(ids, texto)
}

/** Só os campos do momento, sem levar junto o que vier a mais. */
function soOMomento({ dia, apito, minuto }: MomentoDaMesa): MomentoDaMesa {
  return minuto === undefined ? { dia, apito } : { dia, apito, minuto }
}

/**
 * A agenda sem calendário: volta ao "Dia N" e aos quatro apitos. A hora do relógio sai junto, dela e dos eventos: escondida,
 * ela mandaria no que já passou, e o evento "dia 4, Brasa" das 19h só dispararia no apito seguinte.
 */
export function semCalendario({ calendario: _antes, ...agenda }: AgendaDaCampanha): AgendaDaCampanha {
  const semRelogio = ({ dia, apito }: MomentoDaMesa): MomentoDaMesa => ({ dia, apito })
  return { ...agenda, agora: semRelogio(agenda.agora), eventos: agenda.eventos.map((evento) => ({ ...evento, quando: semRelogio(evento.quando) })) }
}

/**
 * A agenda com um evento novo no fim. `null` quando não dá: título vazio, dia
 * fora de 1..DIA_MAXIMO, momento que já passou (ele nunca dispararia na
 * hora — só no próximo avanço, fora de hora), ou `efeito` que não soaria.
 */
export function adicionarEvento(agenda: AgendaDaCampanha, titulo: string, quando: MomentoDaMesa, efeito?: EfeitoDoEvento): AgendaDaCampanha | null {
  const limpo = titulo.trim().slice(0, TITULO_MAX)
  if (limpo.length === 0 || !isDiaValido(quando.dia) || jaPassou(agenda.agora, quando)) return null
  const efeitoLimpo = efeito === undefined ? undefined : efeitoOuNull(efeito)
  if (efeitoLimpo === null) return null
  const evento: EventoDaAgenda = { id: `ev_${crypto.randomUUID()}`, titulo: limpo, quando: soOMomento(quando) }
  return { ...agenda, eventos: [...agenda.eventos, efeitoLimpo === undefined ? evento : { ...evento, efeito: efeitoLimpo }] }
}

/** A agenda sem o evento `id`, ou a MESMA agenda quando ele não está lá. */
export function removerEvento(agenda: AgendaDaCampanha, id: string): AgendaDaCampanha {
  if (!agenda.eventos.some((evento) => evento.id === id)) return agenda
  return { ...agenda, eventos: agenda.eventos.filter((evento) => evento.id !== id) }
}

export interface AvancoDaAgenda {
  agenda: AgendaDaCampanha
  /** O que disparou agora, na ordem da hora (empate: a ordem da lista). */
  disparados: EventoDaAgenda[]
}

/**
 * Leva a hora da mesa a `agora` e dispara todo evento ainda não disparado cujo
 * momento chegou — pular vários apitos dispara os do meio. O disparado fica
 * marcado e não volta a disparar.
 */
export function levarAgendaA(agenda: AgendaDaCampanha, agora: MomentoDaMesa): AvancoDaAgenda {
  const vencem = new Set(agenda.eventos.filter((evento) => evento.disparado !== true && jaPassou(agora, evento.quando)).map((evento) => evento.id))
  const eventos = agenda.eventos.map((evento): EventoDaAgenda => (vencem.has(evento.id) ? { ...evento, disparado: true } : evento))
  // `sort` é estável: no mesmo momento, fica a ordem em que o mestre marcou.
  const disparados = eventos.filter((evento) => vencem.has(evento.id)).sort((a, b) => compararMomentos(a.quando, b.quando))
  // O calendário (e o que mais a agenda guardar) fica: só a hora e os eventos mudam.
  return { agenda: { ...agenda, agora: soOMomento(agora), eventos }, disparados }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function momentoOuNull(raw: unknown): MomentoDaMesa | null {
  if (!isRecord(raw)) return null
  const { dia, apito, minuto } = raw
  if (typeof dia !== 'number' || !isDiaValido(dia) || !isApito(apito)) return null
  // Minuto torto some sozinho e fica o apito; o bom manda no apito.
  if (typeof minuto !== 'number' || !Number.isInteger(minuto) || minuto < 0 || minuto >= MINUTOS_DO_DIA) return { dia, apito }
  return momentoNoMinuto(dia, minuto)
}

function eventoOuNull(raw: unknown): EventoDaAgenda | null {
  if (!isRecord(raw)) return null
  const { id, titulo, quando, disparado, efeito } = raw
  if (typeof id !== 'string' || id.length === 0) return null
  if (typeof titulo !== 'string' || titulo.trim().length === 0) return null
  const momento = momentoOuNull(quando)
  if (momento === null) return null
  const base: EventoDaAgenda = { id, titulo: titulo.trim().slice(0, TITULO_MAX), quando: momento }
  const comDisparo: EventoDaAgenda = disparado === true ? { ...base, disparado: true } : base
  // Efeito malformado sai sozinho: o evento continua avisando o mestre.
  const efeitoLido = efeitoOuNull(efeito)
  return efeitoLido === null ? comDisparo : { ...comDisparo, efeito: efeitoLido }
}

/**
 * `adventure.agenda` como veio do disco (pode ter sido editado à mão). Sem
 * hora válida a agenda inteira é descartada (`undefined`, igual a aventura
 * antiga); evento malformado ou de id repetido sai da lista sozinho.
 */
export function lerAgenda(raw: unknown): AgendaDaCampanha | undefined {
  if (!isRecord(raw)) return undefined
  const agora = momentoOuNull(raw.agora)
  if (agora === null) return undefined
  const vistos = new Set<string>()
  const eventos: EventoDaAgenda[] = []
  for (const bruto of Array.isArray(raw.eventos) ? raw.eventos : []) {
    const evento = eventoOuNull(bruto)
    if (evento === null || vistos.has(evento.id)) continue
    vistos.add(evento.id)
    eventos.push(evento)
  }
  // Calendário torto sai sozinho: a agenda continua com o dia e os apitos.
  const calendario = lerCalendario(raw.calendario)
  return calendario === undefined ? semCalendario({ agora, eventos }) : { agora, eventos, calendario }
}

/**
 * CRONÔMETRO / CONTAGEM REGRESSIVA (docs/planos/mecanicas-novas/PLANO.md, seção 5;
 * pedido do dono: "pode colocar um contagem regressiva de uma cronometro").
 *
 * Um relógio que os jogadores veem (bomba, gás chegando, ponte caindo). O mestre
 * escolhe o tempo e o que acontece ao zerar. A regra é pura: o restante num
 * instante, se zerou e as ações devidas. Quem dispara as ações é o mestre
 * (`doApp/cronometroDoMestre.tsx`); o que vai ao jogador sai pela lista branca
 * de `net/cronometroNoHost.ts`, nunca daqui.
 *
 * O relógio é o do mestre (`agora` em ms). O cronômetro guarda o restante no
 * instante em que voltou a contar (`rodandoDesde`), e não um horário de fim: a
 * pausa e o +30 s só trocam esses dois números.
 */
import { ehNumeroFinito, ehTextoAte, isRecord } from '../lib/fio/validar'
import type { AcionavelNoMapa } from './automacao/toque'

/** No máximo três ao mesmo tempo (o plano). */
export const CRONOMETROS_MAX = 3
export const ROTULO_DO_CRONOMETRO_MAX = 40
export const FRASE_DO_CRONOMETRO_MAX = 140
export const ID_DO_CRONOMETRO_MAX = 64
/** 99:59, o maior que cabe no mm:ss. */
export const TEMPO_DO_CRONOMETRO_MAX_MS = 99 * 60_000 + 59_000
/** O +30 s e o −30 s do mestre. */
export const AJUSTE_DO_CRONOMETRO_MS = 30_000
/** O tique toca só nos últimos 10 s. */
export const TIQUE_DOS_ULTIMOS_MS = 10_000

export type EstiloDoCronometro = 'digital' | 'ampulheta'
export const ESTILOS_DO_CRONOMETRO: readonly EstiloDoCronometro[] = ['digital', 'ampulheta']

/** `cena`: só quem está na cena do cronômetro. `todas`: todo jogador em jogo. */
export type QuemVeOCronometro = 'cena' | 'todas'

/**
 * O que acontece ao zerar. Cada ação liga e desliga sem perder o que o mestre
 * escreveu. Só a frase chega ao jogador; o resto é do mestre.
 */
export type AcaoAoZerar =
  | { tipo: 'frase'; ligada: boolean; texto: string }
  | { tipo: 'tremer'; ligada: boolean }
  | { tipo: 'pausar'; ligada: boolean }
  | { tipo: 'estado'; ligada: boolean; estadoId: string; valor: string }
  /** Aciona uma alavanca, válvula ou pino da cena do cronômetro, como o "Acionar agora" da ficha dele. */
  | { tipo: 'acionar'; ligada: boolean; acionavel: AcionavelNoMapa | null }

export interface TiqueDoCronometro {
  ligado: boolean
  /** 0 a 1. */
  volume: number
}

export interface Cronometro {
  id: string
  rotulo: string
  totalMs: number
  /** O que faltava em `rodandoDesde` (ou agora, se pausado). */
  restanteMs: number
  /** Relógio do mestre em que voltou a contar; `null` = pausado. */
  rodandoDesde: number | null
  /** A cena onde o mestre o criou; `null` = mapa solto (todos veem). */
  cena: string | null
  quemVe: QuemVeOCronometro
  estilo: EstiloDoCronometro
  tique: TiqueDoCronometro
  /** O pulso vermelho no fim. */
  pulso: boolean
  aoZerar: AcaoAoZerar[]
  /** "Segurar": ao zerar, nenhuma ação dispara (nem a frase). */
  segurar: boolean
  /** Já zerou (e já disparou, ou foi segurado): não dispara de novo. */
  zerado: boolean
}

export interface DadosDoCronometroNovo {
  id: string
  rotulo: string
  totalMs: number
  cena: string | null
  quemVe?: QuemVeOCronometro
  estilo?: EstiloDoCronometro
  tique?: TiqueDoCronometro
  pulso?: boolean
  aoZerar?: AcaoAoZerar[]
}

const TIQUE_PADRAO: TiqueDoCronometro = { ligado: true, volume: 0.5 }

/** Inteiro entre 0 e o teto do mm:ss. */
export function limitarTempo(ms: number): number {
  if (!Number.isFinite(ms)) return 0
  return Math.min(TEMPO_DO_CRONOMETRO_MAX_MS, Math.max(0, Math.round(ms)))
}

/** Um cronômetro parado, com o tempo cheio. */
export function novoCronometro(dados: DadosDoCronometroNovo): Cronometro {
  const totalMs = limitarTempo(dados.totalMs)
  return {
    id: dados.id,
    rotulo: dados.rotulo.slice(0, ROTULO_DO_CRONOMETRO_MAX),
    totalMs,
    restanteMs: totalMs,
    rodandoDesde: null,
    cena: dados.cena,
    quemVe: dados.quemVe ?? 'cena',
    estilo: dados.estilo ?? 'digital',
    tique: dados.tique ?? TIQUE_PADRAO,
    pulso: dados.pulso ?? true,
    aoZerar: dados.aoZerar ?? [],
    segurar: false,
    zerado: false,
  }
}

/**
 * Quanto falta em `agora` de quem tinha `restanteMs` em `desde` (`null` = parado). Nunca negativo.
 * A mesma conta nos dois lados: o mestre conta de `rodandoDesde`; a página, da chegada da lista.
 */
export function restanteDesde(restanteMs: number, desde: number | null, agora: number): number {
  if (desde === null) return restanteMs
  return Math.max(0, restanteMs - Math.max(0, agora - desde))
}

/** Quanto falta em `agora` (nunca negativo). */
export function restanteEm(cronometro: Cronometro, agora: number): number {
  return restanteDesde(cronometro.restanteMs, cronometro.rodandoDesde, agora)
}

export function estaRodando(cronometro: Cronometro): boolean {
  return cronometro.rodandoDesde !== null
}

/** "Começar": volta a contar. Zerado (ou sem tempo) recomeça do total. */
export function comecarCronometro(cronometro: Cronometro, agora: number): Cronometro {
  if (cronometro.rodandoDesde !== null) return cronometro
  const recomeca = cronometro.zerado || cronometro.restanteMs <= 0
  return { ...cronometro, restanteMs: recomeca ? cronometro.totalMs : cronometro.restanteMs, rodandoDesde: agora, zerado: false }
}

export function pausarCronometro(cronometro: Cronometro, agora: number): Cronometro {
  if (cronometro.rodandoDesde === null) return cronometro
  return { ...cronometro, restanteMs: restanteEm(cronometro, agora), rodandoDesde: null }
}

/** +30 s / −30 s. O que ganha tempo depois de zerado volta a poder zerar. */
export function ajustarCronometro(cronometro: Cronometro, deltaMs: number, agora: number): Cronometro {
  const restanteMs = limitarTempo(restanteEm(cronometro, agora) + deltaMs)
  return {
    ...cronometro,
    restanteMs,
    rodandoDesde: cronometro.rodandoDesde === null ? null : agora,
    zerado: restanteMs > 0 ? false : cronometro.zerado,
  }
}

/** Chegou a zero agora e ainda não disparou. */
export function zerouAgora(cronometro: Cronometro, agora: number): boolean {
  return !cronometro.zerado && restanteEm(cronometro, agora) <= 0
}

export function marcarZerado(cronometro: Cronometro): Cronometro {
  return { ...cronometro, restanteMs: 0, rodandoDesde: null, zerado: true }
}

function acaoValida(acao: AcaoAoZerar): boolean {
  if (acao.tipo === 'frase') return acao.texto.trim().length > 0
  if (acao.tipo === 'estado') return acao.estadoId.length > 0 && acao.valor.length > 0
  if (acao.tipo === 'acionar') return acao.acionavel !== null
  return true
}

/** As ações que disparam ao zerar: só as ligadas e completas, e nenhuma se o mestre segurou. */
export function acoesDevidas(cronometro: Cronometro): AcaoAoZerar[] {
  if (cronometro.segurar) return []
  return cronometro.aoZerar.filter((acao) => acao.ligada && acaoValida(acao))
}

/** A frase que o jogador lê no zero: só depois de zerado e se a ação "frase" disparou. */
export function fraseAoZerar(cronometro: Cronometro): string | undefined {
  if (!cronometro.zerado) return undefined
  const frase = acoesDevidas(cronometro).find((acao) => acao.tipo === 'frase')
  return frase?.tipo === 'frase' ? frase.texto.trim().slice(0, FRASE_DO_CRONOMETRO_MAX) : undefined
}

/** Como o tremor do zero chega ao jogador: junto da frase, como o recado de sempre, ou não chega. */
export type TremorAoZerar = 'com-a-frase' | 'recado' | null

/**
 * O tremor do zero (conselho, volta 4). Com a frase, a tela treme junto dela, sem recado próprio:
 * no zero o jogador vê um evento só. Sem frase, o tremor é o recado "Tudo treme!" (o abalo de
 * sempre). Desligado ou segurado, `null`. Vale antes e depois de marcado o zero.
 */
export function comoTremeAoZerar(cronometro: Cronometro): TremorAoZerar {
  const devidas = acoesDevidas(cronometro)
  if (!devidas.some((acao) => acao.tipo === 'tremer')) return null
  return devidas.some((acao) => acao.tipo === 'frase') ? 'com-a-frase' : 'recado'
}

/** Quantos ms até o próximo zero dos que contam; `null` = nenhum contando. */
export function proximoZeroEm(lista: readonly Cronometro[], agora: number): number | null {
  let menor: number | null = null
  for (const cronometro of lista) {
    if (cronometro.rodandoDesde === null || cronometro.zerado) continue
    const falta = restanteEm(cronometro, agora)
    if (menor === null || falta < menor) menor = falta
  }
  return menor
}

/** Todos os jogadores veem: o mestre escolheu "Todos", ou o cronômetro é do mapa solto (sem cena). */
export function vistoPorTodas(cronometro: Cronometro): boolean {
  return cronometro.quemVe === 'todas' || cronometro.cena === null
}

/** Quem vê: a cena do jogador é a do cronômetro, ou o cronômetro é para todas (ou do mapa solto). */
export function jogadorVeOCronometro(cronometro: Cronometro, cenaDoJogador: string | null): boolean {
  return vistoPorTodas(cronometro) || cronometro.cena === cenaDoJogador
}

/** O que vai à mesa (`adventure.json`, chave `mesa`): tudo pausado, com o restante de agora. */
export function cronometrosParaGuardar(lista: readonly Cronometro[], agora: number): Cronometro[] {
  return lista.map((cronometro) => pausarCronometro(cronometro, agora))
}

/** mm:ss, com o segundo arredondado para cima (faltando 0,2 s ainda mostra 00:01). */
export function formatarTempo(ms: number): string {
  const segundos = Math.ceil(Math.max(0, ms) / 1000)
  const minutos = Math.floor(segundos / 60)
  return `${String(minutos).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`
}

/** "1:30", "90", "01:05" → ms; `null` para o que não é tempo. */
export function lerTempoDigitado(texto: string): number | null {
  const partes = texto.trim().split(':')
  if (partes.length > 2 || partes.some((parte) => !/^\d{1,2}$/.test(parte) && !(partes.length === 1 && /^\d{1,4}$/.test(parte)))) return null
  const numeros = partes.map(Number)
  const ms = partes.length === 2 ? (numeros[0] * 60 + numeros[1]) * 1000 : numeros[0] * 1000
  return ms > 0 && ms <= TEMPO_DO_CRONOMETRO_MAX_MS ? ms : null
}

// ------------------------------------------------------------------ leitura da mesa (tolerante)

function lerAcionavel(bruto: unknown): AcionavelNoMapa | null {
  if (!isRecord(bruto) || (bruto.tipo !== 'objeto' && bruto.tipo !== 'pino') || !ehTextoAte(bruto.id, 1, 200)) return null
  return { tipo: bruto.tipo, id: bruto.id }
}

function lerAcao(bruto: unknown): AcaoAoZerar | null {
  if (!isRecord(bruto) || typeof bruto.ligada !== 'boolean') return null
  const ligada = bruto.ligada
  switch (bruto.tipo) {
    case 'frase':
      return ehTextoAte(bruto.texto, 0, FRASE_DO_CRONOMETRO_MAX) ? { tipo: 'frase', ligada, texto: bruto.texto } : null
    case 'tremer':
    case 'pausar':
      return { tipo: bruto.tipo, ligada }
    case 'estado':
      return ehTextoAte(bruto.estadoId, 1, 200) && ehTextoAte(bruto.valor, 1, 200) ? { tipo: 'estado', ligada, estadoId: bruto.estadoId, valor: bruto.valor } : null
    case 'acionar':
      return { tipo: 'acionar', ligada, acionavel: lerAcionavel(bruto.acionavel) }
    default:
      return null
  }
}

function lerTique(bruto: unknown): TiqueDoCronometro {
  if (!isRecord(bruto) || typeof bruto.ligado !== 'boolean' || !ehNumeroFinito(bruto.volume)) return TIQUE_PADRAO
  return { ligado: bruto.ligado, volume: Math.min(1, Math.max(0, bruto.volume)) }
}

function lerCronometroGuardado(bruto: unknown): Cronometro | null {
  if (!isRecord(bruto)) return null
  if (!ehTextoAte(bruto.id, 1, ID_DO_CRONOMETRO_MAX) || typeof bruto.rotulo !== 'string') return null
  if (!ehNumeroFinito(bruto.totalMs) || !ehNumeroFinito(bruto.restanteMs)) return null
  const totalMs = limitarTempo(bruto.totalMs)
  if (totalMs <= 0) return null
  const acoes = Array.isArray(bruto.aoZerar) ? bruto.aoZerar.map(lerAcao).filter((acao): acao is AcaoAoZerar => acao !== null) : []
  return {
    id: bruto.id,
    rotulo: bruto.rotulo.slice(0, ROTULO_DO_CRONOMETRO_MAX),
    totalMs,
    restanteMs: Math.min(totalMs, limitarTempo(bruto.restanteMs)),
    // Volta pausado sempre: o relógio do mestre de outra abertura não vale aqui.
    rodandoDesde: null,
    cena: typeof bruto.cena === 'string' ? bruto.cena : null,
    quemVe: bruto.quemVe === 'todas' ? 'todas' : 'cena',
    estilo: bruto.estilo === 'ampulheta' ? 'ampulheta' : 'digital',
    tique: lerTique(bruto.tique),
    pulso: bruto.pulso !== false,
    aoZerar: acoes,
    segurar: bruto.segurar === true,
    zerado: bruto.zerado === true,
  }
}

/** A chave `mesa.cronometros`. Não é lista = `null` (nada guardado); item torto sai sozinho. */
export function lerCronometrosGuardados(bruto: unknown): Cronometro[] | null {
  if (!Array.isArray(bruto)) return null
  const lidos: Cronometro[] = []
  const ids = new Set<string>()
  for (const item of bruto) {
    const cronometro = lerCronometroGuardado(item)
    if (cronometro === null || ids.has(cronometro.id)) continue
    ids.add(cronometro.id)
    lidos.push(cronometro)
    if (lidos.length === CRONOMETROS_MAX) break
  }
  return lidos
}

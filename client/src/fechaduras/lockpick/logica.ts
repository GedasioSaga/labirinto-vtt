import { geradorDaSemente, METAS_COM_RELOGIO } from '../../lib/fechaduras/roboDeGente'
import type { DificuldadeDaFechadura, Fechadura } from '../../lib/fechaduras/tipos'
import type { MetasDoTipo } from '../tipos'

/**
 * LOCK PICK (docs/design/fechaduras/PLANO.md, tipo 1; porta simples de
 * madeira): a regra pura do jogo, determinística pela semente (sem DOM).
 *
 * Os pinos sobem um por vez enquanto o jogador SEGURA. Cada pino tem um ponto
 * escondido (a altura em que ele prende); ao chegar lá ele estala e brilha, e
 * fica no ponto só por um instante (a janela). Soltar no ponto trava o pino;
 * soltar antes devolve o pino sem castigo; passar do ponto derruba o pino e
 * gasta uma folga do lock pick. Sem folga, a tentativa falha (aí o host sorteia
 * se o lock pick quebrou). O relógio começa no primeiro toque.
 *
 * A janela é medida em TEMPO (ms no ponto), igual para todos os pinos da
 * dificuldade: o ponto muda de altura e o pino muda de velocidade, mas o
 * instante para reagir é o mesmo, e é ele que a dificuldade encolhe.
 */

export const METAS: MetasDoTipo = METAS_COM_RELOGIO

export interface ConfigDoLockPick {
  pinos: number
  /** Velocidade média do pino subindo, em alturas por segundo (a altura vai de 0 a 1). */
  velocidade: number
  /** Quanto tempo o pino fica no ponto subindo: o instante para soltar. */
  janelaMs: number
  /** Folgas do lock pick: passar do ponto tantas vezes falha a tentativa. */
  escorregoesMax: number
  /** O relógio da tentativa (o mesmo "em até" das metas do plano). */
  limiteMs: number
}

/** Os números de cada dificuldade, ajustados pelo robô que joga como gente (logica.test.ts). */
export const CONFIG_DO_LOCK_PICK: Readonly<Record<DificuldadeDaFechadura, ConfigDoLockPick>> = {
  facil: { pinos: 3, velocidade: 0.5, janelaMs: 440, escorregoesMax: 4, limiteMs: 45_000 },
  normal: { pinos: 4, velocidade: 0.6, janelaMs: 288, escorregoesMax: 3, limiteMs: 60_000 },
  dificil: { pinos: 5, velocidade: 0.7, janelaMs: 259, escorregoesMax: 4, limiteMs: 90_000 },
}

/** Pausas entre um pino e o próximo (o pino travando, caindo ou voltando). */
export const PAUSA_DO_TRAVAR_MS = 320
export const PAUSA_DO_ESCORREGAO_MS = 520
export const PAUSA_DO_VOLTAR_MS = 220

/** O ponto de cada pino sorteia entre estas alturas. */
const ALVO_MIN = 0.4
const ALVO_MAX = 0.74
/** A velocidade de cada pino varia até isto para cima ou para baixo da média. */
const VARIACAO_DA_VELOCIDADE = 0.12
/** O teto do alargar (a ficha ágil): no máximo 25% a mais de janela. */
export const ALARGAR_MAX = 0.25

export interface PinoDoLockPick {
  /** A altura em que o pino prende (0 a 1). */
  alvo: number
  /** Alturas por segundo enquanto sobe. */
  velocidade: number
  /** Quanto de altura o ponto ocupa acima do alvo (a janela em tempo vezes a velocidade). */
  janela: number
}

export type FaseDoLockPick = 'parado' | 'subindo' | 'travando' | 'escorregando' | 'voltando' | 'aberta' | 'falhou'

export interface PartidaDoLockPick {
  config: ConfigDoLockPick
  pinos: readonly PinoDoLockPick[]
  /** O pino da vez = quantos já travaram. */
  atual: number
  /** A altura do pino da vez (0 a 1). */
  altura: number
  /** A altura de onde o pino começou a cair (escorregando ou voltando). */
  alturaDaQueda: number
  fase: FaseDoLockPick
  /** Quanto falta da pausa da fase (travando, escorregando, voltando). */
  esperaMs: number
  escorregoes: number
  tempoMs: number
  comecou: boolean
  /** O pino da vez está no ponto (estalou e ainda não passou). */
  noPonto: boolean
  /** Quantas vezes o jogador apertou para erguer. */
  toques: number
  motivo: 'escorregoes' | 'tempo' | null
}

export type EventoDoLockPick = 'subiu' | 'ponto' | 'travou' | 'voltou' | 'escorregou' | 'abriu' | 'falhou'

export interface PassoDoLockPick {
  partida: PartidaDoLockPick
  eventos: EventoDoLockPick[]
}

export interface OpcoesDaPartida {
  /** A ficha ágil: fração a mais de janela (0 a ALARGAR_MAX). A tela passa o `alargarDoAtributo` da ficha (`lib/fechaduras/atributo.ts`). */
  alargar?: number
}

export function criarPartida(fechadura: Fechadura, semente: number, opcoes: OpcoesDaPartida = {}): PartidaDoLockPick {
  const config = CONFIG_DO_LOCK_PICK[fechadura.dificuldade]
  const sortear = geradorDaSemente(semente)
  const alargar = 1 + Math.min(ALARGAR_MAX, Math.max(0, opcoes.alargar ?? 0))
  const pinos = Array.from({ length: config.pinos }, (): PinoDoLockPick => {
    const alvo = ALVO_MIN + sortear() * (ALVO_MAX - ALVO_MIN)
    const velocidade = config.velocidade * (1 - VARIACAO_DA_VELOCIDADE + sortear() * 2 * VARIACAO_DA_VELOCIDADE)
    return { alvo, velocidade, janela: (config.janelaMs / 1000) * velocidade * alargar }
  })
  return { config, pinos, atual: 0, altura: 0, alturaDaQueda: 0, fase: 'parado', esperaMs: 0, escorregoes: 0, tempoMs: 0, comecou: false, noPonto: false, toques: 0, motivo: null }
}

export function terminou(partida: PartidaDoLockPick): boolean {
  return partida.fase === 'aberta' || partida.fase === 'falhou'
}

/** Começa a erguer o pino da vez. Só vale com o pino parado embaixo (segurar depois de cair não ergue: solte e aperte de novo). */
export function apertar(partida: PartidaDoLockPick): PassoDoLockPick {
  if (partida.fase !== 'parado') return { partida, eventos: [] }
  return { partida: { ...partida, fase: 'subindo', altura: 0, noPonto: false, comecou: true, toques: partida.toques + 1 }, eventos: ['subiu'] }
}

/** Solta: no ponto trava o pino; antes do ponto, o pino volta sem castigo. */
export function soltar(partida: PartidaDoLockPick): PassoDoLockPick {
  if (partida.fase !== 'subindo') return { partida, eventos: [] }
  if (!partida.noPonto) {
    return { partida: { ...partida, fase: 'voltando', esperaMs: PAUSA_DO_VOLTAR_MS, alturaDaQueda: partida.altura }, eventos: ['voltou'] }
  }
  const atual = partida.atual + 1
  if (atual >= partida.pinos.length) {
    return { partida: { ...partida, atual, fase: 'aberta', noPonto: false, motivo: null }, eventos: ['travou', 'abriu'] }
  }
  return { partida: { ...partida, atual, altura: 0, fase: 'travando', esperaMs: PAUSA_DO_TRAVAR_MS, noPonto: false }, eventos: ['travou'] }
}

/** Anda `ms` no tempo do jogo. O pino que passa do ponto cai no instante exato, mesmo num passo longo. */
export function avancar(partida: PartidaDoLockPick, ms: number): PassoDoLockPick {
  if (terminou(partida) || ms <= 0) return { partida, eventos: [] }
  const eventos: EventoDoLockPick[] = []
  let p: PartidaDoLockPick = { ...partida }
  const limite = p.config.limiteMs
  // Antes do primeiro toque, o relógio não anda.
  let resta = p.comecou ? Math.min(ms, limite - p.tempoMs) : ms
  if (p.comecou) p.tempoMs += resta
  while (resta > 0 && !terminou(p)) {
    if (p.fase === 'subindo') {
      const pino = p.pinos[p.atual]
      const topo = pino.alvo + pino.janela
      const ateOTopo = ((topo - p.altura) / pino.velocidade) * 1000
      if (ateOTopo > resta) {
        const antes = p.altura
        p.altura += (pino.velocidade * resta) / 1000
        if (antes < pino.alvo && p.altura >= pino.alvo) {
          p.noPonto = true
          eventos.push('ponto')
        }
        resta = 0
        break
      }
      // Passou do ponto: o pino cai e a folga vai.
      if (!p.noPonto) eventos.push('ponto')
      resta -= ateOTopo
      p.altura = topo
      p.alturaDaQueda = topo
      p.noPonto = false
      p.escorregoes += 1
      eventos.push('escorregou')
      if (p.escorregoes >= p.config.escorregoesMax) {
        p.fase = 'falhou'
        p.motivo = 'escorregoes'
        eventos.push('falhou')
        break
      }
      p.fase = 'escorregando'
      p.esperaMs = PAUSA_DO_ESCORREGAO_MS
      continue
    }
    if (p.fase === 'travando' || p.fase === 'escorregando' || p.fase === 'voltando') {
      const passo = Math.min(resta, p.esperaMs)
      p.esperaMs -= passo
      resta -= passo
      if (p.fase !== 'travando') {
        const pausa = p.fase === 'escorregando' ? PAUSA_DO_ESCORREGAO_MS : PAUSA_DO_VOLTAR_MS
        p.altura = p.alturaDaQueda * (p.esperaMs / pausa)
      }
      if (p.esperaMs <= 0) {
        p.fase = 'parado'
        p.altura = 0
        p.esperaMs = 0
      }
      continue
    }
    // Parado: só o relógio anda.
    resta = 0
  }
  if (!terminou(p) && p.comecou && p.tempoMs >= limite) {
    p.fase = 'falhou'
    p.motivo = 'tempo'
    p.noPonto = false
    eventos.push('falhou')
  }
  return { partida: p, eventos }
}

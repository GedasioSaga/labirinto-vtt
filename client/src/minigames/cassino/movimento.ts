import { ASSENTAR_MS } from '../../regras/cassino/ritmo'

/**
 * O MOVIMENTO DO ROLO, em conta pura: a tela pinta e o gráfico da prova mede a mesma função.
 *
 * O rolo recua um tico antes de arrancar, corre em velocidade constante, freia nos últimos símbolos e PARA NO LUGAR com um
 * tranco que balança e assenta. O tempo de parada é o do `regras/cassino/ritmo.ts`; a distância fecha num símbolo inteiro, então
 * a janela que o mestre sorteou chega certinha na hora do som.
 *
 * Posição em símbolos: cresce para baixo, e o inteiro é símbolo centrado.
 */

/** Símbolos por segundo na corrida. */
export const VELOCIDADE = 21
/** Velocidade na hora em que bate no lugar: o que dá peso ao tranco. */
const VELOCIDADE_DA_BATIDA = 9
export const ARRANQUE_MS = 240
/** Quanto recua antes de arrancar. */
const RECUO = 0.32
/** Símbolos percorridos freando. */
const FREADA = 2.5
export const FREADA_MS = (2 * FREADA * 1000) / (VELOCIDADE + VELOCIDADE_DA_BATIDA)
/** O balanço depois da batida: frequência e quanto cada segundo apaga. */
const BALANCO_RAD_S = 24
const APAGA_POR_S = 13
const ANDOU_NO_ARRANQUE = (VELOCIDADE * ARRANQUE_MS) / 1000 / 2 - RECUO

export interface PlanoDoRolo {
  /** Onde estava parado. */
  de: number
  /** Quando ele bate no lugar, em ms desde a puxada, e em que símbolo. Ausente = ainda não se sabe: corre sem parar. */
  parada?: { emMs: number; em: number }
}

const correndo = (de: number, t: number): number => {
  if (t <= 0) return de
  if (t >= ARRANQUE_MS) return de + ANDOU_NO_ARRANQUE + (VELOCIDADE * (t - ARRANQUE_MS)) / 1000
  // Aceleração constante com um tranco para trás no começo, que se esgota antes da metade.
  const s = t / ARRANQUE_MS
  return de + ((VELOCIDADE * ARRANQUE_MS) / 2000) * s * s - RECUO * Math.sin((Math.PI / 2) * Math.min(1, s * 2.4))
}

/** Fecha a parada: `querEmMs` empurrado o bastante para a corrida terminar num símbolo inteiro (no máximo um símbolo, ~48 ms). */
export function planejarParada(de: number, querEmMs: number): { emMs: number; em: number } {
  const freiaEm = Math.max(ARRANQUE_MS, querEmMs - FREADA_MS)
  const livre = correndo(de, freiaEm) + FREADA
  const em = Math.ceil(livre - 1e-6)
  return { em, emMs: freiaEm + ((em - livre) * 1000) / VELOCIDADE + FREADA_MS }
}

export function posicaoDoRolo({ de, parada }: PlanoDoRolo, t: number): number {
  if (parada === undefined) return correndo(de, t)
  const freiaEm = parada.emMs - FREADA_MS
  if (t < freiaEm) return correndo(de, t)
  if (t < parada.emMs) {
    const s = (t - freiaEm) / 1000
    const desacelera = ((VELOCIDADE - VELOCIDADE_DA_BATIDA) * 1000) / FREADA_MS
    return parada.em - FREADA + VELOCIDADE * s - (desacelera * s * s) / 2
  }
  const s = (t - parada.emMs) / 1000
  if (s * 1000 >= ASSENTAR_MS) return parada.em
  return parada.em + (VELOCIDADE_DA_BATIDA / BALANCO_RAD_S) * Math.exp(-APAGA_POR_S * s) * Math.sin(BALANCO_RAD_S * s)
}

/** O que há na fita da tela: uma volta de símbolos, a janela no alto e três repetidos no fim para a emenda não aparecer. */
export const VOLTA = 32

/** Em que casa da fita está o símbolo do alto da janela, com o rolo na posição `p`. A fita desce, então o índice volta. */
export const casaDoAlto = (p: number): number => {
  const resto = ((p % VOLTA) + VOLTA) % VOLTA
  return resto === 0 ? 0 : VOLTA - resto
}

/** A alavanca: do dedo ao braço. `puxada` vai de 0 (em pé) a 1 (embaixo). */
export const CURSO_DA_ALAVANCA_PX = 190
/** Daqui para baixo a puxada valeu, e o rolo arranca quando ela bate no fundo. */
export const PUXOU = 0.82

/** Do quanto o dedo desceu ao quanto o braço desce: passando do fim, resiste em vez de parar seco. */
export function puxadaDoDedo(desceuPx: number): number {
  const cru = desceuPx / CURSO_DA_ALAVANCA_PX
  if (cru <= 0) return Math.max(-0.04, cru * 0.2)
  return cru <= 1 ? cru : 1 + (1 - 1 / (1 + (cru - 1) * 2)) * 0.05
}

/** A volta da alavanca solta: mola que passa do ponto uma vez e assenta. `s` em segundos desde que soltou. */
export function alavancaVoltando(de: number, s: number): number {
  return de * Math.exp(-9 * s) * Math.cos(13 * s)
}

import { trechoDaFonte, type FonteDoSom } from '../../biblioteca'
import type { BufferAoVivo, ContextoAoVivo, GanhoAoVivo } from '../motor'

// Saiu de lib/sons/aoVivo/motor.ts (Fase 3 da arrumação): o trecho de A até B
// de cada arquivo, o laço no cruzamento por zero e o envelope que desce em B.

/** Quanto, para cada lado de A e de B, se procura o cruzamento por zero da volta do loop decodificado. */
const JANELA_DO_CRUZAMENTO_S = 0.01

/**
 * O trecho conferido de novo (a fonte pode ter vindo da rede, e o jogador
 * monta a dele): o torto vira o som inteiro, como no motor do YouTube.
 */
export function trechoConferido(fonte: FonteDoSom): { inicioS: number; fimS: number | undefined } {
  const { inicioS, fimS } = trechoDaFonte(fonte)
  const inicio = Number.isFinite(inicioS) && inicioS > 0 ? inicioS : 0
  return { inicioS: inicio, fimS: fimS !== undefined && Number.isFinite(fimS) && fimS > inicio ? fimS : undefined }
}

/** De A até B, em segundos do arquivo. */
export interface Trecho {
  readonly inicioS: number
  /** Infinito no arquivo sem duração no cabeçalho e sem B; NaN no que não tem duração válida. */
  readonly fimS: number
}

/**
 * O trecho que ESTE arquivo tem: B depois do fim (ou ausente) = até o fim; A
 * no fim ou depois = o som inteiro (quem toca ouve alguma coisa, em vez de um
 * toque mudo que "terminou" na hora). Duração 0 ou NaN dá o trecho do 0 com o
 * tamanho dela, e `deslocamentoDeInicio` decide como fazia sem trecho.
 */
export function trechoNoArquivo(inicioS: number, fimS: number | undefined, duracaoS: number): Trecho {
  const fim = Math.min(fimS ?? duracaoS, duracaoS)
  return inicioS < fim ? { inicioS, fimS: fim } : { inicioS: 0, fimS: duracaoS }
}

/** O trecho é o arquivo todo: o laço e o fim naturais servem, sem relógio nem envelope. */
export function ehOArquivoInteiro(trecho: Trecho, duracaoS: number): boolean {
  return trecho.inicioS === 0 && !(trecho.fimS < duracaoS)
}

/** No 1º canal, a amostra `indice` é onde a onda cruza o zero subindo. */
function cruzaSubindo(amostras: Float32Array, indice: number): boolean {
  if (indice < 1 || indice >= amostras.length) return false
  return amostras[indice - 1] < 0 && amostras[indice] >= 0
}

/**
 * O cruzamento por zero subindo mais perto de `alvoS`, até
 * `JANELA_DO_CRUZAMENTO_S` para cada lado, no 1º canal. A e B cruzando no
 * mesmo sentido, a onda segue na volta do loop em vez de saltar. Sem as
 * amostras, ou sem cruzamento na janela, o próprio alvo.
 */
function cruzamentoPorZero(buffer: BufferAoVivo, alvoS: number): number {
  if (buffer.getChannelData === undefined || buffer.numberOfChannels < 1 || !(buffer.duration > 0)) return alvoS
  const amostras = buffer.getChannelData(0)
  const quadrosPorSegundo = buffer.length / buffer.duration
  const centro = Math.round(alvoS * quadrosPorSegundo)
  const janela = Math.round(JANELA_DO_CRUZAMENTO_S * quadrosPorSegundo)
  for (let distancia = 0; distancia <= janela; distancia++) {
    if (cruzaSubindo(amostras, centro - distancia)) return (centro - distancia) / quadrosPorSegundo
    if (cruzaSubindo(amostras, centro + distancia)) return (centro + distancia) / quadrosPorSegundo
  }
  return alvoS
}

/** O laço do loop decodificado: A e B encaixados no cruzamento por zero, se ainda sobra laço (senão, os exatos). */
export function lacoDecodificado(buffer: BufferAoVivo, trecho: Trecho): Trecho {
  const inicioS = Math.max(0, cruzamentoPorZero(buffer, trecho.inicioS))
  const fimS = Math.min(buffer.duration, cruzamentoPorZero(buffer, trecho.fimS))
  return inicioS < fimS ? { inicioS, fimS } : trecho
}

/** Um ganho só do trecho, entre a fonte e o do volume: o volume e o Mudo mexem no outro sem apagar a descida em B. */
export function ligarEnvelope<N>(ctx: ContextoAoVivo<N>, ganho: N): GanhoAoVivo<N> & N {
  const envelope = ctx.createGain()
  envelope.gain.setValueAtTime(1, ctx.currentTime)
  envelope.connect(ganho)
  return envelope
}

/**
 * O envelope do trecho no relógio do áudio: desce até 0 em `descidaS`,
 * terminando daqui a `restanteS` (em B); `subidaS` > 0 começa subindo do 0
 * (a volta do loop). Trecho curto divide o tempo entre a subida e a descida.
 */
export function programarEnvelope<N>(envelope: GanhoAoVivo<N>, ctx: ContextoAoVivo<N>, restanteS: number, descidaS: number, subidaS: number): void {
  const { gain } = envelope
  const agoraS = ctx.currentTime
  const restante = Math.max(0, restanteS)
  const subida = Math.min(subidaS, restante / 2)
  const descida = Math.min(descidaS, restante / 2)
  gain.cancelScheduledValues(agoraS)
  if (subida > 0) {
    gain.setValueAtTime(0, agoraS)
    gain.linearRampToValueAtTime(1, agoraS + subida)
  } else {
    gain.setValueAtTime(1, agoraS)
  }
  if (!Number.isFinite(restante)) return
  gain.setValueAtTime(1, agoraS + restante - descida)
  gain.linearRampToValueAtTime(0, agoraS + restante)
}

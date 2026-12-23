/**
 * OS TRÊS SONS DO JOGADOR (pedido do dono, 23/12/2026: "modificarem a música ambiente, efeito sonoro e efeito de sala"):
 * cada fonte de som da tela dele é de UM canal, e cada canal tem volume e liga/desliga próprios, multiplicados pelo
 * volume geral. A escolha é só do aparelho de quem ouve: o mestre não sabe dela, e as telas sem os três controles (o
 * mestre, a TV) ficam no neutro, que não muda nada.
 *
 *  - `musica`: a música ambiente, o fundo que fica tocando (a trilha e o ambiente que o mestre repete, o YouTube, a
 *    música da dança);
 *  - `efeitos`: o que acontece (o som avulso do mestre, a batalha, os jogos, os enigmas, as cenas, o item, o dado);
 *  - `sala`: o que o lugar faz (a chuva e o trovão, os objetos que fazem som, o som que vem pela porta, as portas).
 */

import type { ParteDosSons } from '../lib/sons/biblioteca'

export type CanalDeSom = 'musica' | 'efeitos' | 'sala'
/** Na ordem da tela. */
export const CANAIS_DE_SOM: readonly CanalDeSom[] = ['musica', 'efeitos', 'sala']

export interface AjusteDoCanal {
  /** 0 a 1, na escala da barra; vezes o volume geral, antes da curva de cada fonte. */
  volume: number
  ligado: boolean
}

export type CanaisDeSom = Readonly<Record<CanalDeSom, AjusteDoCanal>>

/** Tudo em 100% e ligado: quem nunca mexeu ouve igual a antes dos canais. */
export const CANAIS_NEUTROS: CanaisDeSom = {
  musica: { volume: 1, ligado: true },
  efeitos: { volume: 1, ligado: true },
  sala: { volume: 1, ligado: true },
}

/** O volume e o mudo de uma tela (a forma do `somStore`, sem importar a store). */
interface VolumeEMudo {
  volume: number
  mudo: boolean
}

/** O volume e o mudo que valem para uma fonte do canal: o geral vezes o canal; desligado é mudo. */
export function noCanal(geral: VolumeEMudo, canais: CanaisDeSom, canal: CanalDeSom): VolumeEMudo {
  const { volume, ligado } = canais[canal]
  return { volume: geral.volume * volume, mudo: geral.mudo || !ligado }
}

function isRecord(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null
}

function lerAjuste(valor: unknown): AjusteDoCanal {
  const { volume, ligado } = isRecord(valor) ? valor : {}
  return {
    volume: typeof volume === 'number' && Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 1,
    ligado: typeof ligado === 'boolean' ? ligado : true,
  }
}

/** O que estava guardado no aparelho; o que falta ou veio torto volta ao neutro, campo a campo. */
export function lerCanais(valor: unknown): CanaisDeSom {
  const guardado = isRecord(valor) ? valor : {}
  return { musica: lerAjuste(guardado.musica), efeitos: lerAjuste(guardado.efeitos), sala: lerAjuste(guardado.sala) }
}

/** A partir daqui, em segundos, um som do mestre que não se repete já é fundo (uma faixa inteira), e não um efeito. */
export const MUSICA_A_PARTIR_DE_S = 30

export interface SomDoMestre {
  loop: boolean
  /** O tamanho do que toca (o trecho, se houver); `null` = ainda não se sabe. */
  duracaoS: number | null
  /** De que parte da aba Sons o mestre tocou; ausente = a mensagem não disse (o mestre até a 0.6.58). */
  parte?: ParteDosSons
}

const CANAL_DA_PARTE: Readonly<Record<ParteDosSons, 'musica' | 'efeitos'>> = { musicas: 'musica', efeitos: 'efeitos' }

/**
 * O canal do som que o mestre manda (`som.tocar`): o da parte da aba Sons de onde ele tocou. Músicas é a música
 * ambiente, Efeitos sonoros são os efeitos, repita ou não e dure quanto durar.
 *
 * Sem a parte (o mestre até a 0.6.58) vale o que se ouve: o que se repete até parar, ou dura como uma faixa, é música;
 * o curto é efeito. Sem saber nem o tamanho conta como música, que é o que quase sempre é; quem toca não deixa soar
 * nada por essa conta antes de o tamanho chegar (`lib/sons/aoVivo/motor.ts`, `lib/sons/youtube/motorDoYoutube.ts`).
 */
export function canalDoSomDoMestre({ loop, duracaoS, parte }: SomDoMestre): 'musica' | 'efeitos' {
  if (parte !== undefined) return CANAL_DA_PARTE[parte]
  return loop || duracaoS === null || duracaoS >= MUSICA_A_PARTIR_DE_S ? 'musica' : 'efeitos'
}

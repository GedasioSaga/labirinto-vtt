/**
 * OS RAIOS DA ATMOSFERA (31/12/2026): quando cai cada um, com que força e quanto o trovão demora saem do relógio de parede, iguais em toda
 * tela, sem mensagem. ONDE cai só o mestre sabe, e a rede conta só a quem vê o lugar (`net/sessao/raiosNaSessao.ts`). Pura.
 *
 * O CLARÃO NUNCA PISCA MAIS DE 3 VEZES NUM SEGUNDO: cada um tem dois pulsos, e um novo só começa 1 s depois do anterior, venha do relógio ou
 * do clique do mestre. Com "menos movimento", o céu clareia devagar e pouco, sem pulso.
 */
import { sorteioDoFogo } from '../chuvaDeFogo'
import { RAIOS_POR_MINUTO_MAX } from './limites'

/** A parte da janela em que o raio pode cair: o resto é o descanso que garante o segundo entre dois clarões. */
const FOLGA_DA_JANELA = 0.6
const FORCA_MINIMA = 0.45
/** O trovão chega depois do clarão, em segundos: o raio perto quase junto, o longe bem depois. */
const ATRASO_DO_TROVAO_S = [0.25, 3.6] as const

export interface RaioDoCeu {
  /** O número da janela: o mesmo em toda tela. */
  readonly numero: number
  /** Em segundos do relógio de parede. */
  readonly inicio: number
  /** 0.45 a 1. */
  readonly forca: number
  /** Quanto o trovão demora, em segundos. */
  readonly atraso: number
}

/** O raio da janela em que `t` (s) está; `null` = a atmosfera não tem raio. */
export function raioDaJanela(t: number, porMinuto: number): RaioDoCeu | null {
  if (!(porMinuto > 0)) return null
  const janela = 60 / Math.min(RAIOS_POR_MINUTO_MAX, porMinuto)
  const numero = Math.floor(t / janela)
  const forca = FORCA_MINIMA + (1 - FORCA_MINIMA) * sorteioDoFogo(numero, 0, 12)
  return { numero, inicio: (numero + FOLGA_DA_JANELA * sorteioDoFogo(numero, 0, 11)) * janela, forca, atraso: atrasoDoTrovao(forca, sorteioDoFogo(numero, 0, 13)) }
}

export function atrasoDoTrovao(forca: number, sorteio: number): number {
  const [perto, longe] = ATRASO_DO_TROVAO_S
  return perto + (longe - perto) * (1 - forca) * (0.5 + 0.5 * sorteio)
}

// ---------- o clarão ----------

/** O menor tempo entre o começo de dois clarões, em segundos. */
export const ENTRE_CLAROES_S = 1
export const DURA_O_CLARAO_S = 0.9
/** A subida e a descida do clarão de quem pediu menos movimento, em segundos, e quanto dele sobra. */
const CALMO = { sobeS: 1.5, desceS: 1.5, quanto: 0.3 } as const

const pulso = (t: number, centro: number, sobe: number, desce: number): number => Math.max(0, t < centro ? 1 - (centro - t) / sobe : 1 - (t - centro) / desce)

/** O brilho do céu `t` segundos depois de o raio cair, de 0 a 1: dois pulsos e a cauda. */
export function brilhoDoClarao(t: number, semMovimento = false): number {
  if (t < 0) return 0
  if (semMovimento) return CALMO.quanto * Math.min(1, t / CALMO.sobeS) * Math.min(1, Math.max(0, 1 - (t - CALMO.sobeS) / CALMO.desceS))
  if (t > DURA_O_CLARAO_S) return 0
  const cauda = t > 0.28 ? 0.38 * (1 - (t - 0.28) / (DURA_O_CLARAO_S - 0.28)) ** 2 : 0
  return Math.max(pulso(t, 0.04, 0.04, 0.12), 0.72 * pulso(t, 0.26, 0.07, 0.16), cauda)
}

export const duraOClarao = (semMovimento: boolean): number => (semMovimento ? CALMO.sobeS + CALMO.desceS : DURA_O_CLARAO_S)

export interface PortaoDoClarao {
  /** `true` = este clarão pode acender; `false` = cedo demais depois do anterior. */
  readonly passa: (t: number, semMovimento?: boolean) => boolean
}

/** Uma por tela: segura o clarão que viria cedo demais. O raio que ela segura ainda risca o céu, sem o clarão. */
export function criarPortaoDoClarao(): PortaoDoClarao {
  let ultimo = -Infinity
  return {
    passa(t, semMovimento = false) {
      if (t - ultimo < (semMovimento ? duraOClarao(true) : ENTRE_CLAROES_S)) return false
      ultimo = t
      return true
    },
  }
}

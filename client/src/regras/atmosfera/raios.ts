/**
 * OS RAIOS DA ATMOSFERA (31/12/2026): quando cai cada um, com que força e quanto o trovão demora saem do relógio de parede, iguais em toda
 * tela, sem mensagem. ONDE cai só o mestre sabe, e a rede conta só a quem vê o lugar (`net/sessao/raiosNaSessao.ts`). Pura.
 *
 * A TELA NUNCA PISCA MAIS DE 3 VEZES NUM SEGUNDO: cada raio tem dois pulsos, no céu e em volta dele, e o seguinte espera 1 s na fila
 * (`criarFilaDosRaios`), venha do relógio, do clique do mestre ou de um lugar que chegou tarde. Com "menos movimento", o céu clareia devagar e
 * pouco, sem pulso, e a fila anda a cada 3 s.
 */
import { sorteioDoFogo } from '../sorteioDoFogo'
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

/** O trovão de quem sabe onde o raio caiu, a `casas` dele: perto, forte e quase junto; longe, baixo e bem depois. */
export function trovaoNaDistancia(casas: number): { readonly forca: number; readonly atraso: number } {
  return { forca: 0.4 + 0.6 * Math.exp(-casas / 25), atraso: Math.min(ATRASO_DO_TROVAO_S[1], 0.2 + 0.045 * casas) }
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

/** Quantos raios esperam a vez, e até quando: o mestre clicando sem parar não deixa a tela caindo raio depois que ele parou. */
const NA_FILA = 3
const ESPERA_S = 10

export interface FilaDosRaios<T> {
  /** `false` = a fila está cheia, e este não cai. */
  readonly entrar: (raio: T, t: number) => boolean
  /** O próximo raio, se o anterior já parou de piscar; `null` = ninguém agora. */
  readonly sair: (t: number, semMovimento: boolean) => T | null
  readonly vazia: () => boolean
}

/** Uma por tela, e todo raio passa por ela: é o que segura o limite de 3 piscadas. */
export function criarFilaDosRaios<T>(): FilaDosRaios<T> {
  let ultimo = -Infinity
  let fila: readonly { readonly raio: T; readonly desde: number }[] = []
  // A aba escondida para de desenhar: o que ficou esperando nela já passou.
  const esquecer = (t: number): void => {
    fila = fila.filter(({ desde }) => t - desde < ESPERA_S)
  }
  return {
    entrar(raio, t) {
      esquecer(t)
      if (fila.length >= NA_FILA) return false
      fila = [...fila, { raio, desde: t }]
      return true
    },
    sair(t, semMovimento) {
      const passou = t - ultimo
      // `passou` negativo = o relógio da máquina voltou atrás.
      if (fila.length === 0 || (passou >= 0 && passou < (semMovimento ? duraOClarao(true) : ENTRE_CLAROES_S))) return null
      esquecer(t)
      const [proximo, ...resto] = fila
      if (proximo === undefined) return null
      fila = resto
      ultimo = t
      return proximo.raio
    },
    vazia: () => fila.length === 0,
  }
}

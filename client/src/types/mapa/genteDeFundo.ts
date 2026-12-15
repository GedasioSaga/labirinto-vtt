/**
 * GENTE DE FUNDO, o que o mestre monta numa área (R1.1 e R1.2 da rotina de NPC,
 * `docs/planos/imersao/ROTINA-ARQUITETURA.md` §5): quanta gente, o que ela faz, quanto de cada
 * hora e o susto. Cada efeito liga e desliga, com valor (regra do dono). Os campos entram em
 * `AreaDeGente` (`types/mapa/vida.ts`) como opcionais: ausente = o padrão daqui, e o mapa de
 * antes abre e grava igual. Nada daqui vai ao jogador (`MapData.gente` é `fica` no recorte).
 */

/** Pouca, Média ou Cheia (o protótipo, `docs/design/imersao/rotina/gente.js`). */
export const NIVEIS_DA_GENTE = ['pouca', 'media', 'cheia'] as const
export type NivelDaGente = (typeof NIVEIS_DA_GENTE)[number]

/** Quantos figurantes cada nível quer, de Dia. */
export const QUANTIDADE_DO_NIVEL: Readonly<Record<NivelDaGente, number>> = { pouca: 12, media: 24, cheia: 40 }

/** O nível da área nova (o protótipo: `nivel: 'media'`). */
export const NIVEL_DA_GENTE_PADRAO: NivelDaGente = 'media'

/** O que a gente faz: passeia pela sala, assiste a algo, trabalha perto dos móveis ou faz fila num balcão. */
export const FAZERES_DA_GENTE = ['passeia', 'assiste', 'trabalha', 'fila'] as const
export type FazerDaGente = (typeof FAZERES_DA_GENTE)[number]

export const FAZER_DA_GENTE_PADRAO: FazerDaGente = 'passeia'

/**
 * A HORA DO DIA escala a gente: quanto da quantidade fica de Dia, de Tarde e de Noite, em %. Desligada, a
 * quantidade vale o dia inteiro.
 */
export interface GenteNaHora {
  ligada: boolean
  dia: number
  tarde: number
  noite: number
}

export const GENTE_NA_HORA_PADRAO: Readonly<GenteNaHora> = { ligada: true, dia: 100, tarde: 60, noite: 10 }
export const PORCENTAGEM_MAXIMA_DA_HORA = 100

/** O SUSTO (tiro, luta, alarme, o botão do mestre): a gente corre para longe e volta aos poucos em `volta` segundos. */
export interface SustoDaGente {
  ligado: boolean
  /** Em segundos: quando acaba, todos já voltaram a fazer o que faziam. */
  volta: number
}

export const SUSTO_DA_GENTE_PADRAO: Readonly<SustoDaGente> = { ligado: true, volta: 60 }
export const VOLTA_MINIMA_DO_SUSTO = 10
export const VOLTA_MAXIMA_DO_SUSTO = 180

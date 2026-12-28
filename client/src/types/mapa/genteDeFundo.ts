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

/**
 * SENTA (Cidade viva, parte 1, C3; o dono em 17/12/2026: "os npcs interagissem com a cadeira e mesa tipo na loja eles
 * se sentam na cadeira"). Liga por cima do que a área faz (não é um 5º fazer): cada vez que um figurante escolhe o que
 * fazer, com `chance`% ele procura um assento livre da sala (`regras/vida/assentos.ts`), anda até a chegada, desliza
 * até o lugar e fica sentado de `minS` a `maxS` segundos, olhando para a mesa. No máximo `quantos`% da área sentam ao
 * mesmo tempo. Sem assento livre, faz o que a área faz. Ausente = desligado: o mapa de antes abre e grava igual.
 */
export interface SentaDaGente {
  ligado: boolean
  /** % de cada escolha que vai sentar (0 a 100). */
  chance: number
  /** % da área que pode estar sentada ao mesmo tempo (0 a 100). */
  quantos: number
  /** Quanto fica sentado, em segundos: sorteado entre os dois a cada vez. */
  minS: number
  maxS: number
}

export const SENTA_DA_GENTE_PADRAO: Readonly<SentaDaGente> = { ligado: false, chance: 60, quantos: 75, minS: 20, maxS: 90 }
/** Quem liga o Senta no painel começa com isto (os números do padrão, ligado). */
export const SENTA_LIGADO: Readonly<SentaDaGente> = { ...SENTA_DA_GENTE_PADRAO, ligado: true }
export const TEMPO_MINIMO_SENTADO_S = 5
export const TEMPO_MAXIMO_SENTADO_S = 300

/**
 * VAI E VEM NA RUA (Cidade viva, B5): na rua pintada, com `chance`% quem escolhe um destino só estava de passagem: sai a pé pela
 * beira do mapa ou por uma porta que dá para a rua, e outro entra no lugar. A rua sem beira nem porta não tem vai e vem: sumir no
 * meio dela a jogadora estranharia. Vale para quem passeia, trabalha, assiste ou faz fila; na feira e na
 * festa ninguém está de passagem (`regras/populacao/efetivo.ts`). Desligado, ninguém sai. Só a rua pintada usa: na Sala a gente
 * não vai embora. Mora na zona (`Zona.passagem`).
 */
export interface PassagemDaGente {
  ligada: boolean
  /** % de cada escolha de destino que é ir embora (0 a 100). */
  chance: number
}

export const PASSAGEM_DA_GENTE_PADRAO: Readonly<PassagemDaGente> = { ligada: true, chance: 30 }

/**
 * ABRE E FECHA (ideia 8 do dono, 26/12/2026): a grade, a jaula e o portão que abrem e fecham em jogo. Se está aberto ou fechado
 * mora na versão do objeto (`Prop.mobiliaVersao`), que já viaja e já se desenha; aqui ficam só as regras do mestre. As contas moram
 * em `regras/abreEFecha/`.
 */

/** As regras do mestre para a peça. Presente e sem `desligado` = ligado. Ausente = o objeto de antes, que só enfeita. */
export interface AbreEFecha {
  desligado?: true
  /** Trancado: a mão não abre. A alavanca, o mestre e a chave abrem. */
  trancado?: true
  /** O nome do item da mochila que destranca. */
  chave?: string
  /** A jogadora encostada abre e fecha com a mão. Ausente = só o mestre e a alavanca. */
  jogador?: true
  /** Não empurra quem está embaixo quando fecha. Ausente = empurra. */
  naoEmpurra?: true
  /** Só na ponte: sobe mesmo com gente em cima, e leva quem está nela para a margem. Ausente = espera esvaziar. */
  sobeComGente?: true
  /** A ponte que mandaram erguer com gente em cima: ela sobe sozinha quando esvaziar. */
  espera?: true
  /** O dano proposto ao mestre para quem foi empurrado. Ausente = sem dano. */
  dano?: number
  /** Quanto tempo a peça leva para abrir, em segundos: o peso dela. Ausente = o do tipo. */
  segundos?: number
  /** A força do som, de 0 a 1. Ausente = 1. */
  som?: number
}

/** O que a jogadora recebe da peça que ela vê: nunca a chave, a tranca, o dano nem quem a move. */
export interface PassagemNaTela {
  /** Ela pode abrir e fechar com a mão. */
  toca?: true
  segundos?: number
  som?: number
}

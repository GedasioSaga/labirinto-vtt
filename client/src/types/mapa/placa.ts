/**
 * A PLACA DE PRESSÃO (29/12/2026): o que o mestre escolhe na placa que aciona a lista "Ao acionar" quando alguém pisa. Se está solta ou
 * afundada mora na versão do objeto (`Prop.mobiliaVersao`), que já viaja e já se desenha. As contas moram em `regras/placa/`.
 */

/** As escolhas do mestre. Presente e sem `desligada` = funciona. Ausente = o objeto de antes, que só enfeita. */
export interface PlacaDePressao {
  desligada?: true
  /** Funciona a cada pisada, com o "de novo" da lista (volta, repete ou uma vez só). Ausente = enquanto há peso em cima. */
  porPisada?: true
  /** Quem NÃO pesa. Ausente = pesa. */
  semJogadores?: true
  semNpcs?: true
  semVeiculos?: true
  semObjetos?: true
  /** A escondida continua escondida depois que um jogador pisa. Ausente = ela aparece. */
  naoAparece?: true
  /** A força do som, de 0 a 1. Ausente = 1. */
  som?: number
}

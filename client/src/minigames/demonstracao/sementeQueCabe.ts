/** Sorteios que o exemplo pode recusar: com 2 em 3 servindo, passar de todos é 1 em bilhões. */
const TENTATIVAS = 20

/**
 * O exemplo tem 15 segundos, e o sorteio de um jogo às vezes demora mais (o peixe teimoso). Antes de abrir, a mão joga
 * sem tela a partir da `semente` e fica a primeira partida que serve; as que não servem ninguém vê.
 */
export function sementeQueCabe(semente: number, serve: (semente: number) => boolean): number {
  for (let salto = 0; salto < TENTATIVAS; salto++) if (serve(semente + salto)) return semente + salto
  return semente
}

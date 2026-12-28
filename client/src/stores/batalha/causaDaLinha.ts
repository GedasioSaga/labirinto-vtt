/**
 * DE QUEM É A LINHA QUE A MESA ESCREVE EM NOME DO MESTRE (28/12/2026). O tiro de canhão da jogadora, a armadilha em
 * que ela pisou e o gatilho que o golpe dela disparou têm o mestre de autor: assim ela não os desfaz. Mas não foi ele que
 * fez, e o Ctrl+Z dele não pode tirá-los. A linha guarda então a causa (`CausaDaLinha`, `lib/batalha/registro.ts`).
 *
 * Quem recebe o pedido do jogador (a ponte do host, o passo dele no mapa) embrulha o pedido aqui, e a montagem da linha
 * (`comMudanca`, o `comando` da DBT) lê: nenhum passo do meio precisa levar a causa adiante. Só vale dentro da chamada; o
 * que ela agenda para depois embrulha de novo.
 */
let doJogador = false

export function porCausaDoJogador<T>(fazer: () => T): T {
  const antes = doJogador
  doJogador = true
  try {
    return fazer()
  } finally {
    doJogador = antes
  }
}

/** A causa da linha com o mestre de autor escrita agora; `undefined` = foi gesto dele. */
export function causaDeAgora(): 'jogador' | undefined {
  return doJogador ? 'jogador' : undefined
}

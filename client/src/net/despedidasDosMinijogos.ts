/**
 * AS DESPEDIDAS DOS MINIJOGOS (22/12/2026), lado do mestre: como a última partida acabou para cada jogador (o
 * `encerra`, o desfecho ou o fim). Quem está fora do ar não ouve, e a página que volta sozinha da queda continua com
 * o jogo aberto por cima do mapa. Por isso a conexão nova ouve de novo, mesmo com outra partida já no lugar.
 *
 * Guarda também o que parecia entregue: com a rede morta sem aviso, o mestre manda para uma conexão que já não ouve.
 * Repetir não faz mal: a página só aceita mensagem da partida que está na tela dela.
 */
export interface Despedidas<M> {
  guardar(playerId: string, msg: M): void
  /** O que a conexão nova do jogador ouve. Vazio = nenhuma partida acabou para ele. */
  naVolta(playerId: string): { clientId: string; msg: M }[]
  /** Ele entrou de novo na mesma partida: o fim guardado já não vale. */
  esquecer(playerId: string): void
}

/** `conexaoDe`: a conexão do jogador AGORA; `null` = fora do ar ou esquecido. */
export function criarDespedidas<M>(conexaoDe: (playerId: string) => string | null): Despedidas<M> {
  const porJogador = new Map<string, M>()
  return {
    guardar(playerId, msg) {
      porJogador.set(playerId, msg)
    },
    naVolta(playerId) {
      const clientId = conexaoDe(playerId)
      const msg = porJogador.get(playerId)
      return clientId === null || msg === undefined ? [] : [{ clientId, msg }]
    },
    esquecer(playerId) {
      porJogador.delete(playerId)
    },
  }
}

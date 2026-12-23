/**
 * O MEDIDOR DO PING (22/12/2026, item 38): quanto leva a ida e volta entre esta página e a mesa do mestre. Só a conta: não
 * fala com o socket nem com a tela.
 *
 * Cada `ping` pode ouvir DOIS `pong`: o da sala (o Rust, na hora, sem número) e o da sessão (com o número, depois de o app
 * do mestre ler). Casar o segundo com o ping seguinte mostraria um número baixo demais: por isso cada ping no ar tem
 * número, e o `pong` do que já foi medido não conta.
 */
export interface MedidorDoPing {
  /** O tempo de agora em ms inteiros (a mediana das últimas medidas); `undefined` = nada medido ainda. */
  tempo(): number | undefined
  /** O ping `n` saiu. `aVista: false` = aba escondida ou página presa: o tempo dele não vale, e o de antes também não. */
  aoEnviar(n: number, aVista: boolean): void
  /** Chegou um `pong`. Sem número é o da sala, que responde os pings na ordem: ele é do mais antigo no ar. */
  aoPong(n: number | undefined): void
  /** Socket novo: nada do anterior vale. */
  zerar(): void
}

/** Uma resposta só que demorou (a página carregava alguma coisa) não muda a mediana de três. */
const MEDIDAS_GUARDADAS = 3
/** Um minuto de pings sem resposta: a conexão já caiu muito antes, e a lista não cresce. */
const PINGS_NO_AR_MAX = 30

export function criarMedidorDoPing(agora: () => number = () => performance.now()): MedidorDoPing {
  let noAr: { n: number; saiu: number; aVista: boolean }[] = []
  let medidas: number[] = []
  return {
    tempo: () => [...medidas].sort((a, b) => a - b).at(Math.floor((medidas.length - 1) / 2)),
    aoEnviar(n, aVista) {
      if (!aVista) medidas = []
      noAr = [...noAr, { n, saiu: agora(), aVista }].slice(-PINGS_NO_AR_MAX)
    },
    aoPong(n) {
      const lugar = n === undefined ? 0 : noAr.findIndex((ping) => ping.n === n)
      if (lugar < 0 || lugar >= noAr.length) return
      const { saiu, aVista } = noAr[lugar]
      // Os de antes dele também foram respondidos: o fio não troca a ordem.
      noAr = noAr.slice(lugar + 1)
      if (aVista) medidas = [...medidas, Math.ceil(agora() - saiu)].slice(-MEDIDAS_GUARDADAS)
    },
    zerar() {
      noAr = []
      medidas = []
    },
  }
}

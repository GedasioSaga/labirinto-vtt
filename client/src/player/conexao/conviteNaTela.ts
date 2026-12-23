import { JOGOS_DE_CONVITE, respostaAoConvite, type NomeDoJogoDeConvite } from '../../regras/convite/vidaDoConvite'

/** Qual chamada está na tela. O pino guarda a sessão entre uma chamada e outra (pesca, tiro); a `chamada` as separa. */
export interface ChamadaNaTela {
  sessao: string
  convite: { pinId: string; chamada?: number }
}

/** O que ela disse por último em cada jogo: que está pronta, ou que o jogo não abriu. E como dizer de novo. */
export type ProntosDados = Map<NomeDoJogoDeConvite, { chamada: string; pronto: boolean; repetir(): void }>

export interface MemoriaDosConvites {
  /** Por pino, a última chamada cuja tela ela fechou. */
  readonly telasQueFechou: Map<string, string>
  readonly prontosDados: ProntosDados
}

export const chaveDaChamada = ({ sessao, convite }: ChamadaNaTela): string => `${sessao}#${convite.chamada ?? 1}`

/**
 * O convite chegou: ele abre na tela? Na volta de uma queda o mestre repete o que sabe, e o que ela fez fora do ar vai
 * a ele de novo: a tela que ela fechou fica fechada, e o Pronto que se perdeu sai outra vez.
 * `repetido`: a conexão é nova, e o mestre manda outra vez. `mestreATemPronta`: o que ele acha dela.
 */
export function conviteAbreNaTela(
  memoria: MemoriaDosConvites,
  jogo: NomeDoJogoDeConvite,
  tela: ChamadaNaTela,
  { repetido, mestreATemPronta }: { repetido: boolean; mestreATemPronta: boolean },
  dizerQueFechou: () => void,
): boolean {
  const chave = chaveDaChamada(tela)
  const { pinId } = tela.convite
  const dado = memoria.prontosDados.get(jogo)
  const desta = dado?.chamada === chave ? dado : undefined
  const resposta = respostaAoConvite(JOGOS_DE_CONVITE[jogo], {
    repetido,
    fechou: memoria.telasQueFechou.get(pinId) === chave,
    prontoPerdido: desta !== undefined && desta.pronto !== mestreATemPronta,
  })
  if (resposta === 'dizer que fechou') {
    dizerQueFechou()
    return false
  }
  memoria.telasQueFechou.delete(pinId)
  if (resposta === 'repetir o Pronto') desta?.repetir()
  else if (!repetido) memoria.prontosDados.delete(jogo)
  return true
}

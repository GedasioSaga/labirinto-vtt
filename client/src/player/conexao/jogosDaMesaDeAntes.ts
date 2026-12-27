/**
 * O MESTRE REABRIU A MESA COM ELA NO MEIO DE UM JOGO (27/12/2026). O convite e a partida de cada minijogo só vivem na memória da
 * sala: a mesa nova não os tem, e um pedido de antes ficaria sem resposta. Uma regra só para todos: o `welcome` diz de que mesa ele
 * é e, se for outra, o jogo que ainda esperava o mestre sai da tela, com o aviso por cima do mapa. O que já tinha acabado fica: ela
 * está lendo o resultado. O cassino não entra: as fichas moram no mapa, e a peça reabre (`cassino.voltar`).
 */
import type { PlayerState } from './estado'
import type { ProntosDados } from './conviteNaTela'

/** Quanto o aviso fica: ela pode estar longe da tela enquanto o mestre reabre. */
export const JOGO_PERDIDO_AVISO_MS = 9000

interface JogoNaTela {
  nome: string
  /** Ainda dependia do mestre. */
  noAr: (state: PlayerState) => boolean
  sai: (state: PlayerState) => Partial<PlayerState>
}

/** Minijogo novo entra aqui. */
const JOGOS: readonly JogoNaTela[] = [
  { nome: 'a dança', noAr: ({ danca }) => danca !== undefined && danca.encerrada === undefined && danca.desfecho === undefined, sai: () => ({ danca: undefined }) },
  { nome: 'o incêndio', noAr: ({ fogo }) => fogo !== undefined && fogo.encerrada === undefined && fogo.desfecho === undefined, sai: () => ({ fogo: undefined }) },
  { nome: 'o jogo da bolha', noAr: ({ bolha }) => bolha !== undefined && bolha.encerrada === undefined && bolha.desfecho === undefined, sai: () => ({ bolha: undefined }) },
  { nome: 'a alavanca', noAr: ({ alavanca }) => alavanca !== undefined && alavanca.encerrada === undefined && alavanca.fim === undefined, sai: () => ({ alavanca: undefined }) },
  { nome: 'a pesca', noAr: ({ pesca }) => pesca !== undefined && pesca.encerrada === undefined && !pesca.fimEnviado, sai: () => ({ pesca: undefined }) },
  { nome: 'a barraca de tiro', noAr: ({ tiro }) => tiro !== undefined && tiro.encerrada === undefined, sai: () => ({ tiro: undefined }) },
  { nome: 'a mesa de alquimia', noAr: ({ alquimia }) => alquimia !== undefined, sai: () => ({ alquimia: undefined }) },
  { nome: 'a fechadura', noAr: ({ objeto }) => objeto !== undefined && objeto.desfecho === null && objeto.recusa === null, sai: () => ({ objeto: undefined }) },
  { nome: 'o puzzle', noAr: ({ puzzle }) => puzzle !== undefined && puzzle.resolvido === null && puzzle.fechado === null, sai: () => ({ puzzle: undefined }) },
  {
    nome: 'o jogo de mesa',
    noAr: ({ jogoDeMesa: j }) => j !== undefined && (j.convites.length > 0 || j.mesa !== undefined || (j.partida !== undefined && j.partida.resultado === undefined)),
    sai: ({ jogoDeMesa: j }) => ({ jogoDeMesa: j === undefined ? undefined : { ...j, convites: [], mesa: undefined, partida: j.partida?.resultado === undefined ? undefined : j.partida, aviso: undefined } }),
  },
]

interface ContextoDaMesaReaberta {
  readonly state: PlayerState
  readonly prontosDados: ProntosDados
  nextNoticeId: number
  readonly setState: (patch: Partial<PlayerState>) => void
}

/** A mesa é outra: tira da tela o que se perdeu com a de antes, e diz o que foi. Nada no ar = nada muda. */
export function largarOsJogosDaMesaDeAntes(ctx: ContextoDaMesaReaberta): void {
  // O "Pronto" era para a mesa de antes: o convite novo pergunta de novo.
  ctx.prontosDados.clear()
  const perdidos = JOGOS.filter(({ noAr }) => noAr(ctx.state))
  if (perdidos.length === 0) return
  const id = ctx.nextNoticeId++
  const texto = `O mestre reabriu a mesa, e ${perdidos.map(({ nome }) => nome).join(' e ')} parou no meio. Dá para começar de novo.`
  ctx.setState({ ...perdidos.reduce((patch, { sai }) => ({ ...patch, ...sai(ctx.state) }), {}), jogoPerdido: { id, texto } })
  setTimeout(() => {
    if (ctx.state.jogoPerdido?.id === id) ctx.setState({ jogoPerdido: undefined })
  }, JOGO_PERDIDO_AVISO_MS)
}

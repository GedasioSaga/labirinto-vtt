/** O MAPA DO MUNDO no jogador: a última folha do lugar onde ela está, e as dos mapas que ela pode consultar de outra cena. Quem abre e desenha é `player/mundo/`. */
import { type MundoHostMessage, parseMundoConsulta, parseMundoFolha } from '../../net/protocoloDoMundo'
import type { TravelNotice } from './avisos'
import type { PlayerState } from './estado'

export type MundoRecebido = Omit<MundoHostMessage, 'type'>
export interface MundoParaConsultar extends MundoRecebido { readonly nome: string }
/** Pelo número que o mapa tem nesta conexão. */
export type MundosParaConsultar = Readonly<Record<string, MundoParaConsultar>>

/** Quanto fica, por cima do mapa do mundo, o aviso de que o mestre trouxe o grupo. */
export const AVISO_SOBRE_O_MAPA_MS = 6_000
/** A folha do mundo do lugar onde ela está agora; `undefined` = a cena dela não é um mapa do mundo. */
export const folhaNaTela = (state: Pick<PlayerState, 'folhaDoMundo' | 'place'>): MundoRecebido | undefined => (state.folhaDoMundo?.lugar === state.place ? state.folhaDoMundo : undefined)

function comConsulta(antes: MundosParaConsultar = {}, data: Record<string, unknown>, jogando: boolean): MundosParaConsultar | undefined {
  const msg = parseMundoConsulta(data)
  if (msg === null) return antes
  const { type: _type, folha, ...resto } = msg, { [msg.lugar]: _antes, ...outros } = antes
  // O que acabou sai em qualquer tela: guardado, o botão voltaria com um mapa que o mestre já fechou.
  if (folha === null) return Object.keys(outros).length ? outros : undefined
  return jogando ? { ...antes, [msg.lugar]: { ...resto, folha } } : antes
}

export function criarDespachoDoMundo(ctx: { readonly state: PlayerState; readonly setState: (patch: Partial<PlayerState>) => void; readonly showTravelAnswer: (notice: TravelNotice) => void }): { despacharMundo: (data: Record<string, unknown>) => void } {
  return {
    despacharMundo: (data) => {
      const { status, mundosParaConsultar } = ctx.state
      if (data.type === 'mundo.consulta') { ctx.setState({ mundosParaConsultar: comConsulta(mundosParaConsultar, data, status === 'playing') }); return }
      if (status !== 'playing') return
      const msg = parseMundoFolha(data)
      if (msg === null) return
      const { type: _type, ...folhaDoMundo } = msg, primeira = ctx.state.folhaDoMundo?.lugar !== msg.lugar
      ctx.setState({ folhaDoMundo })
      // O aviso chega junto com o lugar novo, e a folha, um instante depois: a primeira dela encurta o que já está na tela.
      const { travel } = ctx.state
      if (primeira && (travel?.phase === 'gathered' || travel?.phase === 'moved')) ctx.showTravelAnswer(travel)
    },
  }
}

import { create } from 'zustand'
import { motivoDaFalhaDeDisco } from '../../lib/foraDoApp'
import { gravarTeia, lerTeia } from '../../lib/preparo/disco'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import { lugaresGuardados } from '../../lib/preparo/teia'
import { ARQUIVO_DA_TEIA } from '../../lib/preparo/tipos'
import { usePreludio } from './preludio'
import { umaPorVezNoApp } from './umaPorVezNoApp'

/** ONDE CADA ROSTO FICA NA PAREDE DA TEIA (`preparo/teia.json`), na memória e no disco. */

interface TeiaNaTela {
  readonly lida: boolean
  readonly lugares: ReadonlyMap<string, Ponto>
  /** Por que os lugares não podem ser gravados; `null` = podem. */
  readonly bloqueio: string | null
}

export const useLugaresDaTeia = create<TeiaNaTela>()(() => ({ lida: false, lugares: new Map(), bloqueio: null }))

export async function relerTeia(): Promise<void> {
  const lido = await lerTeia()
  const valor = lido.estado === 'ok' || lido.estado === 'somenteLeitura' ? lido.valor : null
  useLugaresDaTeia.setState({ lida: true, lugares: lugaresGuardados(valor), bloqueio: lido.estado === 'ok' || lido.estado === 'novo' ? null : lido.aviso })
}

export type MudancaDeLugar = ReadonlyMap<string, Ponto | null>

const porGravar = new Map<string, Ponto | null>()

function comMudanca(lugares: ReadonlyMap<string, Ponto>, mudanca: MudancaDeLugar): Map<string, Ponto> {
  const novos = new Map(lugares)
  for (const [id, ponto] of mudanca) {
    if (ponto === null) novos.delete(id)
    else novos.set(id, { x: Math.round(ponto.x), y: Math.round(ponto.y) })
  }
  return novos
}

/**
 * Muda o lugar de alguns rostos (`null` = sai da parede): na tela na hora, e no
 * disco sobre o que está lá (a outra janela pode ter mexido em outros). Devolve
 * o motivo quando não gravou; na parede só de leitura, vale até sair da tela.
 */
export async function mudarLugares(mudanca: MudancaDeLugar): Promise<string | null> {
  useLugaresDaTeia.setState(({ lugares }) => ({ lugares: comMudanca(lugares, mudanca) }))
  const { bloqueio } = useLugaresDaTeia.getState()
  if (bloqueio !== null || usePreludio.getState().travado) return bloqueio
  // Shift+seta segurada muda 30 vezes por segundo: o que chega durante uma gravação vai junto na próxima.
  const jaVai = porGravar.size > 0
  for (const [id, ponto] of mudanca) porGravar.set(id, ponto)
  if (jaVai) return null
  return umaPorVezNoApp('teia', async () => {
    const mudanca = new Map(porGravar)
    porGravar.clear()
    const lido = await lerTeia()
    if (lido.estado === 'falhou' || lido.estado === 'somenteLeitura') return lido.aviso
    const teia = lido.estado === 'novo' ? { formato: ARQUIVO_DA_TEIA.formato, porEscopo: {} } : lido.valor
    try {
      await gravarTeia({ ...teia, posicoes: Object.fromEntries(comMudanca(lugaresGuardados(teia), mudanca)) })
      return null
    } catch (erro) {
      return `O lugar na parede não foi gravado: ${motivoDaFalhaDeDisco(erro)}`
    }
  })
}

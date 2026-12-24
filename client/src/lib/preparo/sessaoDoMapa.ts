import type { IndiceDoPreparo, Verbete } from './tipos'

/**
 * A SESSÃO DO MAPA (pedido do mestre, 24/12/2026: "uma vez que eu linkar um
 * mapa ele salva e não volta até que eu troque"). O índice do Prelúdio guarda,
 * por mapa, a sessão que o mestre escolheu; ela volta com o mapa ao reabrir o
 * mapa, ao reabrir o programa e ao clicar em Jogar, até ele trocar.
 *
 * A chave é a do mapa na lista (`mapaNaMemoria`, `LigaCena.chave`): o nome da
 * pasta dele no disco. Mudar o nome do mapa ou levá-lo a outra pasta de mapas
 * não mexe nela, então a ligação fica.
 */

/** Chave do mapa → id da sessão. */
export type SessoesDosMapas = ReadonlyMap<string, string>

export function sessoesDosMapasDe(indice: IndiceDoPreparo | null): SessoesDosMapas {
  return new Map((indice?.sessoesDosMapas ?? []).map((uma) => [uma.chave, uma.sessaoId]))
}

/** O índice com a sessão deste mapa trocada (`null` = sem sessão guardada). Sem nenhuma, o campo some: o arquivo de quem nunca escolheu fica como era. */
export function comSessaoDoMapa(indice: IndiceDoPreparo, chave: string, sessaoId: string | null): IndiceDoPreparo {
  const { sessoesDosMapas: antes = [], ...resto } = indice
  const daqui = antes.find((uma) => uma.chave === chave)
  const depois =
    sessaoId === null
      ? antes.filter((uma) => uma.chave !== chave)
      : daqui === undefined
        ? [...antes, { chave, sessaoId }]
        : antes.map((uma) => (uma === daqui ? { ...uma, sessaoId } : uma))
  return depois.length === 0 ? resto : { ...resto, sessoesDosMapas: depois }
}

export type PorqueDaSessao = 'do-mapa' | 'em-jogo' | 'mais-recente'

export interface SessaoDoMapa {
  /** `undefined` só quando não há sessão nenhuma. */
  readonly sessao: Verbete | undefined
  readonly porque: PorqueDaSessao
  /** O mapa tinha uma sessão guardada que não existe mais: a tela diz, e vale o padrão. */
  readonly sumiu: boolean
}

/** A sessão que o Roteiro mostra: a guardada com o mapa, senão a em jogo, senão a mais recente (a última da lista em ordem). */
export function sessaoDoMapa({ sessoes, gravada, emJogo }: { sessoes: readonly Verbete[]; gravada: string | null; emJogo: string | null }): SessaoDoMapa {
  const doMapa = gravada === null ? undefined : sessoes.find((uma) => uma.id === gravada)
  if (doMapa !== undefined) return { sessao: doMapa, porque: 'do-mapa', sumiu: false }
  const sumiu = gravada !== null
  const jogando = emJogo === null ? undefined : sessoes.find((uma) => uma.id === emJogo)
  if (jogando !== undefined) return { sessao: jogando, porque: 'em-jogo', sumiu }
  return { sessao: sessoes[sessoes.length - 1], porque: 'mais-recente', sumiu }
}

/** As sessões que o Roteiro oferece: as da campanha do mapa e mais a guardada com ele e a em jogo, mesmo de outra campanha. */
export function comAsMarcadas(sessoes: readonly Verbete[], verbetes: ReadonlyMap<string, Verbete>, marcadas: readonly (string | null)[]): readonly Verbete[] {
  const lista = [...sessoes]
  for (const id of marcadas) {
    const marcada = id === null ? undefined : verbetes.get(id)
    if (marcada !== undefined && marcada.tipo === 'sessao' && !lista.some((uma) => uma.id === marcada.id)) lista.push(marcada)
  }
  return lista
}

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
 *
 * Um mapa pode servir a mais de uma sessão (28/12/2026): a moldura de um quadro
 * usa uma cena dele, e a de outro quadro, outra. A cena da segunda moldura ganha
 * uma sessão só dela, e as outras seguem com a do mapa.
 */

/** Chave do mapa → id da sessão. */
export type SessoesDosMapas = ReadonlyMap<string, string>

/** A sessão de uma cena só. */
export type SessaoDaCena = NonNullable<IndiceDoPreparo['sessoesDasCenas']>[number]

/** O mapa aberto na mesa, com a cena que está na tela. */
export interface OndeNoMapa {
  readonly chave: string
  /** `null` = o mapa sem cenas. */
  readonly cena: string | null
  /** O id da cena que mora no map.json da raiz; `null` = não há. */
  readonly raiz: string | null
}

/**
 * São a mesma cena do mesmo mapa? `''` (ou nada) e o id da cena que mora no
 * map.json da raiz apontam para a mesma: o mapa solto que ganha cenas dá a ela
 * um id. `raiz` = esse id; `null` = o mapa não tem cenas, ou não se sabe.
 */
export function mesmaCena(a: string | null | undefined, b: string | null | undefined, raiz: string | null): boolean {
  return (a || raiz || '') === (b || raiz || '')
}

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

export function sessoesDasCenasDe(indice: IndiceDoPreparo | null): readonly SessaoDaCena[] {
  return indice?.sessoesDasCenas ?? []
}

/** A sessão que é só desta cena; `undefined` = ela segue a do mapa. */
export function sessaoSoDaCena(sessoesDasCenas: readonly SessaoDaCena[], { chave, cena, raiz }: OndeNoMapa): SessaoDaCena | undefined {
  return sessoesDasCenas.find((uma) => uma.chave === chave && mesmaCena(uma.sceneId, cena, raiz))
}

/** O que o mestre guardou para a cena aberta: a sessão só dela, senão a do mapa; `null` = nenhuma. */
export function sessaoGuardada({ sessoesDosMapas, sessoesDasCenas }: { readonly sessoesDosMapas: SessoesDosMapas; readonly sessoesDasCenas: readonly SessaoDaCena[] }, onde: OndeNoMapa | null): string | null {
  if (onde === null) return null
  return sessaoSoDaCena(sessoesDasCenas, onde)?.sessaoId ?? sessoesDosMapas.get(onde.chave) ?? null
}

/** O índice com uma sessão só para esta cena: as outras do mapa ficam com a que tinham. */
export function comSessaoSoDaCena(indice: IndiceDoPreparo, onde: OndeNoMapa, sessaoId: string): IndiceDoPreparo {
  const antes = sessoesDasCenasDe(indice)
  const daqui = sessaoSoDaCena(antes, onde)
  return { ...indice, sessoesDasCenas: [...antes.filter((uma) => uma !== daqui), { ...daqui, chave: onde.chave, sceneId: onde.cena ?? '', sessaoId }] }
}

/** O índice com a sessão desta cena trocada, onde ela estiver guardada: na cena, se ela tem uma só sua, senão no mapa. */
export function comSessaoNaCena(indice: IndiceDoPreparo, onde: OndeNoMapa, sessaoId: string | null): IndiceDoPreparo {
  const soDela = sessaoId !== null && sessaoSoDaCena(sessoesDasCenasDe(indice), onde) !== undefined
  return soDela ? comSessaoSoDaCena(indice, onde, sessaoId) : comSessaoDoMapa(indice, onde.chave, sessaoId)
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

import type { CarregadorDeBytes } from '../lib/sons/aoVivo/motor'
import { sonsAOuvir, type Ponto } from '../lib/sons/sonsDosObjetos/mistura'
import { criarSonsDosObjetos, type SonsDosObjetos } from '../lib/sons/sonsDosObjetos/tocador'
import { PREFERENCIA_DE_SOM_PADRAO } from '../stores/somStore'
import { criarCarregadorDaSala } from './carregadorDeSons'
import type { PlayerConnection } from './playerConnection'

/**
 * OS SONS DOS OBJETOS NA TELA DO JOGADOR (0.6.41): ouve quem está perto da ficha dele, mais alto quanto mais perto. Só
 * chega aqui o som do objeto que ele vê agora (`lib/nevoa/`): som nunca conta o que a névoa esconde. Nasce e morre com
 * a conexão, como os outros sons; a tela do Pixi nem sabe dele.
 */

/** O pedaço da conexão que os sons dos objetos usam. */
export type ConexaoDosObjetos = Pick<PlayerConnection, 'getState' | 'subscribe' | 'chaveDaMidia'>

export interface OpcoesDosSonsDosObjetos {
  /** De onde vêm os bytes dos arquivos; o padrão é a sala (`/sons/<id>`). O som pronto não baixa nada. */
  carregar?: CarregadorDeBytes
  /** A TV da mesa: não tem controle de som, e toca no volume padrão. */
  ignorarPreferenciaGuardada?: boolean
  tocador?: SonsDosObjetos
}

type EstadoDaTela = ReturnType<ConexaoDosObjetos['getState']>

/** Os ouvidos: as fichas do jogador. A TV, que não tem ficha, ouve pelas do grupo. */
export function ouvidosDaTela(state: Pick<EstadoDaTela, 'map' | 'ownTokens' | 'partyTokens'>): Ponto[] {
  const proprias = state.ownTokens ?? []
  const donos = new Set(proprias.length > 0 ? proprias : (state.partyTokens ?? []))
  return (state.map?.tokens ?? []).filter((token) => donos.has(token.id)).map(({ x, y }) => ({ x, y }))
}

export function instalarSonsDosObjetos(conexao: ConexaoDosObjetos, opcoes: OpcoesDosSonsDosObjetos = {}): () => void {
  const carregar = opcoes.carregar ?? criarCarregadorDaSala({ chave: () => conexao.chaveDaMidia(), buscar: (url, init) => fetch(url, init) })
  const tocador = opcoes.tocador ?? criarSonsDosObjetos(carregar, opcoes.ignorarPreferenciaGuardada === true ? { preferencia: () => PREFERENCIA_DE_SOM_PADRAO } : {})
  let lidos: { map: EstadoDaTela['map']; own: EstadoDaTela['ownTokens']; grupo: EstadoDaTela['partyTokens']; status: EstadoDaTela['status'] } | null = null
  const passo = (): void => {
    const { map, ownTokens: own, partyTokens: grupo, status } = conexao.getState()
    // O estado muda por chat, dado, aviso: só interessa quando o mapa, as fichas dele ou a sala mudaram.
    if (lidos !== null && lidos.map === map && lidos.own === own && lidos.grupo === grupo && lidos.status === status) return
    lidos = { map, own, grupo, status }
    const comSom = status === 'playing' && map !== undefined ? map.props.filter((prop) => prop.som !== undefined) : []
    tocador.atualizar(map === undefined || comSom.length === 0 ? [] : sonsAOuvir(comSom, ouvidosDaTela({ map, ownTokens: own, partyTokens: grupo }), map.grid))
  }
  const desligar = conexao.subscribe(passo)
  passo()
  return () => {
    desligar()
    tocador.destruir()
  }
}

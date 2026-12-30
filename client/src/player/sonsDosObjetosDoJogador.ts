import { quedasDoAndar } from '../lib/agua/cachoeiraNoRelevo'
import { fontesDasQuedas, type FonteDeSom } from '../lib/agua/somDaQueda'
import type { CarregadorDeBytes } from '../lib/sons/aoVivo/motor'
import { sonsAOuvir, type Ponto, type SomAOuvir } from '../lib/sons/sonsDosObjetos/mistura'
import type { SomPelaPortaNoFio } from '../net/protocoloDoSomPelaPorta'
import { criarSonsDosObjetos, type SonsDosObjetos } from '../lib/sons/sonsDosObjetos/tocador'
import type { VideoDoYoutube } from '../lib/sons/biblioteca'
import { instanciaDoLugar } from '../lib/sons/youtube/refDoYoutube'
import { PREFERENCIA_DE_SOM_PADRAO } from '../stores/somStore'
import { relevosDoMapa, soORelevo } from '../regras/relevo/dePe'
import type { MapData } from '../types/map'
import { criarCarregadorDaSala } from './carregadorDeSons'
import type { PlayerConnection } from './playerConnection'

/**
 * OS SONS DOS OBJETOS NA TELA DO JOGADOR (0.6.41): ouve quem está perto da ficha dele, mais alto quanto mais perto. Só
 * chega aqui o som do objeto que ele vê agora (`lib/nevoa/`): som nunca conta o que a névoa esconde. Nasce e morre com
 * a conexão, como os outros sons; a tela do Pixi nem sabe dele.
 */

/** O pedaço da conexão que os sons dos objetos usam. */
export type ConexaoDosObjetos = Pick<PlayerConnection, 'getState' | 'subscribe' | 'chaveDaMidia'> & Partial<Pick<PlayerConnection, 'informarSomFalhou' | 'informarSomTocou'>>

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

/**
 * SOM PELA PORTA (ideia 7): o som da sala chega pronto do mestre (volume e corte do agudo); vira uma voz do mesmo tocador.
 * A fonte e o trecho entram no nome da voz: o mestre que troca o som da sala troca o que ela já ouve.
 */
export function vozDoSomPelaPorta(item: SomPelaPortaNoFio): SomAOuvir {
  return { voz: `porta:${item.chave}|${item.som.fonte}|${item.som.corte?.inicioS ?? ''}-${item.som.corte?.fimS ?? ''}`, som: item.som, ganho: item.som.volume, filtroHz: item.filtroHz }
}

/** A cachoeira do relevo: só as quedas que o recorte dela mostra. O som da que ela não conhece nem chega (`lib/agua/recorte.ts`). */
function sonsDasQuedas(map: MapData): FonteDeSom[] {
  const { aguas = [] } = map
  return aguas.some((a) => a.som !== undefined) ? fontesDasQuedas(quedasDoAndar(relevosDoMapa(soORelevo(map)).at(0), map.grid, aguas), aguas) : []
}

export function instalarSonsDosObjetos(conexao: ConexaoDosObjetos, opcoes: OpcoesDosSonsDosObjetos = {}): () => void {
  const carregar = opcoes.carregar ?? criarCarregadorDaSala({ chave: () => conexao.chaveDaMidia(), buscar: (url, init) => fetch(url, init) })
  /** Os vídeos que falharam nesta tela: quando um deles toca, o mestre fica sabendo. Quem ouve bem não manda nada. */
  const falharam = new Set<VideoDoYoutube>()
  const tocador = opcoes.tocador ?? criarSonsDosObjetos(carregar, {
    ...(opcoes.ignorarPreferenciaGuardada === true ? { preferencia: () => PREFERENCIA_DE_SOM_PADRAO } : {}),
    // O vídeo do YouTube que não toca aqui: o mestre lê o motivo. O mestre de antes não conhece a instância e a ignora.
    aoFalharOVideo: (video, motivo) => {
      falharam.add(video)
      conexao.informarSomFalhou?.(instanciaDoLugar(video), motivo)
    },
    aoTocarOVideo: (video) => {
      if (falharam.has(video) && conexao.informarSomTocou?.(instanciaDoLugar(video)) === true) falharam.delete(video)
    },
  })
  let lidos: { map: EstadoDaTela['map']; own: EstadoDaTela['ownTokens']; grupo: EstadoDaTela['partyTokens']; status: EstadoDaTela['status']; porta: EstadoDaTela['somPelaPorta'] } | null = null
  const passo = (): void => {
    const { map, ownTokens: own, partyTokens: grupo, status, somPelaPorta: porta } = conexao.getState()
    // O estado muda por chat, dado, aviso: só interessa quando o mapa, as fichas dele ou a sala mudaram.
    if (lidos !== null && lidos.map === map && lidos.own === own && lidos.grupo === grupo && lidos.status === status && lidos.porta === porta) return
    lidos = { map, own, grupo, status, porta }
    const comSom = status === 'playing' && map !== undefined ? [...map.props.filter((prop) => prop.som !== undefined), ...sonsDasQuedas(map)] : []
    const dosObjetos = map === undefined || comSom.length === 0 ? [] : sonsAOuvir(comSom, ouvidosDaTela({ map, ownTokens: own, partyTokens: grupo }), map.grid)
    const pelaPorta = status === 'playing' ? (porta ?? []).map(vozDoSomPelaPorta) : []
    tocador.atualizar([...dosObjetos, ...pelaPorta])
  }
  const desligar = conexao.subscribe(passo)
  passo()
  return () => {
    desligar()
    tocador.destruir()
  }
}

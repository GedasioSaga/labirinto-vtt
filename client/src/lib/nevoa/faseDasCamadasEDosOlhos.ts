import { contextoDeCamadas } from '../camadas/consulta'
import type { ItemPorTipo, TipoDeObjeto } from '../camadas/padrao'
import { morroPorCima, noMesmoVagao } from '../../regras/ferrovia/naCena'
import { tunelDaFicha } from '../../regras/ferrovia/quemVai'
import { cegasDoRaio, ehRaioDaNoite, limitesDoRaio } from './raio'
import type { MapData, Token, TokenContract } from '../../types/map'
import type { GroupViewer, PlayerOnlyView } from './tiposDaVista'

/**
 * CAMADAS E OLHOS: o que a camada de cada item deixa sair, o raio de cada ficha do grupo, as cegas, a noite e as fichas que são olhos do recorte.
 *
 * Fase de `recorteDoGrupo` (`lib/fogFilter.ts`): roda no mesmo ponto e na
 * mesma ordem de antes, recebe o que as fases anteriores calcularam e devolve
 * o que as próximas usam. Saiu do fogFilter sem mudar comportamento (Fase 3).
 */
export function faseDasCamadasEDosOlhos(ctx: {
  loans: PlayerOnlyView['loans']
  map: MapData
  /** A cena sem corte nenhum: a zona oculta tira de `map` o túnel que passa nela, e o morro continua lá. */
  mapaDaCena: MapData
  playerId: PlayerOnlyView['playerId']
  secretReveals: PlayerOnlyView['secretReveals']
  viewers: readonly GroupViewer[]
}) {
  const { loans, map, mapaDaCena, playerId, secretReveals, viewers } = ctx

  // CAMADAS: tudo o que sai pergunta ao olho "Jogadores veem" da camada do item
  // (`lib/camadas/consulta.ts`), INCLUSIVE chão, linha e marcador — que antes
  // saíam pela rede e só a tela do jogador escondia. Nada oculto dos jogadores:
  // as listas passam inteiras, sem perguntar item a item.
  const camadas = contextoDeCamadas(map)
  const nadaOcultoDoJogador = (map.ocultasDoJogador ?? map.hiddenLayers).length === 0
  const jogadorVeItem = <K extends TipoDeObjeto>(tipo: K, item: ItemPorTipo[K]): boolean =>
    nadaOcultoDoJogador || camadas.jogadorVeItem(tipo, item)
  const naCamadaDoJogador = <K extends TipoDeObjeto>(tipo: K, itens: ItemPorTipo[K][]): ItemPorTipo[K][] =>
    nadaOcultoDoJogador ? itens : itens.filter((item) => camadas.jogadorVeItem(tipo, item))
  // Terreno não tem camada por item (pincel de textura, penhasco, relevo, nuvens): é a camada inteira.
  const terrenoVisivel = camadas.jogadorVe('terreno')
  // Posse é exclusiva (um token, um dono); se viesse repetido, vale o primeiro raio.
  const radiusByToken = new Map<string, number>()
  for (const viewer of viewers) {
    for (const id of viewer.tokenIds) {
      if (radiusByToken.has(id)) continue
      const radius = viewer.visionRadius
      radiusByToken.set(id, typeof radius === 'number' ? radius : radius(id))
    }
  }
  const owned: ReadonlySet<string> = new Set(radiusByToken.keys())
  // CEGUEIRA: as fichas cegas deste recorte (marca no raio de quem as segura; `comCegueira`).
  // LIMITE DA VISÃO (condição, 22/12/2026): até onde cada ficha vê no máximo, em px, pela mesma marca.
  const cegas = new Set<string>()
  const limitesDaVisao = new Map<string, number>()
  for (const viewer of viewers) {
    const marcadas = cegasDoRaio(viewer.visionRadius)
    const limites = limitesDoRaio(viewer.visionRadius)
    for (const id of viewer.tokenIds) {
      if (marcadas.has(id)) cegas.add(id)
      const limite = limites.get(id)
      if (limite !== undefined && !limitesDaVisao.has(id)) limitesDaVisao.set(id, limite)
    }
  }
  // NOITE NA CENA: o grupo é de uma cena só, então um raio da noite vale para todos.
  const noite = viewers.some((viewer) => ehRaioDaNoite(viewer.visionRadius))
  // Acordo só vale para ficha que este recorte segura: acordo de outro nunca entra nele.
  const loanOf = (tokenId: string): TokenContract | undefined => (owned.has(tokenId) ? loans?.get(tokenId) : undefined)
  // TREM NO TÚNEL (`Token.noTunel`): quem vai dentro do morro, ou na linha oculta, só está no recorte dela mesma e de quem vai no mesmo trem.
  const doMeuTunel = new Set(map.tokens.flatMap((t) => (owned.has(t.id) ? (tunelDaFicha(map, t) ?? []) : [])))
  // Com todos os olhos debaixo do morro, quem está em pé nele também não: há pedra entre um e outro. Na linha oculta é céu aberto.
  const soOTunel = doMeuTunel.size > 0 && map.tokens.every((t) => !owned.has(t.id) || t.hidden || morroPorCima(mapaDaCena, t) !== undefined)
  // Na boca do túnel, o colega do mesmo vagão que ainda não entrou continua com quem já entrou.
  const minhasNoMorro = soOTunel ? map.tokens.filter((t) => owned.has(t.id) && !t.hidden) : []
  const naBocaComigo = (t: Token): boolean => minhasNoMorro.some((minha) => noMesmoVagao(mapaDaCena, tunelDaFicha(map, minha) ?? '', minha, t))
  const layerTokens = naCamadaDoJogador('ficha', map.tokens).filter((t) => {
    const tunel = tunelDaFicha(map, t)
    return owned.has(t.id) || (tunel === undefined ? !soOTunel || naBocaComigo(t) : doMeuTunel.has(tunel))
  })
  /** As Salas da camada que os jogadores veem (a camada escolhida de cada uma, ou Salas). */
  const regioesNaCamada = naCamadaDoJogador('regiao', map.regions)
  // `ownTokens`: as fichas que são OLHOS do recorte (mesma regra de
  // `playerEyeTokens`). O ajudante sem visão fica de fora. O raio de cada uma
  // (`radiusOf`, com a ZONA DE PERIGO) vem abaixo, depois das Salas.
  const ownTokens = layerTokens.filter((t) => owned.has(t.id) && !t.hidden && loanOf(t.id)?.visao !== false)
  /** O mestre revelou este item a este jogador ("Revelar para…")? */
  const revealedToPlayer = (itemId: string): boolean => playerId !== undefined && secretReveals?.get(itemId)?.has(playerId) === true
  /** "Oculto para jogadores" PARA ESTE jogador: secreto e não revelado a ele. */
  const secretFromPlayer = (item: { id: string; secret?: boolean }): boolean => item.secret === true && !revealedToPlayer(item.id)
  return { camadas, nadaOcultoDoJogador, jogadorVeItem, naCamadaDoJogador, terrenoVisivel, radiusByToken, owned, cegas, limitesDaVisao, noite, loanOf, layerTokens, regioesNaCamada, ownTokens, revealedToPlayer, secretFromPlayer }
}

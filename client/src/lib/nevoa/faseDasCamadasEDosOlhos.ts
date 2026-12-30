import { contextoDeCamadas } from '../camadas/consulta'
import type { ItemPorTipo, TipoDeObjeto } from '../camadas/padrao'
import { dentroDoMapa } from '../../regras/bordaDoMapa'
import { debaixoDaTerra, morroPorCima, noMesmoVagao } from '../../regras/ferrovia/naCena'
import { tunelDaFicha, VISAO_NO_TUNEL } from '../../regras/ferrovia/quemVai'
import { fichasNoAr } from '../../regras/veiculo/noAr'
import { computeVisibility } from '../visibility'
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
  /** As fichas que vão por dentro do morro (`debaixoDaTerra`). Na linha oculta é céu aberto, e elas não entram aqui. */
  const noMorro: ReadonlySet<string> = new Set(map.tokens.flatMap((t) => (debaixoDaTerra(mapaDaCena, t) ? [t.id] : [])))
  // Com todos os olhos debaixo do morro, quem está em pé nele não está no recorte: há pedra entre um e outro.
  const soOTunel = doMeuTunel.size > 0 && map.tokens.every((t) => !owned.has(t.id) || t.hidden || noMorro.has(t.id))
  const naCamada = naCamadaDoJogador('ficha', map.tokens)
  const enxerga = (t: Token): boolean => owned.has(t.id) && !t.hidden && loanOf(t.id)?.visao !== false
  /** O mestre revelou este item a este jogador ("Revelar para…")? */
  const revealedToPlayer = (itemId: string): boolean => playerId !== undefined && secretReveals?.get(itemId)?.has(playerId) === true
  /** "Oculto para jogadores" PARA ESTE jogador: secreto e não revelado a ele. */
  const secretFromPlayer = (item: { id: string; secret?: boolean }): boolean => item.secret === true && !revealedToPlayer(item.id)
  // A tela da mesa (sem `playerId`) não tem quem vá no trem: nela, a passageira some com o vagão.
  const daMesa = playerId === undefined
  // OLHOS NO TÚNEL: a volta curta de cada um, sem parede: as do mapa estão em cima do morro. A pedra quem pinta é a tela.
  const alcanceNoTunel = (t: Token): number => (noMorro.has(t.id) && !cegas.has(t.id) ? Math.min(VISAO_NO_TUNEL * map.grid, radiusByToken.get(t.id) ?? 0, limitesDaVisao.get(t.id) ?? Infinity) : 0)
  const olhosNoTrem = daMesa ? [] : naCamada.filter((t) => enxerga(t) && !cegas.has(t.id))
  /** Até onde ela vê os colegas do trem: quem a condição deixou vendo menos que a volta do túnel (`noTunelVePouco` já corta todas nela) segue assim. */
  const alcanceNoTrem = (t: Token): number => {
    const limite = limitesDaVisao.get(t.id) ?? Infinity
    return limite < VISAO_NO_TUNEL * map.grid ? limite : Infinity
  }
  /** A dela que vai debaixo da terra no mesmo trem que `t`: por dentro do trem as duas se veem, de um vagão a outro. */
  const minhaNoTremDe = (t: Token): Token | undefined =>
    olhosNoTrem.find((minha) => alcanceNoTunel(minha) > 0 && morroPorCima(mapaDaCena, minha) === morroPorCima(mapaDaCena, t) && Math.hypot(t.x - minha.x, t.y - minha.y) <= alcanceNoTrem(minha) + (t.size * map.grid) / 2)
  const voltaDe = (t: Token, dona: Token | undefined) => (dona === undefined || alcanceNoTunel(dona) <= 0 ? [] : [{ x: t.x, y: t.y, raio: alcanceNoTunel(dona) }])
  // Quem vai com ela aparece com o vagão em volta, na mesma volta curta. Só quando a tela é toda do túnel: em cima do morro, ela abriria o morro.
  const colegasNoTrem = soOTunel ? naCamada.filter((t) => !owned.has(t.id) && !t.hidden && !secretFromPlayer(t)) : []
  const olhosNoTunel = [...olhosNoTrem.flatMap((t) => voltaDe(t, t)), ...colegasNoTrem.flatMap((t) => voltaDe(t, minhaNoTremDe(t)))]
  const noTunel = olhosNoTunel.length === 0 ? undefined : { vision: olhosNoTunel.map((o) => computeVisibility(o, [], o.raio)), olhares: olhosNoTunel.map((o, i) => ({ ...o, aneis: [i] })) }
  /**
   * Esta ficha vai com uma das dela, e chega inteira, sem a conta da visão do chão: no mesmo vagão, mesmo na boca do túnel, com uma lá dentro
   * e a outra ainda não; ou, com as duas lá dentro, em qualquer vagão do mesmo trem.
   */
  const comigoNoTunel = (t: Token): boolean =>
    minhaNoTremDe(t) !== undefined ||
    olhosNoTrem.some((minha) => {
      const trem = morroPorCima(mapaDaCena, minha) ?? morroPorCima(mapaDaCena, t)
      return trem !== undefined && noMesmoVagao(mapaDaCena, trem, minha, t)
    })
  const layerTokens = naCamada.filter((t) => {
    const tunel = tunelDaFicha(map, t)
    if (daMesa && tunel !== undefined) return false
    return owned.has(t.id) || (tunel === undefined ? !soOTunel : doMeuTunel.has(tunel)) || comigoNoTunel(t)
  })
  /** As Salas da camada que os jogadores veem (a camada escolhida de cada uma, ou Salas). */
  const regioesNaCamada = naCamadaDoJogador('regiao', map.regions)
  // `ownTokens`: as fichas que são OLHOS do recorte (mesma regra de
  // `playerEyeTokens`). O ajudante sem visão fica de fora. O raio de cada uma
  // (`radiusOf`, com a ZONA DE PERIGO) vem abaixo, depois das Salas. Quem vai
  // debaixo da terra não olha o morro nem está nele: a volta dela é `noTunel`. Quem está além da borda também não olha: ali
  // não há mapa (`regras/bordaDoMapa.ts`), e ela fica com o que lembra até voltar.
  const ownTokens = layerTokens.filter((t) => enxerga(t) && !noMorro.has(t.id) && dentroDoMapa(map, t))
  /**
   * NO AR (29/12/2026, `regras/veiculo/noAr.ts`): quem vai no veículo que voa olha por cima das paredes, com o mesmo raio, e não está em
   * lugar nenhum do chão: não abre telhado, sala secreta, cômodo, copa nem túnel, não espia porta e não pisa em perigo. Toda pergunta de
   * "ela está dentro?" usa `olhosNoChao`; `ownTokens` segue inteira, porque os anéis de visão usam o índice dela.
   */
  const noAr = fichasNoAr(mapaDaCena)
  const olhosNoChao = noAr.size === 0 ? ownTokens : ownTokens.filter((t) => !noAr.has(t.id))
  return { camadas, nadaOcultoDoJogador, jogadorVeItem, naCamadaDoJogador, terrenoVisivel, radiusByToken, owned, cegas, limitesDaVisao, noite, loanOf, layerTokens, regioesNaCamada, ownTokens, olhosNoChao, noAr, noMorro, comigoNoTunel, noTunel, revealedToPlayer, secretFromPlayer }
}

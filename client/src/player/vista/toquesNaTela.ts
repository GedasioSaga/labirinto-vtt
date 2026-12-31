/** O que está sob um ponto da tela: pino, porta, marca, papel, ficha, item no chão, objeto, mesa de jogo, nome de sala (saíram do `PlayerView.tsx`, Fase 3). */
import { visibleProps, visibleRegions } from '../../lib/layers'
import { findStairPinAt } from '../../lib/selectionHitTest'
import { findPinAt, findPinsAt, pinSizeFloor, pinSizeScale, pinTapTolerance } from '../../lib/pins'
import { visiblePins } from '../../lib/layers'
import { distanciaAoObjeto, itemNoChaoNoPonto } from '../../lib/itemNoMapa'
import { ehMesaDeJogo } from '../../lib/mesasDeJogo'
import { objetoMudaOMundo } from '../../regras/mundoQueMuda'
import { acharBilheteEm } from '../../lib/marcas'
import type { RetanguloNaTela } from '../documentosDoJogador'
import { nomesDosLugaresLigados, regioesSemPilula } from '../../lib/nomesDosLugares'
import { findRoomLabelAt } from '../../pixi/drawRoomNames'
import { hasEnterText } from '../../lib/roomText'
import { seloDoObjetoNoPonto } from '../../pixi/selosDosObjetos'
import { regioesComContagem } from '../../lib/portasPorAtravessar'
import { findTapTarget, type TapTarget } from '../tapTarget'
import { pinosDeAntes, pinoNovoNoPonto } from '../pinos/pinosNaCena'
import { findOtherTokenAt, findTappedOtherToken, portaSobAFicha } from '../tokenCard'
import { DOOR_TAP_TOLERANCE_PX } from './constantes'
import { folhagemFechada } from './copasNaCena'
import { selosAVista } from './selosAVista'
import { RAIO_DO_PAPEL_EM_CASAS, SEM_PAPEIS, visibleWalls } from './chaoDoMapa'
import { type FichaNaTela } from './props'
import type { Scene } from './cena'
import type { ContextoDaVista } from './contexto'
import { pointOnPolygonBorder } from '../../lib/roomNesting'
import type { Prop, RegionPoint, Token, Wall } from '../../types/map'

/** As funções de "o que há neste ponto da tela"; leem o mapa de agora por `latestRef`. */
export function criarToquesNaTela(
  ctx: Pick<ContextoDaVista, 'latestRef' | 'sceneRef'>,
) {
  const { latestRef, sceneRef } = ctx

  /**
   * A COPA QUE COBRE (22/12/2026, item 20; `coberturas.copa.ligada`): o dedo caiu na folhagem fechada para ela. O que
   * é desenhado DEBAIXO da copa (objeto, item, porta) não responde ali: ela não vê o que tocou. Vale o ponto do
   * dedo, e não a peça: o pedaço que sai da folhagem continua tocável. Pino, papel, bilhete e ficha ficam por cima e não mudam.
   */
  function naFolhagem(point: RegionPoint): boolean {
    const { map, vision, ownTokens } = latestRef.current
    return folhagemFechada(map, ownTokens, vision)?.(point) === true
  }

  /** As portas que respondem neste ponto: na folhagem fechada, só a da casa com telhado, desenhada de novo por cima dele (`portasNoTelhado`). */
  function portasNoPonto(scene: Scene, point: RegionPoint): Wall[] {
    const walls = visibleWalls(latestRef.current.map)
    if (!naFolhagem(point)) return walls
    const tetos = [...scene.tetosDasPortas.values()]
    return walls.filter((w) => w.door !== null && tetos.some((pontos) => pointOnPolygonBorder({ x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }, pontos)))
  }

  /** Pino ou porta sob o ponto da TELA, dentro da folga do dedo; `map` se é chão. Só o que o jogador vê. */
  function tapTargetAtScreen(scene: Scene, screenX: number, screenY: number): TapTarget {
    const map = latestRef.current.map
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const novo = pinoNovoNoPonto(scene, map, point)
    if (novo !== null) return { kind: 'pin', pinId: novo }
    return findTapTarget(pinosDeAntes(visiblePins(map.pins ?? [], map.hiddenLayers)), portasNoPonto(scene, point), point, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
  }

  /**
   * Pino sob o ponto da TELA: o pino como está desenhado (crescido no zoom
   * afastado, `pinSizeScale`), com a folga de dedo da porta limitada ao
   * tamanho dele — de longe, um toque ao lado não abre pino que não aparece.
   */
  function pinAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const map = latestRef.current.map
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const scale = scene.camera.scale
    // O pino à vista (no tamanho desenhado) ou, no lance de uma escada que leva a outro
    // andar, o pino invisível dela ("Subir"/"Descer"). Escada sem ligação não tem pino no recorte.
    const novo = pinoNovoNoPonto(scene, map, point)
    if (novo !== null) return novo
    const pin =
      findPinAt(pinosDeAntes(visiblePins(map.pins ?? [], map.hiddenLayers)), point, pinTapTolerance(DOOR_TAP_TOLERANCE_PX, scale), pinSizeScale(scale), pinSizeFloor(scale)) ??
      findStairPinAt({ stairs: map.stairs, pins: map.pins ?? [], hiddenLayers: map.hiddenLayers }, point, DOOR_TAP_TOLERANCE_PX / scale)
    return pin === null ? null : pin.id
  }

  /** BILHETE NO LUGAR: bilhete sob o ponto da TELA, com a mesma folga de dedo do pino. A seta não abre nada. */
  function markAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const marca = acharBilheteEm(latestRef.current.map.marcas ?? [], point, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
    return marca === null ? null : marca.id
  }

  /** DOCUMENTOS: o papel no chão sob o ponto da TELA (o de cima vence), com a folga de dedo do pino. Só quando alguém ouve o toque. */
  function papelAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, onPapelTocar: tocar } = latestRef.current
    if (tocar === undefined) return null
    const papeis = map.papeisNoChao ?? SEM_PAPEIS
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    // O papel é desenhado com os pinos, por cima da copa: responde sempre.
    const folga = DOOR_TAP_TOLERANCE_PX / scene.camera.scale
    for (let i = papeis.length - 1; i >= 0; i--) {
      const papel = papeis[i]
      // O tamanho que o mestre deu ao papel (ausente = 1) cresce o alvo junto com o desenho.
      const alcance = map.grid * RAIO_DO_PAPEL_EM_CASAS * (papel.tamanho ?? 1) + folga
      if (Math.hypot(papel.x - point.x, papel.y - point.y) <= alcance) return papel.id
    }
    return null
  }

  /** DOCUMENTOS: o retângulo do papel `papelId` na janela (a leitura abre dele); `null` = não está no recorte de agora. */
  function papelNaTela(scene: Scene, papelId: string): RetanguloNaTela | null {
    const { map } = latestRef.current
    const papel = (map.papeisNoChao ?? SEM_PAPEIS).find((candidato) => candidato.id === papelId)
    if (papel === undefined) return null
    const centro = scene.world.toGlobal({ x: papel.x, y: papel.y })
    const caixa = scene.app.canvas.getBoundingClientRect()
    const lado = map.grid * RAIO_DO_PAPEL_EM_CASAS * (papel.tamanho ?? 1) * 2 * scene.camera.scale
    return { left: caixa.left + centro.x - lado / 2, top: caixa.top + centro.y - lado / 2, width: lado, height: lado }
  }

  /**
   * Ficha ALHEIA sob o ponto da TELA, com a mesma folga de dedo do pino. Só
   * quando alguém ouve o toque: sem quem abra o cartão, a ficha não pode
   * virar alvo de cursor à toa. Porta sob o mesmo
   * dedo: a ficha só ganha no miolo dela (`findTappedOtherToken`) — senão a
   * porta ao lado de um NPC nunca mais abria pelo toque.
   */
  function otherTokenAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, ownTokens: own, onTokenOpen: open } = latestRef.current
    if (open === undefined) return null
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const token = findTappedOtherToken(map.tokens, own, portasNoPonto(scene, point), point, map.grid, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
    return token === null ? null : token.id
  }

  /** A porta colada na PRÓPRIA ficha sob o ponto da TELA, fora do miolo da ficha: o toque é da porta (`portaSobAFicha`). */
  function portaNaFichaAtScreen(scene: Scene, token: Token, screenX: number, screenY: number): string | null {
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const door = portaSobAFicha(token, portasNoPonto(scene, point), point, latestRef.current.map.grid, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
    return door === null ? null : door.id
  }

  /**
   * BATALHA F2 (S4): com a mira armada, a ficha sob o ponto da TELA — qualquer
   * uma desenhada agora, a dele inclusive —, a de cima primeiro, com a folga
   * de dedo do pino. A porta não disputa: mirando, o toque não abre porta.
   */
  function fichaDaMiraAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map } = latestRef.current
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const desenhadas = map.tokens.filter((token) => scene.tokenViews.get(token.id)?.wrapper.visible === true)
    // Sem "fichas próprias" a pular: na mira, a dele também é alvo.
    const token = findOtherTokenAt(desenhadas, [], point, map.grid, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
    return token === null ? null : token.id
  }

  /** BATALHA F2 (S4): a posição de tela de uma ficha desenhada agora (`ConsultaDaFichaNaTela`), em px da janela. */
  function fichaNaTela(tokenId: string): FichaNaTela | null {
    const scene = sceneRef.current
    const view = scene?.tokenViews.get(tokenId)
    if (scene === null || view === undefined || !view.wrapper.visible) return null
    const naTela = scene.world.toGlobal(view.wrapper.position)
    const caixa = scene.app.canvas.getBoundingClientRect()
    return { x: caixa.left + naTela.x, y: caixa.top + naTela.y, raio: view.radius * scene.camera.scale }
  }

  /**
   * ITEM NO MAPA: a imagem de item no chão sob o ponto da TELA, a de cima
   * primeiro, com a folga de dedo do pino. Só quando alguém ouve o toque (como
   * a ficha alheia), e só o que veio no recorte e nas camadas à mostra.
   */
  function itemNoChaoAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, onItemNoChaoOpen: open } = latestRef.current
    if (open === undefined) return null
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    if (naFolhagem(point)) return null
    const prop = itemNoChaoNoPonto(visibleProps(map.props, map.hiddenLayers), point, DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
    return prop === null ? null : prop.id
  }

  /** BAÚ, CAIXA E BARRIL: o objeto fechado sob o dedo (o de cima vence), com a folga do toque na porta, ou o selo dele, que fica acima do desenho. */
  function objetoAbrivelAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, onObjetoAbrir: abrir } = latestRef.current
    if (abrir === undefined) return null
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    // O selo é desenhado por cima de tudo, copa inclusive: responde antes.
    const { selos, k } = selosAVista(latestRef.current, scene.camera.scale)
    const noSelo = seloDoObjetoNoPonto(selos, point, k)
    if (noSelo !== undefined) return noSelo.id
    if (naFolhagem(point)) return null
    const props = visibleProps(map.props, map.hiddenLayers)
    for (let i = props.length - 1; i >= 0; i--) {
      const prop = props[i]
      if (prop.abrivel === 'fechado' && distanciaAoObjeto(prop, point) <= DOOR_TAP_TOLERANCE_PX / scene.camera.scale) return prop.id
    }
    return null
  }

  /** O MUNDO QUE MUDA (ideia 8): a alavanca, a roda ou o disjuntor sob o dedo (o de cima vence), com a folga da porta. */
  function objetoAcionavelAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, onObjetoAcionar: acionar } = latestRef.current
    if (acionar === undefined) return null
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    if (naFolhagem(point)) return null
    const props = visibleProps(map.props, map.hiddenLayers)
    for (let i = props.length - 1; i >= 0; i--) {
      const prop = props[i]
      if (objetoMudaOMundo(prop.mobilia) && distanciaAoObjeto(prop, point) <= DOOR_TAP_TOLERANCE_PX / scene.camera.scale) return prop.id
    }
    return null
  }

  /** O objeto que o recorte marcou, sob o dedo (o de cima vence), com a folga da porta. */
  function marcadoAtScreen(scene: Scene, screenX: number, screenY: number, marcado: (prop: Prop) => boolean): string | null {
    const { map } = latestRef.current
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    if (naFolhagem(point)) return null
    const sob = visibleProps(map.props, map.hiddenLayers).filter((p) => marcado(p) && distanciaAoObjeto(p, point) <= DOOR_TAP_TOLERANCE_PX / scene.camera.scale)
    return sob[sob.length - 1]?.id ?? null
  }

  /** CANHÃO DO GRUPO (25/12/2026): só o que veio marcado no recorte; o inimigo e o desligado são um objeto comum. */
  const canhaoAtScreen = (scene: Scene, screenX: number, screenY: number): string | null =>
    latestRef.current.onCanhaoTocar === undefined ? null : marcadoAtScreen(scene, screenX, screenY, (p) => p.canhaoNaTela !== undefined)

  /** O QUE SE COLHE AQUI (25/12/2026): só o objeto em que o mestre pôs algo; o resto é enfeite. */
  const colheitaAtScreen = (scene: Scene, screenX: number, screenY: number): string | null =>
    latestRef.current.onColheitaTocar === undefined ? null : marcadoAtScreen(scene, screenX, screenY, (p) => p.colheNaTela === true)

  /** A GRADE, A JAULA E O PORTÃO (26/12/2026): só a peça que o mestre deixou mover com a mão. */
  const passagemAtScreen = (scene: Scene, screenX: number, screenY: number): string | null =>
    latestRef.current.onPassagemTocar === undefined ? null : marcadoAtScreen(scene, screenX, screenY, (p) => p.passagemNaTela?.toca === true)

  /** AS PEÇAS QUE SE USAM (29/12/2026): o quadro que se olha e o extintor que apaga. O resto deles é enfeite. */
  const pecaDeUsoAtScreen = (scene: Scene, screenX: number, screenY: number): string | null =>
    latestRef.current.onPecaTocar === undefined ? null : marcadoAtScreen(scene, screenX, screenY, (p) => p.quadroNaTela === true || p.extintorNaTela === true)

  /**
   * JOGOS DE MESA: a mesa de jogo sob o dedo (a de cima vence). Sem folga: só
   * DENTRO do tampo, para o toque perto da porta continuar sendo da porta.
   */
  function mesaDeJogoAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const { map, onMesaTocar: tocar } = latestRef.current
    if (tocar === undefined) return null
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    if (naFolhagem(point)) return null
    const props = visibleProps(map.props, map.hiddenLayers)
    for (let i = props.length - 1; i >= 0; i--) {
      const prop = props[i]
      if (ehMesaDeJogo(prop) && distanciaAoObjeto(prop, point) === 0) return prop.id
    }
    return null
  }

  /**
   * TODOS os pinos sob o ponto da TELA, do mais perto ao mais longe, com a
   * mesma folga de dedo de `pinAtScreen` (o pino como está desenhado, crescido
   * no zoom afastado). Só o toque curto pergunta por eles: com dois pinos no
   * mesmo ponto, o de baixo deixa de ser inalcançável.
   */
  function pinsAtScreen(scene: Scene, screenX: number, screenY: number): string[] {
    const map = latestRef.current.map
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    const scale = scene.camera.scale
    const novo = pinoNovoNoPonto(scene, map, point)
    const ids = findPinsAt(
      pinosDeAntes(visiblePins(map.pins ?? [], map.hiddenLayers)),
      point,
      pinTapTolerance(DOOR_TAP_TOLERANCE_PX, scale),
      pinSizeScale(scale),
      pinSizeFloor(scale),
    ).map(
      (pin) => pin.id,
    )
    if (novo !== null) ids.unshift(novo)
    // O pino invisível da escada que leva a outro andar entra por último, como em `pinAtScreen`.
    const stairPin = findStairPinAt({ stairs: map.stairs, pins: map.pins ?? [], hiddenLayers: map.hiddenLayers }, point, DOOR_TAP_TOLERANCE_PX / scale)
    return stairPin === null || ids.includes(stairPin.id) ? ids : [...ids, stairPin.id]
  }

  /**
   * TEXTO DA SALA: Sala cujo NOME está sob o ponto da tela e cujo texto já
   * chegou ao jogador. A caixa do rótulo é medida com todas as Salas (o rótulo
   * desvia das filhas) e com as fichas (o rótulo sai de baixo delas), como no
   * desenho; só depois se pergunta se aquela tem texto.
   */
  function roomTextAtScreen(scene: Scene, screenX: number, screenY: number): string | null {
    const map = latestRef.current.map
    const point = scene.world.toLocal({ x: screenX, y: screenY })
    // Mesmos rótulos do desenho (o prédio com a contagem de cômodos): a caixa do toque é a do nome desenhado.
    // NOMES DOS LUGARES: o toque na pílula é o toque no nome.
    const naPilula = scene.nomesDosLugares.lugarEm(screenX, screenY)
    if (naPilula !== null) {
      const lugar = map.regions.find((r) => r.id === naPilula)
      if (lugar !== undefined && hasEnterText(lugar.room)) return lugar.id
    }
    const rotulos = regioesSemPilula(regioesComContagem(visibleRegions(map.regions, map.hiddenLayers)), nomesDosLugaresLigados(map))
    const region = findRoomLabelAt(rotulos, point, map.grid, scene.camera.scale, scene.obstaculosDosNomes)
    return region !== null && hasEnterText(region.room) ? region.id : null
  }

  /**
   * MODO OLHAR: o toque curto em (`screenX`, `screenY`) acionaria algo do
   * jogador (pino, bilhete, ficha alheia, porta, nome de Sala)? A mesma busca
   * do toque de verdade, só que sem agir: no chão vazio não há recado.
   */
  function toqueAcionaria(scene: Scene, screenX: number, screenY: number): boolean {
    return (
      pinsAtScreen(scene, screenX, screenY).length > 0 ||
      markAtScreen(scene, screenX, screenY) !== null ||
      papelAtScreen(scene, screenX, screenY) !== null ||
      otherTokenAtScreen(scene, screenX, screenY) !== null ||
      itemNoChaoAtScreen(scene, screenX, screenY) !== null ||
      objetoAbrivelAtScreen(scene, screenX, screenY) !== null ||
      objetoAcionavelAtScreen(scene, screenX, screenY) !== null ||
      canhaoAtScreen(scene, screenX, screenY) !== null ||
      colheitaAtScreen(scene, screenX, screenY) !== null ||
      passagemAtScreen(scene, screenX, screenY) !== null ||
      pecaDeUsoAtScreen(scene, screenX, screenY) !== null ||
      mesaDeJogoAtScreen(scene, screenX, screenY) !== null ||
      tapTargetAtScreen(scene, screenX, screenY).kind !== 'map' ||
      roomTextAtScreen(scene, screenX, screenY) !== null
    )
  }

  return {
    tapTargetAtScreen, pinAtScreen, markAtScreen, papelAtScreen, papelNaTela, otherTokenAtScreen, portaNaFichaAtScreen, fichaDaMiraAtScreen,
    fichaNaTela, itemNoChaoAtScreen, objetoAbrivelAtScreen, objetoAcionavelAtScreen, canhaoAtScreen, colheitaAtScreen, passagemAtScreen, pecaDeUsoAtScreen, mesaDeJogoAtScreen, pinsAtScreen, roomTextAtScreen, toqueAcionaria,
  }
}

import type { EstadoDoGesto } from './estadoDoGesto'
import type { TipoDeAura } from '../../lib/auras'
import { aurasDasFormasDoMapa } from '../../lib/batalha/transformacao'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { MODELO_PADRAO } from '../../lib/camadas/padrao'
import { visibleTokens } from '../../lib/layers'
import { coresDosPinos, type PinosNoToque } from '../../lib/marcadorDeContinente'
import { ehMovelDoChao } from '../../lib/mobilia'
import { ehPosteDeFio, encaixaNumPoste, jeitoDoFio } from '../../lib/mobilia/fio'
import { mapaDoPiso } from '../../lib/pisos'
import { findSelectableAt } from '../../lib/selectionHitTest'
import { vidasDaCena, type VidasDaCena } from '../../lib/vidaDaFicha'
import { personagensAtivos, sistemaAtivo, useAdventureStore } from '../../stores/adventureStore'
import { useDonosDasFichasStore } from '../../stores/donosDasFichasStore'
import { SEM_ESCOLHA, useMapStore } from '../../stores/mapStore'
import { useRpgStore } from '../../stores/rpgStore'
import { useTelhadosNoEditor } from '../../stores/telhadosNoEditor'
import { useTintaNoEditor } from '../../stores/tintaNoEditor'
import type { MapData, TipoMobilia, Token } from '../../types/map'
import type { MiniaturasDosPinos } from '../drawPins'
import type { SnapTargetKind } from '../grid'
import type { criarGestoDoMuroDeFogo } from '../muroDeFogoNoEditor'
import { criarParesDoEditor } from '../paresDoEditor'
import type { criarPilha } from '../pilhaDeCamadas'
import { findTokenAt } from '../tokenInteraction'
import type { Camera, Point } from '../world'
import type { criarAlvoDoClique } from './ponteiro/alvoDoClique'
import type { Container } from 'pixi.js'
import type { RefObject } from 'react'

/**
 * AS CONSULTAS DO MAPA do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): as
 * miniaturas dos pinos, o piso em edição, os pinos da cena, as auras, as vidas,
 * o menu da ficha, o objeto que prende o clique, o muro de fogo, o retrato da
 * cena (`sceneState`) e a pilha de camadas (`atualizarPilha`). Os `let` das
 * miniaturas continuam no canvas e chegam por get/set. Saiu do `useEffect`
 * gigante sem mudar o comportamento: `criarConsultasDoMapa` roda no mesmo lugar
 * e devolve as funções de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDasConsultasDoMapa {
  readonly exportScene: { map: MapData; viewport: { left: number; top: number; right: number; bottom: number }; paraJogadores: boolean } | null
  repinteDasMiniaturas: number | null
  readonly destroyed: boolean
  versaoDasMiniaturas: number
  readonly redrawPins: () => void
  readonly camera: Camera
  readonly menuDoTokenRef: RefObject<{ tem: (tokenId: string) => boolean; abrir: (tokenId: string, x: number, y: number) => void; } | undefined>
  readonly clickSelectMap: ReturnType<typeof criarAlvoDoClique>['clickSelectMap']
  readonly pinAt: ReturnType<typeof criarAlvoDoClique>['pinAt']
  readonly gestoDoMuroDeFogo: ReturnType<typeof criarGestoDoMuroDeFogo>
  readonly applySnap: (point: Point, gridSize: number, target: SnapTargetKind, altKey: boolean, tokenCells?: number) => Point
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  readonly updateCursor: () => void
  readonly pilha: ReturnType<typeof criarPilha<Container>>
  readonly el: HTMLDivElement
  readonly world: Container
}

export function criarConsultasDoMapa(ctx: ContextoDasConsultasDoMapa) {
  const miniaturasLigadas = () => ctx.exportScene === null && !useTintaNoEditor.getState().comoJogador
  const miniaturasDosPinos: MiniaturasDosPinos = {
    ligadas: miniaturasLigadas,
    aoCarregar: () => {
      if (ctx.repinteDasMiniaturas !== null || ctx.destroyed) return
      ctx.repinteDasMiniaturas = requestAnimationFrame(() => {
        ctx.repinteDasMiniaturas = null
        if (ctx.destroyed) return
        ctx.versaoDasMiniaturas++
        ctx.redrawPins()
      })
    },
  }
  /**
   * PISOS NA MESMA CENA — o editor desenha e MIRA só o piso em edição
   * (`pisoAtivo`): seleção, clique, laço, ímã de vértice e encaixe não
   * pegam o que está no piso de cima. Cacheado por mapa (`mapaDoPiso`),
   * então pedir a cada quadro não varre nada. Quem GRAVA continua
   * passando pela store com o mapa inteiro.
   */
  const doPisoEmEdicao = (map: MapData): MapData => mapaDoPiso(map, useMapStore.getState().pisoAtivo)

  /**
   * MAPA DE CONTINENTE: a cor do pino de cada ficha de jogador desta cena
   * (`lib/marcadorDeContinente.ts`). Vazio em cena Normal, sem sala aberta
   * (ninguém é dono de nada) e na imagem exportada (o mapa, não a sessão).
   */
  const pinosDaCena = (map: MapData): ReadonlyMap<string, string> =>
    ctx.exportScene === null ? coresDosPinos(map, useDonosDasFichasStore.getState().posse) : new Map()
  /**
   * BARRA DE VIDA: a vida da ficha do sistema ligada a cada token
   * (`lib/vidaDaFicha.ts`) — os personagens e o sistema EM USO, os mesmos da
   * ficha. O mestre vê a de toda ficha ligada; sem ficha, sem barra.
   */
  /** Transformações (M4, D8): por token, a aura da forma ligada na ficha (`aurasDasFormasDoMapa`). */
  const aurasDasFormasDoMapaAgora = (map: MapData): ReadonlyMap<string, TipoDeAura> | undefined => {
    const aventura = useAdventureStore.getState()
    const sistemaId = sistemaAtivo(aventura)
    const sistema = sistemaId === undefined ? null : (useRpgStore.getState().biblioteca.find((candidato) => candidato.id === sistemaId) ?? null)
    return aurasDasFormasDoMapa(map.tokens, personagensAtivos(aventura), sistema)
  }
  const vidasDoMapa = (map: MapData): VidasDaCena => {
    const aventura = useAdventureStore.getState()
    const sistemaId = sistemaAtivo(aventura)
    const sistema = sistemaId === undefined ? null : (useRpgStore.getState().biblioteca.find((candidato) => candidato.id === sistemaId) ?? null)
    const personagens = personagensAtivos(aventura)
    // Na imagem dos jogadores, só a vida que eles já veem: a do NPC é do mestre (`barraVistaPeloJogador`).
    return vidasDaCena(map.tokens, ctx.exportScene?.paraJogadores === true ? personagens.filter((p) => p.tipo === 'jogador') : personagens, sistema)
  }
  /** O mesmo, para o clique, o hover e o laço: a ficha que é pino responde no pino inteiro, cabeça incluída. */
  const pinosNoToque = (map: MapData): PinosNoToque | undefined => {
    const cores = pinosDaCena(map)
    return cores.size === 0 ? undefined : { ids: cores, cameraScale: ctx.camera.scale }
  }

  /** O token sob `ponto` (mundo) que tem menu de clique direito (`menuDoToken`), ou `null`. */
  const tokenComMenuEm = (ponto: { x: number; y: number }): Token | null => {
    const menu = ctx.menuDoTokenRef.current
    if (menu === undefined) return null
    const map = doPisoEmEdicao(useMapStore.getState().map)
    const token = findTokenAt(visibleTokens(map.tokens, map.hiddenLayers), ponto, map.grid, pinosNoToque(map))
    return token !== null && menu.tem(token.id) ? token : null
  }

  /**
   * Há sob `ponto` um objeto posto (o mesmo alvo do clique de selecionar) que PRENDE o clique de
   * pôr? O objeto comum, sempre. O de CHÃO (tapete, píer, palco…), só quando o objeto escolhido
   * também é de chão: píer em píer ou tapete em píer é o mestre querendo a ficha do que está
   * posto, e não outro por cima dele.
   *
   * Token e pino também prendem (passeio de 26/11: o clique no Marinheiro criou um Balcão em cima
   * dele): o mestre quer ESTE, e a ferramenta Token já respeita o token embaixo. Ctrl+clique
   * continua pondo por cima de qualquer um.
   *
   * O FIO ESTICADO na mão (25/12/2026) vai de poste em poste: o clique no poste, ou no fio que já
   * sai dele, é a ponta do fio, e não a ficha.
   */
  const objetoPrendeOCliqueDePor = (map: MapData, ponto: Point): boolean => {
    const alvo = findSelectableAt(ctx.clickSelectMap(map), ponto, pinosNoToque(map))
    if (alvo?.kind === 'token' || ctx.pinAt(map, ponto)) return true
    if (alvo?.kind !== 'prop') return false
    const tipoDoAlvo = map.props.find((p) => p.id === alvo.id)?.mobilia
    if (jeitoDoFio(tipoQueOCliquePoe() ?? undefined) === 'esticado') {
      if (ehPosteDeFio(tipoDoAlvo) || (jeitoDoFio(tipoDoAlvo) === 'esticado' && encaixaNumPoste(ponto, map.props, map.grid))) return false
    }
    return !ehMovelDoChao(tipoDoAlvo) || ehMovelDoChao(tipoQueOCliquePoe() ?? useMapStore.getState().mobiliaTipo)
  }

  /**
   * MURO DE FOGO: o botão esquerdo com ele na mão começa o arrasto à mão ou o canto do ponto a ponto
   * (o canto entra ao SOLTAR, com o encaixe do Objeto; Alt inverte).
   */
  const comecarMuroDeFogo = (ponto: Point, alt: boolean) => {
    ctx.gestoDoMuroDeFogo.comecar(ponto, ctx.applySnap(ponto, useMapStore.getState().map.grid, 'prop', alt))
    ctx.gesto.mode = 'painting-muro-de-fogo'
    ctx.updateCursor()
  }

  /** O tipo que o clique da ferramenta ativa põe: o do Objeto, o da Construção (12/11/2026), ou nenhum. */
  const tipoQueOCliquePoe = (): TipoMobilia | null => {
    const estado = useMapStore.getState()
    if (estado.activeTool === 'mobilia') return estado.mobiliaTipo
    if (estado.activeTool === 'construcao') return estado.construcaoTipo
    return null
  }

  const sceneState = () => {
    const state = useMapStore.getState()
    if (ctx.exportScene === null) {
      const map = doPisoEmEdicao(state.map)
      return map === state.map ? state : { ...state, map }
    }
    return { ...state, map: ctx.exportScene.map, ...SEM_ESCOLHA }
  }

  /**
   * A PILHA DE CAMADAS segue a lista do mestre (`modeloCamadas`, ausente = a
   * padrão) e as opacidades. Memorizada pelas entradas: roda no começo de
   * cada redesenho e, sem mudança, não planeja nada. Mover camada só troca
   * containers de lugar; opacidade só mexe no `alpha` do nó.
   */
  // Os pares (faixa, camada) com itens das faixas que dividem itens por nó (`paresDoEditor.ts`).
  const paresDoMapa = criarParesDoEditor()

  let entradaDaPilha: { map: MapData; modelo: MapData['modeloCamadas']; opacidades: MapData['opacidadeDasCamadas']; atalhos: string; pares: string } | null = null
  const NADA_MUDOU = { formas: false, moveis: false } as const
  /**
   * Devolve o que repintar quando um par (faixa, camada) ganhou ou perdeu nó:
   * `formas` (paredes, linhas, escadas, desenhos, luzes, pelos portões de
   * cada faixa) e `moveis` (só se o nó dos móveis mudou).
   */
  const atualizarPilha = (): { readonly formas: boolean; readonly moveis: boolean } => {
    const { map } = sceneState()
    // Os dois atalhos "Transparente" (telhados e copas) trocam a opacidade da faixa deles.
    const { transparentes, copasTransparentes } = useTelhadosNoEditor.getState()
    const atalhos = `${transparentes}|${copasTransparentes}`
    const anterior = entradaDaPilha
    // Mesmo mapa (a store é imutável) e mesmos atalhos: nada a recalcular — o caso de todo quadro de zoom e de pan.
    if (anterior !== null && anterior.map === map && anterior.atalhos === atalhos) return NADA_MUDOU
    const pares = paresDoMapa(map)
    const chaveDosPares = pares.map((par) => `${par.faixa}|${par.camada}`).join(',')
    if (
      anterior !== null &&
      anterior.modelo === map.modeloCamadas &&
      anterior.opacidades === map.opacidadeDasCamadas &&
      anterior.atalhos === atalhos &&
      anterior.pares === chaveDosPares
    ) {
      entradaDaPilha = { ...anterior, map }
      return NADA_MUDOU
    }
    entradaDaPilha = { map, modelo: map.modeloCamadas, opacidades: map.opacidadeDasCamadas, atalhos, pares: chaveDosPares }
    const assinatura = ctx.pilha.assinatura()
    const moveis = ctx.pilha.assinaturaDa('propsContainer')
    ctx.pilha.atualizar({ modelo: map.modeloCamadas ?? MODELO_PADRAO, alfa: contextoDeCamadas(map).alfa, pares })
    ctx.el.dataset.nosDaPilha = String(ctx.world.children.length)
    ctx.el.dataset.ordemDaPilha = ctx.pilha.ordemDasCamadas()
    ctx.el.dataset.ordemDosNos = ctx.pilha.ordemDosNos()
    // `formas`: algo mudou; os portões por faixa (`assinaturaDa`) dizem QUAL camada repinta.
    return { formas: ctx.pilha.assinatura() !== assinatura, moveis: ctx.pilha.assinaturaDa('propsContainer') !== moveis }
  }
  return { miniaturasLigadas, miniaturasDosPinos, doPisoEmEdicao, pinosDaCena, aurasDasFormasDoMapaAgora, vidasDoMapa, pinosNoToque, tokenComMenuEm, objetoPrendeOCliqueDePor, comecarMuroDeFogo, tipoQueOCliquePoe, sceneState, atualizarPilha }
}

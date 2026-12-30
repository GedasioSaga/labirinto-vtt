import { type TipoDeAura, tokensComAsAurasDasFormas } from '../../../lib/auras'
import type { JudgeNaCena } from '../../../lib/batalha/judge'
import { contextoDeCamadas } from '../../../lib/camadas/consulta'
import { tokensComOsEfeitos } from '../../../lib/condicoes/efeitosNaFicha'
import { pastilhasDasFichasDoMapa, tokensComAsPastilhas } from '../../../lib/condicoes/pastilhas'
import { visibleTokens } from '../../../lib/layers'
import { comQuemVaiABordo, consumirMovimentosRemotos, estatuasEmpurradasAgora } from '../../../lib/movimentoRemoto'
import { selectionSingle } from '../../../lib/selectionModel'
import type { VidasDaCena } from '../../../lib/vidaDaFicha'
import type { FantasmaDeTeste } from '../../../net/visaoDeTeste/tipos'
import { personagensAtivos, useAdventureStore } from '../../../stores/adventureStore'
import { useAwayTokensStore } from '../../../stores/awayTokensStore'
import { useCondicoesPropriasStore } from '../../../stores/condicoesPropriasStore'
import { useDonosDasFichasStore } from '../../../stores/donosDasFichasStore'
import { useMapStore } from '../../../stores/mapStore'
import type { MapData, Token } from '../../../types/map'
import type { CarimbosComCopas } from '../../copas/carimbosComCopas'
import { fantasmaNaCena } from '../../drawFantasmaDeTeste'
import { porCaidasNasTelas } from '../../impactoNasFichas'
import { alertasNoEditor } from '../../drawNpcWatch'
import type { createFantasmaDeTesteRenderer } from '../../fantasmaDeTeste'
import type { createJudgeDoMapa } from '../../judgeDoMapa'
import { type criarPilha, noDoItem } from '../../pilhaDeCamadas'
import type { FotosDaForma, SelosNasFichas } from '../../tokenPhotoSprite'
import type { createTokensRenderer } from '../../tokensRenderer'
import type { Camera } from '../../world'
import type { Application, Container, Ticker } from 'pixi.js'
import { quemSaiDoPiso, vistaNoPiso } from '../../../regras/plataforma'
import { fichasNoAr, ordemNoAr } from '../../../regras/veiculo/noAr'
import type { PlataformaVista } from '../../../types/mapa/plataformas'
import { criarFichasNaPlataforma } from '../../fichasNaPlataforma'
import { texturaDaMidiaNoMestre } from '../../imagemNoMestre'
import { prefersReducedMotion } from '../apoioDoCanvas'
import { aparenciaDasFichas } from './aparenciaNoMapa'
import { efeitosNoEditor } from './efeitosNoMapa'
import type { CampoDaBatalha } from '../../../lib/batalha/marcasNoCampo'
import type { ShapesLayer } from '../../shapesRedraw'
import type { MapStoreState } from '../../../stores/mapa/estado'
import type { RefObject } from 'react'

/**
 * AS FICHAS NO MAPA do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o Judge
 * da batalha (`redrawJudge`), as fichas com pastilhas, auras, selos, a ficha da
 * vez e a planta do terreno alto (`redrawTokens`) e o fantasma da visão de
 * jogador (`redrawFantasma`). Saiu do `useEffect` gigante sem mudar o
 * comportamento: `criarFichasNoMapa` roda no mesmo lugar e devolve as funções
 * de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDasFichasNoMapa {
  readonly app: Pick<Application, 'renderer'>
  readonly exportScene: { map: MapData; viewport: { left: number; top: number; right: number; bottom: number }; paraJogadores: boolean } | null
  readonly sceneState: () => MapStoreState
  readonly vezTokenIdRef: RefObject<string | null>
  readonly judgeDoMapa: ReturnType<typeof createJudgeDoMapa>
  readonly judgeRef: RefObject<JudgeNaCena | null>
  readonly atualizarPilha: () => { readonly formas: boolean; readonly moveis: boolean; }
  readonly redrawShapes: () => void
  readonly redrawProps: () => void
  readonly cenaAberta: () => string
  readonly pilha: ReturnType<typeof criarPilha<Container>>
  readonly campoDaCena: () => CampoDaBatalha
  readonly aurasDasFormasDoMapaAgora: (map: MapData) => ReadonlyMap<string, TipoDeAura> | undefined
  readonly tokensRenderer: ReturnType<typeof createTokensRenderer>
  readonly tokensContainer: Container
  /** A faixa de quem está no ar, por cima dos telhados. */
  readonly fichasNoAr: Container
  /** O relógio do desenho sob pedido: a pose das fichas na plataforma que anda entra a cada tique, antes do quadro. */
  readonly relogio: Pick<Ticker, 'add' | 'remove'>
  readonly camera: Camera
  readonly pinosDaCena: (map: MapData) => ReadonlyMap<string, string>
  readonly vidasDoMapa: (map: MapData) => VidasDaCena
  readonly fotoDaFormaRef: RefObject<FotosDaForma | null>
  readonly selosNasFichasRef: RefObject<SelosNasFichas | null>
  readonly redesenharFios: (campo: CampoDaBatalha) => void
  readonly redesenharAlcance: (campo: CampoDaBatalha | null) => void
  readonly redrawShapeLayers: (only?: readonly ShapesLayer[]) => void
  readonly redrawEditHandles: () => void
  readonly syncTextResolution: () => void
  readonly fichaDoFantasmaRef: RefObject<Token | null>
  readonly fantasmaRenderer: ReturnType<typeof createFantasmaDeTesteRenderer>
  readonly fantasmaDeTesteRef: RefObject<FantasmaDeTeste | null>
  /** COPAS (22/12/2026, item 20): a árvore abre uma clareira em volta da ficha. */
  readonly carimbos: Pick<CarimbosComCopas, 'abrir'>
  /** AS BARRAS DA JAULA (27/12/2026): a ficha que entra ou sai dela acende ou apaga as barras por cima. */
  readonly redrawBarras: () => void
  /** PRÉDIO POR FORA: quem entrou abre, quem está atrás deixa translúcido (`pixi/predios/prediosNoEditor.ts`). */
  readonly ajustarPredios: () => void
}

export function criarFichasNoMapa(ctx: ContextoDasFichasNoMapa) {
  /**
   * BATALHA F3 (fatia J): o Judge na posição da batalha, virado para a ficha
   * da vez (que pode ter acabado de andar). Vez sem ficha neste mapa: fica
   * olhando para onde estava. Barato sem mudança: `definir` só troca o
   * quadro quando a direção muda.
   */
  const redrawJudge = () => {
    if (ctx.exportScene !== null) return
    const { map } = ctx.sceneState()
    const vez = ctx.vezTokenIdRef.current
    const ficha = vez === null ? undefined : map.tokens.find((token) => token.id === vez)
    ctx.judgeDoMapa.definir({ judge: ctx.judgeRef.current, tamanhoDaCasa: map.grid, alvo: ficha === undefined ? null : { x: ficha.x, y: ficha.y } })
  }

  /**
   * PLATAFORMAS (volta 2 do conselho): a ficha levada vai na pose da plataforma que anda (`fichasNaPlataforma.ts`).
   * No fim da viagem, as fichas são redesenhadas: a que saiu deste piso com a plataforma deixa de aparecer aqui.
   */
  const naPlataforma = criarFichasNaPlataforma({
    buscar: (tokenId) => ctx.tokensRenderer.involucroDe?.(tokenId) ?? null,
    relogio: ctx.relogio,
    aoAcabar: () => redrawTokens(),
  })
  /** As vistas do piso em edição e as fichas que a viagem leva dele (ainda desenhadas aqui, partindo junto). */
  const plataformasDoPiso = (): { vistas: PlataformaVista[]; saindo: Token[] } => {
    if (ctx.exportScene !== null) return { vistas: [], saindo: [] }
    const { map: inteiro, pisoAtivo } = useMapStore.getState()
    const agora = Date.now()
    const vistas = (inteiro.plataformas ?? []).flatMap((p) => vistaNoPiso(p, pisoAtivo, agora, p.id) ?? [])
    // Com movimento reduzido a viagem pula para o fim: quem saiu já não aparece aqui (e nenhum relógio a tiraria depois).
    return { vistas, saindo: prefersReducedMotion() ? [] : quemSaiDoPiso(inteiro.plataformas, inteiro.tokens, pisoAtivo, agora) }
  }

  const redrawTokens = () => {
    const pilhaMudou = ctx.atualizarPilha()
    if (pilhaMudou.formas) ctx.redrawShapes()
    if (pilhaMudou.moveis) ctx.redrawProps()
    const { map, selection } = ctx.sceneState()
    const { vistas, saindo } = plataformasDoPiso()
    const fichasNoPiso = visibleTokens(saindo.length === 0 ? map.tokens : [...map.tokens, ...saindo], map)
    // O BALÃO DA FALA é do momento da sessão, como o balão do guarda: a imagem exportada sai sem ele.
    const fichasDoPiso = ctx.exportScene === null ? fichasNoPiso : fichasNoPiso.map(({ fala: _fala, ...calada }) => calada)
    // Quem está no ar passa por cima de tudo: não abre clareira na copa e desenha na faixa dele.
    const noAr = fichasNoAr(map)
    ctx.carimbos.abrir(ctx.exportScene === null ? fichasDoPiso.filter((t) => !noAr.has(t.id)) : [])
    const single = selectionSingle(selection)
    // VOLTO JÁ: selo de ausente na ficha de quem saiu da mesa. A imagem
    // exportada é do mapa, não da sessão: sai sem selo.
    const awayTokenIds = ctx.exportScene === null ? useAwayTokensStore.getState().tokenIds : undefined
    // Passo do JOGADOR desliza; o do mestre vai direto. A marca é consumida
    // a cada redraw, desenhe ou não a ficha marcada (lib/movimentoRemoto.ts).
    // A imagem exportada sai com as fichas paradas no lugar final.
    const remoteMoveIds = comQuemVaiABordo(map, consumirMovimentosRemotos())
    // ESTÁTUAS NO MAPA: a ficha que empurra uma estátua anda na curva da pedra, junto com ela.
    const empurradas = estatuasEmpurradasAgora()
    const glide = ctx.exportScene === null ? { sceneId: ctx.cenaAberta(), remoteMoveIds, ...(empurradas.size === 0 ? {} : { pesadas: new Set(empurradas.values()) }) } : undefined
    // CAMADAS (fatia 3b): a ficha de camada escolhida desenha no nó dela, e some com o olho do mestre dela.
    const camadasDasFichas = contextoDeCamadas(map)
    const noDaCamada = noDoItem(ctx.pilha.nosDaFaixa('tokensContainer'), (t: Token) => camadasDasFichas.camadaDe('ficha', t))
    const doChao = noDaCamada ?? (() => ctx.tokensContainer)
    // Depois que a última pousa, uma passada a mais devolve as vistas dela às fichas do chão.
    const noDaFicha = noAr.size === 0 && ctx.fichasNoAr.children.length === 0 ? noDaCamada : (t: Token): Container => (noAr.has(t.id) ? ctx.fichasNoAr : doChao(t))
    const campo = ctx.campoDaCena()
    // CONDIÇÕES NA FICHA (E4b): o token com ficha acende as pastilhas da ficha (no NPC, da cópia dele), como na tela do jogador.
    const pastilhas = pastilhasDasFichasDoMapa(map.tokens, personagensAtivos(useAdventureStore.getState()), useCondicoesPropriasStore.getState().catalogo)
    // Transformações (M4, D8): a forma ligada com aura acende a dela no lugar da do token (nada gravado no token).
    const aurasDasFormas = ctx.exportScene === null ? ctx.aurasDasFormasDoMapaAgora(map) : undefined
    const changedLabels = ctx.tokensRenderer.draw(
      ctx.tokensContainer,
      tokensComAsAurasDasFormas(tokensComOsEfeitos(tokensComAsPastilhas(fichasDoPiso, pastilhas), efeitosNoEditor(map)), aurasDasFormas),
      map.grid,
      single?.kind === 'token' ? single.id : null,
      ctx.camera.scale,
      awayTokenIds,
      glide,
      ctx.pinosDaCena(map),
      ctx.vidasDoMapa(map),
      noDaFicha,
      // BATALHA F1: a imagem exportada é do mapa, não da sessão: sai sem o anel da vez.
      // CAMPO DE BATALHA: o anel cheio vai em quem age agora (quem contra-ataca, senão a vez).
      ctx.exportScene === null ? (campo.quemAge ?? ctx.vezTokenIdRef.current) : null,
      // BATALHA F3: idem para a imagem da forma e os selos.
      ctx.exportScene === null ? (ctx.fotoDaFormaRef.current ?? undefined) : undefined,
      ctx.exportScene === null ? (ctx.selosNasFichasRef.current ?? undefined) : undefined,
      // OLHOS DO GUARDA: "?" e "!" em cima do guarda que tem ficha de jogador no olhar, com a sala aberta ou fechada.
      ctx.exportScene === null ? alertasNoEditor(map, personagensAtivos(useAdventureStore.getState()), useDonosDasFichasStore.getState().posse) : undefined,
      campo.fichas,
      { ...aparenciaDasFichas(map), corpo: { resolucao: ctx.app.renderer.resolution, vistaDosMoveis: map.vistaDosMoveis, imagem: texturaDaMidiaNoMestre } },
    )
    // O casco mais alto por cima, e quem vai nele logo acima dele: a mesma ordem em que o clique os acha (`findTokenAt`).
    for (const id of noAr) {
      const no = ctx.tokensRenderer.involucroDe?.(id) ?? null
      if (no !== null) no.zIndex = ordemNoAr(map, { id })
    }
    // A ficha desenhada agora de quem já caiu na batalha nasce deitada.
    porCaidasNasTelas()
    naPlataforma.mostrar(vistas, fichasDoPiso, !prefersReducedMotion())
    ctx.redrawBarras()
    ctx.redesenharFios(campo)
    ctx.redesenharAlcance(campo)
    // O cone acompanha o guarda no arrasto e a direção escolhida no painel, e
    // a rota acompanha a patrulha (pelo portão do redesenho: sem guarda, sem
    // patrulha ou sem ficha mudada, nada repinta).
    ctx.redrawShapeLayers(['watchCones', 'patrolRoutes'])
    // As alças do token acompanham o token: `moveTokenLive` (arrasto) e
    // `moveSelectionBy` (setas) só acordam ESTE redraw, nunca o de formas.
    ctx.redrawEditHandles()
    // Só nome que nasceu (na resolução do renderer) ou mudou de texto pede
    // o ajuste ao zoom, como as camadas de texto acima (`paintedTextLayer`):
    // ele percorre TODO Text do mundo, e este redraw roda a cada passo do
    // arrasto (1200 textos: ~30 ms num arrasto de 30 passos, medido no dev
    // em 01/10/2026).
    if (changedLabels > 0) ctx.syncTextResolution()
    // O fantasma da ficha de teste segue a ficha de verdade: a cara, o
    // tamanho e a ponta da ligação dela.
    redrawFantasma()
    // O Judge acompanha a ficha da vez que anda (e a vez que troca).
    redrawJudge()
    ctx.ajustarPredios()
  }

  /**
   * VISÃO DE JOGADOR: o fantasma da ficha de teste, só na cena aberta igual
   * à do teste — com a ficha nela, ou, se o teste a trouxe de outra cena,
   * com a cara de onde ela ficou (`fantasmaNaCena`). Barato a cada passo de
   * arrasto: o renderer só repinta o que mudou. A imagem exportada não leva
   * fantasma — a camada dele já sai escondida, e aqui nem se desenha.
   */
  const redrawFantasma = () => {
    if (ctx.exportScene !== null) return
    const { map } = ctx.sceneState()
    // A cena INTEIRA, e não o piso em edição: ficha daqui noutro piso não é de outra cena.
    const deOutraCena = { ficha: ctx.fichaDoFantasmaRef.current ?? null, cena: useMapStore.getState().map }
    ctx.fantasmaRenderer.draw(
      fantasmaNaCena(ctx.fantasmaDeTesteRef.current ?? null, map, deOutraCena),
      map.grid,
      `${ctx.cenaAberta()}|${useMapStore.getState().pisoAtivo}`,
      ctx.camera.scale,
    )
  }
  return { redrawJudge, redrawTokens, redrawFantasma }
}

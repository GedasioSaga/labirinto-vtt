/**
 * OS PRÉDIOS NA TELA DO MESTRE (Cidade viva, A2, A3 e A5): a camada deles, acima das fichas, e quem abre cada um.
 *
 * O prédio do mestre nasce fechado e cheio, como a jogadora de fora o vê. Abrem: a ficha de um jogador que entrou, o item escolhido
 * que está lá dentro e o "Ver dentro" da ficha da sala (`stores/prediosNoEditor.ts`). Escolher a própria sala não abre: é ali que
 * ele muda a fachada, e precisa vê-la mudar. Com uma ferramenta de desenho na mão ficam todos translúcidos, para o chão aparecer.
 * A imagem dos jogadores e a miniatura saem com todos fechados e cheios, sem nada disso.
 */
import { Container, type Renderer } from 'pixi.js'
import { visibleTokens } from '../../lib/layers'
import { fichasDeJogadorNoMapa } from '../../lib/npcWatch'
import { type EstadoDoPredio, estadosDosPredios } from '../../regras/predioNaCena'
import { personagensAtivos, useAdventureStore } from '../../stores/adventureStore'
import { useDonosDasFichasStore } from '../../stores/donosDasFichasStore'
import { useMapStore } from '../../stores/mapStore'
import type { MapStoreState } from '../../stores/mapa/estado'
import { usePrediosNoEditor } from '../../stores/prediosNoEditor'
import { useTelhadosNoEditor } from '../../stores/telhadosNoEditor'
import type { MapData, Region } from '../../types/map'
import { EFEITOS_DOS_PREDIOS_PADRAO } from '../../types/mapa/predios'
import type { DrawingTool } from '../../types/tools'
import { prefersReducedMotion } from '../canvas/apoioDoCanvas'
import { alfaDoTelhadoNoEditor } from '../pilhaDeCamadas'
import type { MovimentoDosTelhados, TelhadoParaDesenhar } from '../telhadosRenderer'
import { prediosParaDesenhar, telhadosDaSala } from './prediosDaCena'
import { criarPrediosRenderer, type PredioParaDesenhar } from './prediosRenderer'
import { subirPara } from './texturasDosPredios'

/** Com estas na mão o mestre olha a cena; com as outras ele desenha nela e precisa ver o chão. */
const FERRAMENTAS_DE_OLHAR: ReadonlySet<DrawingTool> = new Set<DrawingTool>(['select', 'measure'])
const NENHUM: ReadonlyMap<string, EstadoDoPredio> = new Map()

export interface ContextoDosPrediosNoEditor {
  readonly sceneState: () => MapStoreState
  /** A imagem que sai agora, ou `null` na tela de sempre. */
  readonly imagem: () => { readonly paraJogadores: boolean } | null
  readonly escala: () => number
  readonly renderer: Renderer
  readonly relogio: MovimentoDosTelhados['ticker']
  /** Para o e2e: quantos prédios há na cena e quantos estão abertos. */
  readonly aoMudar: (predios: number, abertos: number) => void
}

export interface PrediosDoEditor {
  /** O contêiner da faixa `prediosDoMapa`. */
  readonly camada: Container
  /** Desenha os prédios destas salas e devolve os telhados de todas, cada um na camada em que pousa. */
  desenhar: (salas: readonly Region[], camadaComum: (sala: Region) => Container, base: Container) => TelhadoParaDesenhar[]
  /** Refaz quem está aberto, translúcido ou fechado. Sem prédio na cena, não faz nada. */
  ajustar: () => void
  destruir: () => void
}

/** Onde estão os itens escolhidos que podem estar dentro de um prédio. */
function pontosEscolhidos({ map, selection, selectedPinId }: Pick<MapStoreState, 'map' | 'selection' | 'selectedPinId'>): { x: number; y: number }[] {
  if (selection.length === 0 && selectedPinId === null) return []
  const ids = (tipo: string) => new Set(selection.filter((item) => item.kind === tipo).map((item) => item.id))
  const [fichas, objetos, luzes, pinos] = [ids('token'), ids('prop'), ids('light'), ids('pin')]
  if (selectedPinId !== null) pinos.add(selectedPinId)
  const daLista = (itens: readonly { id: string; x: number; y: number }[], escolhidos: ReadonlySet<string>) =>
    escolhidos.size === 0 ? [] : itens.filter((item) => escolhidos.has(item.id)).map(({ x, y }) => ({ x, y }))
  return [...daLista(map.tokens, fichas), ...daLista(map.props, objetos), ...daLista(map.lights, luzes), ...daLista(map.pins, pinos)]
}

function fichasDosJogadores(map: MapData): { x: number; y: number }[] {
  const ids = fichasDeJogadorNoMapa(map.tokens, personagensAtivos(useAdventureStore.getState()), useDonosDasFichasStore.getState().posse)
  return map.tokens.filter((token) => ids.has(token.id)).map(({ x, y }) => ({ x, y }))
}

export function criarPrediosNoEditor(ctx: ContextoDosPrediosNoEditor): PrediosDoEditor {
  usePrediosNoEditor.getState().reiniciar()
  const camada = new Container()
  camada.label = 'predios'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  camada.sortableChildren = true
  // Grupo próprio: o corte de um prédio não refaz os lotes do mapa inteiro.
  camada.enableRenderGroup()
  // Com prédio na cena os telhados comuns descem para cá, embaixo de todos eles: na faixa de sempre, acima desta, o telhado da
  // casa de trás cobriria o prédio da frente.
  const telhadosBaixos = new Container()
  telhadosBaixos.label = 'telhadosBaixos'
  camada.addChild(telhadosBaixos)

  const renderer = criarPrediosRenderer({ movimento: { ticker: ctx.relogio, reducedMotion: prefersReducedMotion, escalaDaTela: ctx.escala }, subir: subirPara(ctx.renderer) })
  let desenhados: PredioParaDesenhar[] = []
  /** O último ajuste foi de uma imagem: a volta também é na hora. */
  let eraImagem = false
  let avisado = ''

  function avisar(abertos: number): void {
    const novo = `${desenhados.length}|${abertos}`
    if (novo === avisado) return
    avisado = novo
    ctx.aoMudar(desenhados.length, abertos)
  }

  function ajustar(): void {
    const imagem = ctx.imagem()
    // Na imagem do mestre o prédio sai como o telhado: ela mostra a planta.
    camada.visible = imagem === null || imagem.paraJogadores
    telhadosBaixos.alpha = alfaDoTelhadoNoEditor(1, imagem === null && useTelhadosNoEditor.getState().transparentes)
    const naHora = imagem !== null || eraImagem
    eraImagem = imagem !== null
    if (imagem !== null || desenhados.length === 0) {
      if (imagem === null) avisar(0)
      else renderer.concluirPinturas()
      // Também sem prédio na lista: o que acabou de sair dela (o da sala secreta, na imagem dos jogadores) ainda está na tela.
      if (naHora) renderer.definirEstados(NENHUM, true)
      return
    }
    const estado = ctx.sceneState()
    const { map } = estado
    const estados = estadosDosPredios(
      desenhados.map((d) => d.predio),
      {
        pontosQueAbrem: [...fichasDosJogadores(map), ...pontosEscolhidos(estado)],
        abertosAMao: usePrediosNoEditor.getState().verDentro,
        fichas: visibleTokens(map.tokens, map.hiddenLayers),
        todosVelados: !FERRAMENTAS_DE_OLHAR.has(estado.activeTool),
        veuLigado: (map.predios?.veu ?? EFEITOS_DOS_PREDIOS_PADRAO.veu).ligado,
      },
      map.grid,
    )
    renderer.definirEstados(estados, naHora)
    avisar([...estados.values()].filter((e) => e === 'aberto').length)
  }

  // As fichas que andam e os donos delas chegam pelo redesenho das fichas (`desenho/fichasNoMapa.ts`).
  const pararDeOuvirOMapa = useMapStore.subscribe((agora, antes) => {
    if (desenhados.length === 0) return
    const mudou =
      agora.selection !== antes.selection ||
      agora.activeTool !== antes.activeTool ||
      agora.selectedPinId !== antes.selectedPinId ||
      agora.map.props !== antes.map.props ||
      agora.map.lights !== antes.map.lights ||
      agora.map.pins !== antes.map.pins
    if (mudou) ajustar()
  })
  const pararDeOuvirVerDentro = usePrediosNoEditor.subscribe(ajustar)

  return {
    camada,
    desenhar(salas, camadaComum, base) {
      const { map } = ctx.sceneState()
      desenhados = prediosParaDesenhar(map, salas, () => camada)
      renderer.desenhar(desenhados, map.id, map.grid, map.predios)
      ajustar()
      return salas.flatMap((sala) => {
        const comum = camadaComum(sala)
        return telhadosDaSala(sala, renderer, desenhados, desenhados.length > 0 && comum === base ? telhadosBaixos : comum, map.grid)
      })
    },
    ajustar,
    destruir() {
      pararDeOuvirOMapa()
      pararDeOuvirVerDentro()
      renderer.destruir()
    },
  }
}

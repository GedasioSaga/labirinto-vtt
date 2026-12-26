import type { JudgeNaCena } from '../../lib/batalha/judge'
import type { GridAlignResult } from '../../lib/gridAlign'
import type { MapImageExporter } from '../../lib/mapImageExport'
import type { FabricanteDeMiniatura } from '../../lib/miniaturaDaCena'
import type { FantasmaDeTeste } from '../../net/visaoDeTeste/tipos'
import type { Token } from '../../types/map'
import type { FotosDaForma, SelosNasFichas } from '../tokenPhotoSprite'
import type { Bounds, Camera, PassoDaCamera, Point } from '../world'

/** As props do `PixiCanvas` (Fase 3 da arrumação: saíram do arquivo sem mudar campo nem texto). */
export interface PixiCanvasProps {
  /**
   * Prévia AO VIVO (ainda não aplicada) de "Alinhar grade à imagem" (F3,
   * agente C5 — `GridAlignControls.onPreviewChange`). `null`/ausente esconde
   * o overlay. Muda a cada tecla digitada em Colunas/Linhas — só o overlay
   * (`drawGridAlignOverlay`, cor ciano) reage a isto; a grade REAL só muda
   * quando o usuário clica "Aplicar" (`setGridCellSize`/`setGridOffset`, que
   * chegam por `map.grid`/`map.gridOffset`, não por esta prop).
   */
  gridAlignPreview?: GridAlignResult | null
  /** MODO BATALHA (B5): a cena aberta está em batalha; a grade de batalha aparece por cima do mapa (`gradeDaBatalha.ts`). */
  batalhaLigada?: boolean
  /**
   * BATALHA F1: a ficha da vez na cena aberta (`vezTokenIdDaCena`), que ganha
   * o anel da vez e o pulso (`pixi/tokensRenderer.ts`). `null`/omitido = nenhuma.
   */
  vezTokenId?: string | null
  /**
   * BATALHA F3 (fatia J): onde o Judge está na cena aberta (`judgeDaCena`);
   * `null`/omitido = fora de batalha (ele some). Desenhado por cima das fichas
   * (`pixi/judgeDoMapa.ts`), virado para a ficha da vez.
   */
  judge?: JudgeNaCena | null
  /** BATALHA F3: o `seq` do último gesto do Judge na fila (`ultimoGestoDoJudge`); subir = ergue a carta. */
  gestoDoJudge?: number | null
  /** BATALHA F3: o mestre soltou o Judge arrastado, já no centro da casa (px do mundo). */
  onJudgeSolto?: (x: number, y: number) => void
  /**
   * BATALHA F3 (fatia T): por tokenId, a imagem da forma ligada que vence a
   * foto da ficha (`aparenciaDaForma`), com o src JÁ PRONTO para carregar: a
   * embutida ou a URL da mídia. `null`/omitido = nenhuma. A referência estável
   * evita repintar: o mapa novo só quando alguma imagem muda.
   */
  fotoDaForma?: FotosDaForma | null
  /**
   * BATALHA F3 (fatia T): por tokenId, os selos da ficha (`selosDoToken`),
   * escritos acima do disco ("ATORDOADO 2"). `null`/omitido = nenhum.
   */
  selosNasFichas?: SelosNasFichas | null
  /**
   * BATALHA F2 (S4): recebe a consulta da posição de uma ficha da cena aberta
   * na tela — `{ x, y }` em px da JANELA (o `clientX`/`clientY` do DOM) e o
   * raio desenhado em px de tela, pela câmera de agora; `null` = ficha fora da
   * cena aberta ou escondida pela camada —, assim que o canvas fica pronto, e
   * uma que só devolve `null` quando ele desmonta. Quem monta guarda a
   * consulta num ref (num `setState` a função viraria atualizador).
   */
  onFichaNaTela?: (consulta: (tokenId: string) => { x: number; y: number; raio: number } | null) => void
  /**
   * BATALHA F2 (S4): a MIRA armada. Com ela, o clique esquerdo numa ficha a
   * escolhe como alvo em vez de selecionar ou arrastar, com qualquer
   * ferramenta na mão; fora de ficha, o clique esquerdo não faz nada (nem
   * seleção, nem desenho). A câmera continua (botão do meio, Espaço, roda) e
   * o clique direito abre os menus de sempre. Ausente = o editor de sempre.
   */
  aoEscolherFicha?: (tokenId: string) => void
  /**
   * INVOCAÇÃO F3: o Colocar do mestre armado. O clique esquerdo escolhe a
   * casa onde o invocado nasce (o centro dela, dentro do mapa, a regra da
   * ficha), com qualquer ferramenta na mão; nada de seleção nem desenho por
   * baixo. A câmera e o clique direito seguem. Ausente = o editor de sempre.
   */
  aoEscolherCasa?: (ponto: { x: number; y: number }) => void
  /**
   * Reporta as dimensões NATURAIS (px) da textura de fundo carregada, depois
   * que `redrawBackground` resolve `Assets.load` — `null` sem fundo de
   * imagem ou em erro de carga. Consumido por `GridAlignControls` (via
   * `App.tsx`) para derivar `cellSize` a partir de colunas/linhas contadas
   * na imagem — sem isto o painel nunca sai do estado vazio.
   */
  onBackgroundImageSizeChange?: (size: { width: number; height: number } | null) => void
  /**
   * Pedido de "resetar zoom para 100%" vindo de FORA da closure (clique no
   * `<ZoomHud>`, `App.tsx`) — muda de valor a cada clique (contador
   * incremental). Mesmo padrão de ponte que `gridAlignOverlayRedrawRef`
   * abaixo: um `useEffect` ligado a este valor dispara a ação dentro do
   * `useEffect` de `[]` que já roda a state machine de gesto. Primeiro mount
   * não dispara nada (mesmo padrão que a ponte de `gridAlignPreview` já usa).
   */
  resetZoomRequest?: number
  /**
   * Pedido de câmera vindo da troca de cena (`stores/adventureStore.ts`):
   * `camera` volta à vista que a cena tinha; `null` enquadra o conteúdo, como
   * na abertura do mapa. Cada troca é um objeto novo — a ponte reage à
   * identidade, no molde de `resetZoomRequest`, sem remontar o canvas.
   * `focus` (chegada por pino de viagem) põe esse ponto do mundo no centro da
   * tela, no zoom de `camera` ou no de agora. `fit` (o "Ir até lá" da lista
   * Objetos do mapa) é a caixa do objeto: o zoom só diminui se ela não couber.
   * `passo` só anda de lado (o Prelúdio abriu ao lado do mapa).
   */
  cameraRequest?: { camera: Camera | null; focus?: Point; fit?: Bounds; passo?: PassoDaCamera } | null
  /**
   * Painéis flutuantes sobre o canvas (rail, barra de ferramentas), em px
   * relativos ao canvas, lidos na hora do `focus`: o ponto vai ao centro da
   * parte que eles não cobrem (`freeAreaCenter`), e não para baixo da barra.
   */
  focusObstacles?: () => Bounds[]
  /**
   * Clique (sem arrasto) num pino de VIAGEM com a ferramenta Selecionar: o App
   * leva a visão do mestre pela passagem. Com a ferramenta Pino o mesmo clique
   * só abre o painel, como em todo pino.
   */
  onTravelPin?: (pinId: string) => void
  /**
   * MENU DO TOKEN no clique direito, com qualquer ferramenta na mão. `tem`:
   * este token tem menu (o App decide: o de jogador tem). Nele o botão
   * direito não deixa a ferramenta agir no `pointerdown`, e o `contextmenu`
   * chama `abrir` (`x`/`y` em px da caixa do canvas) no lugar do menu do
   * navegador ("Salvar imagem como") e dos da porta e da parede por baixo.
   */
  menuDoToken?: { tem: (tokenId: string) => boolean; abrir: (tokenId: string, x: number, y: number) => void }
  /**
   * A3 — chamada quando Sala, Sala Circular ou Polígono Regular termina de ser
   * desenhada (a região já está no mapa e selecionada). O nome é pedido aqui
   * mesmo, num campo sobre a Sala; o App só troca o rail para a aba Mapa.
   */
  onRoomCreated?: (regionId: string) => void
  /**
   * Ferramenta Token: clique no mapa, nome confirmado no campo sobre o ponto.
   * O App cria o token pelo mesmo caminho do botão "Adicionar token".
   */
  onPlaceToken?: (name: string, at: Point) => void
  /**
   * B2 — posição de mundo do ponteiro sobre o canvas, a cada movimento, só
   * enquanto o laser está ligado (L segurado ou botão Laser). O App repassa
   * ao hostBridge, que faz o throttle.
   */
  onLaserMove?: (x: number, y: number) => void
  /**
   * `?` sem pino para alternar: o App abre a tela de atalhos
   * (`components/ShortcutsDialog.tsx`). Com pino, o `?` continua sendo dele.
   */
  onShowShortcuts?: () => void
  /**
   * "Exportar imagem": entrega ao App a função que gera o PNG da cena, assim
   * que o canvas fica pronto, e `null` quando ele desmonta. Ela desenha o mapa
   * inteiro fora da tela do mestre (câmera e seleção dele não mudam).
   */
  onImageExporterChange?: (exporter: MapImageExporter | null) => void
  /**
   * MINIATURA DA LISTA DE CENAS (25/11/2026): entrega a função que pinta a
   * miniatura de uma cena (a aberta ou outra) pelos renderers do editor, como
   * o "Exportar imagem", e `null` quando o canvas desmonta.
   */
  aoMudarFabricanteDeMiniatura?: (fabricante: FabricanteDeMiniatura | null) => void
  /**
   * RUÍDO NO MAPA — ponto de mundo do clique com o ruído armado (botão
   * "Ruído" da aba Jogo). Um clique, um ruído: o gesto já desarmou.
   */
  onNoise?: (x: number, y: number) => void
  /**
   * VISÃO DE JOGADOR — onde a ficha da janela de teste está no teste, quando o
   * teste a tirou do lugar de verdade (`visaoDeTeste.estado().fantasma`). O
   * canvas desenha uma cópia translúcida dela ali, só na cena aberta igual a
   * `mapId` e com a cara da ficha (`fantasmaDeTeste.ts`); `null`/ausente = nada.
   * Não é ficha do mapa: não se clica, não se arrasta e não sai na imagem exportada.
   */
  fantasmaDeTeste?: FantasmaDeTeste | null
  /**
   * VISÃO DE JOGADOR — a ficha de verdade do fantasma, que o App acha em
   * qualquer cena do mundo (`acharFichaDoFantasma`). Só conta quando ela não
   * está na cena aberta: o teste a levou por uma passagem para esta cena, e o
   * fantasma aparece com a cara de onde ela ficou, sem ligação. `null`/ausente
   * = só a ficha da cena aberta dá a cara.
   */
  fichaDoFantasma?: Token | null
}

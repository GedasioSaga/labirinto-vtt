import { Container, Graphics, Matrix, Text, type Texture } from 'pixi.js'
import type { Pin } from '../types/map'
import {
  PIN_GLYPH,
  PIN_HEAD_RADIUS,
  PIN_HEIGHT,
  PIN_NAME_FONT_SIZE,
  PIN_CONTROLE_SYMBOL,
  PIN_LEVER_SYMBOL,
  PIN_SYMBOLS,
  PIN_TRAVEL_SYMBOL,
  SELO_MEIA_DIAGONAL,
  alturaDaCabeca,
  cleanPinName,
  corDoPino,
  fatorDoPino,
  isPinIcon,
  isPlayerSafePinImage,
  type PinSymbolShape,
} from '../lib/pins'
import { textureFromDataUrl } from './tokenPhotoSprite'
import { contraste } from '../lib/nomesDosLugares'
import { ehJogoDoRegistro } from '../minigames/registro'
import { SIMBOLO_DO_JOGO } from '../minigames/simbolosDosJogos'
import { SELECTION_COLOR } from './constants'
import type { Box, Corner } from '../lib/objectTransform'
import type { PropParaGirar } from '../lib/roomRotation'
import { rotationToRadians } from '../lib/itemTransform'
import type { Point } from './world'
import { selectionOutlineWidth } from './drawWalls'
import { drawBoxResizeHandles } from './drawResizeHandles'

export interface PinsRenderer {
  /**
   * `unlinkedIds`: pinos de viagem SEM par, desenhados apagados. Só o editor
   * do mestre sabe disso — o recorte do jogador nunca leva o destino
   * (`lib/fogFilter.ts`) —, então sem o conjunto todo pino de viagem sai aceso.
   */
  /**
   * `sizeScale`: quantas vezes o pino cresce no mundo para manter a altura
   * mínima de tela no zoom afastado (`pinSizeScale` de `lib/pins.ts`). O toque
   * tem de usar o MESMO fator em `findPinAt`, senão o alvo não é o desenho.
   * `sizeFloor`: o piso do pino reduzido (`pinSizeFloor`), idem no toque.
   */
  draw: (
    container: Container,
    pins: readonly Pin[],
    selectedId: string | null,
    unlinkedIds?: ReadonlySet<string>,
    sizeScale?: number,
    sizeFloor?: number,
    /** O crescimento do NOME no zoom afastado (`pinNameScale`); ausente = o do pino. */
    nameScale?: number,
  ) => void
}

/** Latão quente: o pino é chamariz, precisa saltar do chão marrom e do preto da névoa. */
const PIN_FILL = 0xf2c14e
/** Contorno escuro: sem ele a cabeça some contra chão claro. */
const PIN_OUTLINE = 0x1b1208
const PIN_OUTLINE_WIDTH = 2
const SELECTED_RING_WIDTH = 3
/** Folga entre a cabeça e o anel de seleção, em px de mundo. */
const SELECTED_RING_GAP = 3
const GLYPH_COLOR = 0x1b1208
/** O glifo ocupa a cabeça quase inteira: é ele que separa "!" de "?" a distância. */
const GLYPH_FONT_SIZE = PIN_HEAD_RADIUS * 1.7
/**
 * Meia-aresta do quadrado onde o símbolo é desenhado, em px de mundo. `0.64` do
 * raio deixa a forma tocar a borda sem encostar no contorno da cabeça: o
 * símbolo é o que se lê, o aro é só a moldura.
 */
const SYMBOL_RADIUS = PIN_HEAD_RADIUS * 0.64
/** Traço do símbolo: fino como a parede do minimapa, grosso o bastante para não sumir no zoom de fora. */
const SYMBOL_WIDTH = 1.7

/**
 * Pino de VIAGEM: o negativo do marcador. Cabeça escura — o chão do minimapa
 * — com a linha clara por cima, aro e símbolo no mesmo latão do pino de
 * sempre. Lê como "passagem" ao lado dos marcadores de latão sem inventar
 * cor nova nem engrossar traço.
 */
const TRAVEL_HEAD_FILL = PIN_OUTLINE
const TRAVEL_LINE = PIN_FILL
/**
 * Passagem sem par: a mesma linha, apagada. O pino continua no mapa e
 * clicável, mas o latão some — é o aviso de que ele ainda não leva a lugar nenhum.
 */
const TRAVEL_LINE_UNLINKED = 0x8a8478

/**
 * Pino de ponto de interesse: gota cravada no ponto (a ponta fica EXATAMENTE
 * em `pin.x`/`pin.y`, que é o que o mestre clicou) com o glifo dentro da
 * cabeça. Desenhado por código, como a escada (`drawStairs.ts`) — nada de
 * sprite: o mapa inteiro é vetor e o pino precisa continuar legível em
 * qualquer zoom. No pino "só o círculo" (`semHaste`) a haste não é desenhada:
 * a ponta continua sendo `pin.x`/`pin.y` e a cabeça fica no mesmo lugar.
 *
 * Um `Graphics` para todos os pinos e um `Text` por id que NUNCA é destruído
 * durante a sessão: `Text` destruído antes de ser renderizado derruba o Pixi
 * 8.20 em `TexturePool.returnTexture` — mesma regra de `drawRoomNames.ts` e
 * `drawConcealZones.ts`. Pino apagado só fica invisível.
 */
/**
 * Símbolo dentro da cabeça — o escolhido pelo mestre ou a passagem do pino de
 * viagem —, a partir da forma normalizada de `lib/pins.ts`. Desenhado no MESMO
 * `Graphics` do pino — um símbolo é traço, não texto, e desenhá-lo aqui evita
 * mais um `Text` por pino (ver o aviso de `TexturePool.returnTexture` no
 * cabeçalho deste arquivo).
 */
function drawShape(graphics: Graphics, shape: PinSymbolShape, cx: number, cy: number, color: number, k: number, alpha = 1): void {
  const raio = SYMBOL_RADIUS * k
  const px = (n: number) => cx + n * raio
  const py = (n: number) => cy + n * raio
  const traco = { width: SYMBOL_WIDTH * k, color, alpha, cap: 'round', join: 'round' } as const

  for (const stroke of shape.strokes) {
    const [primeiro, ...resto] = stroke.points
    if (primeiro === undefined) continue
    graphics.moveTo(px(primeiro.x), py(primeiro.y))
    for (const ponto of resto) graphics.lineTo(px(ponto.x), py(ponto.y))
    if (stroke.closed === true) graphics.lineTo(px(primeiro.x), py(primeiro.y))
    graphics.stroke(traco)
  }
  for (const ring of shape.rings ?? []) {
    graphics.circle(px(ring.x), py(ring.y), ring.r * raio).stroke(traco)
  }
  for (const dot of shape.dots ?? []) {
    graphics.circle(px(dot.x), py(dot.y), dot.r * raio).fill({ color, alpha })
  }
}

/** Tinta clara do pino colorido escuro: a mesma letra clara do nome. */
const PIN_INK_LIGHT = 0xe8e2d0

/**
 * Cores da cabeça cheia (marcador, alavanca, minigame). Sem `Pin.cor`, o latão
 * de sempre com tinta e contorno escuros — exatamente o desenho de antes. Com
 * cor, a tinta do glifo, do símbolo e do contorno é a escura ou a clara, a que
 * contrastar mais com a cabeça: escuro some sobre cinza-chumbo, claro some
 * sobre o pergaminho.
 */
interface CoresDaCabeca {
  fill: number
  ink: number
}

const CORES_DE_SEMPRE: CoresDaCabeca = { fill: PIN_FILL, ink: GLYPH_COLOR }

function coresDaCabeca(pin: Pin): CoresDaCabeca {
  const fill = corDoPino(pin)
  if (fill === null) return CORES_DE_SEMPRE
  const ink = contraste(fill, GLYPH_COLOR) >= contraste(fill, PIN_INK_LIGHT) ? GLYPH_COLOR : PIN_INK_LIGHT
  return { fill, ink }
}

/** Cabeça cheia com contorno: no pino sem cor, o contorno escuro de sempre. */
function drawFilledHead(graphics: Graphics, pin: Pin, headY: number, k: number, cores: CoresDaCabeca): void {
  const contorno = cores === CORES_DE_SEMPRE ? PIN_OUTLINE : cores.ink
  graphics.circle(pin.x, headY, PIN_HEAD_RADIUS * k).fill({ color: cores.fill }).stroke({ width: PIN_OUTLINE_WIDTH * k, color: contorno })
}

/** Cabeça do marcador ("!" e "?"): latão com contorno escuro e, se escolhido, o símbolo em traço escuro. */
function drawMarkerHead(graphics: Graphics, pin: Pin, headY: number, k: number, cores: CoresDaCabeca): void {
  drawFilledHead(graphics, pin, headY, k, cores)
  if (isPinIcon(pin.icon)) drawShape(graphics, PIN_SYMBOLS[pin.icon], pin.x, headY, cores.ink, k)
}

/**
 * MINIATURA NO PINO (pedido de 09/12/2026, escolha do dono: "Painel + pino do
 * mestre"): a imagem do "!" ou do "?" recortada na cabeça, no lugar do glifo.
 * Só o mapa do mestre liga (`PinsRendererOptions.miniaturas`); a tela do
 * jogador usa este mesmo renderer sem a opção e continua com o "!" — ele não
 * vê a imagem antes de abrir o pino. Só a imagem embutida (data URL): caminho
 * de disco de mapa antigo fica no glifo.
 */
export function imagemDaMiniatura(pin: Pick<Pin, 'kind' | 'image'>): string | null {
  if (pin.kind !== 'exclamacao' && pin.kind !== 'interrogacao') return null
  return isPlayerSafePinImage(pin.image) ? pin.image : null
}

/** O aro de latão entre a imagem e o contorno escuro, em px de mundo: é ele que ainda lê "pino". */
const MINIATURA_ARO = 3

/**
 * A imagem no modo "cobrir" (a mesma conta de `fitPhotoSprite`): preenche o
 * círculo inteiro, centrada, e o excesso do lado maior fica fora — nunca
 * estica. No `textureSpace: 'local'` do Pixi a textura vai de 0 a 1 na caixa
 * da forma; a matriz alarga o lado maior em volta do meio.
 */
function matrizDeCobrir(textura: Texture): Matrix {
  const { width, height } = textura
  if (width <= 0 || height <= 0 || width === height) return new Matrix()
  return width > height ? new Matrix(width / height, 0, 0, 1, 0.5 * (1 - width / height), 0) : new Matrix(1, 0, 0, height / width, 0, 0.5 * (1 - height / width))
}

interface MiniaturaPronta {
  textura: Texture
  matriz: Matrix
}

/** Cabeça com a miniatura: o latão (ou a cor do pino) vira aro, a imagem enche o meio, o contorno escuro por cima. */
function drawMiniaturaHead(graphics: Graphics, pin: Pin, headY: number, k: number, cores: CoresDaCabeca, miniatura: MiniaturaPronta): void {
  const raio = PIN_HEAD_RADIUS * k
  const contorno = cores === CORES_DE_SEMPRE ? PIN_OUTLINE : cores.ink
  graphics.circle(pin.x, headY, raio).fill({ color: cores.fill })
  graphics.circle(pin.x, headY, raio - MINIATURA_ARO * k).fill({ texture: miniatura.textura, matrix: miniatura.matriz, textureSpace: 'local' })
  graphics.circle(pin.x, headY, raio).stroke({ width: PIN_OUTLINE_WIDTH * k, color: contorno })
}

/** Cabeça da alavanca: a mesma de latão do marcador, com a alavanca em traço escuro no lugar do glifo. */
function drawLeverHead(graphics: Graphics, pin: Pin, headY: number, k: number, cores: CoresDaCabeca): void {
  drawFilledHead(graphics, pin, headY, k, cores)
  drawShape(graphics, PIN_LEVER_SYMBOL, pin.x, headY, cores.ink, k)
}

/*
 * O SELO DO DESAFIO (minigame fora do pino, protótipo aprovado em 15/11/2026):
 * losango de couro com aro de latão e o símbolo do jogo em latão claro,
 * diferente do pino (cabeça redonda clara) e da ficha (círculo). Sem haste:
 * o desafio não é um pino cravado. Fica na altura da cabeça do pino, onde o
 * toque o procura (`findPinAt`); preso a um objeto, logo acima do desenho dele
 * (`alturaDaCabeca`). O mesmo desenho no mestre e no jogador.
 */
const SELO_COURO = 0x2a1d12
const SELO_LATAO = 0xe0a44a
const SELO_LATAO_CLARO = 0xf3ba66
const SELO_ARO = 1.5

function losango(graphics: Graphics, cx: number, cy: number, r: number): Graphics {
  return graphics.poly([cx, cy - r, cx + r, cy, cx, cy + r, cx - r, cy], true)
}

/**
 * O GIRO DO SELO (`Pin.anguloDoSelo`, 21/11/2026): o que se desenha depois disto
 * gira em volta da cabeça `(cx, cy)`. Par de `graphics.restore()`. Sem giro, nada muda.
 */
function girarSelo(graphics: Graphics, pin: Pick<Pin, 'anguloDoSelo'>, cx: number, cy: number): boolean {
  const graus = pin.anguloDoSelo
  if (graus === undefined || !Number.isFinite(graus) || graus === 0) return false
  const rad = rotationToRadians(graus)
  const cos = Math.cos(rad)
  const sin = Math.sin(rad)
  // Giro em volta de (cx, cy): x' = cos·(x−cx) − sin·(y−cy) + cx; y' = sin·(x−cx) + cos·(y−cy) + cy.
  graphics.save().setTransform(cos, sin, -sin, cos, cx - cos * cx + sin * cy, cy - sin * cx - cos * cy)
  return true
}

function drawSeloHead(graphics: Graphics, pin: Pin, headY: number, k: number): void {
  const girou = girarSelo(graphics, pin, pin.x, headY)
  losango(graphics, pin.x, headY, SELO_MEIA_DIAGONAL * k)
    .fill({ color: SELO_COURO })
    .stroke({ width: SELO_ARO * k, color: SELO_LATAO, join: 'round' })
  // O mestre tem o desafio inteiro; o jogador, só o recorte (`minigameVisivel`).
  const jogo = pin.minigame?.jogo ?? pin.minigameVisivel?.jogo
  drawShape(graphics, ehJogoDoRegistro(jogo) ? SIMBOLO_DO_JOGO[jogo] : PIN_CONTROLE_SYMBOL, pin.x, headY, SELO_LATAO_CLARO, k)
  if (girou) graphics.restore()
}

/** Meia caixa do selo escolhido, em px de mundo antes do fator do pino: o losango mais o anel de seleção inteiro. */
const SELO_MEIA_CAIXA = SELO_MEIA_DIAGONAL + SELECTED_RING_GAP + 1 + SELECTED_RING_WIDTH / 2

/**
 * A CAIXA DO SELO ESCOLHIDO (pedido de 21/11/2026: "aumentar e diminuir de
 * tamanho"): o quadrado em volta do losango e do anel de seleção, centrado na
 * cabeça. `sizeScale` e `sizeFloor` são os do desenho (`fatorDoPino`): a caixa
 * é o selo como ele aparece. Os chips de canto moram nas quinas.
 */
export function caixaDoSelo(pin: Pick<Pin, 'x' | 'y' | 'escala' | 'topoDoObjeto'>, sizeScale: number, sizeFloor = 0): Box {
  const kp = fatorDoPino(pin, sizeScale, sizeFloor)
  const centroY = alturaDaCabeca(pin, kp)
  const meia = SELO_MEIA_CAIXA * kp
  return { minX: pin.x - meia, minY: centroY - meia, maxX: pin.x + meia, maxY: centroY + meia }
}

/**
 * O selo como a alça de girar o lê (`propRotateHandle`, a mesma alça do objeto):
 * a caixa do selo escolhido, girada pelo `anguloDoSelo` em volta da cabeça.
 */
export function seloParaGirar(pin: Pick<Pin, 'x' | 'y' | 'escala' | 'topoDoObjeto' | 'anguloDoSelo'>, sizeScale: number, sizeFloor = 0): PropParaGirar {
  const caixa = caixaDoSelo(pin, sizeScale, sizeFloor)
  return { x: pin.x, y: (caixa.minY + caixa.maxY) / 2, width: caixa.maxX - caixa.minX, height: caixa.maxY - caixa.minY, rotation: pin.anguloDoSelo ?? 0 }
}

/** De onde o selo cresce: o ponto marcado, ou o topo do objeto dele, e quanto a cabeça sobe dali (`baseDaCabeca`). */
export type AncoraDoSelo = Point & { sobe: number }

/**
 * O canto puxado até `ponto`: o selo cresce a partir da âncora dele, como o
 * pino da Aparência (a cabeça sobe junto e a base fica onde está). A largura
 * segue o ponteiro dos dois lados; nos cantos de cima, a altura também; vale o
 * eixo mais longe. Sem a faixa: quem grava a põe (`tamanhoDoSeloNaFaixa`).
 */
export function tamanhoPeloCantoDoSelo(ancora: AncoraDoSelo, canto: Corner, ponto: Point, sizeScale: number): number {
  const k = Number.isFinite(sizeScale) && sizeScale > 0 ? sizeScale : 1
  const pelaLargura = Math.abs(ponto.x - ancora.x) / (SELO_MEIA_CAIXA * k)
  const deCima = canto === 0 || canto === 1
  const pelaAltura = deCima ? (ancora.y - ponto.y) / ((ancora.sobe + SELO_MEIA_CAIXA) * k) : 0
  return Math.max(pelaLargura, pelaAltura)
}

/**
 * O selo escolhido: o contorno amarelo da caixa e os quatro chips de canto, do
 * mesmo tamanho na TELA em qualquer zoom, como o papel no chão escolhido
 * (`drawPapelSelecionado`). Desenha POR CIMA do que `g` já tem (as alças do editor).
 */
export function drawSeloSelecionado(g: Graphics, pin: Pick<Pin, 'x' | 'y' | 'escala' | 'topoDoObjeto'>, sizeScale: number, sizeFloor: number, cameraScale: number): void {
  const caixa = caixaDoSelo(pin, sizeScale, sizeFloor)
  g.rect(caixa.minX, caixa.minY, caixa.maxX - caixa.minX, caixa.maxY - caixa.minY).stroke({ width: selectionOutlineWidth(cameraScale), color: SELECTION_COLOR })
  drawBoxResizeHandles(g, caixa, cameraScale)
}

/** O selo do objeto é o do desafio menor: marca o objeto sem cobrir o desenho dele. */
const SELO_DO_OBJETO_FRACAO = 0.75
/** Meia diagonal do selo do objeto, em px de mundo (antes do fator de tela `k`). */
export const SELO_DO_OBJETO_MEIA_DIAGONAL = SELO_MEIA_DIAGONAL * SELO_DO_OBJETO_FRACAO

/**
 * O SELO DO OBJETO QUE ABRE (baú, caixa e barril com o minigame ligado, pedido
 * de 16/11/2026): o mesmo losango de couro com aro de latão do desafio, menor,
 * com o controle (o símbolo de "minigame") em latão claro. Só a tela do
 * jogador o desenha (`pixi/selosDosObjetos.ts`). Parado de propósito: fica no
 * mapa a sessão inteira, e um selo pulsando cansaria e competiria com os pinos.
 */
export function desenharSeloDoObjeto(graphics: Graphics, cx: number, cy: number, k: number): void {
  const kSelo = k * SELO_DO_OBJETO_FRACAO
  losango(graphics, cx, cy, SELO_MEIA_DIAGONAL * kSelo)
    .fill({ color: SELO_COURO })
    .stroke({ width: SELO_ARO * k, color: SELO_LATAO, join: 'round' })
  drawShape(graphics, PIN_CONTROLE_SYMBOL, cx, cy, SELO_LATAO_CLARO, kSelo)
}

/**
 * Passagem COLORIDA sem par: a própria cor, a meia opacidade. O mestre vê a cor
 * que escolheu e ainda lê "não leva a lugar nenhum" pelo apagado.
 */
const TRAVEL_UNLINKED_ALPHA = 0.5

/**
 * Cabeça do pino de viagem: escura, com aro e passagem na linha clara — apagada
 * quando não tem par. A COR do pino pinta a linha, não a cabeça: o negativo é
 * o que lê "passagem" ao lado dos marcadores. Sem par, o pino sem cor troca a
 * tinta pelo cinza de sempre; o colorido mantém a cor e apaga por opacidade.
 */
function drawTravelHead(graphics: Graphics, pin: Pin, headY: number, unlinked: boolean, k: number): void {
  const cor = corDoPino(pin)
  const linha = cor ?? (unlinked ? TRAVEL_LINE_UNLINKED : TRAVEL_LINE)
  const alpha = unlinked && cor !== null ? TRAVEL_UNLINKED_ALPHA : 1
  graphics
    .circle(pin.x, headY, PIN_HEAD_RADIUS * k)
    .fill({ color: TRAVEL_HEAD_FILL })
    .stroke({ width: PIN_OUTLINE_WIDTH * k, color: linha, alpha })
  drawShape(graphics, PIN_TRAVEL_SYMBOL, pin.x, headY, linha, k, alpha)
}

/** Traço do aro da chegada oculta: metade do contorno normal, fino como a parede do minimapa. */
const ARRIVAL_RING_WIDTH = PIN_OUTLINE_WIDTH / 2
/** Raio do ponto no meio da cabeça vazada, em fração do raio da cabeça. */
const ARRIVAL_DOT_RADIUS = PIN_HEAD_RADIUS * 0.22

/**
 * CHEGADA OCULTA (mão única): cabeça VAZADA — o chão aparece por dentro —,
 * com aro fino de latão e um ponto no meio, "aqui se chega". Nada de hachura
 * nem cor nova (estilo minimapa); a diferença lê pelo cheio que falta, e o
 * mestre sabe de relance que este pino não existe para o jogador.
 */
function drawArrivalHead(graphics: Graphics, pin: Pin, headY: number, k: number): void {
  // Vazada continua vazada: a cor do pino pinta o aro e o ponto.
  const linha = corDoPino(pin) ?? TRAVEL_LINE
  graphics.circle(pin.x, headY, PIN_HEAD_RADIUS * k).stroke({ width: ARRIVAL_RING_WIDTH * k, color: linha })
  graphics.circle(pin.x, headY, ARRIVAL_DOT_RADIUS * k).fill({ color: linha })
}

/** O nome do mestre: letra pequena e clara, a da parede do minimapa — rótulo, não chamariz. */
const NAME_FONT_SIZE = PIN_NAME_FONT_SIZE
const NAME_COLOR = 0xe8e2d0
/**
 * A pílula escura atrás do nome (qualidade de vida, 26/11/2026), como a do nome
 * da sala: o nome lê sobre qualquer chão. Folgas em px de mundo do nome sem
 * crescer; a largura sai da medida do texto (estimada onde não dá para medir).
 */
const NAME_PILL_ALPHA = 0.72
const NAME_PILL_PAD_X = 4
const NAME_PILL_PAD_Y = 1
/** Largura média de uma letra, em frações da fonte, quando o texto não pode ser medido (teste sem canvas). */
const NAME_CHAR_WIDTH = 0.55

/** Largura do nome sem escala: a medida do Pixi, ou a estimada onde não há canvas para medir. */
function larguraDoNome(label: Text): number {
  try {
    const largura = label.getLocalBounds().width
    if (Number.isFinite(largura) && largura > 0) return largura
  } catch {
    // jsdom não tem canvas 2D: cai na estimativa abaixo.
  }
  return Math.max(1, label.text.length) * NAME_FONT_SIZE * NAME_CHAR_WIDTH
}
/** Contorno escuro do nome: legível sobre chão claro e sobre o preto da névoa. */
const NAME_OUTLINE = { color: PIN_OUTLINE, width: 3 } as const
/** Folga entre a cabeça do pino e o começo do nome, em px de mundo. */
const NAME_GAP = 4

export interface PinsRendererOptions {
  /**
   * Desenha o NOME SÓ DO MESTRE ao lado de cada pino. Só o editor liga: o
   * mapa do jogador usa este mesmo renderer, e lá o nome nunca é desenhado —
   * nem se um pino chegasse com ele (o recorte já o tira, `lib/fogFilter.ts`).
   */
  showNames?: boolean
  /**
   * A MINIATURA da imagem na cabeça do pino (`imagemDaMiniatura`). Só o editor
   * do mestre passa; ausente = o glifo de sempre, que é o da tela do jogador.
   */
  miniaturas?: MiniaturasDosPinos
}

export interface MiniaturasDosPinos {
  /**
   * Lido a cada desenho: `false` mostra o glifo sem esquecer as texturas — a
   * prévia "Ver como jogador" e a imagem do mapa exportada.
   */
  ligadas: () => boolean
  /**
   * Uma miniatura acabou de carregar. Quem monta o canvas pede o repinte dos
   * pinos (o desenho não anda sozinho: não há trabalho por quadro aqui).
   */
  aoCarregar: () => void
  /** Quem decodifica a imagem. Padrão: `textureFromDataUrl`, o mesmo da foto embutida do token. */
  carregar?: (src: string) => Promise<Texture>
}

/** Onde anda cada miniatura pedida, pela imagem (a data URL é a identidade dela). */
type EstadoDaMiniatura = { estado: 'carregando' } | { estado: 'pronta'; pronta: MiniaturaPronta } | { estado: 'falhou' }

export function createPinsRenderer(options: PinsRendererOptions = {}): PinsRenderer {
  const showNames = options.showNames === true
  const opcoesDaMiniatura = options.miniaturas
  /**
   * As miniaturas deste renderer, por imagem. Carregam na primeira vez que um
   * pino as pede, e saem daqui quando nenhum pino desenhado as usa mais (pino
   * apagado ou imagem trocada). A textura em si é do cache de
   * `textureFromDataUrl` e NÃO é destruída aqui: a mesma imagem pode estar
   * noutro pino ou noutra camada, e aquele cache já tem teto.
   */
  const miniaturas = new Map<string, EstadoDaMiniatura>()

  /** A miniatura pronta desta imagem, ou `null` (ainda carregando, falhou) = o glifo segura o lugar. */
  function miniaturaPronta(src: string): MiniaturaPronta | null {
    const atual = miniaturas.get(src)
    if (atual !== undefined) return atual.estado === 'pronta' ? atual.pronta : null
    if (opcoesDaMiniatura === undefined) return null
    const pedido: EstadoDaMiniatura = { estado: 'carregando' }
    miniaturas.set(src, pedido)
    const carregar = opcoesDaMiniatura.carregar ?? textureFromDataUrl
    carregar(src)
      .then((textura) => {
        // A imagem saiu (pino apagado ou trocado) enquanto carregava: nada a repintar.
        if (miniaturas.get(src) !== pedido) return
        miniaturas.set(src, { estado: 'pronta', pronta: { textura, matriz: matrizDeCobrir(textura) } })
        opcoesDaMiniatura.aoCarregar()
      })
      .catch(() => {
        // Imagem que não decodifica fica no "!" de sempre; não tenta de novo a cada desenho.
        if (miniaturas.get(src) === pedido) miniaturas.set(src, { estado: 'falhou' })
      })
    return null
  }

  /** Esquece as miniaturas que nenhum pino deste desenho usa (pino apagado, imagem trocada ou removida). */
  function soltarMiniaturasSemPino(pins: readonly Pin[]): void {
    if (miniaturas.size === 0) return
    const emUso = new Set<string>()
    for (const pin of pins) {
      const src = imagemDaMiniatura(pin)
      if (src !== null) emUso.add(src)
    }
    for (const src of miniaturas.keys()) {
      if (!emUso.has(src)) miniaturas.delete(src)
    }
  }

  const graphics = new Graphics()
  /** As pílulas dos nomes: fora do `graphics` das cabeças, para a caixa do pino continuar sendo só o pino. */
  const pilulas = new Graphics()
  const glyphs = new Map<string, Text>()
  /** Tinta com que cada glifo foi pintado por último (nasce `GLYPH_COLOR`). */
  const glyphInk = new Map<string, number>()
  // Mesma regra dos glifos: um `Text` por id, nunca destruído (só invisível).
  const names = new Map<string, Text>()

  /** O nome ao lado da cabeça, à direita e na altura dela; sem nome, o rótulo some. */
  function drawName(container: Container, pin: Pin, headY: number, k: number, kp: number, escalaDoNome: number): void {
    const nome = showNames ? cleanPinName(pin.nome) : ''
    let label = names.get(pin.id)
    if (nome === '') {
      if (label) label.visible = false
      return
    }
    if (!label) {
      label = new Text({ text: nome, style: { fontSize: NAME_FONT_SIZE, fill: NAME_COLOR, stroke: NAME_OUTLINE } })
      label.anchor.set(0, 0.5)
      names.set(pin.id, label)
    }
    if (label.parent !== container) container.addChild(label)
    label.text = nome
    // Cresce junto com o pino (`sizeScale`): senão a cabeça maior cobre o nome.
    // O tamanho do pino (`kp`, fatia 14) afasta o nome da cabeça maior, mas a
    // letra segue a do zoom: rótulo, não chamariz. De longe, o piso de tela do
    // nome (`escalaDoNome`) vence quando passa do pino.
    const s = Math.max(k, escalaDoNome)
    const esquerda = pin.x + (PIN_HEAD_RADIUS + NAME_GAP) * kp
    label.position.set(esquerda, headY)
    label.scale.set(s)
    label.visible = true
    // A pílula num Graphics só dela (acima das cabeças, abaixo dos textos), com a folga para os dois lados do nome.
    const altura = (NAME_FONT_SIZE + 2 * NAME_PILL_PAD_Y) * s
    pilulas
      .roundRect(esquerda - NAME_PILL_PAD_X * s, headY - altura / 2, (larguraDoNome(label) + 2 * NAME_PILL_PAD_X) * s, altura, altura / 2)
      .fill({ color: PIN_OUTLINE, alpha: NAME_PILL_ALPHA })
  }

  function draw(
    container: Container,
    pins: readonly Pin[],
    selectedId: string | null,
    unlinkedIds?: ReadonlySet<string>,
    sizeScale = 1,
    sizeFloor = 0,
    nameScale = 1,
  ): void {
    if (graphics.parent !== container) container.addChildAt(graphics, 0)
    graphics.clear()
    if (showNames) {
      if (pilulas.parent !== container) container.addChildAt(pilulas, container.getChildIndex(graphics) + 1)
      pilulas.clear()
    }
    // Fator inválido desenharia o pino com tamanho zero ou infinito: vale o de mundo.
    const k = Number.isFinite(sizeScale) && sizeScale > 0 ? sizeScale : 1

    const ids = new Set(pins.map((p) => p.id))
    for (const [id, glyph] of glyphs) {
      if (!ids.has(id)) glyph.visible = false
    }
    for (const [id, label] of names) {
      if (!ids.has(id)) label.visible = false
    }
    soltarMiniaturasSemPino(pins)
    // Uma leitura por desenho, não por pino.
    const comMiniaturas = opcoesDaMiniatura?.ligadas() === true

    for (const pin of pins) {
      // Tamanho do pino (fatia 14): o fator do zoom vezes a escala DESTE pino
      // (1 no pino sem escala, e o desenho fica exatamente o de antes), sem o
      // reduzido descer do piso de tela.
      const kp = fatorDoPino(pin, k, sizeFloor)
      const headY = alturaDaCabeca(pin, kp)
      const selo = pin.kind === 'minigame'
      if (pin.id === selectedId && selo) {
        const girou = girarSelo(graphics, pin, pin.x, headY)
        losango(graphics, pin.x, headY, (SELO_MEIA_DIAGONAL + SELECTED_RING_GAP + 1) * kp).stroke({ width: SELECTED_RING_WIDTH * kp, color: SELECTION_COLOR, join: 'round' })
        if (girou) graphics.restore()
      } else if (pin.id === selectedId) {
        graphics
          .circle(pin.x, headY, (PIN_HEAD_RADIUS + SELECTED_RING_GAP) * kp)
          .stroke({ width: SELECTED_RING_WIDTH * kp, color: SELECTION_COLOR })
      }
      // Haste: da ponta cravada até o meio da cabeça, para a gota ler como uma peça só.
      // O pino "só o círculo" (`semHaste`) pula a haste e NADA mais muda: a
      // cabeça fica no mesmo `headY`, então ligar e desligar não faz o pino
      // saltar em nenhum zoom, e o anel de seleção, o glifo e o nome seguem a
      // cabeça como sempre. O selo do desafio nunca tem haste.
      if (pin.semHaste !== true && !selo) {
        graphics
          .moveTo(pin.x, pin.y)
          .lineTo(pin.x, pin.y - (PIN_HEIGHT - PIN_HEAD_RADIUS) * kp)
          .stroke({ width: (PIN_OUTLINE_WIDTH + 2) * kp, color: PIN_OUTLINE, cap: 'round' })
      }

      // Com símbolo (escolhido, ou a passagem do pino de viagem), é ELE que
      // ocupa a cabeça: o glifo sai de cena (invisível, nunca destruído) em
      // vez de dividir o espaço com o desenho.
      const viagem = pin.kind === 'viagem'
      const alavanca = pin.kind === 'alavanca'
      const minigame = pin.kind === 'minigame'
      // A MINIATURA, pronta, também tira o glifo (e o símbolo escolhido) da cabeça: a imagem é o que se lê.
      const src = comMiniaturas ? imagemDaMiniatura(pin) : null
      const miniatura = src === null ? null : miniaturaPronta(src)
      const comSimbolo = viagem || alavanca || minigame || isPinIcon(pin.icon) || miniatura !== null
      const cores = coresDaCabeca(pin)
      if (viagem && pin.soChegada === true) drawArrivalHead(graphics, pin, headY, kp)
      else if (viagem) drawTravelHead(graphics, pin, headY, unlinkedIds?.has(pin.id) === true, kp)
      else if (alavanca) drawLeverHead(graphics, pin, headY, kp, cores)
      else if (minigame) drawSeloHead(graphics, pin, headY, kp)
      else if (miniatura !== null) drawMiniaturaHead(graphics, pin, headY, kp, cores, miniatura)
      else drawMarkerHead(graphics, pin, headY, kp, cores)
      drawName(container, pin, headY, k, kp, Number.isFinite(nameScale) && nameScale > 0 ? nameScale : 1)

      let glyph = glyphs.get(pin.id)
      if (!glyph) {
        if (comSimbolo) continue
        glyph = new Text({
          text: PIN_GLYPH[pin.kind],
          style: { fontSize: GLYPH_FONT_SIZE, fontWeight: 'bold', fill: GLYPH_COLOR },
        })
        glyph.anchor.set(0.5)
        glyphs.set(pin.id, glyph)
        glyphInk.set(pin.id, GLYPH_COLOR)
      }
      if (glyph.parent !== container) container.addChild(glyph)
      glyph.text = PIN_GLYPH[pin.kind]
      // A tinta do glifo segue a cor da cabeça. O `Text` é o mesmo de sempre
      // (nunca recriado, ver o cabeçalho): troca-se só o `fill`, e só quando
      // muda, para não refazer a textura a cada desenho.
      if (glyphInk.get(pin.id) !== cores.ink) {
        glyph.style.fill = cores.ink
        glyphInk.set(pin.id, cores.ink)
      }
      glyph.position.set(pin.x, headY)
      glyph.scale.set(kp)
      glyph.visible = !comSimbolo
    }
  }

  return { draw }
}

import type { Graphics } from 'pixi.js'
import type { MapData, Prop } from '../types/map'
import { rotatePointAround, rotationTrig } from '../lib/roomRotation'
import {
  contornoDeLado,
  contornoDoTapete,
  desenhoDoTapete,
  ehMovelRedondo,
  ehMovelVazado,
  formaDoTapete,
  normalizarCorDeTecido,
  normalizarCorDoMovel,
  pontosDaElipse,
  regioesDaCama,
  tracosDoGlifo,
  vistaDoMovel,
  voltaDaCerca,
  type RegiaoDoMovel,
} from '../lib/mobilia'
import { abreEFechaLigado, parDaPassagem } from '../regras/abreEFecha/estado'
import { ehPlaca, placaApertada, versaoDaPlaca } from '../regras/placa/estado'
import { comoNoPasso } from './passagens/comoNoPasso'
import { artesDeReserva } from '../lib/canhao/pecaViva'
import { tentarDeNovo } from '../lib/tentarDeNovo'
import { parseHexColor } from '../lib/tokenColor'
import { meioTermoLigado } from '../lib/estiloDoMapa'
import { COR_DA_SOMBRA, FORCA_DA_SOMBRA, sombrasNovasLigadas } from '../lib/sombra'
import { saiComTextura } from '../lib/mobilia/desenhoDoMovel'
import { varianteDaPilha } from '../lib/mobilia/pilhas'
import { formaDoChafariz, varianteDaFormaDoChafariz } from '../lib/mobilia/chafariz'
import { varianteDaPonte } from '../lib/mobilia/ponte'
import { formaDoMoinho } from '../lib/mobilia/cataVento'
import { movelEmTresQuartos, naOrdemDeDesenho } from '../lib/mobilia/vistaTresQuartos'
import { normalizarVersaoDoMovel, versoesParaPrePintar } from '../lib/mobilia/versoes'
import { subidaDeCima } from '../regras/interior/alturaDoTampo'
import { WALL_COLOR } from './drawWalls'
import { alignToPixel, pixelGrid, strokeWidthInWorld, type PixelGrid } from './pixelAlign'
import { baixarOMotor } from './moveis/baixarOMotor'
import { tintaDoDesgaste } from './moveis/tintaDoDesgaste'
// Só o tipo: o raster dos móveis do Meio-Termo (o motor e as tabelas de ruído) carrega sob demanda.
// Os MATERIAIS não: o painel da peça nova (`MaterialDaPeca`) e o resumo da ficha escrevem o nome do
// material na hora, então `materiais.ts` e `paleta.ts` entram no início do editor (5,4 kB, 2,2 kB em
// gzip, num chunk pré-carregado) e o chunk do raster os reusa.
import type { ImagemDoMovel, RasterDosMoveis } from './rasterDosMoveis'

/**
 * OBJETOS COMO SILHUETA — o móvel do mestre na tela do JOGADOR.
 *
 * O jogador não tem a imagem do objeto (é um arquivo no disco do mestre, e o
 * recorte `lib/fogFilter.ts` apaga o caminho), então o cômodo chegava vazio:
 * a cama, o baú e a mesa simplesmente não existiam para ele. Agora cada objeto
 * que ele enxerga vira um retângulo CHAPADO no lugar dele, com o tamanho e a
 * rotação que o mestre deu. Minimapa do Resident Evil: chão chapado, móvel
 * chapado, parede linha fina — nada de imagem, sombra, hachura ou gradiente.
 *
 * Arquivo separado de `drawProps.ts` de propósito: aquele é o renderizador do
 * EDITOR (sprite, Tauri, aviso de imagem quebrada), e a página do jogador roda
 * num navegador comum, sem nada disso.
 *
 * O desenho tem duas metades, uma para cada tipo de chão:
 * - o PREENCHIMENTO é preto translúcido: escurece o chão que está embaixo, e o
 *   móvel sai sempre um tom abaixo do PRÓPRIO chão (marrom sobre marrom, verde
 *   sobre verde) sem o mestre escolher cor nenhuma. É ele que aparece num chão
 *   claro. Mais claro que a névoa do "já visto" (45% de preto no padrão do
 *   jogador), para não ler como pedaço fora da visão;
 * - o CONTORNO é o fio claro da parede, mais fraco que a parede interna e com
 *   1 px de tela (a parede padrão tem 2). É ele que aparece num chão escuro e
 *   que separa o móvel da névoa (a névoa não tem contorno). Subordinado à
 *   parede de propósito: estante encostada nela nunca pode ler como parede grossa.
 *
 * No chão padrão (#a8776a) o móvel sai #6d4d45 com o fio em volta — contraste
 * de ~2:1 com o chão e ~2,8:1 do fio contra o móvel. Discreto de propósito:
 * parede e porta continuam sendo o que o olho lê primeiro.
 *
 * O MÓVEL (objeto com `mobilia`) pode mudar as duas metades pelo painel: sem
 * "Preencher" o fundo some e fica só o fio com o glifo; "Cor" pinta o fundo
 * chapado e opaco nessa cor; "Cor da linha" pinta contorno e glifo, na mesma
 * espessura. Cor que não seja `#rrggbb`/`#rgb` vale como ausente (o arquivo e a
 * rede já filtram, mas o desenho não confia: `Color` do Pixi lança com string
 * torta e derrubaria o quadro). Objeto comum ignora esses campos.
 *
 * Os móveis com "Vista" de lado (`mobiliaVista: 'lado'`) trocam o
 * retângulo pelo PERFIL do móvel (`contornoDeLado`: a cadeira em L, o baú com a
 * tampa em arco, o aparador com o tampo sobrando) e o glifo pelo de lado, com o mesmo giro, as mesmas cores e o
 * mesmo fio. Nos outros tipos a vista não vale (`vistaDoMovel`).
 *
 * O TAPETE vai primeiro (`emOrdemDeDesenho`): fica no chão, por baixo de todo
 * objeto. Sem "Cor" o fundo dele escurece o chão menos que o dos outros
 * móveis (`RUG_FILL_ALPHA`), para o móvel posto em cima ainda sair um tom
 * abaixo; borda e medalhão (`desenhoDoTapete`) são uma camada a mais de preto
 * ou, com "Cor", a mesma cor mais escura. Essas áreas entram entre o fundo e o
 * fio, para o fio nunca ficar por baixo de uma cor.
 *
 * A CAMA pinta o travesseiro e o cobertor com a cor própria de cada um
 * (`regioesDaCama`), no mesmo lugar entre o fundo e o fio; a "Cor" fica na
 * madeira. Sem essas cores não há área nenhuma: a cama sai como sempre.
 */
export const PROP_SILHOUETTE_FILL_COLOR = 0x000000
export const PROP_SILHOUETTE_FILL_ALPHA = 0.35
export const PROP_SILHOUETTE_EDGE_COLOR = WALL_COLOR
export const PROP_SILHOUETTE_EDGE_ALPHA = 0.5
/** Espessura do contorno em px de TELA, a mesma em qualquer zoom (como a parede). */
export const PROP_SILHOUETTE_EDGE_SCREEN_PX = 1
/** Cor escolhida pelo mestre sai chapada: opaca, sem a transparência do padrão. */
const PROP_OWN_COLOR_ALPHA = 1
/** Fundo do tapete sem "Cor": mais claro que o dos outros móveis (0,35), o móvel em cima dele sai um tom abaixo. */
export const RUG_FILL_ALPHA = 0.2
/** Borda e medalhão do tapete sem "Cor": mais uma camada de preto por cima do fundo (0,2 + 0,22 dá ~0,38 do chão). */
export const RUG_DARK_ALPHA = 0.22
/** Borda e medalhão do tapete com "Cor": cada canal da cor x 0,70 (o mesmo matiz, mais perto do preto). */
const RUG_DARK_KEEP = 0.7

/** O que a silhueta usa do objeto: a geometria, o tipo e a aparência do móvel, nunca a imagem. */
export type PropSilhouette = Pick<
  Prop,
  | 'x'
  | 'y'
  | 'width'
  | 'height'
  | 'rotation'
  | 'mobilia'
  | 'mobiliaPreenchido'
  | 'mobiliaCor'
  | 'mobiliaCorDaLinha'
  | 'mobiliaVista'
  | 'mobiliaCurva'
  | 'mobiliaForma'
  // A versão dentro do objeto (I0-a, 28/11/2026): a imagem com textura desenha a versão escolhida.
  | 'mobiliaVersao'
  | 'mobiliaCorDoTravesseiro'
  | 'mobiliaCorDoCobertor'
  | 'mobiliaDesenho'
  // A vista 3/4 deste móvel (15/11/2026): a escolha dele vence a do mapa (`movelEmTresQuartos`).
  | 'mobiliaTresQuartos'
  // Em cima de outra peça, e a tinta do desgaste (22/12/2026, itens 15 e 19).
  | 'emCima'
  | 'desgaste'
  // As luzes que andam e o texto do letreiro (26/12/2026): quem os desenha é o relógio das peças animadas.
  | 'luminoso'
  // A chave dos efeitos da máquina (29/12/2026): o fogo e o vidro desligados na ficha saem apagados na imagem.
  | 'efeitos'
  // O traço do muro de fogo (15/11/2026): a imagem e o desenho de linhas seguem a linha do mestre.
  | 'tracado'
  // A grade, a jaula e o portão que abrem e fecham (26/12/2026): a folha fica pintada à parte, para andar sem esperar.
  | 'abreEFecha'
  | 'passagemNaTela'
> & /** A folha anda agora num nó por cima (`passagens/passagensAndando.ts`): aqui sai o resto. */ { readonly semFolha?: true } &
  // O id só escolhe a variação da lápide (`varianteDaLapide`) e a altura do móvel de baixo; quem chama passa o objeto inteiro.
  Partial<Pick<Prop, 'id'>> & {
    /** O veículo que vira para onde anda (V3, 26/12/2026): as artes dos outros quartos de volta são pedidas junto. */
    viraParaTodoLado?: true
  }

const OUTROS_QUARTOS = [90, 180, 270]
/** A peça que vira, nos outros três lados: a imagem de cada um leva de décimos a segundos, e sem elas ela viraria mancha na curva. */
const nosOutrosQuartos = (prop: PropSilhouette): PropSilhouette[] => (prop.viraParaTodoLado === true ? OUTROS_QUARTOS.map((mais) => ({ ...prop, rotation: ((prop.rotation ?? 0) + mais) % 360 })) : [])

/** Cor e opacidade de uma metade do desenho, no formato que `fill`/`stroke` recebem. */
interface SilhouettePaint {
  color: number
  alpha: number
}

/** `fill: null` = "Preencher" desligado: só o contorno e o glifo. */
interface SilhouetteStyle {
  fill: SilhouettePaint | null
  edge: SilhouettePaint
  /** Borda e medalhão do tapete: a "Cor" mais escura, ou mais uma camada de preto sem ela. */
  dark: SilhouettePaint
  /** Travesseiro e cobertor da cama com cor própria; `null` = pinta com a cama (sem área). */
  pillow: SilhouettePaint | null
  blanket: SilhouettePaint | null
}

const DEFAULT_FILL: SilhouettePaint = { color: PROP_SILHOUETTE_FILL_COLOR, alpha: PROP_SILHOUETTE_FILL_ALPHA }
const DEFAULT_EDGE: SilhouettePaint = { color: PROP_SILHOUETTE_EDGE_COLOR, alpha: PROP_SILHOUETTE_EDGE_ALPHA }
const RUG_DEFAULT_FILL: SilhouettePaint = { color: PROP_SILHOUETTE_FILL_COLOR, alpha: RUG_FILL_ALPHA }
const RUG_DEFAULT_DARK: SilhouettePaint = { color: PROP_SILHOUETTE_FILL_COLOR, alpha: RUG_DARK_ALPHA }

/** A cor própria do móvel, ou `null` se ausente ou torta (vale o padrão). */
function ownPaint(value: unknown): SilhouettePaint | null {
  const color = parseHexColor(normalizarCorDoMovel(value))
  return color === null ? null : { color, alpha: PROP_OWN_COLOR_ALPHA }
}

/** A cor com cada canal x `RUG_DARK_KEEP`: o tom escuro da borda e do medalhão do tapete. */
function darker(color: number): number {
  const channel = (shift: number): number => Math.round(((color >> shift) & 0xff) * RUG_DARK_KEEP)
  return (channel(16) << 16) | (channel(8) << 8) | channel(0)
}

/** Aparência de um objeto: a de sempre, ou a que o mestre deu ao móvel. */
function silhouetteStyle(prop: PropSilhouette): SilhouetteStyle {
  if (prop.mobilia === undefined) return { fill: DEFAULT_FILL, edge: DEFAULT_EDGE, dark: RUG_DEFAULT_DARK, pillow: null, blanket: null }
  const own = ownPaint(prop.mobiliaCor)
  const defaultFill = prop.mobilia === 'tapete' ? RUG_DEFAULT_FILL : DEFAULT_FILL
  return {
    fill: prop.mobiliaPreenchido === false ? null : (own ?? defaultFill),
    edge: ownPaint(prop.mobiliaCorDaLinha) ?? DEFAULT_EDGE,
    dark: own === null ? RUG_DEFAULT_DARK : { color: darker(own.color), alpha: PROP_OWN_COLOR_ALPHA },
    pillow: ownPaint(normalizarCorDeTecido(prop.mobilia, prop.mobiliaCorDoTravesseiro)),
    blanket: ownPaint(normalizarCorDeTecido(prop.mobilia, prop.mobiliaCorDoCobertor)),
  }
}

/** A tinta de cada área de cor própria; `null` = a área não tem cor própria e fica de fora. */
function areaPaint(tom: RegiaoDoMovel['tom'], style: SilhouetteStyle): SilhouettePaint | null {
  switch (tom) {
    case 'escuro':
      return style.dark
    case 'travesseiro':
      return style.pillow
    case 'cobertor':
      return style.blanket
  }
}

/** Posição e tamanho finitos, tamanho positivo: o resto não tem o que pintar. */
function hasDrawableGeometry(prop: PropSilhouette): boolean {
  return (
    Number.isFinite(prop.x) &&
    Number.isFinite(prop.y) &&
    Number.isFinite(prop.width) &&
    Number.isFinite(prop.height) &&
    prop.width > 0 &&
    prop.height > 0
  )
}

/** Menos pontos que isto não fecha área: o polígono vira risco ou ponto. */
const MIN_POLYGON_POINTS = 3

type Point = { x: number; y: number }

/** Cantos do retângulo do objeto, centrado na origem, no sentido horário a partir do canto de cima à esquerda. */
function rectangleOffsets(width: number, height: number): Point[] {
  const hw = width / 2
  const hh = height / 2
  return [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ]
}

/**
 * Tira o ponto igual ao anterior e, no fim, o último enquanto for igual ao
 * primeiro (o polígono é fechado): o traço do Pixi (`buildLine`) divide pelo
 * tamanho de cada segmento, e segmento de tamanho zero vira NaN no quadro. De
 * longe o arco do baú de lado cai várias vezes no mesmo pixel.
 */
function withoutRepeatedNeighbours(points: readonly Point[]): Point[] {
  const kept: Point[] = []
  for (const p of points) {
    const last = kept.length === 0 ? null : kept[kept.length - 1]
    if (last === null || last.x !== p.x || last.y !== p.y) kept.push(p)
  }
  while (kept.length > 1 && kept[0].x === kept[kept.length - 1].x && kept[0].y === kept[kept.length - 1].y) kept.pop()
  return kept
}

function flatten(points: readonly Point[]): number[] {
  return points.flatMap((p) => [p.x, p.y])
}

/**
 * Polígono da silhueta girado em volta do centro, positivo = horário na tela:
 * o mesmo giro do sprite do editor (âncora no meio). `rotationTrig` é exato nos
 * quartos de volta — com `Math.cos(π/2)` (6e-17, não 0) os cantos da cama
 * girada 90° caíam em pixels vizinhos e o móvel entortava. O polígono é o
 * retângulo do objeto ou, no móvel de lado, o perfil (`contornoDeLado`).
 *
 * Alinhado aos eixos, cada vértice encosta no pixel físico: sem isso o contorno
 * de 1 px cai entre dois pixels e vira 2 px cinza (`pixelAlign.ts`). Girado em
 * outro ângulo, a borda é diagonal e não há pixel a encostar. O perfil de lado
 * (e o tapete, que tem contorno próprio), depois de encostar, perde os
 * vértices que caíram no mesmo pixel; se de tão pequeno sobrar menos que um
 * triângulo, sai sem encostar (o retângulo segue como sempre foi).
 */
function silhouettePolygon(prop: PropSilhouette, grid: PixelGrid): number[] {
  const own = ownOutline(prop)
  const rotated = placedPoints(prop, own ?? rectangleOffsets(prop.width, prop.height), null)
  if (!isAxisAligned(prop)) return flatten(rotated)
  const aligned = rotated.map((p) => ({ x: alignToPixel(p.x, grid), y: alignToPixel(p.y, grid) }))
  if (own === null) return flatten(aligned)
  const distinct = withoutRepeatedNeighbours(aligned)
  return flatten(distinct.length >= MIN_POLYGON_POINTS ? distinct : rotated)
}

/** Giro em quarto de volta exato: as bordas retas correm nos eixos da tela. */
function isAxisAligned(prop: PropSilhouette): boolean {
  const trig = rotationTrig(prop.rotation ?? 0)
  return trig.sin === 0 || trig.cos === 0
}

/**
 * Pontos do referencial do objeto (centro na origem, sem giro) girados com ele.
 * Com `grid` e alinhado aos eixos, cada vértice encosta no pixel físico; sem
 * `grid` (curva) ou girado em outro ângulo, devolve os pontos girados.
 */
function placedPoints(prop: PropSilhouette, offsets: readonly Point[], grid: PixelGrid | null): Point[] {
  const trig = rotationTrig(prop.rotation ?? 0)
  const center = { x: prop.x, y: prop.y }
  const rotated = offsets.map((offset) => rotatePointAround({ x: prop.x + offset.x, y: prop.y + offset.y }, center, trig))
  if (grid === null || !isAxisAligned(prop)) return rotated
  return rotated.map((p) => ({ x: alignToPixel(p.x, grid), y: alignToPixel(p.y, grid) }))
}

/** O contorno do móvel quando não é o retângulo do objeto: o perfil de lado ou o tapete. `null` = o retângulo. */
function ownOutline(prop: PropSilhouette): Point[] | null {
  const vista = vistaDoMovel(prop)
  if (vista === 'lado') return contornoDeLado(prop.mobilia, prop.width, prop.height, formaDoTapete(prop))
  if (prop.mobilia === 'tapete') return contornoDoTapete(formaDoTapete(prop), prop.width, prop.height, vista)
  return null
}

/** Silhueta curva (a elipse inscrita): o barril, a fogueira de cima e o tapete redondo de cima. */
function hasRoundSilhouette(prop: PropSilhouette): boolean {
  const vista = vistaDoMovel(prop)
  return (
    ehMovelRedondo(prop.mobilia, vista) ||
    (prop.mobilia === 'tapete' && vista === 'frente' && formaDoTapete(prop) === 'redondo') ||
    // O chafariz (02/11/2026): redondo na forma Redondo, a caixa no Quadrado.
    (prop.mobilia === 'chafariz' && formaDoChafariz(prop.mobiliaForma) === 'redondo')
  )
}

/** As áreas de cor própria do móvel, no referencial dele: a borda e o medalhão do tapete, os tecidos da cama. */
function furnitureAreas(prop: PropSilhouette, style: SilhouetteStyle): RegiaoDoMovel[] {
  if (prop.mobilia === 'tapete') return desenhoDoTapete(formaDoTapete(prop), prop.width, prop.height, vistaDoMovel(prop)).regioes
  if (prop.mobilia === 'catre') return regioesDaCama(prop.width, prop.height, style.pillow !== null, style.blanket !== null)
  return []
}

/**
 * Pinta as áreas de cor própria por cima do fundo, cada uma alinhada ao pixel
 * como a silhueta (`grid: null` na silhueta curva). Devolve se pintou alguma:
 * aí o contorno precisa ser posto de novo para o fio.
 */
function fillFurnitureAreas(graphics: Graphics, prop: PropSilhouette, style: SilhouetteStyle, grid: PixelGrid | null): boolean {
  let painted = false
  for (const area of furnitureAreas(prop, style)) {
    const paint = areaPaint(area.tom, style)
    if (paint === null) continue
    graphics.poly(flatten(placedPoints(prop, area.pontos, grid)), true).fill(paint)
    painted = true
  }
  return painted
}

/**
 * Móvel redondo (barril): a elipse inscrita no retângulo, girada com o objeto.
 * Curva não tem borda reta a encostar no pixel, então fica sem `alignToPixel`.
 */
function roundSilhouettePoints(prop: PropSilhouette): number[] {
  const trig = rotationTrig(prop.rotation ?? 0)
  const center = { x: prop.x, y: prop.y }
  const points: number[] = []
  for (const offset of pontosDaElipse(prop.width, prop.height)) {
    const p = rotatePointAround({ x: prop.x + offset.x, y: prop.y + offset.y }, center, trig)
    points.push(p.x, p.y)
  }
  return points
}

/**
 * MOBÍLIA DESENHADA: os traços do glifo do móvel (`lib/mobilia.ts`, o de
 * frente ou o de lado conforme a vista), girados
 * com o objeto, num traço só no mesmo fio fino do contorno (e na mesma cor,
 * `edge`) — o glifo nunca pesa mais que a borda do próprio móvel. Objeto comum
 * não tem glifo. A cerca curva (`mobiliaCurva`) sai pelo arco: mourões e fio
 * repartidos nele, iguais no editor e na tela do jogador.
 */
/**
 * A variante do glifo: a forma dos troncos e do feno, a do chafariz (0 redondo,
 * 1 quadrado), a da ponte (0 madeira, 1 pedra, 2 corda) ou a do moinho (0
 * clássico, 1 torre).
 */
function varianteDoGlifo(mobilia: NonNullable<PropSilhouette['mobilia']>, forma: PropSilhouette['mobiliaForma']): number {
  if (mobilia === 'chafariz') return varianteDaFormaDoChafariz(forma)
  if (mobilia === 'ponte') return varianteDaPonte(forma)
  if (mobilia === 'moinho') return formaDoMoinho(forma) === 'torre' ? 1 : 0
  return varianteDaPilha(mobilia, forma)
}

function strokeFurnitureGlyph(graphics: Graphics, prop: PropSilhouette, edgeWidth: number, edge: SilhouettePaint): void {
  if (prop.mobilia === undefined) return
  const variante = varianteDoGlifo(prop.mobilia, prop.mobiliaForma)
  const segments = tracosDoGlifo(prop.mobilia, prop.width, prop.height, vistaDoMovel(prop), voltaDaCerca(prop), formaDoTapete(prop), variante, prop.tracado)
  if (segments.length === 0) return
  const trig = rotationTrig(prop.rotation ?? 0)
  const center = { x: prop.x, y: prop.y }
  for (const segment of segments) {
    const start = rotatePointAround({ x: prop.x + segment.x1, y: prop.y + segment.y1 }, center, trig)
    const end = rotatePointAround({ x: prop.x + segment.x2, y: prop.y + segment.y2 }, center, trig)
    graphics.moveTo(start.x, start.y).lineTo(end.x, end.y)
  }
  graphics.stroke({ width: edgeWidth, color: edge.color, alpha: edge.alpha, cap: 'butt' })
}

/** A silhueta de linhas de um objeto (o desenho de sempre): fundo, áreas de cor própria, contorno e glifo. */
function drawSilhouette(graphics: Graphics, prop: PropSilhouette, grid: PixelGrid, edgeWidth: number): void {
  const style = silhouetteStyle(prop)
  if (ehMovelVazado(prop.mobilia)) {
    // Cerca: sem caixa atrás, só mourões e fio; "Preencher" e "Cor" não têm onde pintar.
    strokeFurnitureGlyph(graphics, prop, edgeWidth, style.edge)
    return
  }
  // A fogueira é redonda só de cima: de lado vale o perfil das pedras.
  const round = hasRoundSilhouette(prop)
  const outline = round ? roundSilhouettePoints(prop) : silhouettePolygon(prop, grid)
  graphics.poly(outline, true)
  if (style.fill !== null) {
    graphics.fill(style.fill)
    // Áreas de cor própria entre o fundo e o fio; depois delas o contorno volta para o fio.
    if (fillFurnitureAreas(graphics, prop, style, round ? null : grid)) graphics.poly(outline, true)
  }
  graphics.stroke({ width: edgeWidth, color: style.edge.color, alpha: style.edge.alpha, join: 'miter' })
  strokeFurnitureGlyph(graphics, prop, edgeWidth, style.edge)
}

/** O móvel que ainda não chegou: cheio e um pouco transparente, para a troca pela imagem não dar um tranco. */
const ALFA_DA_MANCHA = 0.8
/** A espera do móvel sem cor própria: a madeira do mapa. O fundo de sempre é preto, e a feira aparecia como caixas pretas (28/12/2026). */
const COR_DA_ESPERA = 0x8c7458

/**
 * O PROVISÓRIO DO MÓVEL COM IMAGEM (25/12/2026): enquanto ela é pintada (2 a 10 s para quem acabou de entrar), uma mancha
 * cheia na cor média da peça, sem contorno e sem o glifo de linhas, que parecia outro estilo de mapa. Antes de o motor dos
 * móveis chegar, a caixa ou a elipse na cor do objeto, ou na da madeira; a cerca, que não tem corpo, espera.
 */
function drawSoftSilhouette(graphics: Graphics, prop: PropSilhouette, modulo: ModuloDoRaster | null, grid: PixelGrid, repintar: () => void): void {
  const mancha = modulo?.manchaDoMovel(prop, cabeOutraMancha) ?? null
  if (mancha === 'depois') repinturasDeDepois.set(graphics, repintar)
  else if (mancha !== null) {
    for (const anel of mancha.contornos) graphics.poly(flatten(anel), true)
    graphics.fill({ color: mancha.cor, alpha: ALFA_DA_MANCHA })
    return
  }
  if (ehMovelVazado(prop.mobilia)) return
  graphics.poly(hasRoundSilhouette(prop) ? roundSilhouettePoints(prop) : silhouettePolygon(prop, grid), true).fill({ color: ownPaint(prop.mobiliaCor)?.color ?? COR_DA_ESPERA, alpha: ALFA_DA_MANCHA })
}

/** A imagem sai com a cor dela: sem tinta por cima e opaca (o alfa do último `fill` não vaza para a imagem). */
const IMAGE_TINT = 0xffffff
const IMAGE_ALPHA = 1
/** A sombra dos móveis do Desenhado (CONTRATO 10.1, item 5: a dos carimbos): a sombra única (`lib/sombra.ts`), numa camada só. */
export const COR_DA_SOMBRA_DOS_MOVEIS = COR_DA_SOMBRA
export const ALFA_DA_SOMBRA_DOS_MOVEIS = FORCA_DA_SOMBRA

export type ModuloDoRaster = typeof import('./rasterDosMoveis')
type CarregadorDoRaster = () => Promise<ModuloDoRaster>

const carregarDoChunk: CarregadorDoRaster = async () => {
  await baixarOMotor()
  return import('./rasterDosMoveis')
}
let carregador: CarregadorDoRaster = carregarDoChunk
let moduloDoRaster: ModuloDoRaster | null = null
let carregandoORaster: Promise<ModuloDoRaster> | null = null
/** O chunk não veio em nenhuma tentativa (`tentarDeNovo`): fica o desenho de linhas até a página ser aberta de novo. */
let desistiuDoRaster = false
/** Quem se pintou antes do módulo chegar: repinta quando ele chega, ou quando se desiste dele. */
const esperandoORaster = new Map<Graphics, () => void>()
/** Os `Graphics` que já avisam o raster quando são destruídos. */
const donosVigiados = new WeakSet<Graphics>()

/** Troca o import do módulo do raster num teste (um que falha, um que demora); `null` volta ao chunk. Zera o carregamento. */
export function trocarCarregadorDoRasterNoTeste(outro: CarregadorDoRaster | null): void {
  carregador = outro ?? carregarDoChunk
  moduloDoRaster = null
  carregandoORaster = null
  desistiuDoRaster = false
  esperandoORaster.clear()
  repinturasDeDepois.clear()
  quadroPedido = false
  prazoDasManchas = null
}

/**
 * Carrega o Meio-Termo dos móveis (o raster, o motor e as tabelas de ruído;
 * os materiais já vêm no início, ver o import do tipo acima) uma vez só. Sem
 * peça nova e com a chave desligada nada disso entra no início do editor nem
 * do jogador. Se o chunk falha (a rede caiu), o pedido se repete sozinho
 * (`tentarDeNovo`) e os `Graphics` seguem à espera: antes a falha os soltava, e
 * no mapa parado a mancha ficava para sempre (25/12/2026). Se nenhuma tentativa
 * dá certo, eles se repintam em linhas, e a promessa rejeita com o erro.
 */
export function carregarMoveisDoMeioTermo(): Promise<ModuloDoRaster> {
  carregandoORaster ??= tentarDeNovo(carregador).then(
    (modulo) => {
      moduloDoRaster = modulo
      repintarQuemEsperava()
      return modulo
    },
    (erro: unknown) => {
      desistiuDoRaster = true
      console.warn('[meio-termo] o desenho com textura dos móveis não carregou; fica o desenho de linhas', erro)
      repintarQuemEsperava()
      throw erro
    },
  )
  return carregandoORaster
}

/** Quem se pintou à espera do módulo, um tanto por quadro: abrir um mapa cheio repintava centenas de peças de uma vez, e a tela travava por mais de 1 s. */
function repintarQuemEsperava(): void {
  for (const [graphics, repintar] of esperandoORaster) repinturasDeDepois.set(graphics, repintar)
  esperandoORaster.clear()
  repintarOsDeDepois()
}

/** Quanto de mancha nova e de repintura cabe num quadro, em ms. */
const REPINTURA_POR_QUADRO_MS = 8
/** Os `Graphics` que ficaram para o quadro seguinte. */
const repinturasDeDepois = new Map<Graphics, () => void>()
let prazoDoQuadro = 0
/** O das manchas novas conta da primeira delas: no jogador um desenho só tem todos os móveis, e repintá-los já gastaria o quadro. */
let prazoDasManchas: number | null = null
let quadroPedido = false

/** Ainda cabe repintura neste quadro? A primeira pergunta abre o prazo e já pede o quadro seguinte. */
function cabeNesteQuadro(): boolean {
  if (!quadroPedido) {
    quadroPedido = true
    prazoDoQuadro = performance.now() + REPINTURA_POR_QUADRO_MS
    requestAnimationFrame(() => {
      quadroPedido = false
      prazoDasManchas = null
      repintarOsDeDepois()
    })
  }
  return performance.now() < prazoDoQuadro
}

/** Cabe mais uma mancha nova neste quadro? A primeira sempre cabe. */
function cabeOutraMancha(): boolean {
  cabeNesteQuadro()
  prazoDasManchas ??= performance.now() + REPINTURA_POR_QUADRO_MS
  return performance.now() < prazoDasManchas
}

function repintarOsDeDepois(): void {
  for (const [graphics, repintar] of repinturasDeDepois) {
    if (!cabeNesteQuadro()) return
    repinturasDeDepois.delete(graphics)
    repintar()
  }
}

/** O módulo dos móveis, se já chegou (`null` = ainda não: quem precisa dele pede com `carregarMoveisDoMeioTermo`). */
export function moduloDosMoveisCarregado(): ModuloDoRaster | null {
  return moduloDoRaster
}

/**
 * O raster da sessão, se o módulo já chegou; senão pede o módulo, guarda a
 * repintura deste `Graphics` para quando ele chegar e devolve `null` (a
 * passada sai na mancha). Depois da última falha, nem pede: sai em linhas.
 */
function rasterParaPassada(graphics: Graphics, repintar: () => void): RasterDosMoveis | null {
  if (moduloDoRaster === null) {
    if (desistiuDoRaster) return null
    esperandoORaster.set(graphics, repintar)
    // A falha já foi tratada em `carregarMoveisDoMeioTermo`. Um pedido só: a pintura do jogador repete com a câmera.
    if (carregandoORaster === null) carregarMoveisDoMeioTermo().catch(() => undefined)
    return null
  }
  const modulo = moduloDoRaster
  if (!donosVigiados.has(graphics)) {
    donosVigiados.add(graphics)
    graphics.once('destroyed', () => modulo.rasterDosMoveis().soltarDono(graphics))
  }
  return modulo.rasterDosMoveis()
}

/**
 * MEIO-TERMO (chave de obra `meioTermoLigado()`): o móvel com textura, a
 * imagem pronta de `rasterDosMoveis.ts` colada com `graphics.texture` e girada
 * por `setTransform` só pelo que a imagem não traz pintado (`giroPintado`).
 * Enquanto a imagem não fica pronta, cola a pronta de outro nível do mesmo
 * desenho ou, sem nenhuma, a mancha na cor média dele (`drawSoftSilhouette`, provisório). Pronta
 * a imagem, o raster chama este `Graphics` para se repintar: o provisório SAI
 * (nos cantos chanfrados e no vazio do L da cadeira a imagem é transparente).
 * Devolve `false` se o tipo ainda não tem desenho com textura (fica o de linhas).
 */
function drawTexturedFurniture(
  graphics: Graphics,
  prop: PropSilhouette,
  raster: RasterDosMoveis,
  modulo: ModuloDoRaster,
  cameraScale: number,
  rendererResolution: number,
  grid: PixelGrid,
  vista: 'tres-quartos' | undefined,
  gradeDoMapa: number | undefined,
  sombra: Graphics | undefined,
  alturas: ReadonlyMap<string, number> | undefined,
  artes: ArtesDoDono,
  repintar: () => void,
): boolean {
  // O móvel que mexe (I0-e) cola só a parte parada: as peças vêm por cima, no nó da tela (`pecasQueMexem.ts`).
  const anterior = arteAnterior(artes, prop, vista)
  const imagem = raster.imagemParaDesenhar(prop, cameraScale, rendererResolution, vista, gradeDoMapa, modulo.parteParadaDoMovel(prop, vista), anterior === null ? 'comPrevia' : 'semPrevia')
  if (imagem === null) return false
  // O móvel cuja versão troca no meio do jogo (`trocaEmJogo` em `lib/mobilia/versoes.ts`; volta 3 do conselho da
  // comporta, 14/12/2026): as outras versões ficam pedidas nesta mesma passada (a fila as pinta enquanto nada
  // acontece, e elas não saem do cache enquanto o móvel estiver na tela). Sem isso, a 1ª troca da sessão mostrava o
  // desenho de linhas provisório até a imagem nova ficar pronta.
  for (const versao of versoesParaPrePintar(prop.mobilia, prop.mobiliaVersao)) {
    const outra = { ...prop, mobiliaVersao: versao, semFolha: undefined }
    raster.imagemParaDesenhar(outra, cameraScale, rendererResolution, vista, gradeDoMapa, modulo.parteParadaDoMovel(outra, vista))
  }
  if (abreEFechaLigado(prop)) {
    // A versão do outro estado também: a peça abre no meio do jogo, e a primeira vez não pode mostrar o provisório.
    const par = parDaPassagem(prop)
    for (const versao of par === undefined ? [] : [par.aberta, par.fechada]) {
      const outra = { ...prop, mobiliaVersao: normalizarVersaoDoMovel(prop.mobilia, versao), semFolha: undefined }
      raster.imagemParaDesenhar(outra, cameraScale, rendererResolution, vista, gradeDoMapa, modulo.parteParadaDoMovel(outra, vista))
    }
    const semFolha = comoNoPasso(prop)
    if (vista === undefined) for (const parte of ['parada', 'peca:0'] as const) raster.imagemParaDesenhar(semFolha, cameraScale, rendererResolution, vista, gradeDoMapa, parte)
  }
  if (ehPlaca(prop)) {
    // A placa também: o pé de alguém a afunda no meio do jogo, e o movimento usa os dois desenhos.
    const outra = { ...prop, mobiliaVersao: versaoDaPlaca(prop, !placaApertada(prop)) }
    raster.imagemParaDesenhar(outra, cameraScale, rendererResolution, vista, gradeDoMapa, modulo.parteParadaDoMovel(outra, vista))
  }
  // O canhão na mão de alguém (26/12/2026): a arte recuada e a do quarto de volta são pedidas junto, e a que já estava
  // na tela segue nela até a nova ficar pronta.
  let mostrar = imagem.mostrar
  // A parte sem a folha ainda na fila: a peça inteira fica no lugar, em vez da mancha.
  if (mostrar === null && prop.semFolha === true) mostrar = raster.imagemParaDesenhar({ ...prop, semFolha: undefined }, cameraScale, rendererResolution, vista, gradeDoMapa)?.mostrar ?? null
  for (const reserva of artesDeReserva(prop)) {
    const outra = raster.imagemParaDesenhar(reserva, cameraScale, rendererResolution, vista, gradeDoMapa, modulo.parteParadaDoMovel(reserva, vista))
    mostrar ??= outra?.mostrar ?? null
  }
  for (const virada of nosOutrosQuartos(prop)) {
    const outra = raster.imagemParaDesenhar(virada, cameraScale, rendererResolution, vista, gradeDoMapa, modulo.parteParadaDoMovel(virada, vista), 'reserva')
    mostrar ??= outra?.mostrar ?? null
  }
  mostrar ??= anterior
  if (mostrar === null) {
    drawSoftSilhouette(graphics, prop, modulo, grid, repintar)
    return true
  }
  raster.marcarColada(mostrar)
  artes.agora.set(nomeNoDono(prop), { mobilia: prop.mobilia, vista, imagem: mostrar })
  // A placa de seta e todo móvel derivado da 3/4, nas duas vistas (no Desenhado, todo móvel), trazem o quarto de
  // volta pintado (a sombra e a luz não giram): aqui só gira o resto. O giro é o da imagem colada
  // (a do Atual pode estar no lugar da Desenhada enquanto ela pinta). O vaso Desenhado não gira nada.
  const trig = rotationTrig(mostrar.naoGira === true ? 0 : (prop.rotation ?? 0) - mostrar.giroPintado)
  const y = prop.y - (vista === undefined ? 0 : subidaDeCima(prop, prop.id === undefined ? undefined : alturas?.get(prop.id)))
  if (mostrar.sombra !== undefined && !sombrasNovasLigadas()) {
    // A sombra à parte (F3d) vai para a camada única das sombras, opaca (a camada põe o 0,25 uma
    // vez só); sem a camada, por baixo do corpo neste mesmo desenho, a 0,25, como antes.
    // Com as sombras novas do mapa, ela sai: a do pé (`pixi/sombra/`) já escurece o chão, e as duas somariam.
    const alvo = sombra ?? graphics
    const r = modulo.retanguloNoMundo(mostrar, prop.width, prop.height, mostrar.sombra.limites)
    alvo.save().setFillStyle({ color: IMAGE_TINT, alpha: sombra === undefined ? ALFA_DA_SOMBRA_DOS_MOVEIS : IMAGE_ALPHA }).setTransform(trig.cos, trig.sin, -trig.sin, trig.cos, prop.x, y)
    alvo.texture(mostrar.sombra.textura, COR_DA_SOMBRA_DOS_MOVEIS, r.x, r.y, r.w, r.h)
    alvo.restore()
  }
  graphics.save().setFillStyle({ color: IMAGE_TINT, alpha: IMAGE_ALPHA }).setTransform(trig.cos, trig.sin, -trig.sin, trig.cos, prop.x, y)
  const tinta = tintaDoDesgaste(prop)
  // A cerca longa vem em ladrilhos (cada um com a sua textura, lado a lado); o resto, numa imagem só.
  for (const ladrilho of mostrar.ladrilhos) {
    const r = modulo.retanguloNoMundo(mostrar, prop.width, prop.height, ladrilho.limites)
    graphics.texture(ladrilho.textura, tinta, r.x, r.y, r.w, r.h)
  }
  graphics.restore()
  return true
}

/**
 * A ARTE QUE JÁ ESTAVA NA TELA (30/12/2026): trocar a versão, a cor ou o material pede uma imagem nova, e até ela ficar pronta a peça virava uma
 * mancha chapada. Agora fica a arte de antes, no mesmo lugar, e a nova entra de uma vez. Só a da mesma peça na mesma vista: um barril não
 * espera com a cara de uma cadeira.
 */
interface ArteNaTela {
  readonly mobilia: PropSilhouette['mobilia']
  readonly vista: 'tres-quartos' | undefined
  readonly imagem: ImagemDoMovel
}
interface ArtesDoDono {
  readonly antes: ReadonlyMap<string, ArteNaTela> | undefined
  readonly agora: Map<string, ArteNaTela>
}
const artesNaTela = new WeakMap<Graphics, ReadonlyMap<string, ArteNaTela>>()

const nomeNoDono = (prop: PropSilhouette): string => prop.id ?? `${prop.x};${prop.y}`

function arteAnterior({ antes }: ArtesDoDono, prop: PropSilhouette, vista: 'tres-quartos' | undefined): ImagemDoMovel | null {
  const arte = antes?.get(nomeNoDono(prop))
  if (arte === undefined || arte.mobilia !== prop.mobilia || arte.vista !== vista || arte.imagem.textura.destroyed) return null
  return arte.imagem
}

/**
 * Pinta a silhueta de cada objeto em `graphics` (limpa antes) e devolve quantas
 * pintou. Móvel da mobília desenhada ganha o glifo por cima. Objeto sem geometria desenhável (tamanho zero, número não finito de
 * um arquivo estragado) fica de fora em vez de virar borrão ou derrubar o quadro.
 * Com o Meio-Termo ligado, os móveis que já têm textura saem como imagem
 * (`drawTexturedFurniture`) e este `Graphics` se repinta sozinho, com os
 * mesmos argumentos, quando uma imagem que ele pediu fica pronta (quem chamou
 * não precisa saber); desligado, só a PEÇA NOVA (MT4, `ehPecaNova`) sai em
 * imagem, e sem peça nova na lista nenhum caminho novo roda. O móvel de antes
 * com `mobiliaDesenho: 'linhas'` (MT12) sai no desenho de linhas mesmo com a
 * chave ligada (`saiComTextura`).
 *
 * `vistaDosMoveis` é a vista da cena (`MapData.vistaDosMoveis`, Meio-Termo),
 * que o editor e o jogador passam igual. A vista de CADA móvel é a escolha
 * dele (`Prop.mobiliaTresQuartos`) ou, sem escolha, a da cena
 * (`movelEmTresQuartos`). Com a chave de obra LIGADA, o móvel em 3/4 (MT11)
 * com textura sai na imagem 3/4 (o tampo sobe, a frente aparece embaixo), e os
 * que estão em 3/4 trocam de lugar entre si pela BASE (o mais ao sul por cima);
 * o móvel de cima fica onde a lista manda (`emOrdemDasVistas`), dentro desta
 * lista (a faixa da camada). Sem a chave, a vista é ignorada: a ordem e as
 * imagens são as de antes.
 */
export function drawPropSilhouettes(
  graphics: Graphics,
  props: readonly PropSilhouette[],
  cameraScale = 1,
  rendererResolution = 1,
  vistaDosMoveis?: MapData['vistaDosMoveis'],
  /** A grade do mapa (px por casa): o Desenhado mede as pontas esticadas em casas dele. */
  gradeDoMapa?: number,
  /**
   * A camada única das sombras dos móveis (F3d, `drawProps.ts`): a sombra do Desenhado vai para
   * este desenho, opaca. Ausente = a sombra vai por baixo do corpo em `graphics`, a 0,25.
   */
  sombra?: Graphics,
  /** A altura do móvel em que cada coisa está, na 3/4 (`alturasDasCoisas`). Ausente = todas na altura da mesa. */
  alturas?: ReadonlyMap<string, number>,
): number {
  graphics.clear()
  sombra?.clear()
  // Esta pintura é mais nova que a que ficou para depois.
  repinturasDeDepois.delete(graphics)
  const grid = pixelGrid(cameraScale, rendererResolution, PROP_SILHOUETTE_EDGE_SCREEN_PX)
  const edgeWidth = strokeWidthInWorld(grid)
  const repintar = (): void => {
    if (!graphics.destroyed && sombra?.destroyed !== true) drawPropSilhouettes(graphics, props, cameraScale, rendererResolution, vistaDosMoveis, gradeDoMapa, sombra, alturas)
  }
  // A chave de obra vale para os 11 móveis de antes, menos o que pediu a versão EM LINHAS (MT12);
  // a PEÇA NOVA (MT4) sai sempre com textura (`saiComTextura`).
  const obraLigada = meioTermoLigado()
  const comTextura = (prop: PropSilhouette): boolean => saiComTextura(prop, obraLigada)
  const raster = obraLigada || props.some(comTextura) ? rasterParaPassada(graphics, repintar) : null
  const modulo = moduloDoRaster
  // O motor ainda carrega. Se ele não vem mesmo, fica o desenho de linhas, que é o que há.
  const esperaOMotor = modulo === null && !desistiuDoRaster
  // A 3/4 só com a chave de obra: desligada, a vista do arquivo não muda nada na tela.
  // A vista é de cada móvel: a escolha dele ou, sem escolha, a da cena.
  const vistaDe = (prop: PropSilhouette): 'tres-quartos' | undefined => (obraLigada && movelEmTresQuartos(prop, vistaDosMoveis) ? 'tres-quartos' : undefined)
  const artes: ArtesDoDono = { antes: artesNaTela.get(graphics), agora: new Map() }
  raster?.abrirPassada(graphics, repintar)
  try {
    let drawn = 0
    // O tapete fica no chão: pintado antes, por baixo de todo objeto. Os que estão em 3/4, pela base entre si.
    for (const prop of naOrdemDeDesenho(props, vistaDosMoveis)) {
      if (!hasDrawableGeometry(prop)) continue
      if (esperaOMotor && prop.mobilia !== undefined && comTextura(prop)) drawSoftSilhouette(graphics, prop, null, grid, repintar)
      else if (raster === null || modulo === null || !comTextura(prop) || !drawTexturedFurniture(graphics, prop, raster, modulo, cameraScale, rendererResolution, grid, vistaDe(prop), gradeDoMapa, sombra, alturas, artes, repintar)) {
        drawSilhouette(graphics, prop, grid, edgeWidth)
      }
      drawn += 1
    }
    return drawn
  } finally {
    raster?.fecharPassada()
    artesNaTela.set(graphics, artes.agora)
  }
}

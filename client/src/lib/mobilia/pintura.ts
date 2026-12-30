/**
 * A PINTURA (quadro de parede, folha aprovada em 28/11/2026: `docs/design/pintura-objeto/`). Um tipo só, encostado
 * na parede como a tapeçaria: a PAREDE é a beira de cima da pegada, onde ficam o prego e o cordão em V.
 *
 * - A PINTURA é a "Versão" (`lib/mobilia/versoes.ts`): as 6 de fábrica e a "Imagem sua".
 * - A MOLDURA (madeira escura, dourada, ferro) e o TAMANHO (pequeno em pé, médio deitado, grande de corpo inteiro)
 *   moram num campo só, `Prop.mobiliaForma`, como a forma e a água do chafariz: o mapa grava só o que difere da
 *   partida (madeira e médio), em `'dourada'`, `'grande'` ou `'dourada-grande'`. A imagem com textura lê os dois
 *   juntos como a `variante` (`varianteDaPintura`).
 * - A IMAGEM DO MESTRE (`Prop.mobiliaImagem`) é a referência de mídia `midia:<id>` (a mesma dos retratos das
 *   fichas: gravada em `<appData>/midia`, copiada para a pasta da aventura e servida ao jogador pela rota
 *   `/media/<id>` da sala) e o enquadramento: o ponto da imagem no meio da janela e a aproximação. Guardar só o
 *   meio e o zoom deixa o enquadramento igual quando o mestre troca a moldura ou o tamanho.
 *
 * DOIS PANOS também recebem a imagem do mestre (29/12/2026): a bandeira comprida e o tapete com barra, na versão "Imagem sua". O campo e o
 * encaixe são os da pintura; a janela é o miolo do pano, dentro da barra dourada (`janelaDaImagem`). Moldura e tamanho são só do quadro.
 *
 * Sem import de Pixi nem de `types/map.ts`: só funções puras, sem ciclo.
 */
import { ehRefDeMidia } from '../midia'
import { DESTRUIDO } from './destrocos'

export type MolduraDaPintura = 'madeira' | 'dourada' | 'ferro'
export type TamanhoDaPintura = 'pequeno' | 'medio' | 'grande'

/** A ordem do painel; a 1ª é a de partida. */
export const MOLDURAS_DA_PINTURA: readonly MolduraDaPintura[] = ['madeira', 'dourada', 'ferro']
export const TAMANHOS_DA_PINTURA: readonly TamanhoDaPintura[] = ['pequeno', 'medio', 'grande']

export const ROTULO_DA_MOLDURA: Readonly<Record<MolduraDaPintura, string>> = { madeira: 'Madeira escura', dourada: 'Dourada', ferro: 'Ferro' }
export const ROTULO_DO_TAMANHO: Readonly<Record<TamanhoDaPintura, string>> = { pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande' }

/** O que o mapa grava em `mobiliaForma`: a moldura e o tamanho que não são os de partida, nessa ordem. */
export type FormaGravadaDaPintura =
  | Exclude<MolduraDaPintura, 'madeira'>
  | Exclude<TamanhoDaPintura, 'medio'>
  | `${Exclude<MolduraDaPintura, 'madeira'>}-${Exclude<TamanhoDaPintura, 'medio'>}`

/** A versão da imagem do mestre (`lib/mobilia/versoes.ts`). */
export const VERSAO_IMAGEM_SUA = 'imagemSua'

/** O quanto o mestre pode aproximar a imagem dele (1 = o mínimo que cobre a janela). */
export const ZOOM_MAXIMO_DA_IMAGEM = 4

export interface ImagemDaPintura {
  /** A referência de mídia, `midia:<id>`. */
  readonly midia: string
  /** O ponto da imagem (0..1) que fica no meio da janela. */
  readonly fx: number
  readonly fy: number
  /** 1 = a imagem inteira cobrindo a janela; mais = aproximada. */
  readonly zoom: number
}

export function ehPintura(tipo: string | undefined): tipo is 'pintura' {
  return tipo === 'pintura'
}

/** A moldura e o tamanho que valem (os gravados ou os de partida). Texto torto vale a partida. */
export function opcoesDaPintura(valor: unknown): { moldura: MolduraDaPintura; tamanho: TamanhoDaPintura } {
  const [a, b] = typeof valor === 'string' ? valor.split('-') : []
  const moldura = MOLDURAS_DA_PINTURA.find((m) => m !== 'madeira' && m === a) ?? 'madeira'
  const tamanho = TAMANHOS_DA_PINTURA.find((t) => t !== 'medio' && t === (moldura === 'madeira' ? a : b)) ?? 'medio'
  return { moldura, tamanho }
}

/** O que gravar para esta escolha (`undefined` = madeira e médio, sem campo). */
export function gravarOpcoesDaPintura(moldura: MolduraDaPintura, tamanho: TamanhoDaPintura): FormaGravadaDaPintura | undefined {
  if (moldura === 'madeira') return tamanho === 'medio' ? undefined : tamanho
  return tamanho === 'medio' ? moldura : `${moldura}-${tamanho}`
}

/** A forma gravada que a pintura aceita: só as da tabela; o resto (outro tipo, texto torto, a partida) some. */
export function normalizarFormaDaPintura(tipo: string | undefined, valor: unknown): FormaGravadaDaPintura | undefined {
  if (!ehPintura(tipo) || typeof valor !== 'string') return undefined
  const { moldura, tamanho } = opcoesDaPintura(valor)
  const gravada = gravarOpcoesDaPintura(moldura, tamanho)
  return gravada === valor ? gravada : undefined
}

/** A moldura e o tamanho como a imagem os lê: moldura x 3 + tamanho (0 = madeira e médio, a de partida). */
export function varianteDaPintura(valor: unknown): number {
  const { moldura, tamanho } = opcoesDaPintura(valor)
  const ordemDoTamanho: Readonly<Record<TamanhoDaPintura, number>> = { medio: 0, pequeno: 1, grande: 2 }
  return MOLDURAS_DA_PINTURA.indexOf(moldura) * 3 + ordemDoTamanho[tamanho]
}

/** A conta inversa de `varianteDaPintura` (fora da faixa = a partida). */
export function opcoesDaVariante(variante: number): { moldura: MolduraDaPintura; tamanho: TamanhoDaPintura } {
  const v = Number.isInteger(variante) && variante >= 0 && variante < 9 ? variante : 0
  const tamanhos: readonly TamanhoDaPintura[] = ['medio', 'pequeno', 'grande']
  return { moldura: MOLDURAS_DA_PINTURA[Math.floor(v / 3)], tamanho: tamanhos[v % 3] }
}

/** As medidas da folha (`fonte/desenho.js`, TAMANHOS), em casas: a pegada inclui a faixa do prego e do cordão. */
export interface MedidasDoTamanho {
  readonly pegada: readonly [number, number]
  readonly moldura: readonly [number, number]
  /** A espessura do perfil cresce um pouco no grande e afina no pequeno. */
  readonly k: number
}

export const MEDIDAS_DO_TAMANHO: Readonly<Record<TamanhoDaPintura, MedidasDoTamanho>> = {
  pequeno: { pegada: [0.5, 0.72], moldura: [0.46, 0.56], k: 0.8 },
  medio: { pegada: [1, 0.82], moldura: [0.92, 0.66], k: 1 },
  grande: { pegada: [1, 1.66], moldura: [0.8, 1.5], k: 1.15 },
}

/** A faixa do prego e do cordão, em casas, entre a parede e o topo da moldura. */
export const FAIXA_DO_CORDAO = 0.12

/** A largura do perfil de cada moldura em casas (no médio). */
export const PERFIL_DA_MOLDURA: Readonly<Record<MolduraDaPintura, number>> = { madeira: 0.055, dourada: 0.085, ferro: 0.05 }

export interface RetanguloEmFracao {
  readonly x0: number
  readonly y0: number
  readonly x1: number
  readonly y1: number
}

/**
 * A moldura (fora) e a janela da pintura (dentro), em frações 0..1 da pegada, com a parede em cima. A pegada
 * esticada pelo mestre estica junto (cada eixo pela sua conta); a espessura do perfil segue o eixo mais curto.
 */
export function geometriaDaPintura(
  tamanho: TamanhoDaPintura,
  moldura: MolduraDaPintura,
  pegadaEmCasas: readonly [number, number] = MEDIDAS_DO_TAMANHO[tamanho].pegada,
): { fora: RetanguloEmFracao; janela: RetanguloEmFracao } {
  const T = MEDIDAS_DO_TAMANHO[tamanho]
  const sx = pegadaEmCasas[0] / T.pegada[0]
  const sy = pegadaEmCasas[1] / T.pegada[1]
  const fx = T.moldura[0] / T.pegada[0]
  const fy0 = FAIXA_DO_CORDAO / T.pegada[1]
  const fy1 = (FAIXA_DO_CORDAO + T.moldura[1]) / T.pegada[1]
  const fora = { x0: 0.5 - fx / 2, y0: fy0, x1: 0.5 + fx / 2, y1: fy1 }
  const perfil = PERFIL_DA_MOLDURA[moldura] * T.k * Math.min(sx, sy)
  const px = perfil / pegadaEmCasas[0]
  const py = perfil / pegadaEmCasas[1]
  return { fora, janela: { x0: fora.x0 + px, y0: fora.y0 + py, x1: fora.x1 - px, y1: fora.y1 - py } }
}

function limitar(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor))
}

// ---------- os panos com a imagem do mestre (29/12/2026) ----------

interface PanoComImagem {
  /** A pegada de fábrica, em casas: a que vale sem a grade do mapa. */
  readonly pegada: readonly [number, number]
  /** Da beira da pegada até o miolo do pano, em casas: `x` dos dois lados, `norte` e `sul`. É a medida do desenho no tamanho de fábrica. */
  readonly beira: { readonly x: number; readonly norte: number; readonly sul: number }
  /**
   * A barra cresce com o pano? A bandeira é uma obra (`comObra`, em `apoioDaLoja.ts`), que cresce inteira pelo lado que menos cresceu; o tapete
   * mede da beira para dentro, e a barra dele tem sempre a mesma grossura.
   */
  readonly cresce: boolean
  /** Como o encaixe fala da peça. */
  readonly onde: string
}

/** `texturas/meioTermo/moveis/tapeteComBarra.ts` e `bandeiraComprida.ts`: a barra dourada, e na bandeira também a vara e o rabo. Mudou lá, mude aqui. */
const PANOS_COM_IMAGEM = {
  tapeteComBarra: { pegada: [4, 2.8], beira: { x: 0.375, norte: 0.375, sul: 0.375 }, cresce: false, onde: 'no tapete' },
  bandeiraComprida: { pegada: [0.8, 2], beira: { x: 0.155, norte: 0.2, sul: 0.36 }, cresce: true, onde: 'na bandeira' },
} as const satisfies Readonly<Record<string, PanoComImagem>>

/** Um disco da peça que recebe a imagem do mestre: o meio (a partir do meio da peça) e o raio, em px do protótipo, e o giro, em radianos. */
export interface DiscoDaImagem {
  readonly x: number
  readonly y: number
  readonly raio: number
  readonly giro: number
}

interface PecaComDiscos {
  readonly pegada: readonly [number, number]
  /** Como o encaixe e o painel falam dos lugares. */
  readonly onde: string
  /** O 1º é o principal, o que o encaixe mostra. */
  readonly discos: readonly DiscoDaImagem[]
  /** Onde o emblema foi parar no destruído: o medalhão caiu com o balão, e a bandeira sumiu. */
  readonly caidos: readonly DiscoDaImagem[]
}

/** A casa do protótipo, em px: a régua do desenho das peças. */
const PX_POR_CASA = 56

const disco = (x: number, y: number, raio: number, giro = 0): DiscoDaImagem => ({ x, y, raio, giro })

/**
 * ONDE O DIRIGÍVEL LEVA A IMAGEM DO MESTRE (30/12/2026) quando o emblema é "Imagem sua": em todo lugar em que levaria um emblema de fábrica. O
 * medalhão do balão, as velas (no giro da verga), as asas do planador e, por último, a bandeira, que tremula: lá o pano tem um furo por cima do
 * disco. Na pegada de fábrica. O desenho (`texturas/meioTermo/moveis/dirigiveis/`) lê daqui os da vela, da asa e da bandeira (`discosDaImagem`);
 * os medalhões repetem os números dele: mudou lá, mude aqui.
 */
const PECAS_COM_DISCOS: Readonly<Partial<Record<string, PecaComDiscos>>> = {
  dirigivelDeGomos: { pegada: [14, 7], onde: 'no balão, nas velas e na bandeira', discos: [disco(104, 0, 30), disco(-268, 100, 21, -0.55), disco(-296, -90, 26, 0.54), disco(333.7, 0, 10.7)], caidos: [disco(147.1, 29.1, 28, 0.25), disco(-302, -112, 24, 0.2)] },
  dirigivelPequeno: { pegada: [7, 3.5], onde: 'no balão e na bandeira', discos: [disco(62, 0, 19), disco(137.8, 0, 5.9)], caidos: [disco(64, 10, 18, 0.2)] },
  dirigivelDeCarga: { pegada: [14, 7], onde: 'nos dois balões e na bandeira', discos: [disco(92, 104, 28), disco(92, -104, 28), disco(239.3, 0, 9)], caidos: [disco(74, -128, 28, -0.4), disco(183.7, 123.1, 28, -0.13)] },
  dirigivelDeGuerra: { pegada: [14, 7], onde: 'no balão e na bandeira', discos: [disco(122, 0, 29), disco(279.8, 0, 9.7)], caidos: [disco(160, 18.4, 29, 0.075)] },
  balaoDeCesto: { pegada: [5, 5], onde: 'no balão e na bandeira', discos: [disco(12, 0, 30), disco(115, 0, 6.2)], caidos: [disco(52, 10, 27, 0.5)] },
  planadorAVapor: { pegada: [4, 5], onde: 'nas asas', discos: [disco(8, 74, 19), disco(8, -74, 19)], caidos: [disco(-67.9, 96.4, 18, 0.5)] },
  // A base de transmissão por fora (30/12/2026): o medalhão da galeria e o meio do círculo (`basePorFora/torres.ts` e `patio.ts`).
  torreFarol: { pegada: [6, 6], onde: 'na torre', discos: [disco(0, 102, 29)], caidos: [] },
  circuloDePouso: { pegada: [6, 6], onde: 'no meio do círculo', discos: [disco(0, 0, 106)], caidos: [] },
}

const pecaComDiscos = (tipo: string | undefined): PecaComDiscos | undefined => (tipo === undefined ? undefined : PECAS_COM_DISCOS[tipo])

/** Os discos da peça, para o desenho dela; vazio = ela não tem. */
export const discosDaImagem = (tipo: string): readonly DiscoDaImagem[] => pecaComDiscos(tipo)?.discos ?? []

/** A janela é redonda: a imagem vai em disco, no dirigível, na torre-farol e no círculo de pouso. */
export const temMedalhao = (tipo: string | undefined): boolean => pecaComDiscos(tipo) !== undefined

/** A peça guarda uma imagem do mestre: a que a mostra numa versão (`aceitaImagemDoMestre`) e a que a mostra no emblema. */
export const guardaImagemDoMestre = (tipo: string | undefined): boolean => aceitaImagemDoMestre(tipo) || temMedalhao(tipo)

/** As peças com disco em que "Imagem sua" é uma VERSÃO, como na bandeira (30/12/2026). No dirigível ela é um dos emblemas da forma dele. */
type DiscoPorVersao = 'torreFarol' | 'circuloDePouso'
const ehDiscoPorVersao = (tipo: string | undefined): tipo is DiscoPorVersao => tipo === 'torreFarol' || tipo === 'circuloDePouso'

/** Os objetos em que o mestre põe uma imagem dele por cima do desenho, escolhendo a versão "Imagem sua". */
export type TipoComImagemDoMestre = 'pintura' | keyof typeof PANOS_COM_IMAGEM | DiscoPorVersao

const panoComImagem = (tipo: string | undefined): PanoComImagem | undefined =>
  tipo === 'tapeteComBarra' || tipo === 'bandeiraComprida' ? PANOS_COM_IMAGEM[tipo] : undefined

export function aceitaImagemDoMestre(tipo: string | undefined): tipo is TipoComImagemDoMestre {
  return ehPintura(tipo) || panoComImagem(tipo) !== undefined || ehDiscoPorVersao(tipo)
}

/** "na pintura", "no tapete", "nas asas": como o encaixe fala da peça. */
export const ondeVaiAImagem = (tipo: string | undefined): string => pecaComDiscos(tipo)?.onde ?? panoComImagem(tipo)?.onde ?? 'na pintura'

/** O quanto a beira pode comer de um lado do pano muito encolhido: sempre sobra janela no meio. */
const BEIRA_MAXIMA = 0.45

/** Uma janela da imagem, em frações 0..1 da pegada, e quanto ela gira em torno do meio dela, em radianos. */
export interface JanelaDaImagem extends RetanguloEmFracao {
  readonly giro: number
}

/** Todo lugar da peça em que a imagem aparece: o dirigível tem um disco por emblema; a torre-farol e o círculo, um; as outras, uma janela só. O 1º é o do encaixe. */
export function janelasDaImagem(tipo: string | undefined, forma: unknown, pegadaEmCasas?: readonly [number, number], versao?: string): readonly JanelaDaImagem[] {
  const peca = pecaComDiscos(tipo)
  if (peca === undefined) return [{ ...janelaDoPano(tipo, forma, pegadaEmCasas), giro: 0 }]
  const [w, h] = pegadaEmCasas ?? peca.pegada
  const vezes = Math.min(w / peca.pegada[0], h / peca.pegada[1]) / PX_POR_CASA
  return (versao === DESTRUIDO ? peca.caidos : peca.discos).map(({ x, y, raio, giro }) => {
    const [meioX, meioY, raioX, raioY] = [0.5 + (x * vezes) / w, 0.5 + (y * vezes) / h, (raio * vezes) / w, (raio * vezes) / h]
    return { x0: meioX - raioX, y0: meioY - raioY, x1: meioX + raioX, y1: meioY + raioY, giro }
  })
}

/** A janela do encaixe: a única da peça, ou a principal do dirigível. */
export const janelaDaImagem = (tipo: string | undefined, forma: unknown, pegadaEmCasas?: readonly [number, number]): RetanguloEmFracao => janelasDaImagem(tipo, forma, pegadaEmCasas)[0]

/** A janela da moldura no quadro, o miolo dentro da barra no pano. Sem a pegada, vale a de fábrica. */
function janelaDoPano(tipo: string | undefined, forma: unknown, pegadaEmCasas?: readonly [number, number]): RetanguloEmFracao {
  const pano = panoComImagem(tipo)
  if (pano === undefined) {
    const { moldura, tamanho } = opcoesDaPintura(forma)
    return geometriaDaPintura(tamanho, moldura, pegadaEmCasas).janela
  }
  const [largura, altura] = pegadaEmCasas ?? pano.pegada
  const k = pano.cresce ? Math.min(largura / pano.pegada[0], altura / pano.pegada[1]) : 1
  const daBeira = (casas: number, lado: number): number => Math.min(BEIRA_MAXIMA, (casas * k) / lado)
  const x = daBeira(pano.beira.x, largura)
  return { x0: x, y0: daBeira(pano.beira.norte, altura), x1: 1 - x, y1: 1 - daBeira(pano.beira.sul, altura) }
}

/** A imagem do mestre que o objeto aceita: só a referência de mídia e números finitos, presos na faixa. Quem não tem janela não guarda imagem. */
export function normalizarImagemDaPintura(tipo: string | undefined, valor: unknown): ImagemDaPintura | undefined {
  if (!guardaImagemDoMestre(tipo) || typeof valor !== 'object' || valor === null) return undefined
  const { midia, fx, fy, zoom } = valor as Record<string, unknown> // lido campo a campo logo abaixo: nada passa sem conferir o tipo
  if (!ehRefDeMidia(midia)) return undefined
  const numero = (n: unknown, padrao: number): number => (typeof n === 'number' && Number.isFinite(n) ? n : padrao)
  return { midia, fx: limitar(numero(fx, 0.5), 0, 1), fy: limitar(numero(fy, 0.5), 0, 1), zoom: limitar(numero(zoom, 1), 1, ZOOM_MAXIMO_DA_IMAGEM) }
}

export function mesmaImagemDaPintura(a: ImagemDaPintura | undefined, b: ImagemDaPintura | undefined): boolean {
  if (a === undefined || b === undefined) return a === b
  return a.midia === b.midia && a.fx === b.fx && a.fy === b.fy && a.zoom === b.zoom
}

/**
 * O recorte que COBRE a janela (`recorteCobrir` da folha): o retângulo da imagem, em px da imagem, que aparece
 * na janela de `jw` x `jh`, com o foco preso para a janela nunca ficar vazia.
 */
export function recorteDaImagem(iw: number, ih: number, jw: number, jh: number, fx: number, fy: number, zoom: number): { x: number; y: number; w: number; h: number } {
  const esc = Math.max(jw / iw, jh / ih) * Math.max(1, zoom)
  const w = Math.min(iw, jw / esc)
  const h = Math.min(ih, jh / esc)
  const x = limitar(fx * iw - w / 2, 0, iw - w)
  const y = limitar(fy * ih - h / 2, 0, ih - h)
  return { x, y, w, h }
}

/** O foco preso para a janela ficar coberta (`prenderFoco` da folha). */
export function prenderFocoDaImagem(iw: number, ih: number, jw: number, jh: number, fx: number, fy: number, zoom: number): { fx: number; fy: number } {
  const esc = Math.max(jw / iw, jh / ih) * Math.max(1, zoom)
  const mx = Math.min(0.5, jw / (2 * esc * iw))
  const my = Math.min(0.5, jh / (2 * esc * ih))
  return { fx: limitar(fx, mx, 1 - mx), fy: limitar(fy, my, 1 - my) }
}

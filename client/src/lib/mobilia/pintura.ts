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

/**
 * O MEDALHÃO DO DIRIGÍVEL (30/12/2026): o disco no dorso do balão que recebe a imagem do mestre quando o emblema é "Imagem sua". O meio e o
 * raio em casas, a partir do meio da peça, na pegada de fábrica: os de `texturas/meioTermo/moveis/dirigiveis/`. Mudou lá, mude aqui.
 */
const MEDALHOES: Readonly<Partial<Record<string, { readonly pegada: readonly [number, number]; readonly x: number; readonly y: number; readonly raio: number }>>> = {
  dirigivelDeGomos: { pegada: [14, 7], x: 104 / 56, y: 0, raio: 30 / 56 },
  dirigivelPequeno: { pegada: [7, 3.5], x: 62 / 56, y: 0, raio: 19 / 56 },
  dirigivelDeCarga: { pegada: [14, 7], x: 92 / 56, y: 104 / 56, raio: 28 / 56 },
  dirigivelDeGuerra: { pegada: [14, 7], x: 122 / 56, y: 0, raio: 29 / 56 },
  balaoDeCesto: { pegada: [5, 5], x: 12 / 56, y: 0, raio: 30 / 56 },
}

/** A janela é redonda: o medalhão do dirigível. O planador não tem uma, e o emblema dele é só os de fábrica. */
export const temMedalhao = (tipo: string | undefined): boolean => tipo !== undefined && MEDALHOES[tipo] !== undefined

/** A peça guarda uma imagem do mestre: a que a mostra numa versão (`aceitaImagemDoMestre`) e a que a mostra no emblema. */
export const guardaImagemDoMestre = (tipo: string | undefined): boolean => aceitaImagemDoMestre(tipo) || temMedalhao(tipo)

/** Os objetos em que o mestre põe uma imagem dele por cima do desenho. */
export type TipoComImagemDoMestre = 'pintura' | keyof typeof PANOS_COM_IMAGEM

const panoComImagem = (tipo: string | undefined): PanoComImagem | undefined =>
  tipo === 'tapeteComBarra' || tipo === 'bandeiraComprida' ? PANOS_COM_IMAGEM[tipo] : undefined

export function aceitaImagemDoMestre(tipo: string | undefined): tipo is TipoComImagemDoMestre {
  return ehPintura(tipo) || panoComImagem(tipo) !== undefined
}

/** "na pintura", "no tapete", "na bandeira": como o encaixe fala da peça. */
export const ondeVaiAImagem = (tipo: string | undefined): string => (temMedalhao(tipo) ? 'no balão' : (panoComImagem(tipo)?.onde ?? 'na pintura'))

/** O quanto a beira pode comer de um lado do pano muito encolhido: sempre sobra janela no meio. */
const BEIRA_MAXIMA = 0.45

/** A janela da imagem, em frações 0..1 da pegada: a da moldura no quadro, o miolo dentro da barra no pano. Sem a pegada, vale a de fábrica. */
export function janelaDaImagem(tipo: string | undefined, forma: unknown, pegadaEmCasas?: readonly [number, number]): RetanguloEmFracao {
  const medalhao = tipo === undefined ? undefined : MEDALHOES[tipo]
  if (medalhao !== undefined) {
    const [w, h] = pegadaEmCasas ?? medalhao.pegada
    const vezes = Math.min(w / medalhao.pegada[0], h / medalhao.pegada[1])
    const [x, y, raioX, raioY] = [0.5 + (medalhao.x * vezes) / w, 0.5 + (medalhao.y * vezes) / h, (medalhao.raio * vezes) / w, (medalhao.raio * vezes) / h]
    return { x0: x - raioX, y0: y - raioY, x1: x + raioX, y1: y + raioY }
  }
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

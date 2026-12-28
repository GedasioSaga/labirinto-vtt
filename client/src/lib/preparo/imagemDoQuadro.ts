import { lerRecorteDaImagem, type RecorteDaImagem } from '../../regras/imagemDoChat'
import { ehRegistro } from './molde'
import { midiaDoPacote } from './pacoteDoJogador'
import { midiaDoAsset } from './quadros'

/**
 * UMA IMAGEM SOLTA DO QUADRO (28/12/2026), só com o que serve para a mostrar: o endereço do conteúdo dela na pasta do
 * Prelúdio, o corte que o mestre fez e a proporção. O nome do arquivo, o caminho no cofre e o texto alternativo ficam na
 * foto do quadro: nada daqui em diante os conhece, nem a mesa que manda a imagem.
 */

export interface ImagemDoQuadro {
  /** `midia/<conteúdo>.<extensão>`; `null` = o quadro não sabe onde ela está, ou o corte dela está torto. */
  readonly midia: string | null
  /** Ausente = a imagem inteira. */
  readonly recorte?: RecorteDaImagem
  /** Largura dividida pela altura, como aparece no quadro. */
  readonly proporcao: number
}

type Registro = Record<string, unknown>

const ehMedida = (valor: unknown): valor is number => typeof valor === 'number' && Number.isFinite(valor) && valor > 0

/** O arrasto do corte deixa sujeira na última casa (`1.0000000002`): encostado no canto é no canto. */
const noCanto = (fracao: number): number => (Math.abs(fracao - Math.round(fracao)) < 1e-6 ? Math.round(fracao) : fracao)

/** O corte do tldraw são dois cantos em fração. `inteira` = sem corte nenhum. */
function corteDa(crop: unknown): RecorteDaImagem | 'inteira' | 'torto' {
  if (crop === null || crop === undefined) return 'inteira'
  if (!ehRegistro(crop) || !ehRegistro(crop.topLeft) || !ehRegistro(crop.bottomRight)) return 'torto'
  const { x, y } = crop.topLeft
  const { x: ateX, y: ateY } = crop.bottomRight
  if (typeof x !== 'number' || typeof y !== 'number' || typeof ateX !== 'number' || typeof ateY !== 'number') return 'torto'
  const [esquerda, topo, direita, base] = [noCanto(x), noCanto(y), noCanto(ateX), noCanto(ateY)]
  if (esquerda === 0 && topo === 0 && direita === 1 && base === 1 && crop.isCircle !== true) return 'inteira'
  return lerRecorteDaImagem({ x: esquerda, y: topo, largura: direita - esquerda, altura: base - topo, redondo: crop.isCircle }) ?? 'torto'
}

/** `forma` é a do quadro (`image`) e `asset`, o registro para onde ela aponta. O corte torto não vira a imagem inteira: ela deixa de poder ir. */
export function imagemDoRegistro(forma: Registro, asset: Registro | undefined): ImagemDoQuadro {
  const props = ehRegistro(forma.props) ? forma.props : {}
  const proporcao = ehMedida(props.w) && ehMedida(props.h) ? props.w / props.h : 1
  const corte = corteDa(props.crop)
  const midia = asset === undefined || corte === 'torto' ? null : midiaDoPacote(midiaDoAsset(asset.meta))
  return { midia, ...(typeof corte === 'string' ? {} : { recorte: corte }), proporcao }
}

// ─── O que a tela do mestre diz antes de mandar ──────────────────────────────

export const MESA_FECHADA = 'A mesa está fechada: abra a mesa online para mostrar.'

/** Os que a mesa sabe abrir e reduzir (`recusaDaOrigem`): SVG e AVIF ficam de fora. */
const EXTENSOES_QUE_VAO: ReadonlySet<string> = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif'])

const extensaoDa = (midia: string): string => midia.slice(midia.lastIndexOf('.') + 1).toLowerCase()

/** Por que esta imagem não pode ir; `null` = pode. */
export function porQueNaoVai({ midia }: Pick<ImagemDoQuadro, 'midia'>): string | null {
  if (midia === null) return 'Não achei o arquivo desta imagem na pasta do Prelúdio. Cole a imagem de novo no quadro para poder mostrar.'
  return EXTENSOES_QUE_VAO.has(extensaoDa(midia)) ? null : 'Este tipo de arquivo não vai para a mesa: só PNG, JPG, WebP ou GIF.'
}

/** Vai depois de "Vai: ". */
export function oQueVaiDaImagem({ midia, recorte }: Pick<ImagemDoQuadro, 'midia' | 'recorte'>): string {
  const cortada = recorte === undefined ? '' : ', cortada como no quadro'
  const parada = midia !== null && extensaoDa(midia) === 'gif' ? ', parada (o GIF não se mexe na tela deles)' : ''
  return `a imagem${cortada}${parada}`
}

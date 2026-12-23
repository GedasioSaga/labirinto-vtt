/**
 * O CORTADOR DA IMAGEM DE FUNDO (22/12/2026, item 27b): abre a imagem do mestre e monta a folha com as casas que uma
 * jogadora pode receber (`net/sessao/fundoNaSessao.ts` decide quais). Só no app do mestre.
 */
import { convertFileSrc } from '@tauri-apps/api/core'
import { type CasaNoFio, FOLHA_MAX, type FundoHostMessage, LADO_DA_CASA } from '../../net/protocoloDoFundo'
import type { PedidoDeFundo } from '../../net/sessao/fundoNaSessao'
import { FORCA_DO_FUNDO } from '../fundoDoJogador'
import { acertarTom, detalheDaBeira } from './acertoDoTom'
import { type CopiaPequena, esquecerCopia, guardarCopia, LADO_DA_COPIA } from './aparencia'
import type { Canto, Emenda } from './emendas'
import { type GradeDeQuartos, QUARTOS_POR_CASA } from './quartosDeCasa'

export interface CortadorDoFundo {
  /** A imagem de `src` já está aberta para cortar? Se não, começa a abrir (`aoFicarPronta` avisa). */
  pronta(src: string): boolean
  /** A folha do pedido, já no formato do fio. `null` = não deu para cortar. */
  folha(pedido: PedidoDeFundo): Promise<FundoHostMessage | null>
}

/** Do melhor ao mais leve: a folha que passa do teto do fio tenta de novo mais leve. */
const QUALIDADES = [0.9, 0.75, 0.55]
/** O lado da casa na folha anda de 16 em 16 px: é o bloco do WebP, e uma casa não mancha a vizinha. */
const BLOCO_DO_WEBP = 16
/** Com o grupo dividido, a imagem de cada cena fica aberta. Mais que isto pesaria: cada uma ocupa dezenas de MB. */
const IMAGENS_ABERTAS = 4

/** Px por casa na folha: os da imagem do mestre, até o teto (acima dele só pesaria). */
const ladoNaFolha = (grid: number): number =>
  Math.min(LADO_DA_CASA.maximo, Math.max(LADO_DA_CASA.minimo, Math.ceil(grid / BLOCO_DO_WEBP) * BLOCO_DO_WEBP))

/**
 * O que vai no fio. O pedido tem o caminho da imagem do mestre e diz o que é remendo: nada disso sai daqui.
 */
export function mensagemDoFundo(pedido: PedidoDeFundo, medidas: { readonly lado: number; readonly colunas: number }, folha: string): FundoHostMessage {
  return {
    type: 'fundo.pedacos',
    lugar: pedido.lugar,
    ...medidas,
    casas: pedido.casas.map(({ c, l, m }): CasaNoFio => [c, l, m]),
    folha,
    ...(pedido.forca === undefined || (pedido.forca === FORCA_DO_FUNDO.maximo && pedido.casas.length > 0) ? {} : { forca: pedido.forca }),
  }
}

export const abrirImagem = async (src: string): Promise<ImageBitmap> => createImageBitmap(await (await fetch(convertFileSrc(src))).blob())

/** A cópia pequena que diz como é o chão (`aparencia.ts`). */
export function copiaPequenaDe(imagem: ImageBitmap): CopiaPequena | null {
  const escala = Math.min(1, LADO_DA_COPIA / Math.max(imagem.width, imagem.height))
  const tela = document.createElement('canvas')
  tela.width = Math.max(1, Math.round(imagem.width * escala))
  tela.height = Math.max(1, Math.round(imagem.height * escala))
  const ctx = tela.getContext('2d', { willReadFrequently: true })
  if (ctx === null) return null
  ctx.drawImage(imagem, 0, 0, tela.width, tela.height)
  return { largura: tela.width, altura: tela.height, escala, px: ctx.getImageData(0, 0, tela.width, tela.height).data }
}

let ultimaLida: { readonly src: string; readonly copia: Promise<CopiaPequena | null> } | null = null

/** A cópia pequena para quem só quer olhar, com a mesa fechada também (a ficha da porta). A última fica guardada; `null` = não abriu. */
export function lerCopiaDoFundo(src: string): Promise<CopiaPequena | null> {
  if (ultimaLida?.src === src) return ultimaLida.copia
  const copia = abrirImagem(src).then(
    (imagem) => {
      const lida = copiaPequenaDe(imagem)
      imagem.close()
      return lida
    },
    () => null,
  )
  ultimaLida = { src, copia }
  return copia
}

function comoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(String(leitor.result))
    leitor.onerror = () => reject(leitor.error ?? new Error('A folha do fundo não virou texto.'))
    leitor.readAsDataURL(blob)
  })
}

const comoWebp = (tela: HTMLCanvasElement, qualidade: number): Promise<Blob | null> => new Promise((resolve) => tela.toBlob(resolve, 'image/webp', qualidade))

interface LeitorDeQuartos {
  readonly ler: (canto: Canto) => ImageData
  readonly detalhe: (emenda: Emenda) => Float32Array
}

/**
 * Lê quartos da imagem já no tamanho da folha, e guarda o que leu: a mesma beira serve a uma fila inteira de remendos. `null` =
 * o navegador não deu a tela.
 */
function criarLeitor(imagem: ImageBitmap, quartoNaImagem: number, lado: number): LeitorDeQuartos | null {
  const tela = document.createElement('canvas')
  tela.width = lado
  tela.height = lado
  const ctx = tela.getContext('2d', { willReadFrequently: true })
  if (ctx === null) return null
  const detalhes = new Map<string, Float32Array>()
  const ler = ({ x, y }: Canto): ImageData => {
    ctx.drawImage(imagem, x, y, quartoNaImagem, quartoNaImagem, 0, 0, lado, lado)
    return ctx.getImageData(0, 0, lado, lado)
  }
  return {
    ler,
    detalhe(emenda) {
      const { lado: doLado, dele, meu, tom } = emenda
      const chave = [doLado, dele.x, dele.y, meu.x, meu.y, ...tom].join()
      const guardado = detalhes.get(chave)
      if (guardado !== undefined) return guardado
      const lido = detalheDaBeira(ler(dele).data, ler(meu).data, lado, emenda)
      detalhes.set(chave, lido)
      return lido
    },
  }
}

/** Pinta cada quarto liberado no lugar dele na folha: o de verdade da própria casa, o remendo de onde o pedido mandar. */
function pintarFolha(ctx: CanvasRenderingContext2D, imagem: ImageBitmap, { casas, grid }: PedidoDeFundo, lado: number, colunas: number): void {
  const quartoNaImagem = grid / QUARTOS_POR_CASA
  const quartoNaFolha = lado / QUARTOS_POR_CASA
  const leitor = criarLeitor(imagem, quartoNaImagem, quartoNaFolha)
  casas.forEach(({ c, l, m, remendos }, i) => {
    const doSegredo = new Map(remendos.map((r) => [r.s, r]))
    for (let s = 0; s < QUARTOS_POR_CASA * QUARTOS_POR_CASA; s += 1) {
      if ((m & (1 << s)) === 0) continue
      const remendo = doSegredo.get(s)
      const [coluna, linha] = [s % QUARTOS_POR_CASA, Math.floor(s / QUARTOS_POR_CASA)]
      const [x, y] = [(i % colunas) * lado + coluna * quartoNaFolha, Math.floor(i / colunas) * lado + linha * quartoNaFolha]
      if (remendo === undefined || leitor === null) {
        const de = remendo ?? { x: c * grid + coluna * quartoNaImagem, y: l * grid + linha * quartoNaImagem }
        ctx.drawImage(imagem, de.x, de.y, quartoNaImagem, quartoNaImagem, x, y, quartoNaFolha, quartoNaFolha)
        continue
      }
      ctx.putImageData(lerRemendo(leitor, remendo, quartoNaFolha), x, y)
    }
  })
}

/** O pedaço copiado, já no tom do que está em volta. */
function lerRemendo(leitor: LeitorDeQuartos, remendo: Canto & { readonly emendas: readonly Emenda[] }, lado: number): ImageData {
  const quarto = leitor.ler(remendo)
  acertarTom(quarto.data, lado, remendo.emendas.map((emenda) => ({ ...emenda, detalhe: leitor.detalhe(emenda) })))
  return quarto
}

/** Um quarto da imagem inteira com o segredo tapado. Sem `de`, não há de onde copiar: ele sai vazio. */
export interface QuartoTapado {
  readonly quarto: number
  readonly de: (Canto & { readonly emendas: readonly Emenda[] }) | null
}

/** A imagem inteira, no tamanho dela, com os quartos do segredo tapados. `null` = o navegador não deu a tela. */
export function imagemComRemendos(imagem: ImageBitmap, grade: GradeDeQuartos, tapados: readonly QuartoTapado[]): HTMLCanvasElement | null {
  const tela = document.createElement('canvas')
  tela.width = imagem.width
  tela.height = imagem.height
  const lado = Math.ceil(grade.lado)
  const pedaco = document.createElement('canvas')
  pedaco.width = lado
  pedaco.height = lado
  const [ctx, doPedaco, leitor] = [tela.getContext('2d'), pedaco.getContext('2d'), criarLeitor(imagem, grade.lado, lado)]
  if (ctx === null || doPedaco === null || leitor === null) return null
  ctx.drawImage(imagem, 0, 0)
  for (const { quarto, de } of tapados) {
    const [x, y] = [(quarto % grade.colunas) * grade.lado, Math.floor(quarto / grade.colunas) * grade.lado]
    // Antes de tudo o segredo sai: a beira de um quarto quebrado (grade de 70 px) deixaria um fio dele por baixo.
    ctx.clearRect(x, y, grade.lado, grade.lado)
    if (de === null) continue
    doPedaco.putImageData(lerRemendo(leitor, de, lado), 0, 0)
    ctx.drawImage(pedaco, x, y, grade.lado, grade.lado)
  }
  return tela
}

export function criarCortadorDoFundo(aoFicarPronta: () => void, aoFalhar: (erro: unknown) => void): CortadorDoFundo {
  /** `null` = abrindo, ou não abriu: a imagem que falha avisa uma vez só. A mais antiga sem uso é a primeira do mapa. */
  const abertas = new Map<string, ImageBitmap | null>()

  const abrir = (src: string): void => {
    const [maisAntiga] = abertas.keys()
    if (abertas.size >= IMAGENS_ABERTAS && maisAntiga !== undefined) {
      abertas.get(maisAntiga)?.close()
      abertas.delete(maisAntiga)
      esquecerCopia(maisAntiga)
    }
    abertas.set(src, null)
    abrirImagem(src).then((imagem) => {
      if (!abertas.has(src)) {
        imagem.close()
        return
      }
      const copia = copiaPequenaDe(imagem)
      if (copia !== null) guardarCopia(src, copia)
      abertas.set(src, imagem)
      aoFicarPronta()
    }, aoFalhar)
  }

  return {
    pronta(src) {
      const imagem = abertas.get(src)
      if (imagem === undefined) {
        abrir(src)
        return false
      }
      abertas.delete(src)
      abertas.set(src, imagem)
      return imagem !== null
    },
    async folha(pedido) {
      const lado = ladoNaFolha(pedido.grid)
      const colunas = Math.max(1, Math.ceil(Math.sqrt(pedido.casas.length)))
      if (pedido.casas.length === 0) return mensagemDoFundo(pedido, { lado, colunas }, '')
      const imagem = abertas.get(pedido.src) ?? null
      const tela = document.createElement('canvas')
      tela.width = colunas * lado
      tela.height = Math.ceil(pedido.casas.length / colunas) * lado
      const ctx = tela.getContext('2d')
      if (imagem === null || ctx === null) return null
      pintarFolha(ctx, imagem, pedido, lado, colunas)
      for (const qualidade of QUALIDADES) {
        const blob = await comoWebp(tela, qualidade)
        if (blob === null || blob.type !== 'image/webp') return null
        const folha = await comoDataUrl(blob)
        if (folha.length <= FOLHA_MAX) return mensagemDoFundo(pedido, { lado, colunas }, folha)
      }
      return null
    },
  }
}

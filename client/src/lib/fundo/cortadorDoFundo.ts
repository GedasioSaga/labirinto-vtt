/**
 * O CORTADOR DA IMAGEM DE FUNDO (22/12/2026, item 27b): abre a imagem do mestre e monta a folha com as casas que uma
 * jogadora pode receber (`net/sessao/fundoNaSessao.ts` decide quais). Só no app do mestre.
 */
import { convertFileSrc } from '@tauri-apps/api/core'
import { type CasaNoFio, FOLHA_MAX, type FundoHostMessage, LADO_DA_CASA } from '../../net/protocoloDoFundo'
import type { PedidoDeFundo } from '../../net/sessao/fundoNaSessao'
import { FORCA_DO_FUNDO } from '../fundoDoJogador'
import { esquecerCopia, guardarCopia, LADO_DA_COPIA } from './aparencia'
import { QUARTOS_POR_CASA } from './quartosDeCasa'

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

const abrirImagem = async (src: string): Promise<ImageBitmap> => createImageBitmap(await (await fetch(convertFileSrc(src))).blob())

/** A cópia pequena que diz onde o chão é liso (`aparencia.ts`). Sem canvas, o remendo usa qualquer chão conhecido. */
function guardarCopiaPequena(src: string, imagem: ImageBitmap): void {
  const escala = Math.min(1, LADO_DA_COPIA / Math.max(imagem.width, imagem.height))
  const tela = document.createElement('canvas')
  tela.width = Math.max(1, Math.round(imagem.width * escala))
  tela.height = Math.max(1, Math.round(imagem.height * escala))
  const ctx = tela.getContext('2d', { willReadFrequently: true })
  if (ctx === null) return
  ctx.drawImage(imagem, 0, 0, tela.width, tela.height)
  guardarCopia(src, { largura: tela.width, altura: tela.height, escala, px: ctx.getImageData(0, 0, tela.width, tela.height).data })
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

/** Pinta cada quarto liberado no lugar dele na folha: o de verdade da própria casa, o remendo de onde o pedido mandar. */
function pintarFolha(ctx: CanvasRenderingContext2D, imagem: ImageBitmap, { casas, grid }: PedidoDeFundo, lado: number, colunas: number): void {
  const quartoNaImagem = grid / QUARTOS_POR_CASA
  const quartoNaFolha = lado / QUARTOS_POR_CASA
  casas.forEach(({ c, l, m, remendos }, i) => {
    const deOutra = new Map(remendos.map((r) => [r.s, r]))
    for (let s = 0; s < QUARTOS_POR_CASA * QUARTOS_POR_CASA; s += 1) {
      if ((m & (1 << s)) === 0) continue
      const { deC, deL, deS } = deOutra.get(s) ?? { deC: c, deL: l, deS: s }
      ctx.drawImage(
        imagem,
        deC * grid + (deS % QUARTOS_POR_CASA) * quartoNaImagem,
        deL * grid + Math.floor(deS / QUARTOS_POR_CASA) * quartoNaImagem,
        quartoNaImagem,
        quartoNaImagem,
        (i % colunas) * lado + (s % QUARTOS_POR_CASA) * quartoNaFolha,
        Math.floor(i / colunas) * lado + Math.floor(s / QUARTOS_POR_CASA) * quartoNaFolha,
        quartoNaFolha,
        quartoNaFolha,
      )
    }
  })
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
      guardarCopiaPequena(src, imagem)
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

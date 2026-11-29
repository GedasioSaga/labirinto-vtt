/**
 * A PEÇA QUE FALTA EM BITMAP (29/11): só para o PNG do item da peça que falta
 * fora do quadro (`pngDaPecaQueFalta`). O pedaço de baixo à direita da figura
 * (cortada no quadrado do meio, como o `cover` do tabuleiro), com a moldura do
 * material por cima e a sombra embaixo, num quadrado transparente: a peça que o
 * jogador leva na mochila é a mesma que falta no tabuleiro.
 *
 * Só no navegador (canvas). As falhas vêm com a frase pronta.
 */
import { urlDaFigura } from '../camadas/arte'
import type { DeslizantesDoPuzzle } from '../tipos'
import { urlDaMolduraDaPeca } from './arte'
import { pecaVazia } from './deslizantes'

/** O lado do PNG da peça: o mesmo das placas do relevo e das peças desenhadas. */
const LADO_DO_PNG = 256
/** A sobra em volta da peça no PNG, para a sombra caber. */
const MARGEM = 0.09
export const FALHA_AO_DESENHAR_A_PECA = 'não foi possível desenhar a peça que falta'
const IMAGEM_SUMIU = 'a imagem do tabuleiro não está na mídia desta mesa'

/** A figura pronta para o canvas, com o tamanho dela (só a proporção importa) e o que soltar no fim. */
interface FiguraNoCanvas {
  fonte: CanvasImageSource
  largura: number
  altura: number
  fechar: () => void
}

async function imagemDe(url: string): Promise<HTMLImageElement> {
  const imagem = new Image()
  imagem.src = url
  await imagem.decode()
  return imagem
}

/**
 * A figura do tabuleiro: a de fábrica (SVG nosso, desenhado em vetor no tamanho
 * do PNG) ou a imagem do mestre, pela URL já resolvida (`null` = não achada).
 */
async function figuraDoTabuleiro(deslizantes: Pick<DeslizantesDoPuzzle, 'figura'>, urlDaImagem: string | null): Promise<FiguraNoCanvas> {
  if (deslizantes.figura !== 'imagem') {
    const url = urlDaFigura(deslizantes.figura, '')
    if (url === null) throw new Error(FALHA_AO_DESENHAR_A_PECA)
    const imagem = await imagemDe(url)
    // O SVG de fábrica é quadrado (viewBox 100 x 100); sem tamanho próprio, vale a proporção.
    return { fonte: imagem, largura: imagem.naturalWidth || 1, altura: imagem.naturalHeight || 1, fechar: () => {} }
  }
  if (urlDaImagem === null) throw new Error(IMAGEM_SUMIU)
  const resposta = await fetch(urlDaImagem)
  if (!resposta.ok) throw new Error(IMAGEM_SUMIU)
  const bitmap = await createImageBitmap(await resposta.blob())
  return { fonte: bitmap, largura: bitmap.width, altura: bitmap.height, fechar: () => bitmap.close() }
}

function emBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob === null) {
        reject(new Error(FALHA_AO_DESENHAR_A_PECA))
        return
      }
      blob.arrayBuffer().then((bytes) => resolve(new Uint8Array(bytes)), reject)
    }, 'image/png')
  })
}

/** O PNG da peça que falta (veja o topo do arquivo). `urlDaImagem` só importa na figura `imagem`. */
export async function pngDaPecaQueFalta(deslizantes: Pick<DeslizantesDoPuzzle, 'figura' | 'material' | 'lado'>, urlDaImagem: string | null = null): Promise<Uint8Array> {
  const figura = await figuraDoTabuleiro(deslizantes, urlDaImagem)
  try {
    const moldura = await imagemDe(urlDaMolduraDaPeca(deslizantes.material))
    const canvas = document.createElement('canvas')
    canvas.width = LADO_DO_PNG
    canvas.height = LADO_DO_PNG
    const ctx = canvas.getContext('2d')
    if (ctx === null) throw new Error(FALHA_AO_DESENHAR_A_PECA)
    const { lado } = deslizantes
    const vazia = pecaVazia(lado)
    const m = LADO_DO_PNG * MARGEM
    const tamanho = LADO_DO_PNG - 2 * m
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
    ctx.shadowBlur = LADO_DO_PNG * 0.035
    ctx.shadowOffsetX = LADO_DO_PNG * 0.01
    ctx.shadowOffsetY = LADO_DO_PNG * 0.02
    ctx.fillStyle = '#2a1d12'
    ctx.fillRect(m, m, tamanho, tamanho)
    ctx.restore()
    // A figura inteira cobre o quadrado de `lado` peças (cortada no meio, como o tabuleiro), com a peça que falta em (m, m).
    const total = tamanho * lado
    const escala = total / Math.min(figura.largura, figura.altura)
    const largura = figura.largura * escala
    const altura = figura.altura * escala
    ctx.save()
    ctx.beginPath()
    ctx.rect(m, m, tamanho, tamanho)
    ctx.clip()
    ctx.drawImage(figura.fonte, m - (vazia % lado) * tamanho - (largura - total) / 2, m - Math.floor(vazia / lado) * tamanho - (altura - total) / 2, largura, altura)
    ctx.restore()
    ctx.drawImage(moldura, m, m, tamanho, tamanho)
    return await emBytes(canvas)
  } finally {
    figura.fechar()
  }
}

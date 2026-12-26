import { camadasPadrao } from '../camadas/camadas'
import { figuraDeFabrica } from '../camadas/raster'
import type { FiguraDasCamadas } from '../tipos'

/**
 * QUE FIGURA AS LÂMINAS FORMAM, pela imagem delas. As lâminas de uma mesa que o mestre desfez ficam no acervo só com o
 * nome da marca ("Vidro pintado (marca da lua)"), e nada mais diz de que desenho são. Cada lâmina tem um pedaço da
 * figura, girado: a figura certa é a que tem a mesma cor nos mesmos pontos. Só vale no vidro e no ferro (o papel
 * desbota as cores; quem chama confere). Não ganhou com folga = `null`: melhor mostrar as lâminas do que a figura
 * errada. Medido em 32 mesas sorteadas de vidro e ferro: acertou as 32, com folga mínima de 0,74.
 */
export type FiguraReconhecivel = Extract<FiguraDasCamadas, 'farol' | 'rosa' | 'chave' | 'mariposa'>
const FIGURAS: readonly FiguraReconhecivel[] = ['farol', 'rosa', 'chave', 'mariposa']

const LADO = 100
/** A margem do cartão de luz em volta da lâmina (`pngDaLamina`). */
const MARGEM = 0.07
/** A distância de cor em que o ponto da lâmina é o mesmo da figura. */
const MESMA_COR = 16
/** O cartão de luz aparece onde a lâmina não é pintada: ali não há o que comparar. */
const CARTAO_DE_LUZ = [248, 240, 214] as const
const LONGE_DO_CARTAO = 55
/** Quanto a primeira tem de ganhar da segunda, em parte dela. */
const FOLGA = 0.4

type Pontos = Uint8ClampedArray

/** A cor de `a` em `i` e a de `b` em `j` distam menos que `limite`? */
function perto(a: Pontos, i: number, b: ArrayLike<number>, j: number, limite: number): boolean {
  const r = a[i] - b[j]
  const g = a[i + 1] - b[j + 1]
  const azul = a[i + 2] - b[j + 2]
  return r * r + g * g + azul * azul < limite * limite
}

function pontosDe(imagem: CanvasImageSource & { width: number; height: number }, margem: number): Pontos | null {
  const ctx = new OffscreenCanvas(LADO, LADO).getContext('2d', { willReadFrequently: true })
  if (ctx === null) return null
  ctx.imageSmoothingQuality = 'high'
  const corte = imagem.width * margem
  ctx.drawImage(imagem, corte, corte, imagem.width - 2 * corte, imagem.height - 2 * corte, 0, 0, LADO, LADO)
  return ctx.getImageData(0, 0, LADO, LADO).data
}

let figuras: Promise<readonly { figura: FiguraReconhecivel; pontos: Pontos }[]> | null = null

function asFiguras() {
  figuras ??= Promise.all(
    FIGURAS.map(async (figura) => {
      const bitmap = await figuraDeFabrica({ ...camadasPadrao(), figura })
      const pontos = bitmap === null ? null : pontosDe(bitmap, 0)
      return pontos === null ? [] : [{ figura, pontos }]
    }),
  ).then((lista) => lista.flat())
  return figuras
}

/** Os pontos pintados da lâmina, contados uma vez: o cartão de luz em volta não se compara. */
function pintadosDe(lamina: Pontos): number[] {
  const pintados: number[] = []
  for (let ponto = 0; ponto < LADO * LADO; ponto += 1) if (!perto(lamina, ponto * 4, CARTAO_DE_LUZ, 0, LONGE_DO_CARTAO)) pintados.push(ponto)
  return pintados
}

/** Que parte do que está pintado na lâmina tem a cor da figura, no giro que casa melhor (0 a 1). */
function quantoCasa(lamina: Pontos, pintados: readonly number[], figura: Pontos): number {
  const casam = [0, 0, 0, 0]
  const fim = LADO - 1
  for (const ponto of pintados) {
    const x = ponto % LADO
    const y = (ponto - x) / LADO
    const giros = [ponto, (fim - x) * LADO + y, (fim - y) * LADO + fim - x, x * LADO + fim - y]
    for (let giro = 0; giro < 4; giro += 1) if (perto(lamina, ponto * 4, figura, giros[giro] * 4, MESMA_COR)) casam[giro] += 1
  }
  return pintados.length === 0 ? 0 : Math.max(...casam) / pintados.length
}

export async function figuraDasLaminas(urls: readonly string[]): Promise<FiguraReconhecivel | null> {
  const conhecidas = await asFiguras()
  const placar = new Map<FiguraReconhecivel, number>()
  for (const url of urls) {
    // Pelo `fetch`: a <img> da mídia deixaria o canvas trancado para leitura.
    const bitmap = await createImageBitmap(await (await fetch(url)).blob())
    const lamina = pontosDe(bitmap, MARGEM)
    bitmap.close()
    if (lamina === null) return null
    const pintados = pintadosDe(lamina)
    for (const { figura, pontos } of conhecidas) placar.set(figura, (placar.get(figura) ?? 0) + quantoCasa(lamina, pintados, pontos))
  }
  const [primeira, segunda] = [...placar].sort((a, b) => b[1] - a[1])
  return primeira !== undefined && primeira[1] > 0 && (primeira[1] - (segunda?.[1] ?? 0)) / primeira[1] > FOLGA ? primeira[0] : null
}

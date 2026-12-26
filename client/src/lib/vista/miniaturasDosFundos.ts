/**
 * AS MINIATURAS DO FUNDO DA CENA (26/12/2026), para a escolha do painel (`components/fundo/FundoDaCena.tsx`): o próprio
 * desenho em pequeno, na cor de fábrica e de dia. Só o painel do mestre importa este arquivo: a página da jogadora não
 * carrega os 15 desenhos por causa dele.
 */
import type { IdDaPaisagem } from '../../types/map'
import type { IdDoFundo } from '../../types/mapa/vista'
import { paisagemPronta } from './arteDaVista'
import { pintarLadrilho } from './fundos/ladrilho'
import { respiro, tela } from './fundos/pincel'

const LARGURA_DA_MINIATURA = 180
const ALTURA_DA_MINIATURA = 135
/** O desenho sai com menos pontos por casa: a miniatura mostra só um pedaço dele. */
const PONTOS_POR_CASA = 20
/** O pedaço do ladrilho à vista, em casas: o meio, onde passa a rua, o rio, o trilho. */
const CORTE = { x: 12, y: 9, w: 16, h: 12 } as const
/** Quanto da vista do alto a miniatura mostra. */
const CORTE_DA_VISTA = 0.7

type Miniatura = Promise<HTMLCanvasElement | null>
const prontas = new Map<string, Miniatura>()
/** Uma de cada vez: dezoito desenhos juntos disputariam a mão do mestre. */
let fila: Promise<unknown> = Promise.resolve()

function naFila(id: string, desenhar: () => Miniatura): Miniatura {
  const guardada = prontas.get(id)
  if (guardada !== undefined) return guardada
  const nova = fila.then(respiro).then(desenhar)
  prontas.set(id, nova)
  nova.catch(() => prontas.delete(id))
  fila = nova.catch(() => null)
  return nova
}

function reduzir(imagem: HTMLCanvasElement, x: number, y: number, w: number, h: number): HTMLCanvasElement | null {
  const t = tela(LARGURA_DA_MINIATURA, ALTURA_DA_MINIATURA)
  if (t === null) return null
  t.x.imageSmoothingQuality = 'high'
  t.x.drawImage(imagem, x, y, w, h, 0, 0, LARGURA_DA_MINIATURA, ALTURA_DA_MINIATURA)
  return t.c
}

export const miniaturaDoFundo = (fundo: IdDoFundo): Miniatura =>
  naFila(fundo, async () => {
    const c = await pintarLadrilho({ fundo, hora: 'dia' }, PONTOS_POR_CASA)
    const { x, y, w, h } = CORTE
    return c === null ? null : reduzir(c, x * PONTOS_POR_CASA, y * PONTOS_POR_CASA, w * PONTOS_POR_CASA, h * PONTOS_POR_CASA)
  })

export const miniaturaDaVistaDoAlto = (id: IdDaPaisagem): Miniatura =>
  naFila(id, async () => {
    const pintura = paisagemPronta(id)
    if (pintura === null) return null
    const { width: w, height: h } = pintura
    const lado = Math.min(w, (h * 4) / 3) * CORTE_DA_VISTA
    return reduzir(pintura, (w - lado) / 2, (h - lado * 0.75) / 2, lado, lado * 0.75)
  })

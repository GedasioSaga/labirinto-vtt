/**
 * O LADRILHO DE UM FUNDO DA CENA (26/12/2026): a única porta para a arte dos 15 fundos. `ladrilhoDoFundo` devolve a imagem
 * que repete sem emenda nos dois sentidos, já na cor, na hora e no desfoque pedidos; quem desenha só a repete
 * (`pixi/fundoDaCena.ts`). O fundo que corre atrás do veículo usa esta mesma imagem, andando pelo comprimento: a linha do
 * meio (`MEIO`) é por onde ele passa.
 *
 * O desenho sai em pedaços (`respiro`), então quem pede espera uma promessa. Os últimos ficam guardados.
 */
import { FICHA_DO_FUNDO } from '../../../regras/fundoDaCena'
import type { Periodo } from '../../../types/map'
import type { IdDoFundo } from '../../../types/mapa/vista'
import { fundoDoMar, mar, marDeTempestade, rio } from './aguas'
import { estrelas, nuvens } from './ceus'
import { cidade, ponte, trilhos, tunel, tunelCongelado } from './construidos'
import { passarAHora } from './horaDoFundo'
import { ALTURA, LARGURA, mancha, novaFolha, PONTOS_POR_CASA, tela, type Folha, type LuzDoFundo } from './pincel'
import { campo, deserto, mata, neve } from './terras'

export { ALTURA as CASAS_DE_ALTURA, LARGURA as CASAS_DE_LARGURA, PONTOS_POR_CASA } from './pincel'

type Pintor = (f: Folha, cor: string, luzes: LuzDoFundo[]) => Promise<void>

const PINTOR: Readonly<Record<IdDoFundo, Pintor>> = {
  marAberto: mar,
  campo,
  mata,
  cidade,
  trilhos,
  tunel,
  tunelCongelado,
  nuvens,
  rio,
  marDeTempestade,
  fundoDoMar,
  deserto,
  neve,
  ponteSobreOAbismo: ponte,
  estrelas,
}

export interface PedidoDoLadrilho {
  readonly fundo: IdDoFundo
  /** Ausente = a de fábrica. */
  readonly cor?: string
  readonly hora: Periodo
  /** A cena já escurece por cima com a tinta dela: aqui só se acendem as luzes, senão a noite cairia duas vezes. */
  readonly jaEscuro?: boolean
  /** Desfoque em pontos da tela, como nos ajustes. */
  readonly desfoque?: number
}

/* ------------------------------------------------------------ as luzes e o desfoque */

/** Acende as luzes do desenho (lampião, porta): um claro parado, que não pisca. */
function acender(f: Folha, luzes: readonly LuzDoFundo[], quanto: number): void {
  const { x } = f
  x.save()
  x.globalCompositeOperation = 'lighter'
  for (const { x: a, y: b, r, cor, forca = 1 } of luzes) {
    for (const ox of [0, LARGURA, -LARGURA]) for (const oy of [0, ALTURA, -ALTURA]) {
      if (a + ox + r < 0 || a + ox - r > LARGURA || b + oy + r < 0 || b + oy - r > ALTURA) continue
      mancha(x, a + ox, b + oy, r, r, cor, 0.3 * forca * quanto, 0.25)
      mancha(x, a + ox, b + oy, r * 0.24, r * 0.24, '#ffdf9e', 0.5 * forca * quanto, 0.3)
    }
  }
  x.restore()
}

/** O desfoque com a beirada repetida: desfocar a folha sozinha clarearia as emendas. */
function desfocar(f: Folha, pontos: number): Folha {
  const { c } = f
  const folga = Math.ceil(pontos * 3)
  const maior = tela(c.width + folga * 2, c.height + folga * 2)
  const saida = tela(c.width, c.height)
  if (maior === null || saida === null) return f
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) maior.x.drawImage(c, folga + i * c.width, folga + j * c.height)
  saida.x.filter = `blur(${pontos}px)`
  saida.x.drawImage(maior.c, -folga, -folga)
  saida.x.filter = 'none'
  return { ...saida, res: f.res }
}

/* ------------------------------------------------------------ o ladrilho */

/** O desenho em si, com `res` pontos por casa. Quem quer a imagem pronta pede `ladrilhoDoFundo`. */
export async function pintarLadrilho({ fundo, cor, hora, jaEscuro = false, desfoque = 0 }: PedidoDoLadrilho, res: number): Promise<HTMLCanvasElement | null> {
  const f = novaFolha(res)
  if (f === null) return null
  const luzes: LuzDoFundo[] = []
  await PINTOR[fundo](f, cor ?? FICHA_DO_FUNDO[fundo].cor, luzes)
  if (FICHA_DO_FUNDO[fundo].semHora === undefined) {
    if (!jaEscuro) passarAHora(f.x, f.c.width, f.c.height, hora)
    if (hora === 'noite') acender(f, luzes, 1)
    else if (hora === 'tarde') acender(f, luzes, 0.4)
  }
  return (desfoque > 0 ? desfocar(f, (desfoque * res) / PONTOS_POR_CASA) : f).c
}

/** Quantos ladrilhos prontos ficam na memória (12 MB cada): o da cena, o do andar de baixo e o que acabou de sair. */
const LADRILHOS_GUARDADOS = 3
const ladrilhos = new Map<string, Promise<HTMLCanvasElement | null>>()

/** O nome de um ladrilho: pedidos iguais dão a mesma imagem. */
export const chaveDoLadrilho = ({ fundo, cor, hora, jaEscuro = false, desfoque = 0 }: PedidoDoLadrilho): string =>
  [fundo, (cor ?? FICHA_DO_FUNDO[fundo].cor).toLowerCase(), FICHA_DO_FUNDO[fundo].semHora === undefined ? hora : '', jaEscuro, desfoque].join('|')

/** A imagem que repete sem emenda, com `CASAS_DE_LARGURA` x `CASAS_DE_ALTURA` casas. `null` = sem canvas (teste). */
export function ladrilhoDoFundo(pedido: PedidoDoLadrilho): Promise<HTMLCanvasElement | null> {
  const chave = chaveDoLadrilho(pedido)
  const guardado = ladrilhos.get(chave)
  if (guardado !== undefined) {
    ladrilhos.delete(chave)
    ladrilhos.set(chave, guardado)
    return guardado
  }
  const novo = pintarLadrilho(pedido, PONTOS_POR_CASA)
  ladrilhos.set(chave, novo)
  novo.catch(() => ladrilhos.delete(chave))
  for (const velha of ladrilhos.keys()) {
    if (ladrilhos.size <= LADRILHOS_GUARDADOS) break
    ladrilhos.delete(velha)
  }
  return novo
}

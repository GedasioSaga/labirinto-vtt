/**
 * O CARIMBO VISTO DE CIMA no catálogo (22/12/2026, item 16): a ficha leve, sem o desenho.
 *
 * O desenho de cada peça é uma cena do motor dos móveis (`pintura.ts`): pesada para o pacote de partida do app e da
 * página do jogador, e lenta para a thread da página (uns 80 ms por desenho). Por isso a ficha não traz `desenhar`, e
 * sim `pintar`, que entrega a imagem depois, sem travar a tela.
 */
import type { ArteEmTela, QuadroDaArte } from '../arte'
import type { DefinicaoDeCarimbo } from '../embutidos'

/** O quadro do carimbo visto de cima: centrado no ponto do clique, com um oitavo de folga em cada lado. */
export const QUADRO_CENTRADO: QuadroDaArte = { esquerda: -0.625, topo: -0.625, lado: 1.25 }

/** Quantos px do relevo tem uma casa num mapa de 72 casas: o `tamanho` de antes, que o contrato do carimbo ainda pede. */
export const PX_DO_RELEVO_POR_CASA = 17

/** O mínimo de texels por casa que a arte guarda: numa grade de 64 px, nítida até uns 160% de zoom. */
const TEXELS_POR_CASA = 100
/** A peça miúda guarda mais: com 128 a quina da pedra de uma casa saía em degraus. */
const LADO_MINIMO = 256
/**
 * O lado sobe de 64 em 64, e não em potência de 2: a copa de 5 casas pedia 1024 para ter 625, e cada desenho custava
 * 2,6 vezes o tempo e a memória. O mipmap vale do mesmo jeito (só a placa sem WebGL 2 fica sem ele).
 */
const PASSO_DO_LADO = 64

/** O lado, em texels, da imagem de uma peça de `casas` de lado. */
export function ladoDaArte(casas: number): number {
  return Math.max(LADO_MINIMO, PASSO_DO_LADO * Math.ceil((casas * QUADRO_CENTRADO.lado * TEXELS_POR_CASA) / PASSO_DO_LADO))
}

/**
 * Pinta o desenho `variante` (0 a 7, um a cada 45 graus) num quadrado de `lado` texels. `aoEsbocar` recebe antes a mesma
 * arte em poucos texels, para a cena que abre com muitas peças aparecer inteira logo. `null` = o desenho falhou.
 */
export type PintarDeCima = (variante: number, lado: number, aoEsbocar?: (esboco: ArteEmTela) => void) => Promise<ArteEmTela | null>

export interface DefinicaoDeCima extends Omit<DefinicaoDeCarimbo, 'desenhar' | 'brilho'> {
  casas: number
  /** Em casas, para a sombra do programa; 0 = rente ao chão. */
  altura: number
  quadro: QuadroDaArte
  ladoDaArte: number
  pintar: PintarDeCima
  /** O que está quente no desenho pulsa por cima dele. */
  brasa?: true
}

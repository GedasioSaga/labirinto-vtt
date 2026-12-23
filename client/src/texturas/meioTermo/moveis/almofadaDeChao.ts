/**
 * ALMOFADA DE CHÃO vista de cima (22/12/2026, item 16 do goal, família "Couro e almofada"): a almofada solta que se
 * espalha em volta do tapete, da mesa baixa e da lareira, de duas a cinco, cada uma num giro e numa cor.
 *
 * Um quadrado colorido no chão lê como toalha. O que diz "fofa" é a silhueta: os lados afundam para dentro e as quatro
 * QUINAS saem em bico, porque o recheio puxa o pano. Por dentro, o botão no meio repuxa quatro pregas, uma para cada
 * quina, e a luz cai do lado de cima à esquerda de cada almofadado. A 25% de zoom fica a mancha de cor de quatro pontas
 * com o clarão num canto.
 *
 * Material: `tecido`. Pegada: 0,5 x 0,5 casa; maior ou menor, ela cresce por igual. A redonda, o pufe, a que tem um livro
 * em cima e as três jogadas estão em `versoes/almofadaDeChaoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import type { Ponto } from './formas'
import { contato, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { levada } from './apoioDosCaixotes'
import { ESCURO_DO_PANO } from './apoioDosFardosSacosEVasos'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { porAlmofada, quadroDeBicos, tonsDoPano, type AlmofadaSolta } from './apoioDoCouroEAlmofada'

/** A pegada de partida (px do protótipo): 0,5 x 0,5 casa. */
export const PEGADA_DA_ALMOFADA: Ponto = [28, 28]
/** O alto da almofada (px do chão), para a sombra. */
export const ALTO_DA_ALMOFADA = 6

export const BOTAO: Rgb = [0x3f, 0x3a, 0x3c]

/** A almofada no chão: a sombra colada e ela por cima. */
export function almofadaNoChao(c: ContextoDoMovel, cena: Cena, q: AlmofadaSolta): void {
  const forma = levada(quadroDeBicos(q.a, q.a * 0.11), q)
  cena.sombras.push(contato(forma, 0.34), { forma, z: ALTO_DA_ALMOFADA, forca: 0.3 })
  porAlmofada(c, cena, q)
}

export const montarAlmofadaDeChao: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_ALMOFADA, (cena) => {
    cena.corDoPiso = ESCURO_DO_PANO
    almofadaNoChao(c, cena, { x: 0, y: 0, ang: 0.07, a: 12.7, tons: tonsDoPano(c.m.tecido.rgb), sem: 9901, botao: BOTAO })
  })
}

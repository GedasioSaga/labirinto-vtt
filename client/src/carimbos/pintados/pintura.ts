/**
 * CARIMBO PINTADO (22/12/2026): a ponte entre o motor dos móveis e a ferramenta Carimbos.
 *
 * O carimbo de antes (`embutidos.ts`, `novos/`) é vetor chapado e visto de lado; perto de um móvel pintado, destoa.
 * O pintado é uma CENA do mesmo motor (`texturas/meioTermo/moveis/motor.ts`): peças por distância, chanfro, grão, luz
 * de cima à esquerda e o piso de luz que nunca deixa sair preto. Aqui a cena vira o `desenhar` que o palco já sabe
 * chamar.
 *
 * - MEDIDA: px do protótipo, 56 por casa, a régua dos móveis. O CENTRO da peça é a origem: vista de cima ela não tem
 *   pé. Tudo o que se pinta cabe no quadrado de `casas` de lado, em qualquer giro.
 * - GIRO: a geometria gira com o `giro`, a luz não gira nunca. São 8 desenhos, um a cada 45 graus, e cada um tem a
 *   semente dele: girar o carimbo troca o desenho, não só o rumo.
 * - SOMBRA: a peça com altura não pinta a sombra dela no chão (quem faz é o programa, pela silhueta e pela `altura`),
 *   só o contato curto do pé. A peça miúda e rente usa `sombra: 'nenhuma'` e pinta a sombrinha dela na cena.
 */
import { G } from '../../texturas/meioTermo/moveis/contexto'
import { criarPecas, pintarCena, type Cena, type CriarPeca } from '../../texturas/meioTermo/moveis/motor'
import type { QuadroDaArte } from '../arte'
import type { DefinicaoDeCarimbo, SombraDoCarimbo } from '../embutidos'

/** O quadro do carimbo visto de cima: centrado no ponto do clique, com um oitavo de folga em cada lado. */
export const QUADRO_CENTRADO: QuadroDaArte = { esquerda: -0.625, topo: -0.625, lado: 1.25 }

/** O mínimo de texels por casa que a arte guarda: numa grade de 64 px, nítida até uns 160% de zoom. */
const TEXELS_POR_CASA = 100
/** A peça miúda guarda mais: com 128 a quina da pedra de uma casa saía em degraus. */
const LADO_MINIMO = 256
/** Onde o realce começa a ser segurado, e o canal mais claro que a arte guarda. */
const JOELHO_DO_REALCE = 212
const TETO_DO_REALCE = 238
/** Quantos px do relevo tem uma casa num mapa de 72 casas: o `tamanho` de antes, para quem ainda não lê `casas`. */
const PX_DO_RELEVO_POR_CASA = 17
/** O salto entre as sementes dos 8 desenhos, maior que o número de peças de uma cena. */
const SALTO_DA_SEMENTE = 613

export interface ContextoDoCarimbo {
  /** Radianos: gira a geometria, nunca a luz. */
  readonly giro: number
  /** De 0 a 7: qual dos oito desenhos. */
  readonly semente: number
  readonly peca: CriarPeca
  /** Px do protótipo por casa. */
  readonly g: number
}

export type MontarCarimbo = (c: ContextoDoCarimbo, cena: Cena) => void

export interface FichaDoPintado {
  readonly id: string
  readonly nome: string
  /** O lado do quadrado, em casas, em que o desenho cabe em qualquer giro: o tamanho natural. */
  readonly casas: number
  /** A altura em casas, para a sombra do programa; 0 = rente ao chão. */
  readonly altura: number
  readonly sombra: SombraDoCarimbo
  readonly montar: MontarCarimbo
}

export interface CarimboPintado extends DefinicaoDeCarimbo {
  readonly casas: number
  readonly altura: number
  readonly quadro: QuadroDaArte
  /** O lado, em texels, da imagem que o palco guarda (potência de 2). */
  readonly ladoDaArte: number
  /** A cena pura (sem canvas): é ela que o teste e a folha de prova medem. */
  readonly cena: (giro: number, semente: number) => Cena
}

/** A menor potência de 2 com `TEXELS_POR_CASA` no quadro inteiro: até 4 casas, 512; até 8, 1024. */
function ladoDaArte(casas: number): number {
  return Math.max(LADO_MINIMO, 2 ** Math.ceil(Math.log2(casas * QUADRO_CENTRADO.lado * TEXELS_POR_CASA)))
}

/**
 * Segura o realce: acima do joelho os três canais descem juntos, então a quina que pega luz clareia sem estourar nem
 * mudar de cor. Num objeto miúdo o chanfro do motor passava do branco, e a pedra e a folha liam como plástico.
 */
export function segurarRealce(pixels: Uint8ClampedArray): void {
  const passo = (TETO_DO_REALCE - JOELHO_DO_REALCE) / (255 - JOELHO_DO_REALCE)
  for (let i = 0; i < pixels.length; i += 4) {
    const maior = Math.max(pixels[i], pixels[i + 1], pixels[i + 2])
    if (maior <= JOELHO_DO_REALCE) continue
    const f = (JOELHO_DO_REALCE + (maior - JOELHO_DO_REALCE) * passo) / maior
    pixels[i] *= f
    pixels[i + 1] *= f
    pixels[i + 2] *= f
  }
}

/** Pinta a cena na escala do quadro e a cola em texels inteiros: sem isso a borda sai borrada por meio texel. */
export function colarCena(g: CanvasRenderingContext2D, cena: Cena, casas: number): void {
  const t = g.getTransform()
  const escala = t.a / (casas * G)
  const { limites, pixels } = pintarCena(cena, escala)
  segurarRealce(pixels)
  const tela = document.createElement('canvas')
  tela.width = limites.W
  tela.height = limites.H
  const h = tela.getContext('2d')
  if (h === null) return
  const imagem = h.createImageData(limites.W, limites.H)
  imagem.data.set(pixels)
  h.putImageData(imagem, 0, 0)
  g.save()
  g.setTransform(1, 0, 0, 1, Math.round(t.e + limites.x0 * escala), Math.round(t.f + limites.y0 * escala))
  g.drawImage(tela, 0, 0)
  g.restore()
}

/** A ficha vira a definição que o catálogo lê. */
export function carimboPintado(f: FichaDoPintado): CarimboPintado {
  const cena = (giro: number, semente: number): Cena => {
    const nova: Cena = { partes: [], sombras: [] }
    f.montar({ giro, semente, peca: criarPecas(semente * SALTO_DA_SEMENTE), g: G }, nova)
    return nova
  }
  return {
    id: f.id,
    nome: f.nome,
    tamanho: Math.round(f.casas * PX_DO_RELEVO_POR_CASA),
    sombra: f.sombra,
    casas: f.casas,
    altura: f.altura,
    quadro: QUADRO_CENTRADO,
    ladoDaArte: ladoDaArte(f.casas),
    cena,
    desenhar: (g, giro, semente) => colarCena(g, cena(giro, semente), f.casas),
  }
}

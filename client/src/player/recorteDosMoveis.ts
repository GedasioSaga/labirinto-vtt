import { Container, Graphics, GraphicsContext } from 'pixi.js'
import { amostrasDaCercaCurva, type CercaNoMapa } from '../lib/cercaCurva'
import { rotatePointAround, rotationTrig } from '../lib/roomRotation'
import { dentroDaBorda } from '../regras/bordaDoMapa'

/**
 * OBJETO QUE PASSA DA BORDA DO MAPA, na tela do jogador (bug do dono de 09/12/2026, "era para aparecer só a parte
 * visivel"). O cano do esgoto atravessa a parede oeste da sala, que encosta na borda do mapa, e sobra para FORA do
 * mapa. Desde o 2ffd477bc o recorte manda o cano inteiro quando uma ponta está à vista; dentro do mapa a névoa
 * (`fogUnknown`, um retângulo do tamanho do mapa em `PlayerView.tsx`) cobre o que ele não vê, mas fora do mapa não
 * há névoa nenhuma, e o pedaço de fora aparecia inteiro sobre o fundo escuro da tela.
 *
 * O conserto recorta as faixas dos móveis (silhueta, chama, imagem, rótulo e o preso na parede) no retângulo do
 * mapa, o mesmo que a névoa cobre: dentro dele a névoa decide como sempre. A máscara só liga quando algum objeto
 * desenhado passa da borda; no mapa de sempre nenhuma faixa paga o stencil.
 */

/**
 * O objeto (a caixa girada e, na cerca curva e no muro de fogo, as amostras do traço) passa da borda do retângulo
 * 0..largura x 0..altura. Caixa sem número (arquivo estragado) não conta.
 */
export function objetoPassaDaBorda(prop: CercaNoMapa, largura: number, altura: number): boolean {
  const centro = { x: prop.x, y: prop.y }
  const trig = rotationTrig(prop.rotation ?? 0)
  const meiaL = prop.width / 2
  const meiaA = prop.height / 2
  const cantos = [
    { x: prop.x - meiaL, y: prop.y - meiaA },
    { x: prop.x + meiaL, y: prop.y - meiaA },
    { x: prop.x + meiaL, y: prop.y + meiaA },
    { x: prop.x - meiaL, y: prop.y + meiaA },
  ].map((canto) => rotatePointAround(canto, centro, trig))
  return [...cantos, ...amostrasDaCercaCurva(prop)].some((p) => Number.isFinite(p.x + p.y) && !dentroDaBorda({ largura, altura }, p))
}

export interface RecorteDosMoveis {
  /** Onde moram as máscaras: um contêiner no `world` (faixa `mascarasDosMoveis`), sem transformação própria. */
  readonly camada: Container
  /**
   * Liga (ou desliga) o recorte de cada nó no retângulo 0..largura x 0..altura. Cada nó ganha a sua máscara (o
   * Pixi não divide uma entre dois), todas com a mesma geometria (contexto compartilhado, refeito só quando o
   * tamanho do mapa muda).
   */
  aplicar(nos: readonly Container[], largura: number, altura: number, ligado: boolean): void
  /** O nó que a pilha descartou devolve a máscara dele. */
  soltar(no: Container): void
}

export function criarRecorteDosMoveis(): RecorteDosMoveis {
  const camada = new Container()
  camada.label = 'mascarasDosMoveis'
  camada.eventMode = 'none'
  const contorno = new GraphicsContext()
  let tamanho = ''
  const mascaras = new Map<Container, Graphics>()

  const soltar = (no: Container): void => {
    const mascara = mascaras.get(no)
    if (mascara === undefined) return
    if (!no.destroyed && no.mask === mascara) no.mask = null
    mascaras.delete(no)
    mascara.destroy()
  }

  return {
    camada,
    aplicar(nos, largura, altura, ligado) {
      if (!ligado) {
        for (const no of [...mascaras.keys()]) soltar(no)
        return
      }
      const agora = `${largura}x${altura}`
      if (agora !== tamanho) {
        tamanho = agora
        contorno.clear().rect(0, 0, largura, altura).fill({ color: 0xffffff })
      }
      const usados = new Set(nos)
      // Nó que saiu da lista (a pilha trocou de nó) devolve a máscara.
      for (const no of [...mascaras.keys()]) if (!usados.has(no)) soltar(no)
      for (const no of nos) {
        let mascara = mascaras.get(no)
        if (mascara === undefined) {
          mascara = new Graphics(contorno)
          mascara.label = `mascara:${no.label}`
          mascara.eventMode = 'none'
          camada.addChild(mascara)
          mascaras.set(no, mascara)
        }
        if (no.mask !== mascara) no.mask = mascara
      }
    },
    soltar,
  }
}

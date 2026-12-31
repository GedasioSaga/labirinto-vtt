/**
 * POR CIMA DA TINTA (22/12/2026, item 10): o que o multiply do mapa de luz não consegue fazer, porque ele só escurece.
 *
 * - GANHO (o realce): `cor x (1 + claro)`. O desenho do chão continua lá, mais aceso, e o preto continua preto.
 * - BRILHO: a névoa da chama, em `screen`, que clareia sem nunca passar do branco.
 *
 * O ganho usa o `multiply` de sempre do Pixi, que soma `cor x claro` com `cor x (1 - opacidade)`: numa textura com opacidade
 * ZERO isso é `cor x (1 + claro)`, sem inventar modo de blend. Daí o `SEM_OPACIDADE`: o claro entra na textura sem escrever
 * nela a opacidade.
 *
 * Cada um é uma textura do tamanho do mapa de luz, refeita só quando ele se refaz, já recortada pelo que o jogador conhece:
 * no quadro parado custa um retângulo. Desligado, o nó não existe no mundo.
 */
import { Container, Graphics, GraphicsContext, RenderTexture, Sprite, type BLEND_MODES, type Matrix, type Texture } from 'pixi.js'
import type { RenderizadorDoMapaDeLuz } from '../mapaDeLuz'
import { ESCALA_DO_MAPA_DE_LUZ, type Vista } from './partePura'

/** A máscara de cor do Pixi: escreve vermelho, verde e azul, e deixa a opacidade como está. */
export const SEM_OPACIDADE = 0b1110
const BRANCO = 0xffffff
export const TRANSPARENTE: [number, number, number, number] = [0, 0, 0, 0]
/** Abaixo disto não muda um nível de cor: o nó sai do mundo. */
const FORCA_MINIMA = 1 / 255

interface Folha {
  readonly no: Sprite
  /** Onde quem usa põe o que esta folha mostra, em coordenadas do mundo. */
  readonly conteudo: Container
  desenhar(renderizador: RenderizadorDoMapaDeLuz, largura: number, altura: number, conhecido: GraphicsContext | null, transform: Matrix): void
  destruir(): void
}

function criarFolha(rotulo: string, blend: BLEND_MODES): Folha {
  const textura = RenderTexture.create({ width: 1, height: 1, resolution: 1, dynamic: true, scaleMode: 'linear' })
  const no = new Sprite(textura)
  no.label = rotulo
  no.blendMode = blend
  no.eventMode = 'none'
  const palco = new Container()
  const recorte = new Container()
  const conteudo = new Container()
  const vazio = new GraphicsContext()
  const mascara = new Graphics(vazio)
  recorte.addChild(conteudo)
  palco.addChild(recorte, mascara)
  return {
    no,
    conteudo,
    desenhar(renderizador, largura, altura, conhecido, transform) {
      if (textura.width !== largura || textura.height !== altura) textura.resize(largura, altura, 1)
      // Só no que o jogador conhece, como o claro: no nunca visto a luz não pode desenhar a forma dela.
      if (mascara.context !== (conhecido ?? vazio)) mascara.context = conhecido ?? vazio
      if (conhecido !== null && recorte.mask !== mascara) recorte.setMask({ mask: mascara })
      if (conhecido === null && recorte.mask !== undefined && recorte.mask !== null) recorte.mask = null
      renderizador.render({ container: palco, target: textura, clear: true, clearColor: TRANSPARENTE, transform })
    },
    destruir() {
      no.destroy()
      palco.destroy({ children: true })
      vazio.destroy()
      textura.destroy(true)
    },
  }
}

export interface QuadroPorCima {
  /** De 0 a 1, já com a opacidade da tinta (o mestre vê os efeitos pela metade, como a tinta). */
  ganho: number
  /** Quanto do ganho vai em cada canal, como tinta (`0xrrggbb`). Ausente = o mesmo nos três. */
  corDoGanho?: number
  brilho: number
}

export interface PorCimaDaTinta {
  /** Os nós ligados agora, na ordem em que vão ao mundo, logo acima da tinta. */
  readonly nos: readonly Container[]
  /** Onde moram os desenhos do brilho (`brilho.ts`), em coordenadas do mundo. */
  readonly brilhos: Container
  /** Quais folhas estas forças ligam, para a chave de quem redesenha: a força em si só muda a opacidade do nó. */
  quaisLigados(quadro: QuadroPorCima): string
  /** Refaz as texturas ligadas. `claro`: a soma das luzes que o mapa de luz já desenhou nesta vista (`null` = sem realce). */
  desenhar(quadro: QuadroPorCima, claro: Texture | null, vista: Vista, conhecido: GraphicsContext | null, transform: Matrix): void
  /** Põe os nós ligados logo acima de `tinta` (o sprite do mapa de luz) e tira os desligados. `null` = de dia, sem nada. */
  mostrar(quadro: QuadroPorCima | null, tinta: Sprite): void
  destruir(): void
}

/** A folha do mapa de luz, em pixels: a vista na escala dele. */
export function tamanhoDaFolha(vista: Vista): { largura: number; altura: number } {
  return { largura: Math.max(1, Math.ceil(vista.largura * ESCALA_DO_MAPA_DE_LUZ)), altura: Math.max(1, Math.ceil(vista.altura * ESCALA_DO_MAPA_DE_LUZ)) }
}

/** Deita sobre a vista de agora um sprite que mostra uma folha do mapa de luz (o pai dele é o mundo, ou anda como ele). */
export function deitarNaVista(sprite: Sprite, vista: Vista): void {
  const escala = vista.escala > 0 && Number.isFinite(vista.escala) ? vista.escala : 1
  sprite.position.set(-vista.x / escala, -vista.y / escala)
  sprite.scale.set(1 / ESCALA_DO_MAPA_DE_LUZ / escala)
}

export function criarPorCimaDaTinta(renderizador: RenderizadorDoMapaDeLuz): PorCimaDaTinta {
  const doGanho = criarFolha('realceDaLuz', 'multiply')
  const doBrilho = criarFolha('brilhoDaChama', 'screen')
  const claroNoGanho = new Sprite()
  doGanho.conteudo.addChild(claroNoGanho)
  doGanho.conteudo.mask = SEM_OPACIDADE
  let nos: readonly Container[] = []

  const ligadas = (quadro: QuadroPorCima): { folha: Folha; forca: number }[] =>
    [
      { folha: doGanho, forca: quadro.ganho },
      { folha: doBrilho, forca: doBrilho.conteudo.children.length > 0 ? quadro.brilho : 0 },
    ].filter(({ forca }) => forca >= FORCA_MINIMA)

  return {
    get nos() {
      return nos
    },
    brilhos: doBrilho.conteudo,
    quaisLigados: (quadro) => ligadas(quadro).map(({ folha }) => folha.no.label).join(),
    desenhar(quadro, claro, vista, conhecido, transform) {
      const { largura, altura } = tamanhoDaFolha(vista)
      if (claro !== null && claroNoGanho.texture !== claro) claroNoGanho.texture = claro
      deitarNaVista(claroNoGanho, vista)
      for (const { folha } of ligadas(quadro)) folha.desenhar(renderizador, largura, altura, conhecido, transform)
    },
    mostrar(quadro, tinta) {
      const agora = quadro === null ? [] : ligadas(quadro)
      for (const { no } of [doGanho, doBrilho]) if (!agora.some(({ folha }) => folha.no === no)) no.removeFromParent()
      doGanho.no.tint = quadro?.corDoGanho ?? BRANCO
      const mundo = tinta.parent
      agora.forEach(({ folha, forca }, i) => {
        folha.no.alpha = forca
        folha.no.position.copyFrom(tinta.position)
        folha.no.scale.copyFrom(tinta.scale)
        // Quem ordena o mundo (`noMundo.ts`) roda antes do mapa de luz: o nó que liga agora entra já neste quadro.
        if (mundo !== null && folha.no.parent !== mundo) mundo.addChildAt(folha.no, mundo.getChildIndex(tinta) + 1 + i)
      })
      if (agora.length !== nos.length || agora.some(({ folha }, i) => folha.no !== nos[i])) nos = agora.map(({ folha }) => folha.no)
    },
    destruir() {
      for (const folha of [doGanho, doBrilho]) {
        folha.no.removeFromParent()
        folha.destruir()
      }
    },
  }
}

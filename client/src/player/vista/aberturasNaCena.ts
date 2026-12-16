/**
 * OLHAR PARA BAIXO na cena da jogadora (volta 2 do conselho, 16/12/2026): cada abertura vira uma imagem
 * (`desenhoDaAbertura.ts`) presa ao mundo do Pixi, logo abaixo da faixa dos nomes das salas: acima do chão, das
 * paredes e dos objetos, sob a névoa, os nomes e as fichas. Antes era um canvas por cima do mapa inteiro e cobria a
 * ficha dela e o nome da sala. A imagem só se refaz quando a vista muda (a câmera anda com o mundo).
 * `data-aberturas-na-cena` no canvas conta as desenhadas (prova).
 */
import { Container, Sprite, Texture } from 'pixi.js'
import type { BaixoNoFio } from '../../net/protocoloDaVista'
import { caixaDaAbertura, desenharAbertura } from './desenhoDaAbertura'

/** Px de imagem por px do mapa: nítida no zoom de perto. */
const DENSIDADE = 2
/** O lado maior da imagem de uma abertura (teto de textura com folga). */
const LADO_MAX = 2048

export interface AberturasNaCena {
  mostrar(baixo: readonly BaixoNoFio[] | undefined): void
  destruir(): void
}

/**
 * A faixa `aberturasDaVista` (`FAIXAS_JOGADOR` em `lib/camadas/ordem.ts`): logo abaixo dos nomes das salas, sob a
 * névoa. Quem monta o mundo (`montarCena.ts`) a põe no lugar dela; a pilha de camadas não a perde de vista.
 */
export function criarFaixaDasAberturas(): Container {
  const faixa = new Container()
  faixa.label = 'aberturasDaVista'
  faixa.eventMode = 'none'
  faixa.interactiveChildren = false
  return faixa
}

function imagemDaAbertura(b: BaixoNoFio): Sprite | null {
  const caixa = caixaDaAbertura(b)
  const lado = Math.max(caixa.x1 - caixa.x0, caixa.y1 - caixa.y0)
  if (!(lado > 0)) return null
  const k = Math.min(DENSIDADE, LADO_MAX / lado)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil((caixa.x1 - caixa.x0) * k))
  canvas.height = Math.max(1, Math.ceil((caixa.y1 - caixa.y0) * k))
  const c = canvas.getContext('2d')
  if (c === null) return null
  desenharAbertura(c, b, k, caixa.x0, caixa.y0)
  const sprite = new Sprite(Texture.from(canvas, true))
  sprite.position.set(caixa.x0, caixa.y0)
  sprite.scale.set(1 / k)
  return sprite
}

export function criarAberturasNaCena(ctx: { pai: Container; el: HTMLElement }): AberturasNaCena {
  const camada = ctx.pai
  let ultimo: readonly BaixoNoFio[] | undefined
  const limpar = () => {
    for (const filho of camada.removeChildren()) filho.destroy({ texture: true, textureSource: true })
  }
  return {
    mostrar(baixo) {
      if (baixo === ultimo) return
      ultimo = baixo
      limpar()
      for (const b of baixo ?? []) {
        const sprite = imagemDaAbertura(b)
        if (sprite !== null) camada.addChild(sprite)
      }
      ctx.el.dataset.aberturasNaCena = String(camada.children.length)
    },
    destruir() {
      // A faixa é do mundo (sai com ele); aqui só saem as imagens.
      limpar()
    },
  }
}

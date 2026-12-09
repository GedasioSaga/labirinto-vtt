import { describe, expect, it } from 'vitest'
import { Container, Graphics, Sprite, Texture, TextureSource } from 'pixi.js'
import { acharCamadasQueFalham, esconderTexturasMortas, type CamadaDoQuadro } from './consertoDoQuadro'

function textura(): Texture {
  return new Texture({ source: new TextureSource({ width: 4, height: 4 }) })
}

describe('conserto do quadro (bug do dono na 0.6.32)', () => {
  it('tira do desenho só o que aponta para fonte destruída: imagem colada no desenho dos móveis e sprite', () => {
    const viva = textura()
    const morta = textura()
    // Os móveis do Meio-Termo colam a imagem pronta com `graphics.texture` (`drawPropSilhouettes.ts`).
    const moveis = new Graphics()
    moveis.texture(morta, 0xffffff, 0, 0, 10, 10)
    const outroMovel = new Graphics()
    outroMovel.texture(viva, 0xffffff, 0, 0, 10, 10)
    const props = new Container()
    props.addChild(moveis, outroMovel)
    const carimbo = new Sprite(viva)
    const carimbos = new Container()
    carimbos.addChild(carimbo)
    const spriteMorto = new Sprite(morta)
    const imagens = new Container()
    imagens.addChild(spriteMorto)
    // A fonte some com `destroy(true)` (o raster dos móveis tira a imagem do cache).
    morta.destroy(true)
    const tirados = esconderTexturasMortas([
      { nome: 'carimbos', no: carimbos },
      { nome: 'props', no: props },
      { nome: 'propImages', no: imagens },
    ])
    expect(tirados.map((t) => t.camada)).toEqual(['props', 'propImages'])
    expect(moveis.renderable).toBe(false)
    expect(spriteMorto.renderable).toBe(false)
    expect([outroMovel.renderable, carimbo.renderable, carimbos.renderable, props.renderable]).toEqual([true, true, true, true])
  })

  it('a bisseção acha a camada cujo desenho lança, tira só ela e devolve as outras ao desenho', () => {
    const camadas: CamadaDoQuadro[] = Array.from({ length: 20 }, (_, i) => ({ nome: `faixa-${i}`, no: new Container() }))
    // A grade escondida pelo jogador não entra (nem volta ligada).
    camadas[3].no.renderable = false
    const culpada = camadas[13]
    let desenhos = 0
    const achadas = acharCamadasQueFalham(camadas, () => {
      desenhos += 1
      return !culpada.no.renderable
    })
    expect(achadas.map((c) => c.nome)).toEqual(['faixa-13'])
    expect(culpada.no.renderable).toBe(false)
    expect(camadas.filter((c) => !c.no.renderable).map((c) => c.nome)).toEqual(['faixa-3', 'faixa-13'])
    expect(desenhos).toBeLessThanOrEqual(10)
  })
})

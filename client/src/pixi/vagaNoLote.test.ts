import { Batcher, Geometry, Texture, type BatchableMeshElement, type BatchableQuadElement, type Shader } from 'pixi.js'
import { beforeEach, expect, it } from 'vitest'
import { guardarAsVagasDoLote } from './vagaNoLote'

/** O lote do Pixi com um número por vértice: o bastante para ver quem escreveu em cada vaga. */
class LoteDeProva extends Batcher {
  name = 'prova'
  protected vertexSize = 1
  geometry = new Geometry()
  shader = null as unknown as Shader // as: o lote só usa o shader na hora de desenhar, e a prova não desenha
  packAttributes(forma: BatchableMeshElement, vertices: Float32Array, _cores: Uint32Array, vaga: number): void {
    for (let i = 0; i < forma.attributeSize; i += 1) vertices[vaga + i] = forma.attributeOffset
  }
  packQuadAttributes(_forma: BatchableQuadElement, _vertices: Float32Array, _cores: Uint32Array, _vaga: number): void {}
}

/** Uma forma que pinta os vértices dela com a própria cor. */
const forma = (attributeSize: number, cor: number): BatchableMeshElement =>
  ({
    batcherName: 'prova', texture: Texture.WHITE, blendMode: 'normal', topology: 'triangle-list', packAsQuad: false, attributeSize, attributeOffset: cor, indexSize: 0, indexOffset: 0,
    uvs: [], positions: [], indices: [], _textureId: 0, _attributeStart: 0, _indexStart: 0,
  }) as unknown as BatchableMeshElement // as: o `_batcher` e o `_batch` quem põe é o lote, ao receber a forma

beforeEach(() => guardarAsVagasDoLote())

it('a máscara da camada que se escondeu não escreve por cima do piso; de volta ao desenho, ela e o piso escrevem cada um na sua vaga', () => {
  const lote = new LoteDeProva({ maxTextures: 16 })
  const [mascara, piso, banco] = [forma(3, 7), forma(4, 1), forma(2, 2)]
  const montar = (formas: readonly BatchableMeshElement[]): void => {
    lote.begin()
    for (const uma of formas) lote.add(uma)
    lote.ensureAttributeBuffer(lote.attributeSize)
  }
  const andar = (): number[] => {
    // O mundo andou: o Pixi manda reescrever toda forma visível, e a máscara continua visível para ele.
    for (const uma of [piso, banco, mascara]) lote.updateElement(uma)
    return [...lote.attributeBuffer.float32View.subarray(0, lote.attributeSize)]
  }
  montar([mascara, piso, banco])
  expect(andar()).toEqual([7, 7, 7, 1, 1, 1, 1, 2, 2])
  montar([piso, banco])
  expect(andar()).toEqual([1, 1, 1, 1, 2, 2])
  montar([piso, mascara, banco])
  expect(andar()).toEqual([1, 1, 1, 1, 7, 7, 7, 2, 2])
})

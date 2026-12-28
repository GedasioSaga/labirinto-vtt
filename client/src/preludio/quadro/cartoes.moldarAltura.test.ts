/**
 * ABRIR NÃO GRAVA (27/12/2026, R03): o cartão que se molda à imagem quando ela
 * chega contava como mudança do mestre, e o quadro ia ao disco só por abrir.
 * Com o Editor de verdade e o mesmo ouvinte do quadro.
 */
import { createShapeId, createTLStore, defaultBindingUtils, defaultShapeTools, defaultShapeUtils, defaultTools, Editor, type TLAnyShapeUtilConstructor } from 'tldraw'
import { afterEach, expect, it, vi } from 'vitest'
import { CARD_ALTURA_PADRAO, CARD_LARGURA_PADRAO, moldarAltura, UTILS_DOS_CARTOES, type CartaoDePersonagem } from './cartoes'

const UTILS: TLAnyShapeUtilConstructor[] = [...defaultShapeUtils, ...UTILS_DOS_CARTOES]
let editor: Editor | null = null

afterEach(() => {
  editor?.dispose()
  editor = null
  document.body.replaceChildren()
})

it('a altura se molda à imagem sem virar mudança do mestre nem passo do desfazer; arrastar o cartão vira', () => {
  const conteiner = document.body.appendChild(document.createElement('div'))
  const quadro = new Editor({
    store: createTLStore({ shapeUtils: UTILS, bindingUtils: defaultBindingUtils }),
    shapeUtils: UTILS,
    bindingUtils: defaultBindingUtils,
    tools: [...defaultTools, ...defaultShapeTools],
    getContainer: () => conteiner,
  })
  editor = quadro
  const heroi = createShapeId('heroi')
  quadro.createShape<CartaoDePersonagem>({
    id: heroi,
    type: 'character-card',
    props: { w: CARD_LARGURA_PADRAO, h: CARD_ALTURA_PADRAO, personagemId: 'verbete-inventado', expandido: false, infoExpandido: false, infoAoLado: false, fonteEscala: 1 },
  })
  quadro.clearHistory()
  const mudou = vi.fn()
  quadro.store.listen(mudou, { scope: 'document', source: 'user' })
  const altura = () => quadro.getShape<CartaoDePersonagem>(heroi)?.props.h

  moldarAltura(quadro, heroi, 2)
  expect(altura()).toBeLessThan(CARD_ALTURA_PADRAO)
  expect(mudou).not.toHaveBeenCalled()
  expect(quadro.getCanUndo()).toBe(false)

  // O mesmo ouvinte ouve o mestre.
  quadro.updateShape<CartaoDePersonagem>({ id: heroi, type: 'character-card', x: 40 })
  expect(mudou).toHaveBeenCalledOnce()
  expect(quadro.getCanUndo()).toBe(true)
})

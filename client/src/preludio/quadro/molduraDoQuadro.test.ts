/**
 * A MOLDURA ESCONDIDA NÃO MEDE O NOME (27/12/2026, R03): ao abrir o quadro
 * grande, o tldraw media o nome de todas numa tarefa só, e a tela parava. Com o
 * Editor de verdade, e as formas entrando em partes como no quadro.
 */
import { atom, createShapeId, createTLStore, defaultBindingUtils, defaultShapeTools, defaultShapeUtils, defaultTools, Editor, type TLShapeId } from 'tldraw'
import { afterEach, expect, it, vi } from 'vitest'
import { MolduraDoQuadroUtil } from './molduraDoQuadro'

let editor: Editor | null = null

afterEach(() => {
  editor?.dispose()
  editor = null
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

it('só a moldura que já entrou mede o nome, e a escondida ocupa o mesmo lugar na página', () => {
  const conteiner = document.body.appendChild(document.createElement('div'))
  const entraram = atom<ReadonlySet<TLShapeId>>('molduras que já entraram', new Set())
  const quadro = new Editor({
    store: createTLStore({ shapeUtils: defaultShapeUtils, bindingUtils: defaultBindingUtils }),
    shapeUtils: [...defaultShapeUtils.filter((util) => util.type !== 'frame'), MolduraDoQuadroUtil],
    bindingUtils: defaultBindingUtils,
    tools: [...defaultTools, ...defaultShapeTools],
    getContainer: () => conteiner,
    getShapeVisibility: (forma) => (entraram.get().has(forma.id) ? 'inherit' : 'hidden'),
  })
  editor = quadro
  // Com o NODE_ENV dos testes, o tldraw não mede nome nenhum.
  vi.stubEnv('NODE_ENV', 'production')
  const medir = vi.spyOn(quadro.textMeasure, 'measureTextSpans').mockImplementation((texto) => [{ text: texto, box: { x: 0, y: 0, w: 80, h: 20 } }])
  const farol = createShapeId('farol')
  const porto = createShapeId('porto')
  quadro.createShapes([
    { id: farol, type: 'frame', x: 0, y: 0, props: { w: 800, h: 600, name: 'Farol inventado' } },
    { id: porto, type: 'frame', x: 900, y: 0, props: { w: 400, h: 300, name: 'Porto inventado' } },
  ])
  const lugares = () => [farol, porto].map((id) => quadro.getShapePageBounds(id)?.toJson())
  const escondidas = lugares()
  const noNomeDoFarol = () => quadro.getShapeAtPoint({ x: 20, y: -20 })?.id

  expect(escondidas).toEqual([{ x: 0, y: 0, w: 800, h: 600 }, { x: 900, y: 0, w: 400, h: 300 }])
  expect(noNomeDoFarol()).toBeUndefined()
  expect(medir).not.toHaveBeenCalled()

  entraram.set(new Set([farol]))
  expect(noNomeDoFarol()).toBe(farol)
  expect(medir).toHaveBeenCalledOnce()
  expect(lugares()).toEqual(escondidas)
})

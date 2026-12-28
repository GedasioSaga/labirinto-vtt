/**
 * O QUADRO GRANDE ENTRA EM LEVAS (24/12/2026, plano P5): nada fica escondido no
 * fim, as molduras vêm antes, a forma criada no meio aparece na hora, e as
 * barras do tldraw não dividem o quadro de tela com nenhuma forma.
 */
import { afterEach, expect, it, vi } from 'vitest'
import { createShapeId, createTLStore, type Editor, type TLShape } from 'tldraw'
import { criarMontagemEmPartes } from './montagemEmPartes'

afterEach(() => vi.unstubAllGlobals())

it('as formas aparecem aos poucos até a última, molduras antes das imagens e setas no fim', () => {
  const fila: FrameRequestCallback[] = []
  vi.stubGlobal('requestAnimationFrame', (passo: FrameRequestCallback) => fila.push(passo))
  vi.stubGlobal('cancelAnimationFrame', () => undefined)
  const store = createTLStore()
  const forma = (tipo: string, n: number) => ({ id: createShapeId(`${tipo}-${n}`), type: tipo, typeName: 'shape', x: n * 100, y: 0 }) as unknown as TLShape // só o que a montagem lê
  const formas = [...Array.from({ length: 40 }, (_, n) => forma('arrow', n)), ...Array.from({ length: 150 }, (_, n) => forma('image', n)), ...Array.from({ length: 10 }, (_, n) => forma('frame', n))]
  const porId = new Map(formas.map((uma) => [uma.id, uma]))
  vi.spyOn(store.query, 'ids').mockReturnValue({ get: () => new Set(porId.keys()) } as never) // o índice do store, com as formas inventadas
  const editor = {
    getShape: (id: TLShape['id']) => porId.get(id),
    getShapePageBounds: (id: TLShape['id']) => ({ center: { x: porId.get(id)?.x ?? 0, y: 0 } }),
    getViewportPageBounds: () => ({ center: { x: 0, y: 0 } }),
  } as unknown as Editor // idem
  const montagem = criarMontagemEmPartes(store)
  const visiveis = () => formas.filter((uma) => montagem.visibilidade(uma) === 'inherit').map((uma) => uma.type)
  const barras = vi.fn()
  const fim = vi.fn()
  montagem.comecar(editor, { aoPrimeiroQuadro: barras, aoTerminar: fim })
  expect(visiveis()).toEqual([])
  expect(montagem.visibilidade(forma('image', 999))).toBe('inherit')
  let agora = performance.now()
  const passo = () => fila.shift()?.((agora += 16))
  // O primeiro quadro de tela é só das barras do tldraw.
  passo()
  expect(barras).toHaveBeenCalledOnce()
  expect(visiveis()).toEqual([])
  passo()
  expect(visiveis().filter((tipo) => tipo === 'frame')).toHaveLength(10)
  expect(visiveis()).not.toContain('arrow')
  expect(visiveis().length).toBeLessThan(60)
  while (fila.length > 0) passo()
  expect(visiveis()).toHaveLength(formas.length)
  expect(barras).toHaveBeenCalledOnce()
  expect(fim).toHaveBeenCalledOnce()
})

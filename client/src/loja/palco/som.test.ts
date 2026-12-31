/** O SOM DA PORTA: ele ainda toca quando a loja some, e o endereço dele só se solta quando acaba. Antes a página registrava ERR_FILE_NOT_FOUND. */
import { afterEach, expect, it, vi } from 'vitest'
import { criarSom } from './som'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('fechar a loja não solta o endereço de um som que ainda toca, e solta o que já acabou', async () => {
  const tocando: EventTarget[] = []
  class AudioDeMentira extends EventTarget {
    volume = 1
    constructor(readonly src: string) {
      super()
      tocando.push(this)
    }
    play(): Promise<void> {
      return Promise.resolve()
    }
  }
  vi.stubGlobal('Audio', AudioDeMentira)
  let n = 0
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:som-${(n += 1)}`)
  const soltar = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
  const som = criarSom({ som: () => Promise.resolve(new Blob()) }, () => false)
  const assentar = (): Promise<void> => new Promise((pronto) => setTimeout(pronto, 0))

  som.tocar('pega')
  await assentar()
  tocando[0].dispatchEvent(new Event('ended'))
  som.tocar('porta')
  await assentar()
  som.fechar()
  await assentar()
  expect(soltar.mock.calls).toEqual([['blob:som-1']])
  tocando[1].dispatchEvent(new Event('ended'))
  expect(soltar.mock.calls).toEqual([['blob:som-1'], ['blob:som-2']])
})

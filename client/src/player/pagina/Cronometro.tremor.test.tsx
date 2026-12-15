/**
 * O TREMOR DO ZERO na tela da jogadora (conselho, volta 4): com a frase, a tela treme junto
 * dela, sem o recado "Tudo treme!" (um evento só). Treme uma vez, quando o zero chega; o
 * reenvio de 10 s não treme de novo, e quem chega com o cronômetro já zerado não treme.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import type { CronometroNoFio } from '../../net/protocoloDoCronometro'
import { CronometrosDaMesa, type CronometrosDaMesaProps } from './Cronometro'

const CONTANDO: CronometroNoFio = { id: 'c1', rotulo: 'Bomba', totalMs: 10_000, restanteMs: 2_000, rodando: true, estilo: 'digital' }
const ZEROU: CronometroNoFio = { ...CONTANDO, restanteMs: 0, rodando: false, zerado: true, frase: 'A ponte desaba!', treme: true }
const ZEROU_SEM_TREMOR: CronometroNoFio = { ...CONTANDO, restanteMs: 0, rodando: false, zerado: true, frase: 'A ponte desaba!' }

let raiz: Root | null = null

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
})

function mostrar(lista: CronometroNoFio[], onTremor: NonNullable<CronometrosDaMesaProps['onTremor']>): void {
  raiz ??= createRoot(document.createElement('div'))
  act(() => raiz?.render(<CronometrosDaMesa cronometros={{ lista, recebidoEm: performance.now() }} onTremor={onTremor} />))
}

it('o zero com a frase treme a tela uma vez; o reenvio não treme de novo', () => {
  const onTremor = vi.fn()
  mostrar([CONTANDO], onTremor)
  expect(onTremor, 'contando, nada treme').not.toHaveBeenCalled()
  mostrar([ZEROU], onTremor)
  expect(onTremor, 'o zero chegou com o tremor').toHaveBeenCalledTimes(1)
  mostrar([ZEROU], onTremor)
  expect(onTremor, 'o reenvio de 10 s não treme de novo').toHaveBeenCalledTimes(1)
})

it('quem chega com o cronômetro já zerado não treme; sem o tremor ligado, o zero não treme', () => {
  const onTremor = vi.fn()
  mostrar([ZEROU], onTremor)
  expect(onTremor, 'chegou depois do zero').not.toHaveBeenCalled()
  act(() => raiz?.unmount())
  raiz = null
  mostrar([CONTANDO], onTremor)
  mostrar([ZEROU_SEM_TREMOR], onTremor)
  expect(onTremor, 'o mestre não ligou o tremor').not.toHaveBeenCalled()
})

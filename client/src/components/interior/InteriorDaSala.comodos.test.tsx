import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it } from 'vitest'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../lib/mapFactory'
import { GRADE_DE_PROVA as G, retangulo, salaDeProva } from '../../regras/interior/salasDeProva.fixture'
import { useMapStore } from '../../stores/mapStore'
import type { Wall } from '../../types/map'
import { InteriorDaSala } from './InteriorDaSala'

// "TROCAR A PLANTA" NA CASA COM AS PAREDES DO DONO (27/12/2026): pergunta antes, com a conta do que sai; nada muda até ele
// clicar numa planta; as paredes dele e a planta trocam num passo só, e "Voltar" devolve as mesmas.

const CASA = salaDeProva({ nome: 'casa', pontos: retangulo(16, 12), portas: [{ aresta: 2, casa: 4 }] })
/** Uma parede de cima a baixo, com uma porta trancada no meio: dois cômodos. */
const DELE: Wall[] = ([['dele-1', 2, 6], ['dele-porta', 6, 7], ['dele-2', 7, 14]] as const).map(([id, de, ate]) => ({
  id, x1: 11 * G, y1: de * G, x2: 11 * G, y2: ate * G, blocksLight: true, blocksMove: true,
  door: id === 'dele-porta' ? { open: false, locked: true, kind: 'normal' } : null,
}))

const mapa = () => useMapStore.getState().map
const botao = (texto: string): HTMLButtonElement | undefined => [...document.querySelectorAll('button')].find((b) => b.textContent === texto)
const clicar = (texto: string): void => act(() => botao(texto)?.click())
async function ate(pronto: () => boolean): Promise<void> {
  for (let n = 0; n < 1500 && !pronto(); n += 1) await act(() => new Promise((ir) => setTimeout(ir, 20)))
}

let raiz: Root | null = null
afterEach(() => {
  act(() => raiz?.unmount())
  document.body.replaceChildren()
})

it('Trocar a planta pergunta, só refaz as paredes do dono no clique da planta, e Voltar devolve as mesmas', async () => {
  const bau = criarMovel('bau', { x: 4.5 * G, y: 3.5 * G }, G, 'bau-do-dono')
  act(() => useMapStore.getState().loadMap({ ...createEmptyMap('m', 'Casa', 24, 18, G), ...CASA.mapa, walls: [...CASA.mapa.walls, ...DELE], props: [bau] }))
  const antes = mapa()
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  act(() => raiz?.render(<InteriorDaSala salaId={CASA.salaId} />))
  expect(botao('Mobiliar os cômodos')?.disabled).toBe(false)

  clicar('Trocar a planta')
  expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain('2 paredes e 1 porta trancada')
  clicar('Cancelar')
  expect(document.querySelector('.lb-planta')).toBeNull()
  expect(mapa()).toBe(antes)

  clicar('Trocar a planta')
  clicar('Ver as plantas')
  await ate(() => document.querySelector('.lb-planta__cartao') !== null)
  expect(mapa()).toBe(antes)
  act(() => document.querySelector<HTMLButtonElement>('.lb-planta__cartao')?.click())
  await ate(() => mapa() !== antes)
  expect(mapa().walls.filter((w) => w.id.startsWith('dele-'))).toEqual([])
  expect(mapa().walls.filter((w) => w.planta?.casa === CASA.salaId).length).toBeGreaterThan(3)
  expect(mapa().props.find((p) => p.id === bau.id)).toEqual(bau)

  clicar('Voltar às suas paredes')
  expect(mapa().walls).toEqual(antes.walls)
  expect(mapa().props).toEqual([bau])
  expect(useMapStore.getState().past.length).toBe(0)
}, 60_000)

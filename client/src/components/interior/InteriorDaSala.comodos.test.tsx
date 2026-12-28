import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, expect, it } from 'vitest'
import { criarMovel } from '../../lib/doMobilia/catalogo'
import { createEmptyMap } from '../../lib/mapFactory'
import { GRADE_DE_PROVA as G, retangulo, salaDeProva } from '../../regras/interior/salasDeProva.fixture'
import { useMapStore } from '../../stores/mapStore'
import type { Wall } from '../../types/map'
import { InteriorDaSala } from './InteriorDaSala'

// A CASA COM AS PAREDES DO DONO (27/12/2026). "Mobiliar os cômodos": cada clique é um passo do Ctrl+Z, a escolha entre Somar
// e Trocar vale em qualquer clique, e juntar dois cômodos não empilha móveis. "Trocar a planta": pergunta antes, com a conta
// do que sai; nada muda até ele clicar numa planta; as paredes dele e a planta trocam num passo só, e "Voltar" devolve tudo.

const CASA = salaDeProva({ nome: 'casa', pontos: retangulo(16, 12), portas: [{ aresta: 2, casa: 4 }] })
/** Uma parede de cima a baixo, com uma porta trancada e uma passagem sem porta (de 11 a 12,5): dois cômodos. */
const DELE: Wall[] = ([['dele-1', 2, 6], ['dele-porta', 6, 7], ['dele-2', 7, 11], ['dele-3', 12.5, 14]] as const).map(([id, de, ate]) => ({
  id, x1: 11 * G, y1: de * G, x2: 11 * G, y2: ate * G, blocksLight: true, blocksMove: true,
  door: id === 'dele-porta' ? { open: false, locked: true, kind: 'normal' } : null,
}))

const s = () => useMapStore.getState()
const mapa = () => s().map
const botao = (texto: string): HTMLButtonElement | undefined => [...document.querySelectorAll('button')].find((b) => b.textContent === texto)
/** O botão tem de estar na tela: um nome trocado não passa calado. */
const clicar = (texto: string): void => {
  const alvo = botao(texto)
  if (alvo === undefined) throw new Error(`sem o botão "${texto}": ${[...document.querySelectorAll('button')].map((b) => b.textContent).join(' | ')}`)
  act(() => alvo.click())
}
const temNoMapa = (id: string): boolean => mapa().props.some((p) => p.id === id)
async function ate(pronto: () => boolean): Promise<void> {
  for (let n = 0; n < 1500 && !pronto(); n += 1) await act(() => new Promise((ir) => setTimeout(ir, 20)))
}

let raiz: Root | null = null
afterEach(() => {
  act(() => raiz?.unmount())
  document.body.replaceChildren()
})

it('na casa com as paredes do dono, cada clique em Mobiliar é um passo, e Trocar a planta só refaz as paredes depois de perguntar', async () => {
  const bau = criarMovel('bau', { x: 4.5 * G, y: 3.5 * G }, G, 'bau-do-dono')
  act(() => s().loadMap({ ...createEmptyMap('m', 'Casa', 24, 18, G), ...CASA.mapa, walls: [...CASA.mapa.walls, ...DELE], props: [bau] }))
  const antes = mapa()
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  act(() => raiz?.render(<InteriorDaSala salaId={CASA.salaId} />))
  // O Mobiliar de sempre (Meus arranjos, todos os pisos) continua a um clique.
  expect(botao('Mobiliar como uma sala só')?.disabled).toBe(false)

  clicar('Mobiliar os cômodos')
  clicar('Mobiliar os 2 cômodos')
  await ate(() => mapa() !== antes)
  // Escolher outra coisa no mapa com a conta andando não parte a casa em dois passos.
  act(() => s().setSelection([{ kind: 'prop', id: bau.id }]))
  await ate(() => botao('Outra versão em todos') !== undefined)
  expect(s().past.length).toBe(1)
  const somado = mapa().props
  expect(somado).toContainEqual(bau)
  // Trocar, marcado depois do primeiro clique, vale: só o cômodo do baú volta a faltar, e um Ctrl+Z desfaz só esse clique.
  clicar('Trocar os móveis')
  clicar('Mobiliar 1 cômodo')
  await ate(() => mapa().props !== somado)
  expect(temNoMapa(bau.id)).toBe(false)
  expect(s().past.length).toBe(2)
  act(() => s().undo())
  expect(mapa().props).toEqual(somado)
  // A passagem deixa de separar: os dois cômodos viram um, e os móveis dele entram no lugar dos que a tela tinha posto.
  clicar('Somar aos que estão')
  act(() => [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find((c) => c.closest('label')?.textContent === 'Passagem sem porta separa os cômodos')?.click())
  const separados = mapa().props
  clicar('Mobiliar 1 cômodo')
  await ate(() => mapa().props !== separados)
  expect(separados.filter((p) => temNoMapa(p.id))).toEqual([bau])
  // Dois cliques seguidos no mesmo botão são dois passos: o Ctrl+Z volta à versão de antes, não à casa vazia.
  const juntos = mapa().props
  clicar('Outra versão em todos')
  await ate(() => mapa().props !== juntos)
  expect(s().past.length).toBe(3)
  act(() => s().undo())
  expect(mapa().props).toEqual(juntos)
  act(() => s().undo())
  act(() => s().undo())
  expect(mapa().props).toEqual([bau])
  clicar('Fechar')

  clicar('Trocar a planta')
  expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain('3 paredes e 1 porta trancada')
  clicar('Cancelar')
  expect(document.querySelector('.lb-planta')).toBeNull()
  expect(mapa().walls).toEqual(antes.walls)
  const semPlanta = mapa()

  clicar('Trocar a planta')
  clicar('Ver as plantas')
  await ate(() => document.querySelector('.lb-planta__cartao') !== null)
  expect(mapa()).toBe(semPlanta)
  act(() => document.querySelector<HTMLButtonElement>('.lb-planta__cartao')?.click())
  await ate(() => mapa() !== semPlanta)
  expect(mapa().walls.filter((w) => w.id.startsWith('dele-'))).toEqual([])
  expect(mapa().walls.filter((w) => w.planta?.casa === CASA.salaId).length).toBeGreaterThan(3)
  expect(mapa().props.find((p) => p.id === bau.id)).toEqual(bau)

  clicar('Voltar às suas paredes')
  expect(mapa().walls).toEqual(antes.walls)
  expect(mapa().props).toEqual([bau])
  expect(s().past.length).toBe(0)

  // Com a chave ligada na pergunta, os móveis soltos saem no mesmo passo: nada fica atravessado nas paredes novas.
  clicar('Fechar')
  clicar('Trocar a planta')
  act(() => document.querySelector<HTMLButtonElement>('[role="alertdialog"] [role="switch"]')?.click())
  clicar('Ver as plantas')
  await ate(() => document.querySelector('.lb-planta__cartao') !== null)
  expect(temNoMapa(bau.id)).toBe(true)
  act(() => document.querySelector<HTMLButtonElement>('.lb-planta__cartao')?.click())
  await ate(() => mapa().walls.some((w) => w.planta?.casa === CASA.salaId))
  expect(temNoMapa(bau.id)).toBe(false)
  clicar('Voltar às suas paredes')
  expect(mapa().props).toEqual([bau])
}, 120_000)

it('o Ctrl+Z da época da cena, com a planta aberta por "Outros móveis", não troca os móveis sozinho nem apaga o Refazer', async () => {
  act(() => s().loadMap({ ...createEmptyMap('m2', 'Casa', 24, 18, G), ...CASA.mapa }))
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  act(() => raiz?.render(<InteriorDaSala salaId={CASA.salaId} />))
  clicar('Dividir em cômodos')
  await ate(() => document.querySelector('.lb-planta__cartao') !== null)
  act(() => document.querySelector<HTMLButtonElement>('.lb-planta__cartao')?.click())
  await ate(() => mapa().regions.some((r) => r.planta !== undefined))
  const daPlanta = mapa().props
  expect(daPlanta.length).toBeGreaterThan(0)
  clicar('Fechar')

  act(() => s().mudarEpocaDaCena('moderno'))
  const livre = () => botao('Outros móveis')?.disabled === false
  clicar('Outros móveis')
  await ate(() => mapa().props !== daPlanta && livre())
  expect(mapa().props).not.toEqual(daPlanta)

  act(() => s().undo())
  expect(mapa().props).toEqual(daPlanta)
  act(() => s().undo())
  expect(mapa().epoca).toBeUndefined()
  // A ficha reabre na época de antes e reconhece a planta da casa; o pedido do botão já foi atendido, e não vale de novo.
  await ate(livre)
  expect(mapa().props).toEqual(daPlanta)
  expect([s().past.length, s().future.length]).toEqual([1, 2])
}, 120_000)

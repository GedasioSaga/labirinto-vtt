/**
 * DESTRUIR A NAVE COM GENTE A BORDO, pelo cartão (30/12/2026). No ar, todos caem ao lado dos destroços, Caídos, num passo só do Ctrl+Z, e um aviso
 * só pergunta da vida quando "Quem cai dele perde vida" está ligado. No chão, ninguém cai: o mestre só lê quem estava nela.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { objetoViraVeiculo } from '../../regras/veiculo/conversao'
import { casasAteOCorpo, temCorpo } from '../../regras/veiculo/corpo'
import { ganchoDe } from '../../regras/veiculo/guindaste'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { MapData, Prop, Token } from '../../types/map'
import { AparenciaDoVeiculo } from './AparenciaDoVeiculo'

vi.mock('../../stores/danoDoCanhao', () => ({
  linhasDaCarta: (pegos: { id: string; dano: number }[], tokens: Token[]) => pegos.map(({ id, dano }) => ({ id, dano, nome: tokens.find((t) => t.id === id)?.name ?? '?', personagemId: `p-${id}` })),
  tirarVidaDoTiro: () => [],
  devolverVidaDoTiro: () => undefined,
}))

const G = 50
const mapa = (): MapData => useMapStore.getState().map
const nave = () => {
  const v = mapa().tokens.find((t) => t.id === 'v')
  if (v === undefined || !temCorpo(v)) throw new Error('o objeto não virou veículo')
  return v
}
const caidas = (): string[] => mapa().tokens.filter((t) => t.conditions?.includes('caido') === true).map((t) => t.id)
const avisos = () => useToastStore.getState().toasts
let raiz: Root
let caixa: HTMLElement

function destruir(): void {
  act(() => raiz.render(<AparenciaDoVeiculo token={nave()} />))
  const botao = [...caixa.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((b) => b.textContent === 'Destruído')
  act(() => botao?.click())
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.createElement('div')
  raiz = createRoot(caixa)
  useToastStore.setState({ toasts: [] })
  const ficha = (id: string, mais: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: 20 * G, y: 15 * G, size: 1, image: null, ...mais })
  const peca = (id: string, mobilia: Prop['mobilia'], x: number, lado: number): Prop => ({ id, src: '', x: x * G, y: 15 * G, width: lado * G, height: (lado / (id === 'casco' ? 2 : 1)) * G, linkedMapPath: null, mobilia })
  const campo = { ...createEmptyMap('m', 'Campo', 44, 30, G), offFloor: 'free' as const, props: [peca('casco', 'dirigivelDeCarga', 20, 14), peca('caixote', 'caixa', 20, 1)], tokens: [ficha('Ana'), ficha('Bia'), ficha('Caio', { levadoPor: 'Bia' })] }
  useMapStore.getState().loadMap(objetoViraVeiculo(campo, 'casco', 'v'))
  const { setVehiclePassenger, mudarVoo, usarGuindaste, mudarAlturaDoVeiculo } = useMapStore.getState()
  for (const id of ['Ana', 'Bia']) setVehiclePassenger('v', id, true)
  mudarVoo('v', { queda: { porCasa: 5 } })
  mudarAlturaDoVeiculo('v', 'pousado')
  useMapStore.setState({ map: { ...mapa(), props: mapa().props.map((p) => ({ ...p, ...ganchoDe(nave(), G) })) } })
  usarGuindaste('v', 'caixote')
})
afterEach(() => act(() => raiz.unmount()))

it('no ar, quem está nela e quem elas levam caem Caídos em volta do casco, a carga ao lado, e um botão tira a vida; um Ctrl+Z desfaz tudo', () => {
  useMapStore.getState().mudarAlturaDoVeiculo('v', 'alto')
  const antes = mapa()
  expect(nave().corpo.carga?.objeto.id).toBe('caixote')
  destruir()
  expect(caidas()).toEqual(['Ana', 'Bia', 'Caio'])
  expect(nave().veiculo?.passageiros).toBeUndefined()
  for (const { id, x, y } of [...mapa().tokens.filter((t) => t.id !== 'v'), ...mapa().props]) expect(casasAteOCorpo(nave(), G, { x, y }), id).toBeGreaterThan(0)
  expect(new Set(mapa().tokens.map(({ x, y }) => `${x} ${y}`)).size, 'cada uma na sua casa').toBe(4)
  expect(mapa().props.map((p) => p.id)).toEqual(['caixote'])
  expect(avisos()).toHaveLength(1)
  expect(avisos()[0]).toMatchObject({ text: expect.stringContaining('caiu de 8 casas de altura com Ana, Bia e Caio a bordo'), actions: [{ label: 'Tirar 40 de vida' }] })
  useMapStore.getState().undo()
  expect(mapa()).toEqual(antes)
})

it('no chão ninguém cai nem perde vida: ficam a bordo, e o mestre lê quem estava nela', () => {
  destruir()
  expect(caidas()).toEqual([])
  expect(nave().veiculo?.passageiros).toEqual(['Ana', 'Bia'])
  expect(avisos()).toHaveLength(1)
  expect(avisos()[0].text).toContain('Ninguém caiu, e ninguém mais o dirige')
  expect(avisos()[0].actions ?? []).toEqual([])
})

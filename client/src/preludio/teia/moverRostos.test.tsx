/**
 * MOVER OS ROSTOS DA TEIA, como o mestre faz: com o ponteiro e o teclado. "No
 * preludio teia quero pode mover isso para onde eu quiser" (26/12/2026): com um
 * rosto escolhido, o arrasto andava a parede e ninguém saía do lugar. Dados
 * inventados; o disco é de mentira.
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import type { Teia as TeiaNoDisco } from '../../lib/preparo/tipos'
import { useLigacoes } from '../estado/ligacoes'
import { useHistoricoDaTeia } from '../estado/mudarLugares'
import { usePreludio } from '../estado/preludio'
import { useLugaresDaTeia } from '../estado/teia'
import { Teia } from './Teia'

vi.setConfig({ testTimeout: 30_000 })
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))

const LUGARES = { ana: { x: 0, y: 0 }, bia: { x: 300, y: 0 }, caio: { x: 0, y: 200 }, davi: { x: 600, y: 300 } }
vi.mock('../../lib/preparo/disco', async (original) => ({
  ...(await original<typeof import('../../lib/preparo/disco')>()),
  lerTeia: async () => ({ estado: 'ok', valor: { formato: 1, porEscopo: {}, posicoes: LUGARES } satisfies TeiaNoDisco, aviso: null }),
  gravarTeia: async () => undefined,
}))

let raiz: Root
beforeEach(async () => {
  Element.prototype.setPointerCapture = () => undefined
  // Cada retrato tem 60 px, e o nome embaixo dele, 80 por 20.
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function largura(this: HTMLElement) {
    return this.className === 'tp-rosto__nome' ? 80 : 60
  })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function altura(this: HTMLElement) {
    return this.className === 'tp-rosto__nome' ? 20 : 60
  })
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function alto(this: HTMLElement) {
    return this.className === 'tp-rosto__nome' ? 66 : 0
  })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 900, bottom: 600, x: 0, y: 0, width: 900, height: 600, toJSON: () => ({}) })
  localStorage.clear()
  useHistoricoDaTeia.setState({ antes: [], depois: [], emenda: null })
  usePreludio.setState({ campanhaId: null, verbetes: new Map(Object.keys(LUGARES).map((id) => [id, verbeteNovo('personagem', id, { campanhas: [] }, () => id)])) })
  useLigacoes.setState({ lista: [{ id: 'l1', de: 'ana', para: 'bia', tipo: 'aliado de', notas: '', segredo: false }, { id: 'l2', de: 'caio', para: 'ana', tipo: 'teme', notas: '', segredo: false }], bloqueio: null })
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => {
    raiz.render(<Teia />)
    await new Promise((pronto) => setTimeout(pronto, 20))
  })
})
afterEach(() => {
  act(() => raiz.unmount())
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

const rosto = (id: string) => document.querySelector<HTMLElement>(`[data-rosto="${id}"]`) ?? document.body
const vista = () => document.querySelector<HTMLElement>('.tp-mundo')?.style.transform ?? ''
const guardados = () => Object.fromEntries(useLugaresDaTeia.getState().lugares)
/** Onde cada um está desenhado. */
const naTela = () => Object.fromEntries(Object.keys(LUGARES).map((id) => [id, rosto(id).style.transform.match(/-?[\d.]+(e-?\d+)?/g)?.map((n) => Math.round(Number(n)) + 0).slice(0, 2)]))
function noVidro({ x, y }: { x: number; y: number }): { clientX: number; clientY: number } {
  const [dx = 0, dy = 0, z = 1] = vista().match(/-?[\d.]+/g)?.map(Number) ?? []
  return { clientX: x * z + dx, clientY: y * z + dy }
}
type Ponto = { x: number; y: number }
/** Do ponto `de` ao ponto `ate` da parede, com o botão apertado; o mesmo ponto é um clique. */
function puxar(alvo: Element, de: Ponto, ate: Ponto, teclas: { shiftKey?: boolean } = {}) {
  const dados = { bubbles: true, cancelable: true, button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse', ...teclas }
  const [inicio, fim] = [noVidro(de), noVidro(ate)]
  act(() => void alvo.dispatchEvent(new PointerEvent('pointerdown', { ...dados, ...inicio })))
  if (de.x !== ate.x || de.y !== ate.y) act(() => void alvo.dispatchEvent(new PointerEvent('pointermove', { ...dados, ...fim })))
  act(() => void alvo.dispatchEvent(new PointerEvent('pointerup', { ...dados, ...fim })))
}
/** O navegador quer levar a foto embora como arquivo, e com isso cancela o gesto: quem tinha retrato não saía do lugar. */
const oNavegadorLevaAFoto = (id: string) => rosto(id).querySelector('.pr-retrato')?.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }))
const clicar = (id: string, teclas?: { shiftKey?: boolean }) => puxar(rosto(id), LUGARES[id as keyof typeof LUGARES], LUGARES[id as keyof typeof LUGARES], teclas)
const teclar = (key: string, teclas: KeyboardEventInit = {}) => act(() => void (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...teclas })))
const botao = (texto: string) => [...document.querySelectorAll('button')].find((cada) => cada.textContent === texto)

it('clicar só acende as ligações; arrastar vale com um rosto escolhido, e "Juntar em volta" é um empréstimo', () => {
  const [antes, vistaDeAntes] = [naTela(), vista()]
  clicar('ana')
  expect(document.querySelector('.tp-quem__nome')?.textContent).toBe('ana')
  expect([naTela(), vista()]).toEqual([antes, vistaDeAntes])

  expect(oNavegadorLevaAFoto('bia')).toBe(false)
  puxar(rosto('bia'), LUGARES.bia, { x: 340, y: 150 })
  expect(guardados()).toEqual({ ...LUGARES, bia: { x: 340, y: 150 } })
  expect(vista()).toBe(vistaDeAntes)

  act(() => botao('Juntar em volta')?.click())
  const juntos = naTela()
  expect(juntos.caio).not.toEqual([0, 200])
  expect(guardados().caio).toEqual({ x: 0, y: 200 })
  const [x = 0, y = 0] = juntos.bia ?? []
  puxar(rosto('bia'), { x, y }, { x: -400, y: -120 })
  expect([naTela().caio, naTela().bia]).toEqual([juntos.caio, [-400, -120]])
  act(() => botao('Voltar ao lugar')?.click())
  expect(naTela()).toEqual({ ana: [0, 0], bia: [-400, -120], caio: [0, 200], davi: [600, 300] })
  expect(guardados()).toEqual({ ...LUGARES, bia: { x: -400, y: -120 } })
})

it('largar em cima de outro não esconde nenhum dos dois; largar fora da parede deixa o rosto à vista', () => {
  puxar(rosto('davi'), LUGARES.davi, { x: 290, y: 4 })
  const { bia, davi } = guardados()
  if (bia === undefined || davi === undefined) throw new Error('faltou um rosto')
  expect(bia).toEqual(LUGARES.bia)
  expect(Math.abs(davi.x - bia.x) >= 80 || Math.abs(davi.y - bia.y) >= 86).toBe(true)
  expect(Math.hypot(davi.x - 290, davi.y - 4)).toBeLessThan(90)

  // Para cima da coluna ao lado, bem fora da parede de 900 por 600.
  puxar(rosto('caio'), LUGARES.caio, { x: 4000, y: 200 })
  const onde = noVidro(guardados().caio ?? { x: 0, y: 0 })
  expect(onde.clientX).toBeGreaterThan(0)
  expect(onde.clientX).toBeLessThan(900 - 60)
})

it('Shift leva os ligados junto, e o laço marca vários: arrastar um leva todos, e um Ctrl+Z traz todos de volta', () => {
  const depoisDe = (dx: number, dy: number, ...quais: (keyof typeof LUGARES)[]) => ({ ...LUGARES, ...Object.fromEntries(quais.map((id) => [id, { x: LUGARES[id].x + dx, y: LUGARES[id].y + dy }])) })
  puxar(rosto('ana'), LUGARES.ana, { x: -60, y: 45 }, { shiftKey: true })
  expect(guardados()).toEqual(depoisDe(-60, 45, 'ana', 'bia', 'caio'))
  teclar('z', { ctrlKey: true })
  expect(guardados()).toEqual(LUGARES)

  const marcados = () => [...document.querySelectorAll<HTMLElement>('[data-marcado]')].map((cada) => cada.dataset.rosto).sort()
  const parede = document.querySelector('.tp-parede') ?? document.body
  const vistaDeAntes = vista()
  puxar(parede, { x: 220, y: -90 }, { x: 640, y: 340 }, { shiftKey: true })
  expect([marcados(), vista(), document.querySelector('.tp-como')?.textContent]).toEqual([['bia', 'davi'], vistaDeAntes, '2 marcados: arraste um e vão todos. Esc desmarca.'])
  clicar('caio', { shiftKey: true })
  expect(marcados()).toEqual(['bia', 'caio', 'davi'])
  puxar(rosto('davi'), LUGARES.davi, { x: 570, y: 260 })
  expect(guardados()).toEqual(depoisDe(-30, -40, 'bia', 'caio', 'davi'))
  teclar('z', { ctrlKey: true })
  expect([guardados(), marcados().length]).toEqual([LUGARES, 3])
  puxar(parede, { x: 200, y: 330 }, { x: 200, y: 330 })
  expect(marcados()).toEqual([])
})

it('pelo teclado: as setas movem o rosto em foco e voltam de uma vez; Esc com um rosto na mão o devolve', () => {
  const dicaDoTeclado = () => document.querySelector('.tp-parede')?.hasAttribute('data-teclado')
  act(() => rosto('bia').focus())
  // Quem segura Shift para arrastar está com a mão no mouse.
  teclar('Shift', { shiftKey: true })
  expect(dicaDoTeclado()).toBe(false)
  teclar('ArrowDown')
  expect(dicaDoTeclado()).toBe(true)
  teclar('ArrowRight')
  expect(guardados()).toEqual({ ...LUGARES, bia: { x: 324, y: 24 } })
  teclar('z', { ctrlKey: true })
  expect(guardados()).toEqual(LUGARES)
  teclar('ArrowDown', { shiftKey: true })
  expect(guardados()).toEqual({ ...LUGARES, ana: { x: 0, y: 24 }, bia: { x: 300, y: 24 } })
  teclar('z', { ctrlKey: true })
  teclar('ArrowLeft', { ctrlKey: true })
  expect([(document.activeElement as HTMLElement).dataset.rosto, guardados()]).toEqual(['ana', LUGARES])

  const dados = { bubbles: true, cancelable: true, button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse' }
  act(() => void rosto('davi').dispatchEvent(new PointerEvent('pointerdown', { ...dados, ...noVidro(LUGARES.davi) })))
  act(() => void rosto('davi').dispatchEvent(new PointerEvent('pointermove', { ...dados, ...noVidro({ x: 500, y: 200 }) })))
  teclar('Escape')
  act(() => void rosto('davi').dispatchEvent(new PointerEvent('pointerup', { ...dados, ...noVidro({ x: 500, y: 200 }) })))
  expect([guardados(), naTela().davi]).toEqual([LUGARES, [600, 300]])
})

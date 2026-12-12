import { act, createRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TecladoDoControle } from '../../ControlesDaCombinacao'
import { ENCAIXE_DA_PECA_QUE_FALTA } from '../../deslizantes/deslizantes'
import type { EncaixeNaVista, FiosDoPuzzle, FiosNaVista, QuemMexe } from '../../tipos'
import { ALTURA_DO_QUADRO, GRADE, LARGURA_DO_QUADRO } from '../arte'
import { fiosNaVista, fiosPadrao, fiosResolvidos, fusivelQueFalta, paresDaVista } from '../fios'
import { BaseDosFios, nomeDaPecaDeFio, PainelDosFios, type PropsDoPainelDosFios } from '../PainelDosFios'

/**
 * CARACTERIZAÇÃO do painel dos fios (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12/PLANO.md): o HTML de cada jeito do painel
 * (girar com cores, só para ver, o soquete do fusível vazio e posto, os pares
 * com fio puxado e resolvidos), e o que o teclado, o clique e o dedo mandam e
 * tocam. Prende o painel antes de os desenhos, a geometria e o fio puxado irem
 * para `doPainelDosFios/`. O som é um dublê que anota.
 */

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

const sons = vi.hoisted(() => ({ lista: [] as string[] }))
vi.mock('../somDosFios', () => ({
  tocarSomDosFios: (id: string, material: string) => {
    sons.lista.push(`${id}:${material}`)
    return true
  },
}))

const LARA: QuemMexe = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }

const montadas: Root[] = []
let caixa: HTMLDivElement | null = null

function montar(props: PropsDoPainelDosFios): HTMLDivElement {
  const nova = document.createElement('div')
  document.body.appendChild(nova)
  const r = createRoot(nova)
  act(() => r.render(<PainelDosFios {...props} />))
  montadas.push(r)
  caixa = nova
  return nova
}

afterEach(() => {
  for (const r of montadas.splice(0)) act(() => r.unmount())
  document.body.replaceChildren()
  caixa = null
  sons.lista = []
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function fiosDe(mudar: Partial<FiosDoPuzzle>): FiosDoPuzzle {
  return { ...fiosPadrao(4242), ...mudar }
}

const girarComCores = fiosDe({ fabrica: 'maquinas', cores: true })
const vistaGirar: FiosNaVista = { ...fiosNaVista(girarComCores, {}), ultimas: [{ peca: 1, por: 'Bia' }, { peca: 0, por: 'Lara' }] }

const comFusivel = fiosDe({ fabrica: 'elevador', pecaFora: true, material: 'ferro' })
const indiceDoFusivel = fusivelQueFalta(comFusivel) ?? 0
const soquete: EncaixeNaVista = { id: ENCAIXE_DA_PECA_QUE_FALTA, x: 40, y: 50, t: 8, forma: 'quadrado', jeito: 'peca', posta: null }

const paresDaFabrica = fiosDe({ fabrica: 'telefonista' })
const solucao = fiosResolvidos(paresDaFabrica)?.caminhos ?? []
const vistaPares = fiosNaVista(paresDaFabrica, { fios: { giros: [], caminhos: solucao.map((fio, i) => (i === 0 ? fio.slice(0, 3) : [])), movimentos: 2, ultimas: [{ peca: 0, por: LARA }] } })
const vistaParesResolvida = fiosNaVista(paresDaFabrica, { fios: { giros: [], caminhos: solucao, movimentos: 9, ultimas: [] } })

function centro(casa: number, lado: number): { clientX: number; clientY: number } {
  const passo = GRADE.lado / lado
  return { clientX: GRADE.x + ((casa % lado) + 0.5) * passo, clientY: GRADE.y + (Math.floor(casa / lado) + 0.5) * passo }
}

function ponteiro(alvo: Element, tipo: string, ponto: { clientX: number; clientY: number }) {
  const evento = new MouseEvent(tipo, { bubbles: true, cancelable: true, button: 0, ...ponto })
  Object.defineProperty(evento, 'pointerId', { value: 7 })
  act(() => {
    alvo.dispatchEvent(evento)
  })
}

describe('caracterização do painel dos fios (antes do corte em doPainelDosFios/)', () => {
  it('o HTML de cada jeito do painel e da base', () => {
    const html = [
      montar({ fios: vistaGirar, resolvido: false, onGirar: () => {}, eu: 'Lara' }).innerHTML,
      montar({ fios: vistaGirar, resolvido: false }).innerHTML,
      montar({ fios: fiosNaVista(comFusivel, {}, undefined, { peca: indiceDoFusivel, posta: false }), resolvido: false, onGirar: () => {}, pecaQueFalta: soquete, alvoDaPeca: true, onTocarEncaixe: () => {} }).innerHTML,
      montar({ fios: fiosNaVista(comFusivel, {}, undefined, { peca: indiceDoFusivel, posta: true }), resolvido: false, onGirar: () => {}, pecaQueFalta: { ...soquete, posta: null } }).innerHTML,
      montar({ fios: vistaPares, resolvido: false, onLigar: () => {}, eu: 'Bia' }).innerHTML,
      montar({ fios: vistaParesResolvida, resolvido: true, onLigar: () => {} }).innerHTML,
      montar({ fios: { ...vistaPares, cobrir: false }, resolvido: false }).innerHTML,
    ]
    const base = document.createElement('div')
    const r = createRoot(base)
    act(() => r.render(<BaseDosFios fios={vistaGirar} />))
    const htmlDaBase = base.innerHTML
    act(() => r.unmount())
    expect({ html, base: htmlDaBase.length, comecoDaBase: htmlDaBase.slice(0, 120) }).toMatchSnapshot()
  })

  it('o nome de cada peça para quem lê', () => {
    const nomes = vistaGirar.pecas.map((peca) => [nomeDaPecaDeFio(peca, true), nomeDaPecaDeFio(peca, false)])
    const terminais = vistaPares.pecas.map((peca) => nomeDaPecaDeFio(peca, false))
    expect({ nomes, terminais }).toMatchSnapshot()
  })

  it('girar: o teclado, o toque e a rajada que vira um pedido só', () => {
    vi.useFakeTimers()
    const giros: [number, number][] = []
    const teclado = createRef<TecladoDoControle>()
    montar({ fios: vistaGirar, resolvido: false, onGirar: (peca, giro) => giros.push([peca, giro]), eu: 'Lara', teclado })
    const teclas: [string, boolean | undefined][] = []
    for (const key of ['Enter', 'r', 'R', 'ArrowRight', 'ArrowDown', ' ', 'x']) {
      act(() => {
        teclas.push([key, teclado.current?.(new KeyboardEvent('keydown', { key, cancelable: true }))])
      })
    }
    const antesDaRajada = [...giros]
    act(() => vi.advanceTimersByTime(200))
    const depoisDoTeclado = [...giros]
    const somDoTeclado = [...sons.lista]
    sons.lista = []
    const peca = caixa?.querySelector('[data-peca="2"]')
    act(() => {
      peca?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    })
    act(() => vi.advanceTimersByTime(2000))
    expect({ teclas, antesDaRajada, depoisDoTeclado, somDoTeclado, depoisDoToque: giros, somDoToque: sons.lista }).toMatchSnapshot()
  })

  it('pares: o teclado puxa e apaga, e o dedo puxa, é barrado e solta', () => {
    vi.useFakeTimers()
    const fios: [number, number[]][] = []
    const teclado = createRef<TecladoDoControle>()
    const lado = vistaPares.lado
    const estado = paresDaVista(vistaPares)
    montar({ fios: vistaPares, resolvido: false, onLigar: (par, caminho) => fios.push([par, caminho]), eu: 'Bia', teclado })
    const terminal = caixa?.querySelector(`[data-casa="${estado.pares[1]?.a ?? -1}"]`)
    act(() => {
      terminal?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    })
    const teclas: [string, boolean | undefined][] = []
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'Delete', 'Backspace']) {
      act(() => {
        teclas.push([key, teclado.current?.(new KeyboardEvent('keydown', { key, cancelable: true }))])
      })
      act(() => vi.advanceTimersByTime(200))
    }
    const doTeclado = [...fios]
    const somDoTeclado = [...sons.lista]
    sons.lista = []

    // O dedo: a placa ocupa o quadro inteiro na tela (1 px = 1 unidade do quadro).
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, width: LARGURA_DO_QUADRO, height: ALTURA_DO_QUADRO, right: LARGURA_DO_QUADRO, bottom: ALTURA_DO_QUADRO, toJSON: () => ({}) })
    const tinha = 'setPointerCapture' in HTMLElement.prototype
    if (!tinha) Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { configurable: true, value: () => {} })
    const toque = caixa?.querySelector('.qpz-fi__toque')
    const par0 = estado.pares[0]
    const par1 = estado.pares[1]
    const fio0 = solucao[0] ?? []
    const gestos: string[] = []
    if (toque !== null && toque !== undefined && par0 !== undefined && par1 !== undefined) {
      ponteiro(toque, 'pointerdown', centro(fio0[0] ?? par0.a, lado))
      for (const casa of fio0.slice(1)) ponteiro(toque, 'pointermove', centro(casa, lado))
      ponteiro(toque, 'pointerup', centro(fio0[fio0.length - 1] ?? par0.b, lado))
      ponteiro(toque, 'pointerdown', centro(par0.a, lado))
      ponteiro(toque, 'pointermove', centro(fio0[Math.min(3, fio0.length - 1)] ?? par0.a, lado))
      gestos.push(caixa?.querySelector('.qpz-fi')?.className ?? '')
      ponteiro(toque, 'pointermove', centro(par1.b, lado))
      ponteiro(toque, 'pointermove', centro(par0.b, lado))
      ponteiro(toque, 'pointerup', centro(par0.b, lado))
      gestos.push(caixa?.querySelector('.qpz-fi')?.className ?? '')
      ponteiro(toque, 'pointerdown', centro(par1.a, lado))
      ponteiro(toque, 'pointermove', centro(par1.b, lado))
      ponteiro(toque, 'pointercancel', centro(par1.b, lado))
      ponteiro(toque, 'pointerdown', centro(par1.a, lado))
      ponteiro(toque, 'pointermove', centro(par1.b, lado))
      act(() => {
        gestos.push(`esc: ${String(teclado.current?.(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })))}`)
      })
      ponteiro(toque, 'pointerup', centro(par1.b, lado))
    }
    if (!tinha) Reflect.deleteProperty(HTMLElement.prototype, 'setPointerCapture')
    act(() => vi.advanceTimersByTime(2000))
    expect({ teclas, doTeclado, somDoTeclado, gestos, doDedo: fios.slice(doTeclado.length), somDoDedo: sons.lista }).toMatchSnapshot()
  })
})

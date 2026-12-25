/**
 * O NOME DA CAIXA SE ESCREVE NELA: dois cliques abrem, e quem começa a digitar
 * com a caixa escolhida está escrevendo o nome, não apertando atalhos. Num teste
 * do conferente, "Lobos famintos" criou uma caixa chamada "tos". Dados inventados.
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import { alternarPasso, comFluxo, fluxoDaSessao } from '../../lib/preparo/fluxo'
import type { Fluxo } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { FluxoDaSessao } from './FluxoDaSessao'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const ID = 'vb-sessao-inventada'
const FLUXO: Fluxo = { caixas: [{ id: 'cx-cais', tipo: 'cena', texto: 'O cais', x: 0, y: 0 }], setas: [], caminho: [] }

function NaTela() {
  const sessao = usePreludio((estado) => estado.verbetes.get(ID))
  return sessao === undefined ? null : <FluxoDaSessao sessao={sessao} editavel />
}

let raiz: Root
let preso: Element | null
const fluxo = (): Fluxo => {
  const sessao = usePreludio.getState().verbetes.get(ID)
  if (sessao === undefined) throw new Error('a sessão sumiu')
  return fluxoDaSessao(sessao)
}
const corpo = (): HTMLElement => document.querySelector<HTMLElement>('.fx-caixa__corpo') ?? document.body
const campo = () => document.querySelector<HTMLTextAreaElement>('.fx-caixa__campo')

beforeEach(() => {
  preso = null
  // O navegador entrega os cliques a quem prendeu o ponteiro, e não a quem está embaixo dele.
  Element.prototype.setPointerCapture = function prender() {
    preso = this
  }
  usePreludio.setState({ verbetes: new Map([[ID, comFluxo(verbeteNovo('sessao', 'Noite inventada', { campanhas: [] }, () => ID), FLUXO)]]) })
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  act(() => raiz.render(<NaTela />))
})
afterEach(() => {
  act(() => raiz.unmount())
  document.body.replaceChildren()
})

function apertar(alvo: Element): Element {
  const dados = { bubbles: true, button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse' }
  act(() => void alvo.dispatchEvent(new PointerEvent('pointerdown', { ...dados, buttons: 1 })))
  const quem = preso ?? alvo
  act(() => void quem.dispatchEvent(new PointerEvent('pointerup', dados)))
  preso = null
  return quem
}

/** Como o teclado de verdade: a tecla vai a quem tem o foco; no campo, a letra entra no texto. */
function digitar(texto: string, msEntreLetras: number, relogio: { agora: number }) {
  for (const letra of texto) {
    relogio.agora += msEntreLetras
    const alvo = document.activeElement ?? document.body
    const tecla = new KeyboardEvent('keydown', { key: letra, shiftKey: letra !== letra.toLowerCase(), bubbles: true, cancelable: true })
    Object.defineProperty(tecla, 'timeStamp', { value: relogio.agora })
    act(() => void alvo.dispatchEvent(tecla))
    if (tecla.defaultPrevented || !(alvo instanceof HTMLTextAreaElement)) continue
    act(() => {
      const { selectionStart: de, selectionEnd: ate, value } = alvo
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(alvo, value.slice(0, de) + letra + value.slice(ate))
      alvo.setSelectionRange(de + 1, de + 1)
      alvo.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
}

it('dois cliques na caixa abrem o nome dela', () => {
  apertar(corpo())
  const quem = apertar(corpo())
  act(() => void quem.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 })))
  expect(campo()).not.toBeNull()
  expect(document.activeElement).toBe(campo())
})

it.each(['Lobos famintos', 'loja do porto', 'planta da ponte', '3 lobos no cais', 'Noite longa', 'noite no cais', 'ninho', 'pnova'])('digitar "%s" com a caixa escolhida escreve o nome, e nenhuma letra vira atalho', (nome) => {
  apertar(corpo())
  act(() => corpo().focus())
  digitar(nome, 90, { agora: 10_000 })
  expect(fluxo()).toEqual({ ...FLUXO, caixas: [{ ...FLUXO.caixas[0], texto: nome }] })
})

it.each([
  ['com calma, a letra seguinte é da caixa nova', 'n', 'farol', 500, 'cena'],
  ['maiúscula logo depois do N é o nome da caixa nova', 'n', 'Farol', 90, 'cena'],
  ['o número do tipo e o N emendados são dois atalhos', '4n', 'Farol', 90, 'pista'],
])('N sozinho cria a próxima caixa: %s', (_quando, teclas, nome, espera, tipo) => {
  apertar(corpo())
  act(() => corpo().focus())
  const relogio = { agora: 10_000 }
  digitar(teclas, 90, relogio)
  relogio.agora += espera - 90
  digitar(nome, 90, relogio)
  expect(fluxo().caixas.map(({ texto }) => texto)).toEqual(['O cais', nome])
  expect(fluxo().setas.map(({ de }) => de)).toEqual(['cx-cais'])
  expect(fluxo().caixas[0]?.tipo).toBe(tipo)
})

it('com calma, as letras continuam atalhos; clicar de novo na caixa escolhida quer dizer o nome', () => {
  apertar(corpo())
  act(() => corpo().focus())
  const relogio = { agora: performance.now() + 5_000 }
  digitar('ppp', 90, relogio)
  expect(fluxo()).toEqual({ ...FLUXO, caminho: ['cx-cais'] })
  digitar('2', 900, relogio)
  expect(fluxo().caminho).toEqual(['cx-cais'])
  expect(fluxo().caixas[0]?.tipo).toBe('escolha')
  apertar(corpo())
  relogio.agora = performance.now()
  digitar('noite no cais', 120, relogio)
  expect(fluxo().caixas.map(({ texto }) => texto)).toEqual(['noite no cais'])
})

it('Esc devolve o nome que a caixa tinha ao abrir, e o Desfazer continua no passo certo', () => {
  apertar(corpo())
  act(() => corpo().focus())
  const relogio = { agora: 10_000 }
  const fechar = (key: string) => act(() => void campo()?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))
  digitar('lua no cais', 90, relogio)
  fechar('Enter')
  digitar('ponte velha', 90, { agora: relogio.agora + 9_000 })
  expect(fluxo().caixas[0]?.texto).toBe('ponte velha')
  fechar('Escape')
  expect(campo()).toBeNull()
  expect(fluxo().caixas[0]?.texto).toBe('lua no cais')
  act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Desfazer"]')?.click())
  expect(fluxo().caixas[0]?.texto).toBe('O cais')
})

it('virar Fim tira as setas que saíam da caixa e diz quantas; desfazer devolve, e o aviso some', () => {
  const setas = ['cx-farol', 'cx-molhe'].map((para) => ({ id: `st-${para}`, de: 'cx-cais', para, rotulo: '' }))
  const tres: Fluxo = { caixas: [...FLUXO.caixas, { id: 'cx-farol', tipo: 'cena', texto: 'O farol', x: 0, y: 184 }, { id: 'cx-molhe', tipo: 'cena', texto: 'O molhe', x: 260, y: 184 }], setas, caminho: [] }
  act(() => usePreludio.getState().mudarVerbete(ID, (sessao) => comFluxo(sessao, tres)))
  apertar(corpo())
  act(() => document.querySelector<HTMLButtonElement>('.fx-tipos__um.fx-tipo--fim')?.click())
  expect(fluxo().setas).toEqual([])
  expect(document.body.textContent).toContain('as 2 setas que saíam daqui foram tiradas')
  act(() => void corpo().dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })))
  expect(fluxo().setas).toEqual(setas)
  expect(document.body.textContent).not.toContain('foram tiradas')
})

it('apagar uma caixa e marcar no Livro logo depois: o Desfazer do aviso e o da barra trazem a caixa, e a marca fica', () => {
  const duas: Fluxo = { caixas: [...FLUXO.caixas, { id: 'cx-farol', tipo: 'cena', texto: 'O farol', x: 0, y: 184 }], setas: [], caminho: [] }
  const doLivro = (fazer: (atual: Fluxo) => Fluxo) => act(() => usePreludio.getState().mudarVerbete(ID, (sessao) => comFluxo(sessao, fazer(fluxoDaSessao(sessao)))))
  const desfazer = { aviso: () => [...document.querySelectorAll('button')].find((botao) => botao.textContent === 'Desfazer'), barra: () => document.querySelector<HTMLButtonElement>('button[aria-label="Desfazer"]') }
  for (const qual of ['aviso', 'barra'] as const) {
    doLivro(() => duas)
    apertar(corpo())
    act(() => void corpo().dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true })))
    expect(fluxo().caixas.map(({ id }) => id)).toEqual(['cx-farol'])
    doLivro((atual) => alternarPasso(atual, 'cx-farol'))
    expect(desfazer[qual]()?.disabled).toBe(false)
    act(() => desfazer[qual]()?.click())
    expect(fluxo().caixas.map(({ id }) => id)).toEqual(['cx-cais', 'cx-farol'])
    expect(fluxo().caminho).toEqual(['cx-farol'])
    expect(document.body.textContent).not.toContain('A folha mudou depois disso')
  }
})

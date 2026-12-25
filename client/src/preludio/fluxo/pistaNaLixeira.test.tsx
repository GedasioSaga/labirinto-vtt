/**
 * A PISTA COM O VERBETE NA LIXEIRA: a caixa não avisava, o Revelar aceitava e
 * dizia "Revelado a todos", e nada chegava aos jogadores. Dados inventados.
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import { comFluxo } from '../../lib/preparo/fluxo'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import type { Fluxo, Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { FluxoDaSessao } from './FluxoDaSessao'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const [SESSAO, FAROL, LINO] = ['vb-sessao-inventada', 'vb-farol', 'vb-lino']
const CAMPANHA = { id: 'cp-inventada', nome: 'Campanha inventada' }
const FLUXO: Fluxo = {
  caixas: [
    { id: 'cx-pista', tipo: 'pista', texto: 'A luz apagada', x: 0, y: 0, verbetes: [FAROL] },
    { id: 'cx-luta', tipo: 'encontro', texto: 'No molhe', x: 0, y: 184, verbetes: [LINO] },
  ],
  setas: [],
  caminho: ['cx-pista'],
}

function NaTela() {
  const sessao = usePreludio((estado) => estado.verbetes.get(SESSAO))
  return sessao === undefined ? null : <FluxoDaSessao sessao={sessao} editavel />
}

let raiz: Root
const botoes = (nome: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].filter((botao) => (botao.getAttribute('aria-label') ?? botao.textContent ?? '').trim().startsWith(nome))
const apertar = (botao: Element | undefined) => {
  if (botao === undefined) throw new Error('o botão não está na tela')
  act(() => void botao.dispatchEvent(new MouseEvent('click', { bubbles: true })))
}
const caixa = (id: string) => document.querySelector(`[data-caixa="${id}"]`)?.textContent ?? ''
const escolher = (id: string) => {
  const corpo = document.querySelector(`[data-caixa="${id}"] .fx-caixa__corpo`)
  const dados = { bubbles: true, button: 0, isPrimary: true, pointerId: 1, pointerType: 'mouse' }
  act(() => void corpo?.dispatchEvent(new PointerEvent('pointerdown', { ...dados, buttons: 1 })))
  act(() => void corpo?.dispatchEvent(new PointerEvent('pointerup', dados)))
}

beforeEach(() => {
  Element.prototype.setPointerCapture = () => undefined
  const novo = (tipo: Verbete['tipo'], titulo: string, id: string) => verbeteNovo(tipo, titulo, { campanhas: [CAMPANHA.id] }, () => id)
  const guardado = (verbete: Verbete): Verbete => ({ ...verbete, lixeira: '2026-12-25T12:00:00.000Z' })
  usePreludio.setState({
    campanhas: [CAMPANHA as never],
    revelados: new Map([[CAMPANHA.id, { revelado: { schemaVersion: 1, revelacoes: [] }, bloqueio: null }]]) as never,
    verbetes: new Map([
      [SESSAO, comFluxo(novo('sessao', 'Noite inventada', SESSAO), FLUXO)],
      [FAROL, guardado(novo('lugar', 'O farol', FAROL))],
      [LINO, guardado(novo('personagem', 'Lino', LINO))],
    ]),
  })
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  act(() => raiz.render(<NaTela />))
})
afterEach(() => {
  act(() => raiz.unmount())
  document.body.replaceChildren()
})

it('a caixa avisa, o Revelar fica parado com o motivo escrito, e trazer de volta libera os dois', () => {
  expect(caixa('cx-pista')).toContain('na Lixeira')
  // Ao lado da folha, durante o jogo, e no painel da caixa: é o mesmo Revelar.
  for (const antes of [() => undefined, () => escolher('cx-pista')]) {
    antes()
    const [revelar] = botoes('Revelar')
    expect(revelar?.disabled).toBe(true)
    expect(revelar?.closest('li')?.textContent).toContain('Está na Lixeira e não chega aos jogadores')
  }
  apertar(botoes('Trazer O farol de volta')[0])
  expect(estaNaLixeira(usePreludio.getState().verbetes.get(FAROL))).toBe(false)
  expect(caixa('cx-pista')).not.toContain('na Lixeira')
  expect(botoes('Revelar')[0]?.disabled).toBe(false)
  expect(document.activeElement).toBe(botoes('Revelar')[0])
})

it('quem está num encontro e foi para a Lixeira não se põe no mapa: a caixa avisa e traz de volta', () => {
  expect(caixa('cx-luta')).toContain('na Lixeira')
  escolher('cx-luta')
  expect(document.querySelector('.fx-pessoas')?.textContent).not.toContain('Pôr no mapa')
  apertar(botoes('Trazer Lino de volta')[0])
  expect(caixa('cx-luta')).not.toContain('na Lixeira')
  expect(document.querySelector('.fx-pessoas')?.textContent).toContain('Pôr no mapa')
})

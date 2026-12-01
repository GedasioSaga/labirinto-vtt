import { act, type ComponentType } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Fechadura, TipoDeFechadura } from '../lib/fechaduras/tipos'
import TelaDeArrombar from './arrombar/Tela'
import TelaDoCofre from './cofre/Tela'
import TelaDeLockPick from './lockpick/Tela'
import TelaDoMecanismo from './mecanismo/Tela'
import TelaDeRunas from './runas/Tela'
import TelaDeSenha from './senha/Tela'
import type { PropsDaTela } from './tipos'

/**
 * LEITOR DE TELA nas 6 fechaduras (docs/design/fechaduras/PLANO.md, G2): cada
 * controle tem nome, cada tela tem um lugar que fala (status ou aria-live), o
 * desenho tem nome ou fica escondido, e os jogos de reação dizem que o sinal
 * é um SOM (o leitor fala depois do instante; quem não vê joga pelo ouvido).
 */
const TELAS: Readonly<Record<Exclude<TipoDeFechadura, 'mentira'>, ComponentType<PropsDaTela>>> = {
  lockpick: TelaDeLockPick,
  mecanismo: TelaDoMecanismo,
  senha: TelaDeSenha,
  cofre: TelaDoCofre,
  runas: TelaDeRunas,
  arrombar: TelaDeArrombar,
}

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function montar(tipo: keyof typeof TELAS): HTMLDivElement {
  const Tela = TELAS[tipo]
  const fechadura: Fechadura = { tipo, dificuldade: 'normal' }
  act(() => root.render(<Tela fechadura={fechadura} semente={3011} reduzido={false} aoTerminar={() => {}} aoTentarSenha={() => {}} aviso={null} atributo={null} temAPeca={null} />))
  return host
}

function nomeDe(el: Element): string {
  const rotulo = el.getAttribute('aria-label')
  if (rotulo !== null) return rotulo.trim()
  const por = el.getAttribute('aria-labelledby')
  if (por !== null) return por.split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim()
  return (el.textContent ?? '').trim()
}

describe('as fechaduras com leitor de tela', () => {
  for (const tipo of Object.keys(TELAS) as (keyof typeof TELAS)[]) {
    it(`${tipo}: todo botão e campo tem nome, há um lugar que fala e o desenho tem nome ou fica escondido`, () => {
      const tela = montar(tipo)
      const semNome = [...tela.querySelectorAll('button, [role="button"], [role="slider"]')].filter((el) => nomeDe(el) === '').map((el) => el.outerHTML.slice(0, 80))
      expect(semNome, `${tipo}: controles sem nome`).toEqual([])
      for (const campo of tela.querySelectorAll('input, select, textarea')) {
        const id = campo.getAttribute('id')
        const rotulado = campo.hasAttribute('aria-label') || (id !== null && tela.querySelector(`label[for="${id}"]`) !== null) || campo.closest('label') !== null
        expect(rotulado, `${tipo}: campo sem rótulo`).toBe(true)
      }
      expect(tela.querySelectorAll('[role="status"], [aria-live]').length, `${tipo}: lugar que fala`).toBeGreaterThanOrEqual(1)
      for (const svg of tela.querySelectorAll('svg')) {
        const temNome = svg.closest('[aria-hidden="true"]') !== null || (svg.getAttribute('role') === 'img' && nomeDe(svg) !== '') || svg.closest('[role="img"][aria-label]') !== null || svg.closest('button[aria-label]') !== null
        expect(temNome, `${tipo}: desenho sem nome nem escondido: ${svg.outerHTML.slice(0, 80)}`).toBe(true)
      }
    })
  }

  it('G4: no Mecanismo, pegar a peça na bandeja leva o foco ao primeiro eixo livre (sem Shift+Tab de volta à placa)', () => {
    const tela = montar('mecanismo')
    const peca = tela.querySelector<HTMLButtonElement>('button.fch-mec__peca')
    if (peca === null) throw new Error('sem peça na bandeja')
    act(() => peca.click())
    const livre = tela.querySelector('.fch-mec__alvo:not([data-ocupado])')
    expect(livre, 'deveria haver um eixo livre').not.toBeNull()
    expect(document.activeElement, 'o foco deveria ir ao primeiro eixo livre').toBe(livre)
  })

  it('os jogos de reação dizem que o sinal é um som', () => {
    expect(montar('lockpick').textContent).toMatch(/ouça o estalo/i)
    expect(montar('cofre').textContent).toMatch(/ouça o clique/i)
    // G3b: o Arrombar ganhou o rangido que marca a zona (quem não vê empurra ao ouvir).
    expect(montar('arrombar').textContent).toMatch(/ouça o rangido/i)
  })
})

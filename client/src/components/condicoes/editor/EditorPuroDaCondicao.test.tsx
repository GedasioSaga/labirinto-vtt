/**
 * O EDITOR PURO DA CONDIÇÃO (condições personalizáveis, docs/design/condicoes-personalizaveis/PLANO.md E5): monta só com
 * props (nenhuma store preparada aqui) e, no "Ajustar só nesta habilidade" da Marcado, desligar "desvia com
 * desvantagem" e salvar entrega um ajuste só com as peças (o caso do dono, 28/11 12:40).
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { catalogoDeCondicoes } from '../../../lib/condicoes/catalogo'
import { EditorPuroDaCondicao, type EscolhaDaHabilidade, type GravacaoDoEditor } from './EditorPuroDaCondicao'

const ROTULO = 'Punho Tóxico'

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  // O jsdom não tem o modal do <dialog>: o editor só precisa que abrir e fechar não quebrem.
  if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
    Reflect.set(HTMLDialogElement.prototype, 'showModal', function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    Reflect.set(HTMLDialogElement.prototype, 'close', function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    })
  }
})

function caixa(rotulo: string): HTMLInputElement {
  const label = Array.from(document.body.querySelectorAll('label')).find((candidato) => candidato.textContent?.trim() === rotulo)
  const input = label?.querySelector('input[type="checkbox"]')
  if (!(input instanceof HTMLInputElement)) throw new Error(`caixa "${rotulo}" não está na tela`)
  return input
}

function botao(comeco: string): HTMLButtonElement {
  const achado = Array.from(document.body.querySelectorAll('button')).find((candidato) => candidato.textContent?.trim().startsWith(comeco) === true)
  if (achado === undefined) throw new Error(`botão "${comeco}" não está na tela`)
  return achado
}

describe('EditorPuroDaCondicao', () => {
  let raiz: Root | null = null

  afterEach(() => {
    act(() => raiz?.unmount())
    raiz = null
    document.body.innerHTML = ''
  })

  it('monta só com props; na Marcado, desligar "desvia" e salvar só nesta habilidade dá um ajuste só com as peças', () => {
    const catalogo = catalogoDeCondicoes([])
    const marcado = catalogo.find((condicao) => condicao.id === 'marcado')
    if (marcado === undefined) throw new Error('a Marcado de fábrica sumiu do catálogo')
    const escolhas: EscolhaDaHabilidade[] = []
    const gravar = (escolha: EscolhaDaHabilidade): GravacaoDoEditor => {
      escolhas.push(escolha)
      return { tipo: 'gravou', texto: 'Ajuste salvo na habilidade.' }
    }
    const lugar = document.createElement('div')
    document.body.append(lugar)
    const montada = createRoot(lugar)
    raiz = montada
    act(() => {
      montada.render(<EditorPuroDaCondicao modo={{ tipo: 'habilidade', rotulo: ROTULO, condicao: { tipo: 'variacao', base: marcado }, gravar }} catalogo={catalogo} onFechar={() => undefined} />)
    })

    // O título é o da pílula, e salvar sem mexer não cria variação.
    expect(document.body.querySelector('h2')?.textContent).toBe(`Marcado (${ROTULO})`)
    act(() => botao('Salvar só nesta habilidade').click())
    expect(escolhas).toEqual([{ tipo: 'ajuste', ajuste: null }])

    const desvia = caixa('Quem tem desvia com desvantagem')
    expect(desvia.checked).toBe(true)
    act(() => desvia.click())
    expect(caixa('Quem tem desvia com desvantagem').checked).toBe(false)
    act(() => botao('Salvar só nesta habilidade').click())

    expect(escolhas).toHaveLength(2)
    const depois = escolhas[1]
    if (depois?.tipo !== 'ajuste' || depois.ajuste === null) throw new Error(`esperava um ajuste, veio ${JSON.stringify(depois)}`)
    expect(Object.keys(depois.ajuste).sort()).toEqual(['pecas', 'rotulo'])
    expect(depois.ajuste).toEqual({ rotulo: ROTULO, pecas: [{ tipo: 'marca', mult: 2, quem: 'todos', sai: true, desvDesv: false }] })
  })
})

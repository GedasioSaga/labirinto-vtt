/**
 * O SELETOR COM AS PASTILHAS NO "PÔR CONDIÇÃO" E NO "COMEÇAR DE" (pedido de 29/11: os lugares que ainda escolhiam a
 * condição num `<select>` sem ícone). Os dois usam o seletor do selo da técnica: o botão com a pastilha e o nome, e o
 * painel com a pastilha de cada condição. O "Pôr condição" põe a escolhida pelo clique; o "Começar de" leva o
 * "Do zero" no alto (o extra `nenhuma` com outro nome) e devolve a condição da lista, como o `<select>` devolvia.
 */
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { catalogoDeCondicoes, type CondicaoDoCatalogo } from '../../lib/condicoes/catalogo'
import type { PedidoDeCondicao } from '../../lib/condicoes/naFicha'
import { ComecarDe } from './editor/ComecarDe'
import { duracaoDoPrazo, FormDePorCondicao } from './PorCondicao'

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

function painel(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Escolher a condição"]')
}

/** A linha do painel aberto com este nome visível. */
function linha(nome: string): HTMLElement {
  const achada = Array.from(painel()?.querySelectorAll<HTMLElement>('[role="option"]') ?? []).find((opcao) => opcao.querySelector('.lb-cs-sel__nome-texto')?.textContent === nome)
  if (achada === undefined) throw new Error(`a linha "${nome}" não está no painel`)
  return achada
}

/** O botão do seletor dentro de `onde` (o que abre o painel). */
function botaoEm(onde: Element): HTMLButtonElement {
  const achado = onde.querySelector<HTMLButtonElement>('button.lb-cs-sel__botao')
  if (achado === null) throw new Error('o seletor de condição não está na tela')
  return achado
}

/** O nome do botão como o leitor de tela o lê: os textos do `aria-labelledby`, em ordem. */
function nomeDoBotao(botao: HTMLButtonElement): string {
  return (botao.getAttribute('aria-labelledby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? `(sem #${id})`)
    .join(' ')
}

/** O "Começar de" como o editor da condição o usa: a escolhida volta para a tela e fica registrada. */
function ComecarNoPalco({ opcoes, registro }: { opcoes: readonly CondicaoDoCatalogo[]; registro: (string | null)[] }) {
  const [valor, setValor] = useState('')
  return (
    <ComecarDe
      opcoes={opcoes}
      valor={valor}
      aoEscolher={(base) => {
        registro.push(base === null ? null : base.id)
        setValor(base === null ? '' : base.id)
      }}
    />
  )
}

describe('o seletor com as pastilhas no Pôr condição e no Começar de', () => {
  let raiz: Root | null = null

  afterEach(() => {
    act(() => raiz?.unmount())
    raiz = null
    document.body.innerHTML = ''
  })

  it('o Pôr condição põe a escolhida pelo clique; o Começar de copia uma pronta e volta ao Do zero', () => {
    const catalogo = catalogoDeCondicoes([])
    const queimando = catalogo.find((condicao) => condicao.nome === 'Queimando')
    if (queimando === undefined) throw new Error('o Queimando não está no catálogo de fábrica')
    const postas: { ids: readonly string[]; pedido: PedidoDeCondicao }[] = []
    const bases: (string | null)[] = []
    const lugar = document.createElement('div')
    document.body.append(lugar)
    const montada = createRoot(lugar)
    raiz = montada
    act(() =>
      montada.render(
        <>
          <div data-palco="por">
            <FormDePorCondicao
              alvos={[{ id: 'pers_ana', nome: 'Ana' }]}
              catalogo={catalogo}
              onPor={(ids, pedido) => {
                postas.push({ ids, pedido })
                return true
              }}
            />
          </div>
          <div data-palco="comecar">
            <ComecarNoPalco opcoes={catalogo} registro={bases} />
          </div>
        </>,
      ),
    )
    const doPor = document.body.querySelector('[data-palco="por"]')
    const doComecar = document.body.querySelector('[data-palco="comecar"]')
    if (doPor === null || doComecar === null) throw new Error('os palcos não montaram')

    // Nenhum <select> lista condição (só a Duração segue nele); o painel traz uma pastilha por condição.
    expect(Array.from(document.body.querySelectorAll('select option')).some((opcao) => opcao.textContent === 'Queimando')).toBe(false)
    act(() => botaoEm(doPor).click())
    expect(painel()?.querySelectorAll('[role="option"] svg.lb-token-condition__badge')).toHaveLength(catalogo.length)
    act(() => linha('Queimando').click())
    expect(painel()).toBeNull()
    expect(nomeDoBotao(botaoEm(doPor))).toBe('Condição Queimando')
    const por = Array.from(doPor.querySelectorAll('button')).find((botao) => botao.textContent === 'Pôr condição')
    if (por === undefined) throw new Error('sem o botão Pôr condição')
    act(() => por.click())
    expect(postas).toEqual([{ ids: ['pers_ana'], pedido: { condId: queimando.id, duracao: duracaoDoPrazo(queimando.montada.prazo) } }])

    // O Começar de: o "Do zero" no alto e marcado; escolher devolve a condição da lista; o "Do zero" volta ao vazio.
    expect(nomeDoBotao(botaoEm(doComecar))).toBe('Começar de Do zero')
    act(() => botaoEm(doComecar).click())
    expect(linha('Do zero').hasAttribute('data-escolhida')).toBe(true)
    act(() => linha('Queimando').click())
    expect(nomeDoBotao(botaoEm(doComecar))).toBe('Começar de Queimando')
    act(() => botaoEm(doComecar).click())
    act(() => linha('Do zero').click())
    expect(bases).toEqual([queimando.id, null])
    expect(nomeDoBotao(botaoEm(doComecar))).toBe('Começar de Do zero')
  })
})

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { ItemDoCatalogo as ItemDoAcervo } from '../../../lib/acervoDeItens'
import { jimboy, may, sistema } from '../../../lib/batalha/fichasDaFatiaB.testkit'
import type { ItemDoCatalogo } from '../../../lib/livros/catalogo'
import type { PaginaDaBiblioteca } from '../../../lib/livros/paginasDaBiblioteca'
import { novoPersonagem, type Personagem } from '../../../lib/personagem'
import { useAcervoDeItensStore } from '../../../stores/acervoDeItensStore'
import { useCatalogoStore } from '../../../stores/catalogoStore'
import { useMundoDoLivroStore } from '../../../stores/mundoDoLivroStore'
import { useToastStore } from '../../../stores/toastStore'
import { PaginaItens } from '../PaginaItens'

/**
 * CARACTERIZAÇÃO da Fase 3 (corte do `PaginaItens.tsx`): o HTML das páginas
 * Itens e Habilidades (lista, chips, Quem tem, vazios, a escolhida) e o que o
 * "Dar a…" e o "Tirar" gravam e avisam, tudo gravado no código de antes do
 * corte. Mover as peças para `paginaDosItens/` não pode mudar um caractere.
 */

/** O id de `useId` muda com a ordem dos testes; o resto do HTML é o que importa. */
function semIds(html: string): string {
  return html.replace(/(:|«|_)r_?[0-9a-z]+(:|»|_)/g, 'ID')
}

const CATALOGO: ItemDoCatalogo[] = [
  { id: 'c_sabre', tipo: 'arma', nome: 'Sabre', texto: 'Uma lâmina curva.', campos: { dano: '20 + Força' } },
  { id: 'c_corda', tipo: 'item', nome: 'Corda', texto: 'Dez metros de corda.', campos: {} },
  { id: 'c_soco', tipo: 'habilidade', nome: 'Soco Trovão', texto: 'Um soco que troveja.', campos: { dano: '30', custo: '10', acao: 'Ação Simples' } },
  { id: 'c_qq', tipo: 'habilidade', nome: 'Quebra-Queixo', texto: 'O golpe do Jimboy.', campos: { dano: '40', acao: 'Ação Simples' } },
]

const ACERVO: ItemDoAcervo[] = [
  { id: 'item_bala', nome: 'Bala de Prata', imagem: null, descricao: 'Fere monstros.', categoria: 'Munição', preco: 50, empilhavel: true },
  { id: 'item_tocha', nome: 'Tocha', imagem: null, descricao: 'Ilumina a sala.', categoria: '', preco: null, empilhavel: false },
]

function fichasDeTeste(): Personagem[] {
  return [{ ...jimboy, id: 'p_jimboy' }, { ...may, id: 'p_may' }, { ...novoPersonagem(sistema, 'npc', 'Bandido'), id: 'p_bandido' }]
}

/** O que a ficha tem, sem ids sorteados: os cartões de cada aba e a mochila. */
function resumoDa(ficha: Personagem | undefined): unknown {
  if (ficha === undefined) return null
  const abas = Object.fromEntries(Object.entries(ficha.abas).map(([aba, cartoes]) => [aba, cartoes.map((cartao) => cartao.nome)]))
  return { abas, mochila: (ficha.mochila ?? []).map((vaga) => ({ nome: vaga.nome, quantidade: vaga.quantidade, itemId: vaga.itemId })) }
}

describe('PaginaItens: o HTML e o que o dar e o tirar gravam', () => {
  let container: HTMLDivElement
  let root: Root
  let lista: Personagem[]

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    lista = fichasDeTeste()
    useCatalogoStore.setState({ sistemaId: sistema.id, itens: CATALOGO, doLivro: [], aviso: null, podeGravar: true })
    // Sem gravar no Acervo: a ligação do livro ao Acervo (que grava no disco) não roda no teste.
    useAcervoDeItensStore.setState({ itens: ACERVO, categorias: ['Munição'], pastas: [], aviso: null, podeGravar: false })
    useMundoDoLivroStore.setState({
      fichaAberta: null,
      mudar: async (mudanca) => {
        lista = mudanca(lista)
      },
    })
    useToastStore.setState({ toasts: [] })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const montar = (pagina: PaginaDaBiblioteca) => act(() => root.render(<PaginaItens personagens={lista} sistema={sistema} pagina={pagina} />))
  const coluna = (): string => semIds(container.querySelector('.mu-bib-col')?.innerHTML ?? 'sem a coluna')
  const avisos = (): string[] => useToastStore.getState().toasts.map((toast) => toast.text)
  const clicar = (alvo: Element | null) => {
    if (!(alvo instanceof HTMLElement)) throw new Error('sem o alvo do clique')
    act(() => alvo.click())
  }
  const botao = (texto: string) => [...container.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto || b.getAttribute('aria-label') === texto) ?? null
  const linha = (nome: string) => [...container.querySelectorAll('[role="option"][data-entrada]')].find((l) => l.textContent?.includes(nome) === true) ?? null
  const escolherNoSelect = (seletor: string, valor: string) => {
    const campo = container.querySelector<HTMLSelectElement>(seletor)
    if (campo === null) throw new Error(`sem o select ${seletor}`)
    act(() => {
      campo.value = valor
      campo.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }
  const escreverNaBusca = (texto: string) => {
    const campo = container.querySelector<HTMLInputElement>('input[type="search"]')
    if (campo === null) throw new Error('sem a busca')
    const definir = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    if (definir === undefined) throw new Error('sem o setter do value')
    act(() => {
      definir.call(campo, texto)
      campo.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  async function assentar(): Promise<void> {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  }

  it('Itens: a página inteira', () => {
    montar('itens')
    expect(semIds(container.innerHTML)).toMatchSnapshot()
  })

  it('Habilidades: a página inteira', () => {
    montar('habilidades')
    expect(semIds(container.innerHTML)).toMatchSnapshot()
  })

  it('a busca sem achado, o chip de um grupo e o Quem tem de uma ficha', () => {
    montar('itens')
    escreverNaBusca('zzz')
    expect(coluna()).toMatchSnapshot()
    escreverNaBusca('')
    // O primeiro chip é o Todos; o segundo é o primeiro grupo da página.
    clicar(container.querySelectorAll('.mu-bib-chips button')[1] ?? null)
    expect(coluna()).toMatchSnapshot()
    escolherNoSelect('.mu-bib-quem-select select', 'p_bandido')
    expect(coluna()).toMatchSnapshot()
    escolherNoSelect('.mu-bib-quem-select select', 'livro')
    expect(coluna()).toMatchSnapshot()
  })

  it('dar a coisa do Acervo na mochila e a habilidade na aba', async () => {
    montar('itens')
    clicar(linha('Bala de Prata'))
    clicar(botao('Dar a…'))
    clicar(container.querySelector('.mu-bib-dar__op[data-ficha="p_may"]'))
    await assentar()
    expect({ avisos: avisos(), may: resumoDa(lista.find((ficha) => ficha.id === 'p_may')) }).toMatchSnapshot()

    useToastStore.setState({ toasts: [] })
    montar('habilidades')
    clicar(linha('Soco Trovão'))
    clicar(botao('Dar a…'))
    clicar(container.querySelector('.mu-bib-dar__op[data-ficha="p_jimboy"]'))
    await assentar()
    expect({ avisos: avisos(), jimboy: resumoDa(lista.find((ficha) => ficha.id === 'p_jimboy')) }).toMatchSnapshot()
  })

  it('tirar da ficha pelo Quem tem', async () => {
    montar('habilidades')
    clicar(linha('Quebra-Queixo'))
    expect(semIds(container.querySelector('.mu-bib-lado')?.innerHTML ?? 'sem o lado')).toMatchSnapshot()
    clicar(botao('Tirar Quebra-Queixo da ficha de Jimboy Segundo'))
    await assentar()
    expect({ avisos: avisos(), jimboy: resumoDa(lista.find((ficha) => ficha.id === 'p_jimboy')) }).toMatchSnapshot()
  })
})

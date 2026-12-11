import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { novoPersonagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import type { ItemDoAcervoNaTela, PastaDoAcervo } from '../../lib/tokenLibrary'
import { TokenLibraryPanel, type FichasDoAcervo, type TokenLibraryPanelProps } from '../TokenLibraryPanel'

/*
 * CARACTERIZAÇÃO DA LINHA DO TOKEN (Fase 3 da arrumação, docs/planos/arrumacao-2026-12):
 * o HTML que o acervo de tokens desenha hoje, gravado ANTES de partir o
 * arquivo, em cada estado da linha: solta e na pasta, Mover aberto, pergunta
 * de apagar, e com as fichas da aventura (o "⋯", o "Criar ficha" com e sem o
 * sistema). O `body` inteiro entra, porque o menu do "⋯" pode morar num portal.
 * Os ids do `useId` viram `id-N` na ordem em que aparecem.
 */

const nada = (): void => {}

function item(id: string, nome: string, pasta: string | null): ItemDoAcervoNaTela {
  return { id, nome, tamanho: 1, arquivo: `token_${id}.webp`, pasta, imagemNoDisco: false, caminho: `C:/acervo/token_${id}.webp` }
}

const PASTAS: PastaDoAcervo[] = [
  { id: 'npcs', nome: 'NPCs', recolhida: false },
  { id: 'veiculos', nome: 'Veículos', recolhida: false },
]
const GOBLIN = item('g', 'Goblin', null)
const CARROCA = item('c', 'Carroça', 'veiculos')

function fichas(extra: Partial<FichasDoAcervo> = {}): FichasDoAcervo {
  const hector = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Hector'), id: 'p-hector' }
  return {
    personagens: [hector],
    lugares: {},
    contagem: { porFicha: new Map(), porFamilia: new Map() },
    vidaDe: () => null,
    acoes: { abrir: nada, porNoCentro: nada, copiar: () => null, mover: nada, apagar: nada, apagarCopias: nada },
    arrasto: { casaNaTela: (x, y) => ({ x, y, lado: 40, redonda: false }), tokenNaTela: () => null, onSoltarNoMapa: () => true },
    avisoDaMigracao: null,
    onEntendi: nada,
    pedidosDeMostrar: 0,
    sistemaId: SISTEMA_ONE_PIECE.id,
    fichaDaPeca: () => null,
    abrirFichaDaPeca: () => false,
    criarFichaDaPeca: nada,
    ...extra,
  }
}

function props(extra: Partial<TokenLibraryPanelProps> = {}): TokenLibraryPanelProps {
  return {
    itens: [GOBLIN, CARROCA],
    pastas: PASTAS,
    aviso: null,
    podeOrganizar: true,
    onPlace: nada,
    onDropOnMap: () => false,
    onDelete: nada,
    onCriarPasta: nada,
    onMover: nada,
    onRecolherPasta: nada,
    onApagarPasta: nada,
    ...extra,
  }
}

/** Os ids do React (`«r1»`, `_r_1_`, `:r1:`) viram `id-N` na ordem em que aparecem. */
function normalizarIds(html: string): string {
  const vistos = new Map<string, string>()
  return html.replace(/«[^»]+»|_r_[0-9a-z]+_|:r[0-9a-z]+:/g, (id) => {
    const ja = vistos.get(id)
    if (ja !== undefined) return ja
    const novo = `id-${vistos.size}`
    vistos.set(id, novo)
    return novo
  })
}

describe('acervo de tokens — caracterização da linha (Fase 3)', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    for (const chave of Object.keys(window.localStorage)) window.localStorage.removeItem(chave)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const html = () => normalizarIds(document.body.innerHTML)
  function clicar(seletor: string): void {
    const alvo = document.body.querySelector<HTMLElement>(seletor)
    expect(alvo).not.toBeNull()
    act(() => alvo?.click())
  }

  it('sem fichas: a linha solta e a da pasta; depois o Mover aberto; depois a pergunta de apagar', () => {
    act(() => root.render(<TokenLibraryPanel {...props()} />))
    expect(html()).toMatchSnapshot('em repouso')
    clicar('[aria-label^="Mover Goblin"]')
    expect(html()).toMatchSnapshot('mover aberto')
    clicar('.lb-acervo__destinos .lb-btn--ghost')
    clicar('.lb-acervo__apagar[aria-label*="Goblin"]')
    expect(html()).toMatchSnapshot('pergunta de apagar')
  })

  it('no navegador (sem disco): a linha sem Mover', () => {
    act(() => root.render(<TokenLibraryPanel {...props({ podeOrganizar: false })} />))
    expect(html()).toMatchSnapshot()
  })

  it('com as fichas da aventura: o "⋯" aberto e o "Criar ficha"', () => {
    act(() => root.render(<TokenLibraryPanel {...props({ fichas: fichas() })} />))
    expect(html()).toMatchSnapshot('em repouso')
    clicar('[aria-label="Mais ações de Goblin"]')
    expect(html()).toMatchSnapshot('menu do token aberto')
    act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    const nome = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.lb-acervo__nome')).find((b) => b.textContent?.includes('Goblin'))
    expect(nome).toBeDefined()
    act(() => nome?.click())
    expect(html()).toMatchSnapshot('criar ficha')
  })

  it('com as fichas, sem o sistema neste computador: o "Criar ficha" avisa e não cria', () => {
    act(() => root.render(<TokenLibraryPanel {...props({ fichas: fichas({ criarFichaDaPeca: undefined }) })} />))
    const nome = Array.from(document.body.querySelectorAll<HTMLButtonElement>('.lb-acervo__nome')).find((b) => b.textContent?.includes('Goblin'))
    act(() => nome?.click())
    expect(html()).toMatchSnapshot()
  })
})

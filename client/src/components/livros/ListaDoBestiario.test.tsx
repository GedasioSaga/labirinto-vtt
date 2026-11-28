import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { copiasForaDosMapas } from '../../lib/fichasNoAcervo'
import { novoPersonagem, type Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'

/**
 * A LISTA "MODELOS E VARIAÇÕES" do bestiário (pedido de 28/11/2026: "você não
 * ia remover as variações?"): a família vem fechada, a variação com nome fica
 * na lista e a cópia numerada vai para o subgrupo "cópias (N)"; o "Apagar
 * cópias que não estão em nenhum mapa" tira só a cópia sem token, e o Desfazer
 * a devolve no mesmo lugar e com o mesmo id. Os mapas e o disco são de mentira.
 */

let usadasNosMapas: ReadonlySet<string> = new Set()

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true, invoke: vi.fn(), convertFileSrc: (caminho: string) => caminho }))
vi.mock('../../stores/fichasNosMapasDaPasta', () => ({
  fichasNosMapasDaPasta: vi.fn(async () => ({ tipo: 'lido', usadas: usadasNosMapas, mapas: 2 })),
}))

const { ListaDoBestiario } = await import('./ListaDoBestiario')
const { useArrastoDoBestiario } = await import('./ArrastoDoBestiario')
const { useMundoDoLivroStore } = await import('../../stores/mundoDoLivroStore')
const { useToastStore } = await import('../../stores/toastStore')

function npc(id: string, nome: string, modeloId?: string): Personagem {
  const ficha = novoPersonagem(SISTEMA_ONE_PIECE, 'npc', nome)
  return { ...ficha, id, combate: modeloId === undefined ? { forca: 1 } : { forca: 1, modeloId } }
}

const CLAVA = npc('clava', 'Cavaleiro com Clava')
const MACA = npc('maca', 'Cavaleiro com Maça', 'clava')
const ESCUDO = npc('escudo', 'Cavaleiro com Escudo', 'clava')
const CLAVA_2 = npc('clava2', 'Cavaleiro com Clava 2', 'clava')
const CLAVA_3 = npc('clava3', 'Cavaleiro com Clava 3', 'clava')
const TODOS = [CLAVA, MACA, CLAVA_2, ESCUDO, CLAVA_3]

let disco: Personagem[] = []

function Lista({ deCombate }: { deCombate: readonly Personagem[] }) {
  const arrasto = useArrastoDoBestiario(deCombate)
  return <ListaDoBestiario deCombate={deCombate} escolhido={deCombate[0]} arrasto={arrasto} coluna={() => <span>×1</span>} idsNaArena={async () => []} />
}

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  disco = [...TODOS]
  usadasNosMapas = new Set()
  useToastStore.setState({ toasts: [] })
  useMundoDoLivroStore.setState({
    aberto: { sistemaId: 'sis', pastaId: 'pasta_1', origem: 'inicio' },
    // O disco de mentira: a mudança vale sobre a lista "gravada", como o `editarRpgDaPasta` de verdade.
    mudar: async (mudanca) => {
      disco = mudanca([...disco])
    },
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function botao(texto: string): HTMLButtonElement {
  const achado = Array.from(host.querySelectorAll('button')).find((candidato) => candidato.textContent?.trim() === texto)
  if (achado === undefined) throw new Error(`sem o botão "${texto}"`)
  return achado
}

async function clicar(el: HTMLElement): Promise<void> {
  await act(async () => {
    el.click()
  })
}

describe('lista do bestiário: cópias recolhidas', () => {
  it('a família vem fechada; aberta, a variação com nome aparece e a cópia numerada fica em "cópias (N)", como #2', async () => {
    act(() => root.render(<Lista deCombate={TODOS} />))
    expect(botao('4 variações').getAttribute('aria-expanded')).toBe('false')
    expect(host.textContent).not.toContain('Cavaleiro com Maça')

    await clicar(botao('4 variações'))
    expect(host.textContent).toContain('Cavaleiro com Maça')
    expect(host.textContent).toContain('Cavaleiro com Escudo')
    expect(botao('cópias (2)').getAttribute('aria-expanded')).toBe('false')
    expect(host.querySelector('[title="Cavaleiro com Clava 2"]')).toBeNull()

    await clicar(botao('cópias (2)'))
    const copia = host.querySelector('[title="Cavaleiro com Clava 2"]')
    expect(copia?.querySelector('[aria-hidden="true"]')?.textContent).toBe('#2')
    // A variação com nome não entra no subgrupo das cópias.
    expect(host.querySelector('.mu-bes-copias__caixa')?.textContent).not.toContain('Maça')
  })

  it('apaga só a cópia sem token em mapa nenhum, nunca a variação com nome; o Desfazer a devolve no lugar', async () => {
    usadasNosMapas = new Set([CLAVA_3.id])
    act(() => root.render(<Lista deCombate={TODOS} />))
    await clicar(botao('4 variações'))
    await clicar(botao('cópias (2)'))
    await clicar(botao('Apagar cópias que não estão em nenhum mapa'))

    expect(host.querySelector('.mu-bes-confirma')?.textContent).toContain('Apagar a cópia de Cavaleiro com Clava que não está em nenhum mapa? 1 fica: está num mapa.')
    await clicar(botao('Apagar 1 cópia'))
    expect(disco.map((ficha) => ficha.id)).toEqual(['clava', 'maca', 'escudo', 'clava3'])

    const aviso = useToastStore.getState().toasts.at(-1)
    expect(aviso?.text).toBe('Cavaleiro com Clava: 1 cópia apagada.')
    await act(async () => {
      aviso?.actions?.find((acao) => acao.label === 'Desfazer')?.run()
    })
    expect(disco.map((ficha) => ficha.id)).toEqual(['clava', 'maca', 'clava2', 'escudo', 'clava3'])

    // Pedida junto, a variação com nome não sai (nem fora dos mapas): só a cópia numerada.
    expect(copiasForaDosMapas(TODOS, ['maca', 'clava2'], new Set()).map((ficha) => ficha.id)).toEqual(['clava2'])
  })
})

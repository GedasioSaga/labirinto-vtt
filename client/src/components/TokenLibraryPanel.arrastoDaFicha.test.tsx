import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { novoPersonagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import type { PastaDoAcervo } from '../lib/tokenLibrary'
import { TokenLibraryPanel, type FichasDoAcervo } from './TokenLibraryPanel'

/**
 * ARRASTAR A FICHA DO ACERVO MOSTRA O FANTASMA (pedido de 28/11/2026: "tô
 * tentando puxar a ficha para o mapa, ela vai, mas não aparece a animação dele
 * vindo"). Desde que as fichas de NPC foram para o acervo (21/11), o gesto
 * punha o token mas o retrato que segue o ponteiro e o realce da casa de
 * destino nunca eram montados: o painel não punha na tela o `fantasma` do
 * `useArrastoDaLinha`, como a coluna dos jogadores sempre pôs.
 */

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const PASTAS: PastaDoAcervo[] = [{ id: 'npcs', nome: 'NPCs', recolhida: false }]

it('arrastar o nome da ficha passa o retrato e o nome dela ao ponteiro, acende a casa sob ele e some ao soltar no mapa', () => {
  const hector = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Hector'), id: 'p-hector' }
  const onSoltarNoMapa = vi.fn(() => true)
  const fichas: FichasDoAcervo = {
    personagens: [hector],
    lugares: {},
    contagem: { porFicha: new Map(), porFamilia: new Map() },
    vidaDe: () => null,
    acoes: { abrir: vi.fn(), porNoCentro: vi.fn(), copiar: vi.fn(() => null), mover: vi.fn(), apagar: vi.fn(), apagarCopias: vi.fn() },
    arrasto: { casaNaTela: (x, y) => ({ x, y, lado: 40, redonda: false }), tokenNaTela: () => null, onSoltarNoMapa },
    avisoDaMigracao: null,
    onEntendi: vi.fn(),
    pedidosDeMostrar: 0,
    sistemaId: SISTEMA_ONE_PIECE.id,
    fichaDaPeca: () => null,
    abrirFichaDaPeca: () => false,
  }
  act(() =>
    root.render(
      <TokenLibraryPanel
        itens={[]}
        pastas={PASTAS}
        aviso={null}
        podeOrganizar
        onPlace={vi.fn()}
        onDropOnMap={vi.fn(() => false)}
        onDelete={vi.fn()}
        onCriarPasta={vi.fn()}
        onMover={vi.fn()}
        onRecolherPasta={vi.fn()}
        onApagarPasta={vi.fn()}
        fichas={fichas}
      />,
    ),
  )
  const nome = container.querySelector<HTMLButtonElement>('[aria-label="Abrir a ficha de Hector"]')
  expect(nome).not.toBeNull()

  act(() => void nome?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, isPrimary: true, pointerId: 4, clientX: 10, clientY: 10 })))
  act(() => void window.dispatchEvent(new PointerEvent('pointermove', { pointerId: 4, clientX: 400, clientY: 300 })))

  const fantasma = document.body.querySelector<HTMLElement>('.lb-rpg__fantasma')
  expect(fantasma?.textContent).toContain('Hector')
  expect(fantasma?.style.transform).toContain('translate(400px, 300px)')
  const casa = document.body.querySelector<HTMLElement>('.lb-rpg__casa-alvo')
  expect(casa?.hidden).toBe(false)

  act(() => void window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 4, clientX: 400, clientY: 300 })))
  expect(onSoltarNoMapa).toHaveBeenCalledWith(hector, 400, 300)
  expect(document.body.querySelector('.lb-rpg__fantasma')).toBeNull()
  expect(document.body.querySelector('.lb-rpg__casa-alvo')).toBeNull()
})

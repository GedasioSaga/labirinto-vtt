/**
 * ÁGUA ALTA E BAIXA EM UM CLIQUE (pedido de 08/12/2026: "precisa ser algo que
 * dê para mudar rápido porque vou envolver isso com algumas válvulas"): a água
 * selecionada mostra "Subir a água" na cabeça, ao lado do Apagar; um clique a
 * põe na Alta, o botão vira "Baixar a água", e um Ctrl+Z desfaz.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { useMapStore } from '../../stores/mapStore'
import type { Agua } from '../../types/map'
import { BAIXAR_A_AGUA, CabecaDaSelecao, SUBIR_A_AGUA, acaoDoNivelDaAgua } from './CabecaDaSelecao'

const LAGO: Agua = { id: 'lago', tipo: 'lago', pontos: [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 200 }], cor: '#4b87a8', barra: true }

function lagoDaStore(): Agua | undefined {
  return useMapStore.getState().map.aguas?.find((a) => a.id === 'lago')
}

function Cabeca() {
  const agua = useMapStore((s) => s.map.aguas?.find((a) => a.id === 'lago'))
  const mudarAgua = useMapStore((s) => s.mudarAgua)
  return (
    <CabecaDaSelecao
      identidade={{ icon: 'agua', type: 'Água', name: null }}
      rotuloApagar="Apagar"
      onApagar={() => undefined}
      acoes={[]}
      notaDasAcoes={null}
      acaoRapida={agua === undefined ? undefined : acaoDoNivelDaAgua(agua, mudarAgua)}
    />
  )
}

function botao(texto: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll('button')].find((b) => b.textContent === texto)
}

describe('Subir a água / Baixar a água na cabeça da seleção', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    useMapStore.getState().loadMap({ ...createEmptyMap('m', 'M', 1000, 1000, 40), aguas: [LAGO] })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  it('um clique sobe, o botão vira Baixar, outro clique baixa, e um Ctrl+Z desfaz cada troca', () => {
    act(() => root.render(<Cabeca />))
    const subir = botao(SUBIR_A_AGUA)
    expect(subir, 'o botão está na cabeça, sem abrir menu').toBeDefined()
    act(() => subir?.click())
    expect(lagoDaStore()?.nivel).toBe('alta')
    const baixar = botao(BAIXAR_A_AGUA)
    expect(baixar).toBeDefined()
    act(() => useMapStore.getState().undo())
    expect(lagoDaStore()?.nivel).toBeUndefined()
    expect(botao(SUBIR_A_AGUA)).toBeDefined()
    act(() => useMapStore.getState().redo())
    act(() => botao(BAIXAR_A_AGUA)?.click())
    expect(lagoDaStore()).not.toHaveProperty('nivel')
    expect(useMapStore.getState().past.length).toBe(2)
  })
})

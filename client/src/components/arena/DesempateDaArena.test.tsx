/**
 * DADOS 3D, C1 (docs/design/dados-3d/PLANO.md): o desempate de iniciativa da Arena de testes rola na mesa 3D da tela da
 * Arena, com o mesmo componente do mapa do mestre (E9). O "Começar o teste" com dois Marinheiros (a mesma Agilidade)
 * grava os d20 no motor da Arena (`batalhaDaArena`); a caixa rola esses números, com o nome da carta da faixa embaixo.
 * Aberta com a luta já em andamento, a caixa não rola o que já estava gravado.
 * VERMELHO: com o `DesempateDaArena` que só reaproveita o `DesempateDoMestre` (a store da mesa, não a da Arena); a
 * saída está em tmp/dados-3d/vermelhos/C1-T1-desempateDaArena.log.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CENA_DA_ARENA } from '../../lib/arena/tipos'
import { ID_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { MARINHEIRO, VINCENT } from '../../lib/treino/fichasDeTreino.testkit'
import { batalhaDaArena, useArenaStore } from '../../stores/arenaStore'
import { DesempateDaArena } from './DesempateDaArena'

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** O arremesso cabe em ~1,1 s (E1); folga para o relógio do jsdom. */
const ATE_ASSENTAR_MS = 4_000
const CAIXA = '.dados3d-rolagens--desempate'

let root: Root | null = null
let container: HTMLDivElement | null = null

function montarAArena(): void {
  const arena = useArenaStore.getState()
  arena.abrir(ID_ONE_PIECE)
  arena.escolher(VINCENT.id, 'a')
  arena.escolher(MARINHEIRO.id, 'b', 2)
}

function montarACaixa(): void {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  act(() => root?.render(<DesempateDaArena />))
}

/** O d20 que o motor da Arena gravou para cada carta empatada. */
function d20sDoMotor(): Readonly<Record<string, number>> {
  return batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.turnos.d20 ?? {}
}

async function esperarUmaTarefa(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

afterEach(() => {
  act(() => root?.unmount())
  root = null
  container?.remove()
  container = null
  useArenaStore.getState().sair()
})

describe('C1: o desempate da Arena na mesa 3D', () => {
  it('o Começar com empate rola os d20 do motor da Arena, com o nome da carta da faixa embaixo de cada um', async () => {
    montarAArena()
    montarACaixa()
    expect(document.querySelector(`${CAIXA}[data-visivel="1"]`), 'antes do Começar, nenhuma caixa').toBeNull()

    act(() => {
      expect(useArenaStore.getState().lutar([VINCENT, MARINHEIRO])).toBe(true)
    })
    await esperarUmaTarefa()

    const doMotor = d20sDoMotor()
    expect(Object.keys(doMotor), 'os dois Marinheiros empatam na Agilidade').toHaveLength(2)
    const caixa = document.querySelector<HTMLElement>(`${CAIXA}[data-visivel="1"]`)
    expect(caixa, 'o desempate da Arena deveria rolar numa caixa com a mesa 3D').not.toBeNull()
    if (caixa === null) return
    expect(caixa.querySelector('.dados3d-mesa'), 'a caixa tem a mesa 3D').not.toBeNull()
    const nomes = [...caixa.querySelectorAll('.dados3d-rolagens__valor small')].map((nome) => nome.textContent)
    // As cópias da Arena já nascem com nome próprio ("Marinheiro", "Marinheiro 2"), o mesmo da carta da faixa.
    expect(nomes.sort()).toEqual(['Marinheiro', 'Marinheiro 2'])

    // A mesa só encena: o número que a conta mostra depois de assentar é o que o motor gravou para aquela carta.
    await vi.waitFor(() => expect(caixa.dataset.fase).toBe('pronto'), { timeout: ATE_ASSENTAR_MS, interval: 50 })
    const naConta = Object.fromEntries([...caixa.querySelectorAll<HTMLElement>('[data-carta]')].map((valor) => [valor.dataset.carta, Number(valor.querySelector('b')?.textContent)]))
    expect(naConta).toEqual(doMotor)
  })

  it('aberta com a luta já em andamento, a caixa não rola o que já estava gravado', async () => {
    montarAArena()
    expect(useArenaStore.getState().lutar([VINCENT, MARINHEIRO])).toBe(true)
    expect(Object.keys(d20sDoMotor())).toHaveLength(2)
    montarACaixa()
    await esperarUmaTarefa()
    expect(document.querySelector(`${CAIXA}[data-visivel="1"]`)).toBeNull()
  })
})

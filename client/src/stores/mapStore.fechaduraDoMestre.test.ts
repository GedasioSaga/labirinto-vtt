import { beforeEach, describe, expect, it } from 'vitest'
import type { DoorState, Wall } from '../types/map'
import { useFechaduraDoMestreStore } from './fechaduraDoMestreStore'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

/**
 * A FICHA ARRASTADA CONTRA A PORTA TRANCADA COM FECHADURA (decisão do dono, 01/12/2026: "Minigame com a ficha"). O
 * aviso de antes mandava desligar "Trancada", que era o caminho de abrir direto e pular o minigame; agora ele oferece
 * "Tentar abrir" com a ficha arrastada. A porta sem fechadura segue com o aviso de sempre.
 */
function parede(id: string, y1: number, y2: number, door: DoorState | null = null): Wall {
  return { id, x1: 200, y1, x2: 200, y2, blocksLight: true, blocksMove: true, door }
}

/** `vao`: o id da porta (cada teste a sua: o aviso igual da mesma porta não repete por alguns segundos). */
function comPorta(door: DoorState, vao = 'vao'): void {
  useMapStore.setState({
    map: {
      ...useMapStore.getState().map,
      walls: [parede('acima', 0, 80), parede(vao, 80, 120, door), parede('abaixo', 120, 400)],
      tokens: [{ id: 'f', characterId: null, name: 'Vincent G.', x: 100, y: 100, size: 1, image: null }],
      regions: [],
      floor: [],
      lights: [],
    },
    selection: [],
    past: [],
    future: [],
  })
}

describe('mapStore: a ficha barrada pela porta trancada com fechadura', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] })
    useFechaduraDoMestreStore.setState({ pedido: null })
  })

  it('o aviso oferece "Tentar abrir" com a ficha arrastada, e não manda desligar "Trancada"', () => {
    comPorta({ open: false, locked: true, kind: 'normal', fechadura: { tipo: 'lockpick', dificuldade: 'facil' } })
    useMapStore.getState().moveTokenLive('f', 300, 100)
    expect(useMapStore.getState().map.walls.find((w) => w.id === 'vao')?.door).toMatchObject({ open: false, locked: true })
    const [aviso] = useToastStore.getState().toasts
    expect(aviso?.text).not.toContain('Desligue')
    const tentar = aviso?.actions?.find((a) => a.label === 'Tentar abrir')
    expect(tentar, 'o aviso deveria ter "Tentar abrir"').toBeDefined()
    tentar?.run()
    expect(useFechaduraDoMestreStore.getState().pedido).toMatchObject({ wallId: 'vao', fichas: ['f'] })
  })

  it('sem fechadura, o aviso de sempre (o cadeado é só do mestre)', () => {
    comPorta({ open: false, locked: true, kind: 'normal' }, 'vao-sem-fechadura')
    useMapStore.getState().moveTokenLive('f', 300, 100)
    const [aviso] = useToastStore.getState().toasts
    expect(aviso?.text).toContain('Desligue')
    expect(aviso?.actions).toBeUndefined()
  })
})

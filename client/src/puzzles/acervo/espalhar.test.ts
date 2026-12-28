import { beforeEach, describe, expect, it } from 'vitest'
import { novoItemDoCatalogo } from '../../lib/acervoDeItens'
import { createEmptyMap } from '../../lib/mapFactory'
import type { ItemParaElas } from '../../regras/itemDoAcervoParaElas'
import { useMapStore } from '../../stores/mapStore'
import { pecasNoChao, type PecaAPor } from './espalhar'

/** "Pôr todas no mapa": espalhadas sem se cobrir, e um Ctrl+Z só tira todas. */
const LADO = 64
const placa = (n: number): PecaAPor => ({ item: { ...novoItemDoCatalogo('Peça de puzzle'), id: `item_placa_dragao_bronze_${n}`, nome: `Placa ${n}` }, quantas: 1 })
const tabuas: PecaAPor = { item: { ...novoItemDoCatalogo('Peça de puzzle'), id: 'barco-material-tabua', nome: 'Tábua', empilhavel: true }, quantas: 6 }

describe('pôr todas as peças no mapa', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('m', 'Farol', 1280, 960, LADO)))

  it('nenhuma cobre a outra nem o que já está ali, e o Ctrl+Z tira todas de uma vez', () => {
    let n = 0
    const novoId = () => `p${(n += 1)}`
    const centro = { x: 640, y: 480 }
    const store = useMapStore.getState()
    // Peças de puzzle comuns, sem verbete do Prelúdio: vão como são.
    const paraElas: ItemParaElas = (item) => item
    store.addProps(pecasNoChao(Array.from({ length: 12 }, (_, i) => placa(i)), centro, LADO, [], true, novoId, paraElas))
    const primeiras = useMapStore.getState().map.props
    // A segunda leva no mesmo lugar da vista não cai em cima da primeira.
    useMapStore.getState().addProps(pecasNoChao([...Array.from({ length: 40 }, (_, i) => placa(i)), tabuas], centro, LADO, primeiras, false, novoId, paraElas))
    const props = useMapStore.getState().map.props
    expect(props).toHaveLength(12 + 41)
    const cobertas = props.flatMap((a, i) => props.slice(i + 1).filter((b) => Math.abs(a.x - b.x) < LADO && Math.abs(a.y - b.y) < LADO))
    expect(cobertas).toEqual([])
    expect(primeiras.every((prop) => prop.secret === true) && props.slice(12).every((prop) => prop.secret === undefined)).toBe(true)
    expect(props.at(-1)?.item?.quantidade).toBe(6)

    useMapStore.getState().undo()
    expect(useMapStore.getState().map.props).toHaveLength(12)
    useMapStore.getState().undo()
    expect(useMapStore.getState().map.props).toHaveLength(0)
  })
})

import { describe, expect, it } from 'vitest'
import type { EstadoDoMundo } from '../lib/estadoDoMundo'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import type { GatilhoDoMundo, MapData, Pin, Prop } from '../types/map'
import { useMapStore } from './mapStore'

/**
 * PASSAR PARA A LISTA (20/12/2026): o botão da seção "Muda o mundo" tira a ligação antiga (`mudaOMundo`) e põe o passo
 * em "Ao acionar" (`automacao`) num passo só do Ctrl+Z, no pino Alavanca e no objeto. O Ctrl+Z devolve os dois juntos,
 * e o disco guarda a lista nova sem a ligação antiga.
 */
const ENERGIA = 'estado_energia'
const ESTADOS: EstadoDoMundo[] = [{ id: ENERGIA, nome: 'Energia', valores: ['Ligada', 'Desligada'], atual: 'Ligada' }]
const GATILHO: GatilhoDoMundo = { estadoId: ENERGIA, valor: 'Desligada', perguntar: true, deNovo: 'volta' }

function mapaComAsDuas(): MapData {
  const pino: Pin = { id: 'chave', x: 25, y: 25, kind: 'alavanca', description: 'Chave geral', image: null, mudaOMundo: GATILHO }
  const roda: Prop = { id: 'roda', src: '', x: 200, y: 200, width: 50, height: 50, linkedMapPath: null, mobilia: 'manivelaDeValvula', mudaOMundo: { ...GATILHO, perguntar: false } }
  return { ...createEmptyMap('map_passar', 'Térreo', 1000, 1000, 50), pins: [pino], props: [roda] }
}

const s = () => useMapStore.getState()
const pino = () => s().map.pins.find((p) => p.id === 'chave')
const roda = () => s().map.props.find((p) => p.id === 'roda')

describe('passarParaALista: a ligação antiga vira o primeiro passo de Ao acionar', () => {
  it('no pino e no objeto: um passo do Ctrl+Z cada, a ligação antiga sai, o passo entra, o Ctrl+Z devolve os dois e o disco guarda a lista', () => {
    s().loadMap(mapaComAsDuas())
    const passos = s().past.length

    expect(s().passarParaALista({ tipo: 'pino', id: 'chave' }, ESTADOS)).toBe('passou')
    expect(s().past.length, 'um passo do Ctrl+Z').toBe(passos + 1)
    expect(pino()?.mudaOMundo).toBeUndefined()
    expect(Object.keys(pino() ?? {}), 'a chave sai do pino, não fica undefined').not.toContain('mudaOMundo')
    expect(pino()?.automacao?.efeitos).toEqual([{ tipo: 'estado', ligado: true, alvo: ENERGIA, valor: 'Desligada' }])
    expect(pino()?.automacao?.quem, 'o "Perguntar antes" vira o pedido de aprovação').toBe('aprova')

    expect(s().passarParaALista({ tipo: 'objeto', id: 'roda' }, ESTADOS)).toBe('passou')
    expect(s().past.length).toBe(passos + 2)
    expect(roda()?.mudaOMundo).toBeUndefined()
    expect(roda()?.automacao?.quem, 'sem "Perguntar antes", roda sozinho').toBe('sozinho')

    const relido = deserializeMap(serializeMap(s().map))
    expect(relido.pins[0]?.mudaOMundo, 'o disco não traz a ligação antiga de volta').toBeUndefined()
    expect(relido.pins[0]?.automacao?.efeitos.length).toBe(1)

    expect(s().passarParaALista({ tipo: 'pino', id: 'chave' }, ESTADOS), 'sem ligação antiga, nada a passar').toBeNull()
    expect(s().past.length, 'e nada gasta passo').toBe(passos + 2)

    s().undo()
    expect(roda()?.mudaOMundo, 'o Ctrl+Z devolve a ligação da roda').toEqual({ ...GATILHO, perguntar: false })
    expect(roda()?.automacao).toBeUndefined()
    s().undo()
    expect(pino()?.mudaOMundo, 'e a do pino').toEqual(GATILHO)
    expect(pino()?.automacao).toBeUndefined()
    expect(s().past.length).toBe(passos)
  })
})

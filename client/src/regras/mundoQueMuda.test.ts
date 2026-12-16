import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { aplicarEstadoNoMapa, comValorAtual, type EstadoDoMundo } from '../lib/estadoDoMundo'
import type { DoorState, Light, MapData, Pin, Prop } from '../types/map'
import { gatilhoDepois, novoGatilho, objetoMudaOMundo, proximaMudanca, type GatilhoDoMundo } from './mundoQueMuda'

/**
 * O MUNDO QUE MUDA (ideia 8): o gatilho, pino de alavanca ou objeto, troca o estado e o mundo muda. A "Chave geral"
 * do protótipo: Energia Ligada → Desligada tranca a porta da cozinha e apaga a luz do salão; puxar de novo volta.
 */
const ENERGIA = 'estado_energia'

const porta: DoorState = {
  open: true,
  locked: false,
  kind: 'normal',
  porEstado: { estadoId: ENERGIA, efeitos: [{ valor: 'Ligada', efeito: 'aberta' }, { valor: 'Desligada', efeito: 'trancada' }] },
}
const luz: Light = {
  id: 'luz_salao', x: 100, y: 100, radius: 200, color: '#ffeecc', intensity: 1,
  porEstado: { estadoId: ENERGIA, efeitos: [{ valor: 'Ligada', efeito: 'acesa' }, { valor: 'Desligada', efeito: 'apagada' }] },
} as Light // a luz mínima do teste: o resto dos campos é desenho, que a regra não lê

function mapaDaChaveGeral(gatilho: GatilhoDoMundo): MapData {
  const pino: Pin = { id: 'chave', x: 25, y: 25, kind: 'alavanca', description: 'Chave geral', image: null, mudaOMundo: gatilho }
  const roda = { id: 'roda', src: '', x: 200, y: 200, width: 50, height: 50, linkedMapPath: null, mobilia: 'manivelaDeValvula', mudaOMundo: gatilho } as Prop // só os campos que a regra e o disco leem
  return {
    ...createEmptyMap('map_chave', 'Térreo', 1000, 1000, 50),
    walls: [{ id: 'porta_cozinha', x1: 0, y1: 0, x2: 50, y2: 0, blocksLight: true, blocksMove: true, door: porta }],
    lights: [luz],
    pins: [pino],
    props: [roda],
  }
}

describe('o mundo que muda pelo pino e pelo objeto', () => {
  it('a puxada troca o estado, o mundo obedece, puxar de novo volta, e o disco guarda a ligação', () => {
    let estados: EstadoDoMundo[] = [{ id: ENERGIA, nome: 'Energia', valores: ['Ligada', 'Desligada', 'Emergência'], atual: 'Ligada' }]
    let gatilho = novoGatilho(ENERGIA, 'Desligada')
    let mapa = mapaDaChaveGeral(gatilho)

    // A ida: Ligada → Desligada. A porta tranca e a luz apaga.
    const ida = proximaMudanca(gatilho, estados)
    expect(ida).toEqual({ estadoId: ENERGIA, valor: 'Desligada', antes: 'Ligada', volta: false })
    if (!('valor' in ida)) throw new Error('a ida tinha de mudar o mundo')
    estados = comValorAtual(estados, ida.estadoId, ida.valor) ?? estados
    mapa = aplicarEstadoNoMapa(mapa, ida.estadoId, ida.valor)
    gatilho = gatilhoDepois(gatilho, ida)
    expect(mapa.walls[0].door).toMatchObject({ open: false, locked: true })
    expect(mapa.lights[0].apagada).toBe(true)

    // A volta: o mundo já está em Desligada, a mesma alavanca devolve o valor de antes.
    const volta = proximaMudanca(gatilho, estados)
    expect(volta).toEqual({ estadoId: ENERGIA, valor: 'Ligada', antes: 'Desligada', volta: true })
    if (!('valor' in volta)) throw new Error('a volta tinha de mudar o mundo')
    mapa = aplicarEstadoNoMapa(mapa, volta.estadoId, volta.valor)
    expect(mapa.walls[0].door).toMatchObject({ open: true, locked: false })
    expect(mapa.lights[0].apagada).not.toBe(true)

    // "Uma vez só": a segunda puxada não faz nada. Estado apagado: a ligação fica solta, sem quebrar.
    const umaVez: GatilhoDoMundo = { ...novoGatilho(ENERGIA, 'Emergência'), deNovo: 'nada' }
    const usada = proximaMudanca(umaVez, estados)
    if (!('valor' in usada)) throw new Error('a primeira puxada vale')
    expect(proximaMudanca(gatilhoDepois(umaVez, usada), estados)).toEqual({ nada: 'gasto' })
    expect(proximaMudanca(gatilho, [])).toEqual({ nada: 'sem-estado' })

    // O objeto é gatilho só nos tipos do catálogo que servem para isso.
    expect(objetoMudaOMundo('manivelaDeValvula')).toBe(true)
    expect(objetoMudaOMundo('cadeira')).toBe(false)

    // O disco: a ligação do pino e a do objeto (com o valor de antes guardado) voltam iguais; a torta sai e o resto abre.
    mapa = { ...mapa, pins: [{ ...mapa.pins[0], mudaOMundo: gatilho }], props: [{ ...mapa.props[0], mudaOMundo: gatilho }] }
    const lido = deserializeMap(serializeMap(mapa))
    expect(lido.pins[0].mudaOMundo).toEqual(gatilho)
    expect(lido.props[0].mudaOMundo).toEqual(gatilho)
    const torto = JSON.parse(serializeMap(mapa)) as { pins: Record<string, unknown>[]; props: Record<string, unknown>[] }
    torto.pins[0].mudaOMundo = { estadoId: '', valor: 7 }
    torto.props[0].mudaOMundo = 'Desligada'
    const lidoTorto = deserializeMap(JSON.stringify(torto))
    expect(lidoTorto.pins[0].mudaOMundo).toBeUndefined()
    expect(lidoTorto.props[0]).not.toHaveProperty('mudaOMundo')
    expect(lidoTorto.pins[0].kind).toBe('alavanca')
  })
})

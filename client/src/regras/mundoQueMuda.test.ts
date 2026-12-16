import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { aplicarEstadoNoMapa, comValorAtual, type EstadoDoMundo } from '../lib/estadoDoMundo'
import type { DoorState, GatilhoDoMundo, Light, MapData, Pin, Prop, Region, Wall } from '../types/map'
import { coisasQueMudaram, gatilhoDepois, linhaDaCoisa, novoGatilho, objetoMudaOMundo, PERCEBEM_PADRAO, proximaMudanca, quemFicaPreso, recadosDaFicha } from './mundoQueMuda'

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

  it('cada ficha percebe só o que viu ou ouviu, o mestre lê a lista e quem fica presa', () => {
    // O Salão (com a Entrada embaixo, sem parede) e a Cozinha, ligados por uma porta que tranca; o Téo está na Cozinha,
    // atrás de um biombo: ouve a porta e não a vê. A porta secreta do fundo também obedece, e nunca vira recado.
    const G = 50
    const sala = (id: string, nome: string, x1: number, y1: number, x2: number, y2: number): Region => ({ id, tag: 'sala', fillColor: '#444', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, points: [{ x: x1 * G, y: y1 * G }, { x: x2 * G, y: y1 * G }, { x: x2 * G, y: y2 * G }, { x: x1 * G, y: y2 * G }] })
    const parede = (id: string, x1: number, y1: number, x2: number, y2: number, door: DoorState | null = null): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door })
    const antes: MapData = {
      ...createEmptyMap('map_predio', 'Térreo', 14, 10, G),
      regions: [sala('salao', 'Salão', 0, 0, 6, 7), sala('entrada', 'Entrada', 0, 7, 6, 10), sala('cozinha', 'Cozinha', 6, 0, 14, 10)],
      walls: [parede('cima', 6, 0, 6, 4), parede('porta', 6, 4, 6, 5, porta), parede('baixo', 6, 5, 6, 10), parede('biombo', 9, 0, 9, 8), parede('secreta', 14, 8, 14, 9, { ...porta, secret: true })],
      lights: [{ ...luz, x: 3 * G, y: 3 * G, radius: 4 * G }],
    }
    const depois = aplicarEstadoNoMapa(antes, ENERGIA, 'Desligada')

    const coisas = coisasQueMudaram(antes, depois)
    expect(coisas.map(linhaDaCoisa)).toEqual(['Porta entre Salão e Cozinha tranca', 'Porta (Cozinha) tranca', 'Luz (Salão) apaga'])
    expect(coisasQueMudaram(antes, antes)).toEqual([])

    // A Lara vê a porta e está na luz: a porta primeiro, a luz apaga depois. O Téo só ouve. Longe, nada.
    const lara = { x: 4.5 * G, y: 4.5 * G, piso: 0 }
    const teo = { x: 10.5 * G, y: 4.5 * G, piso: 0 }
    const longe = { x: 13.5 * G, y: 1.5 * G, piso: 0 }
    expect(recadosDaFicha(coisas, lara, G, () => true)).toEqual(['Uma porta trancou.', 'A luz apagou.'])
    expect(recadosDaFicha(coisas, teo, G, () => false)).toEqual(['Você ouve uma tranca.'])
    expect(recadosDaFicha(coisas, longe, G, () => false), 'nem viu nem ouviu').toEqual([])
    expect(recadosDaFicha(coisas, { ...lara, piso: 1 }, G, () => true), 'outro andar não percebe').toEqual([])
    // As opções do mestre (Livro › Aventura › O que os jogadores percebem): luz desligada não avisa; até 0 casas, não ouvem.
    expect(recadosDaFicha(coisas, lara, G, () => true, { ...PERCEBEM_PADRAO, luz: false }), 'luz desligada').toEqual(['Uma porta trancou.'])
    expect(recadosDaFicha(coisas, teo, G, () => false, { ...PERCEBEM_PADRAO, ouvirCasas: 0 }), 'ouvem portas até 0').toEqual([])
    for (const linha of [...recadosDaFicha(coisas, lara, G, () => true), ...recadosDaFicha(coisas, teo, G, () => false)]) {
      for (const segredo of ['Energia', 'Desligada', 'Cozinha', 'Salão', 'entre']) expect(linha, segredo).not.toContain(segredo)
    }

    // Quem fica presa: o Téo não sai mais da Cozinha; a Lara ainda vai à Entrada. Já presa antes não conta.
    expect(quemFicaPreso(antes, depois, [{ ...lara, nome: 'Lara' }, { ...teo, nome: 'Téo' }])).toEqual(['Téo fica presa na Cozinha'])
    expect(quemFicaPreso(depois, depois, [{ ...teo, nome: 'Téo' }])).toEqual([])
  })
})

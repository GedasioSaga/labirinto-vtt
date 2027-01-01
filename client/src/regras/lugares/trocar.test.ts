/**
 * Mudar a cor e a gente de um lugar já posto, sem refazer: o que o mestre mexeu fica. E a conta que o aviso de refazer mostra: as peças mexidas e o que
 * o mestre prendeu a elas.
 */
import { describe, expect, it } from 'vitest'
import { buildPin } from '../../lib/fabricaDoMapa/pinos'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import { TIPOS_DE_LUGAR, type EscolhasDoLugar, type LugarNoMapa } from '../../types/mapa/lugares'
import { comOLugar, pecasMexidas, refeito } from './montar'
import { trocado } from './trocar'

const NO_CANTO = [20, 20] as const // as const: o canto é um par
const doLugar = ({ lugares }: MapData): LugarNoMapa => {
  const lugar = lugares?.[0]
  if (lugar === undefined) throw new Error('o lugar saiu da lista')
  return lugar
}
/** As peças de desenho do lugar pelo número delas na lista, sem os ids. */
const objetosDele = (map: MapData): (readonly [n: number, peca: object])[] => {
  const porId = new Map(map.props.map((p) => [p.id, p]))
  return doLugar(map).pecas.flatMap(({ tipo, id }, n) => {
    const prop = tipo === 'objeto' ? porId.get(id) : undefined
    return prop === undefined ? [] : [[n, { ...prop, id: '' }] as const] // as const: um par, e não uma lista
  })
}

describe('mudar um lugar depois de pronto', () => {
  it.each(TIPOS_DE_LUGAR)('%s: conta as peças mexidas, e a cor e a gente trocam sem apagar a mão do mestre', (tipo) => {
    let n = 0
    const novoId = (): string => `p${(n += 1)}`
    const escolhas: EscolhasDoLugar = { tipo, tamanho: 'medio', cor: 'vinho', entrada: 1, gente: 'media', semente: 7 }
    const limpo = createEmptyMap('m', 'm', 160, 160, 64)
    const posto = comOLugar(limpo, 0, escolhas, { em: NO_CANTO }, novoId, { nome: 'NOME DELE' })
    if (posto === null) throw new Error('o lugar não coube')
    expect(pecasMexidas(posto.map, posto.lugar), 'recém-posto').toBe(0)

    const soltos = posto.lugar.pecas.filter((p) => p.tipo === 'objeto' && p.id !== posto.lugar.placa)
    const [puxado, apagado] = [soltos[0].id, soltos[soltos.length - 1].id]
    const mexido: MapData = { ...posto.map, props: posto.map.props.filter((p) => p.id !== apagado).map((p) => (p.id === puxado ? { ...p, x: p.x + 40 } : p)) }
    expect(pecasMexidas(mexido, posto.lugar), 'uma puxada e uma apagada').toBe(2)

    const feito = trocado(mexido, posto.lugar, { cor: 'azul', gente: 'cheia' }, novoId)
    if (feito === null) throw new Error('não trocou')
    const depois = doLugar(feito.map)
    expect(depois).toMatchObject({ id: posto.lugar.id, x: posto.lugar.x, y: posto.lugar.y, cor: 'azul', gente: 'cheia' })
    expect(pecasMexidas(feito.map, depois), 'a mão do mestre continua lá').toBe(2)
    const semGente = ({ pecas }: LugarNoMapa): readonly object[] => pecas.filter((p) => p.tipo !== 'gente')
    expect(semGente(depois)).toEqual(semGente(posto.lugar))

    const novo = comOLugar(limpo, 0, { ...escolhas, cor: 'azul', gente: 'cheia' }, { em: NO_CANTO }, novoId, { nome: 'NOME DELE' })
    if (novo === null) throw new Error('o lugar não coube')
    const quePuxou = posto.lugar.pecas.findIndex((p) => p.id === puxado)
    const deUmNovo = new Map(objetosDele(novo.map))
    for (const [i, prop] of objetosDele(feito.map)) if (i !== quePuxou) expect(prop).toEqual(deUmNovo.get(i))
    expect(feito.map.gente?.length).toBe(novo.map.gente?.length)
    expect(feito.map.gente?.map((a) => a.quantidade)).toEqual(novo.map.gente?.map((a) => a.quantidade))
  })

  it('o que o mestre pôs numa Sala do lugar continua nela enquanto a planta é a mesma, e entra na conta quando se perde', () => {
    let n = 0
    const novoId = (): string => `p${(n += 1)}`
    const posto = comOLugar(createEmptyMap('m', 'm', 160, 160, 64), 0, { tipo: 'museu', tamanho: 'grande', cor: 'vinho', entrada: 0, gente: 'media', semente: 7 }, { em: NO_CANTO }, novoId)
    if (posto === null) throw new Error('o museu não coube')
    const { lugar } = posto
    const porta = posto.map.walls.find((w) => w.door !== null && w.regionId !== undefined)
    const sala = porta?.regionId ?? ''
    const map: MapData = {
      ...posto.map,
      gente: [...(posto.map.gente ?? []), { id: 'gente-dele', sala, quantidade: 3 }], gatilhos: [{ id: 'gatilho-dele', kind: 'alarme', regionId: sala, revealed: false }],
      hazards: [{ id: 'fumaca-dele', kind: 'fumaca', roomIds: [sala] }], perigos: [{ id: 'fogo-dele', tipo: 'fogo', salas: [sala] }],
      pins: [{ ...buildPin('alavanca-dele', { x: 100, y: 100 }, 'alavanca'), portaLigada: porta?.id }],
    }
    // A alavanca é da porta, e a porta nasce outra; o resto é da Sala.
    expect([{ entrada: 1 as const }, { hora: 'noite' as const }, {}, { tamanho: 'pequeno' as const }, { semente: 8 }, undefined].map((muda) => pecasMexidas(map, lugar, false, muda))).toEqual([1, 1, 1, 5, 5, 5]) // as const: valores das listas do tipo

    const salasDe = (m: MapData): string[] => doLugar(m).pecas.filter((p) => p.tipo === 'sala').map((p) => p.id)
    const virado = refeito(map, lugar.id, { entrada: 1 }, novoId)?.map ?? expect.fail('não virou')
    expect(salasDe(virado)).toEqual(salasDe(map))
    expect(virado.regions.map((r) => r.id)).toEqual(salasDe(map))
    expect(virado.regions[0].points).not.toEqual(map.regions[0].points)
    expect(virado.walls.filter((w) => w.regionId === sala).length).toBe(map.walls.filter((w) => w.regionId === sala).length)
    expect([virado.gente?.length, virado.gente?.find((a) => a.id === 'gente-dele'), virado.gatilhos, virado.hazards, virado.perigos]).toEqual([map.gente?.length, { id: 'gente-dele', sala, quantidade: 3 }, map.gatilhos, map.hazards, map.perigos])
    expect(virado.gente?.every((a) => a.mancha !== undefined || virado.regions.some((r) => r.id === a.sala))).toBe(true)
    expect(pecasMexidas({ ...virado, pins: [] }, doLugar(virado)), 'só o que está na Sala').toBe(4)

    const menor = refeito(map, lugar.id, { tamanho: 'pequeno' }, novoId)?.map ?? expect.fail('não diminuiu')
    expect([menor.gatilhos, menor.gente?.some((a) => a.id === 'gente-dele'), salasDe(menor).some((id) => salasDe(map).includes(id))], 'outra planta, outras Salas').toEqual([undefined, false, false])
  })
})

/** Mudar a cor e a gente de um lugar já posto, sem refazer: o que o mestre mexeu fica. E a conta das peças mexidas, que o aviso de refazer mostra. */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import { TIPOS_DE_LUGAR, type EscolhasDoLugar, type LugarNoMapa } from '../../types/mapa/lugares'
import { comOLugar, pecasMexidas } from './montar'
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
})

import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { criarMovel } from '../../lib/mobilia'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import { ehCena, TIPOS_DE_CENA, type EscolhasDoLugar } from '../../types/mapa/lugares'

const G = 50
const store = () => useMapStore.getState()
const abrir = (map: MapData): void => useMapStore.setState({ map, pisoAtivo: 0, past: [], future: [] })
const escolhas = (tipo: EscolhasDoLugar['tipo']): EscolhasDoLugar => ({ tipo, tamanho: 'medio', cor: 'vinho', entrada: 0, gente: 'media', semente: 5, hora: 'dia' })
/** Um mapa pequeno com um objeto do mestre: nenhuma das quatro cabe nele sem que ele cresça. */
const DO_MESTRE: MapData = { ...createEmptyMap('m', 'Mapa', 30, 30, G), offFloor: 'free', props: [criarMovel('caixa', { x: 300, y: 300 }, G, 'caixa-dele')] }
const doDisco = (map: MapData): MapData => deserializeMap(serializeMap(map))

describe('as cenas prontas na lista dos lugares', () => {
  beforeEach(() => abrir(DO_MESTRE))

  it.each(TIPOS_DE_CENA)('%s: um Ctrl+Z tira tudo, o disco não conta como mexida, mudar a hora guarda o número, e Tirar devolve o mapa de antes', (tipo) => {
    const feita = store().porLugar(escolhas(tipo), { x: 300, y: 300 }, { nome: 'NOME DELE' })
    if (feita === null || feita === 'semEspaco') throw new Error(`${tipo} não entrou`)
    const { id } = feita.lugar
    expect([feita.lugar.nome, store().past.length, store().map.props[0]], 'com o nome dele, num passo só, e o que é dele fica').toEqual(['NOME DELE', 1, DO_MESTRE.props[0]])
    expect(feita.lugar.x, 'do lado do que é dele').toBeGreaterThan(300)

    abrir(doDisco(store().map))
    const salva = store().map.lugares?.find((l) => l.id === id)
    expect([salva?.nome, salva?.pos, salva?.cresceu, store().pecasMexidas(id)], 'salva e aberta').toEqual(['NOME DELE', feita.lugar.pos, feita.lugar.cresceu, 0])
    const cheio = store().map

    // A que já estava solta num mapa antigo continua solta: ninguém inventa um registro para ela.
    const antigo = { ...cheio, lugares: cheio.lugares?.filter((l) => !ehCena(l.tipo)) }
    expect([doDisco(antigo).lugares?.some((l) => ehCena(l.tipo)) ?? false, doDisco(antigo).props.length]).toEqual([false, cheio.props.length])

    const umaPeca = salva?.pecas.find((p) => p.tipo === 'objeto')?.id
    store().updateProp(umaPeca ?? '', { hidden: true })
    expect(store().pecasMexidas(id), 'uma peça mexida').toBe(1)
    store().undo()

    const denoite = store().refazerLugar(id, { hora: 'noite' })
    if (denoite === null || denoite === 'semEspaco' || denoite === 'comGente') throw new Error(`${tipo} não virou noite`)
    expect([denoite.lugar.id, denoite.lugar.nome, denoite.lugar.hora, store().map.periodoFixo, store().pecasMexidas(id)], 'de noite').toEqual([id, 'NOME DELE', 'noite', 'noite', 0])
    expect([denoite.lugar.x, denoite.lugar.y, store().map.width, store().map.props.length], 'no mesmo canto').toEqual([feita.lugar.x, feita.lugar.y, cheio.width, cheio.props.length])

    expect(store().tirarLugar(id)).toBe('saiu')
    expect(doDisco(store().map), 'tirada').toEqual(doDisco(DO_MESTRE))
    store().undo()
    store().undo()
    expect(store().map, 'e dois Ctrl+Z trazem de volta a de dia').toEqual(cheio)
  })
})

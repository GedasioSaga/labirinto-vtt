import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { criarMovel } from '../../lib/mobilia'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import { ehCena, TIPOS_DE_CENA, type EscolhasDoLugar, type LugarNoMapa } from '../../types/mapa/lugares'
import { lugaresDeDentro } from '../lugares/vivos'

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

  const daLista = (id: string): LugarNoMapa => store().map.lugares?.find((l) => l.id === id) ?? expect.fail('saiu da lista')
  /** Como na tela: o passo entra em levas, e a linha nova não pode faltar nem na primeira. */
  const refazerEmLevas = (id: string, muda: Partial<EscolhasDoLugar>): void => {
    expect(store().refazerLugar(id, muda, undefined, true)).toMatchObject({ lugar: { id } })
    while (store().proximaLeva());
  }

  it('a quadra refeita, de outra hora, e levada para outro canto guarda a estação e o trem do mestre na linha dela', () => {
    const feita = store().porLugar(escolhas('quadraDieselpunk'), { x: 300, y: 300 })
    if (feita === null || feita === 'semEspaco') throw new Error('a quadra não entrou')
    const { id } = feita.lugar
    const linha = store().map.trilhos?.[0].id ?? ''
    const cheio = store().map
    abrir({
      ...cheio, estacoes: [{ id: 'estacao-dele', nome: 'Central', trilho: linha, pos: 2, lado: 1, esperaS: 8 }],
      trens: [...(cheio.trens ?? []), { id: 'trem-dele', trilho: linha, pos: 0.5, sentido: 1, vagoes: [{ id: 'maquina-dele', tipo: 'diesel' }], velocidade: 4 }],
    })
    const doMestre = (): unknown => [store().map.estacoes?.map(({ id: e, trilho, pos }) => [e, trilho, pos]), store().map.trens?.filter((t) => t.id === 'trem-dele').map(({ trilho, pos }) => [trilho, pos])]
    const antes = [[['estacao-dele', linha, 2]], [[linha, 0.5]]]
    expect(doMestre()).toEqual(antes)
    refazerEmLevas(id, { hora: 'noite' })
    expect(doMestre(), 'de noite').toEqual(antes)
    expect(store().pecasMexidas(id), 'o trem da quadra que ficou de fora não é uma mudança dele').toBe(0)
    const { x } = daLista(id)
    expect(store().levarInteiro({ qual: 'lugar', id }, { dx: 9, dy: 4 }, false)).toBe('foi')
    expect([doMestre(), daLista(id).x], 'em outro canto').toEqual([antes, x + 9 * G])
  })

  it('o lugar de dentro levado para longe não é mais da cena: Tirar a cena o deixa, e o que ficou nela sai junto', () => {
    const feita = store().porLugar(escolhas('quadraDieselpunk'), { x: 300, y: 300 })
    if (feita === null || feita === 'semEspaco') throw new Error('a quadra não entrou')
    const { id } = feita.lugar
    const [levado, fica] = lugaresDeDentro(store().map, feita.lugar)
    const levar = (dx: number, dy: number): void => void expect(store().levarInteiro({ qual: 'lugar', id: levado.id }, { dx, dy }, false)).toBe('foi')
    levar(1, 0)
    expect(daLista(id).dentro, 'uma casa para o lado, ainda é dela').toEqual(feita.lugar.dentro)
    levar(200, 100)
    expect([daLista(id).dentro, store().pecasMexidas(id)], 'longe').toEqual([[fica.id], 1])
    expect(store().tirarLugar(id)).toBe('saiu')
    expect(store().map.lugares?.map((l) => l.id)).toEqual([levado.id])
  })
})

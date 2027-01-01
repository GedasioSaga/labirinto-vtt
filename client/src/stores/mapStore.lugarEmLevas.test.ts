import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Token } from '../types/map'
import type { EscolhasDoLugar } from '../types/mapa/lugares'
import { useMapStore } from './mapStore'

/**
 * O LUGAR PRONTO EM LEVAS: um passo só do desfazer, as salas e as paredes antes do que elas escondem, e no fim o mesmo mapa que entraria de uma vez.
 */

const G = 50
/** Quantos objetos entram num quadro. */
const POR_QUADRO = 24
const store = () => useMapStore.getState()
const abrir = (map: MapData): void => useMapStore.setState({ map, pisoAtivo: 0, past: [], future: [] })
const ana: Token = { id: 'ana', characterId: null, name: 'Ana', size: 1, image: null, x: G, y: G }
const vazio: MapData = { ...createEmptyMap('m', '', 90, 90, G), tokens: [ana] }
const escolhas = (tipo: EscolhasDoLugar['tipo']): EscolhasDoLugar => ({ tipo, tamanho: 'medio', cor: 'azul', entrada: 0, gente: 'media', semente: 41, chamines: 4 })

/** O mapa sem os ids sorteados: cada um vira a ordem em que aparece. */
function semSorteio(map: MapData): unknown {
  const vistos = new Map<string, string>()
  return JSON.parse(JSON.stringify(map).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, (id) => vistos.get(id) ?? (vistos.set(id, `id-${vistos.size}`), `id-${vistos.size - 1}`)))
}

const GESTOS = {
  fabricaDeMotores: (emPedacos: boolean) => void store().porLugar(escolhas('fabricaDeMotores'), { x: 40 * G, y: 40 * G }, undefined, emPedacos),
  bunker: (emPedacos: boolean) => void store().porLugar(escolhas('bunker'), { x: 40 * G, y: 40 * G }, undefined, emPedacos),
  arranhaCeu: (emPedacos: boolean) => void store().porLugar(escolhas('arranhaCeu'), { x: 40 * G, y: 40 * G }, undefined, emPedacos),
  quadra: (emPedacos: boolean) => void store().porLugar({ ...escolhas('quadraDieselpunk'), hora: 'noite' }, { x: 40 * G, y: 40 * G }, undefined, emPedacos),
  minaDeCarvao: (emPedacos: boolean) => void store().porLugar(escolhas('minaDeCarvao'), { x: 40 * G, y: 40 * G }, undefined, emPedacos),
  postoNaNevasca: (emPedacos: boolean) => void store().porLugar(escolhas('postoNaNevasca'), { x: 40 * G, y: 40 * G }, undefined, emPedacos),
  bairroDoGerador: (emPedacos: boolean) => {
    // Como no painel: a conta num quadro e as levas depois dela.
    store().adiantarLugar({ ...escolhas('bairroDoGerador'), hora: 'noite' }, { x: 40 * G, y: 40 * G })
    store().porLugar({ ...escolhas('bairroDoGerador'), hora: 'noite' }, { x: 40 * G, y: 40 * G }, undefined, emPedacos)
  },
} as const // as const: a chave é o nome que o erro mostra

describe('o lugar pronto, a quadra e o bairro em levas', () => {
  beforeEach(() => abrir(vazio))

  it('entram num passo só, as salas antes do que elas escondem, e terminam no mesmo mapa que entraria de uma vez', () => {
    // Com o chão do mestre embaixo: o do lugar entra na altura do material dele, e não no fim da lista.
    store().porLugar(escolhas('fabricaDeMotores'), { x: 20 * G, y: 20 * G })
    const doMestre = store().map
    for (const [nome, por] of Object.entries(GESTOS)) {
      abrir(doMestre)
      por(false)
      const deUmaVez = store().map
      abrir(doMestre)
      por(true)
      const novos = (m: MapData): number[] => [m.walls, m.props, m.plataformas ?? [], m.trens ?? []].map((lista, i) => lista.length - [doMestre.walls, doMestre.props, doMestre.plataformas ?? [], doMestre.trens ?? []][i].length)
      expect(novos(store().map), `${nome}: a primeira leva é só o terreno`).toEqual([0, 0, 0, 0])
      let levas = 1
      for (let falta = true; falta; levas += 1) {
        const [, antes] = novos(store().map)
        falta = store().proximaLeva()
        const [paredes, objetos, elevadores, trens] = novos(store().map)
        expect(objetos - antes, `${nome}: objetos num quadro`).toBeLessThanOrEqual(POR_QUADRO)
        expect(objetos + elevadores + trens === 0 || paredes > 0, `${nome}: peça antes da parede`).toBe(true)
        // Quem anda no meio não volta para trás.
        useMapStore.setState((s) => ({ map: { ...s.map, tokens: s.map.tokens.map((t) => ({ ...t, x: t.x + 1 })) } }))
      }
      expect(levas, nome).toBeGreaterThan(3)
      expect(store().map.tokens[0].x, nome).toBe(G + levas - 1)
      expect(semSorteio({ ...store().map, tokens: [ana] }), nome).toEqual(semSorteio(deUmaVez))
      expect(store().past.length, nome).toBe(1)
      store().undo()
      expect(store().map, nome).toEqual(doMestre)
    }
    // O desfazer no meio das levas tira tudo, e o refazer traz o lugar inteiro.
    GESTOS.fabricaDeMotores(true)
    store().undo()
    expect([store().map, store().proximaLeva()]).toEqual([doMestre, false])
    store().redo()
    expect(store().map.lugares?.map((l) => store().pecasMexidas(l.id))).toEqual([0, 0])
  })
})

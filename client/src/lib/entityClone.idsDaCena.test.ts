import { describe, expect, it } from 'vitest'
import { cloneSceneMap } from './entityClone'
import type { MapData } from '../types/map'
import type { CasaAberta } from '../types/mapa/cidade'
import { cenaQueApontaParaTudo } from './idsDaCopia.fixture'

/**
 * "DUPLICAR CENA" (22/12/2026, bug 37): toda sala, porta, objeto, luz e ficha da cópia ganha id novo. O fogo, a
 * armadilha, a esteira, a gente, a rotina do guarda e a alavanca continuavam apontando para os ids da cena original, que
 * a cópia não tem: na cópia nada queimava, disparava nem abria.
 */
describe('cloneSceneMap: tudo o que aponta para uma peça aponta para a da cópia', () => {
  it('nenhum campo da cópia cita um id da cena original, e a roda abre a porta da cópia', () => {
    const original = cenaQueApontaParaTudo()
    const copia = cloneSceneMap(original, 'map_copia', 'Cripta (cópia)', new Set())

    expect([...new Set(JSON.stringify(copia).match(/velho-\w+/g) ?? [])].sort()).toEqual([])
    const [sala, quarto] = copia.regions
    const porta = copia.walls.find((w) => w.door !== null)
    expect(copia.hazards?.[0]?.roomIds).toEqual([sala?.id, quarto?.id])
    expect(copia.tokens[0]?.vida?.dia?.dia.onde).toEqual({ t: 'sala', id: quarto?.id })
    expect(copia.props[0]?.automacao?.efeitos[0]?.alvo).toBe(porta?.id)
    expect(copia.pins[0]?.portaLigada).toBe(porta?.id)
    // A cena de origem não muda.
    expect(original).toEqual(cenaQueApontaParaTudo())
  })

  it('a casa aberta da cidade: a sala dela e o que já estava em cima do telhado são os da cópia', () => {
    const casa = (cena: MapData): readonly CasaAberta[] => [{ c: [1, 5, 5, 0, 0, 0, 0, 1, 0], sala: cena.regions[0].id, jaEstavam: [cena.props[0].id, cena.pins[0].id, cena.walls[0].id] }]
    const original = cenaQueApontaParaTudo()
    const copia = cloneSceneMap({ ...original, cidade: { grade: 64, proximo: 2, bairros: [], casas: [], quintal: [], abertas: casa(original) } }, 'map_copia', 'Vila (cópia)', new Set())
    expect(copia.cidade?.abertas).toEqual(casa(copia))
    expect(casa(copia)).not.toEqual(casa(original))
  })

  it('o cassino da cópia leva os ajustes; as fichas compradas e o pote ficam na original', () => {
    const contas = [{ de: 'p-ana', nome: 'Ana', compradas: 655, pilhas: 1 }]
    const original: MapData = { ...cenaQueApontaParaTudo(), cassino: { modo: 'moedas', comeca: 300, cotacao: 5, pote: 4200, contas } }
    const copia = cloneSceneMap(original, 'map_copia', 'Salão (cópia)', new Set())
    const compradas = [original, copia].flatMap((cena) => cena.cassino?.contas ?? []).reduce((soma, conta) => soma + (conta.compradas ?? 0), 0)
    expect(compradas, 'as mesmas 655, e não 1.310').toBe(655)
    expect(copia.cassino).toEqual({ modo: 'moedas', comeca: 300, cotacao: 5 })
    // Só com fichas, sem ajuste nenhum, a cópia sai como a cena em que ninguém jogou.
    expect(cloneSceneMap({ ...original, cassino: { pote: 4200, contas } }, 'map_copia', 'Salão (cópia)', new Set())).not.toHaveProperty('cassino')
  })
})

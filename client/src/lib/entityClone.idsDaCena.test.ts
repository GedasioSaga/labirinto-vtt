import { describe, expect, it } from 'vitest'
import { cloneSceneMap } from './entityClone'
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
})

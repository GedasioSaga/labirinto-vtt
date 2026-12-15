/**
 * CHUVA DE FOGO no recorte do jogador (mecânica 7, 15/12/2026): ele recebe só
 * a chave e a intensidade (o que vê cair). "Acende" e "Dano" são do mestre e
 * nunca saem, nem com o valor deles.
 */
import { describe, expect, it } from 'vitest'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import type { MapData } from '../types/map'

function campoEmChamas(): MapData {
  return {
    ...createEmptyMap('campo', 'Campo', 20, 20, 50),
    ambiente: { chuvaDeFogo: { ligada: true, intensidade: 80, acende: { ligado: true, aCadaS: 45 }, dano: { ligado: true, porTurno: 7 } } },
    tokens: [{ id: 'heroi', characterId: null, name: 'Ana', x: 200, y: 200, size: 1, image: null }],
  }
}

describe('filterMapForPlayer e a chuva de fogo', () => {
  it('vai só a chave e a intensidade; acende e dano ficam no mestre', () => {
    const view = filterMapForPlayer(campoEmChamas(), 'p1', { p1: ['heroi'] }, 700)
    expect(view.map.ambiente?.chuvaDeFogo).toEqual({ ligada: true, intensidade: 80 })
    const texto = JSON.stringify(view)
    for (const segredo of ['acende', 'aCadaS', 'porTurno', '"dano"']) expect(texto, segredo).not.toContain(segredo)
  })
})

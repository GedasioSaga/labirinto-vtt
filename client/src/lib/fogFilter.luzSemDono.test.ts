/**
 * A TOCHA DISTANTE NÃO DIZ QUEM A LEVA (0.6.39): vista de longe, a luz presa numa ficha sai só como ponto, sem o vínculo.
 * O id dela, porém, era o mesmo que o jogador já tinha recebido com o vínculo quando viu a ficha de perto, e isso bastava
 * para saber quem está lá longe.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from './mapFactory'
import { filterMapForPlayer } from './fogFilter'
import type { Light, MapData, Token } from '../types/map'

const ficha = (id: string, x: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y: 100, size: 1, image: null, ...extra })
const COM_TOCHA: Partial<Token> = { mochila: [{ id: 'vaga-da-tocha', nome: 'Tocha', acesa: true, luz: { cor: '#ffd29c', alcanceEmCasas: 3, forca: 0.8 } }] }
const PERTO = 200
const LONGE = 900

function recorte(xDoNpc: number, extra: Partial<Token> = {}, lights: Light[] = []): { lights: Light[]; tokens: string[] } {
  const map: MapData = { ...createEmptyMap('m', 'M', 40, 10, 50), tokens: [ficha('heroi', 100), ficha('capataz', xDoNpc, extra)], lights }
  const visto = filterMapForPlayer(map, 'p1', { p1: ['heroi'] }, 300).map
  return { lights: visto.lights, tokens: visto.tokens.map((t) => t.id) }
}

/** A tocha que o mestre prendeu no capataz, com "Vista de longe" ligado. */
const tochaPresa = (x: number): Light => ({ id: 'l-tocha', x, y: 100, radius: 150, color: '#ffcc66', intensity: 1, attachedTokenId: 'capataz', vistaDeLonge: true })

describe('a luz de quem o jogador não vê', () => {
  it('de longe chega o ponto, com outro id: nada o liga à ficha vista de perto', () => {
    const perto = recorte(PERTO, {}, [tochaPresa(PERTO)])
    const longe = recorte(LONGE, {}, [tochaPresa(LONGE)])

    // Controle: de perto a ficha sai e a luz é dela; de longe só o ponto sai.
    expect(perto.tokens).toContain('capataz')
    expect(perto.lights.map((l) => l.attachedTokenId)).toEqual(['capataz'])
    expect(longe.tokens).toEqual(['heroi'])
    expect(longe.lights).toHaveLength(1)
    expect(longe.lights[0].vistaDeLonge).toBe(true)

    expect(longe.lights[0].attachedTokenId).toBeUndefined()
    expect(longe.lights[0].id).not.toBe(perto.lights[0].id)
    expect(JSON.stringify(longe.lights)).not.toContain('l-tocha')
  })

  it('o id é o mesmo a cada recorte (a luz parada não pisca), e a luz sem dono guarda o dela', () => {
    const id = (): string => recorte(LONGE, {}, [tochaPresa(LONGE)]).lights[0].id
    expect(id()).toBe(id())
    const { attachedTokenId: _dono, ...solta } = tochaPresa(LONGE)
    expect(recorte(LONGE, {}, [solta]).lights.map((l) => l.id)).toEqual(['l-tocha'])
  })

  it('a luz do item acesa na mochila, com o id da ficha dentro do dela, só sai junto com a ficha', () => {
    expect(recorte(PERTO, COM_TOCHA).lights.map((l) => l.id)).toEqual(['item:capataz:vaga-da-tocha'])
    expect(recorte(LONGE, COM_TOCHA).lights).toEqual([])
  })
})

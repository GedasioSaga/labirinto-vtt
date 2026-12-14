import { describe, expect, it } from 'vitest'
import { torre } from './__fixtures__/hazardTower'
import { ambienteParaJogador, comAmbiente, lerAmbiente, lerAmbientePintado, particulasDoAmbiente } from './ambiente'
import { advanceHazard, hazardAreas, parsePlayerHazards, readHazards, setRoomHazardColor } from './hazards'
import { createEmptyMap } from './mapFactory'
import { comNeblina, lerNeblina, lerNeblinaPintada, neblinaParaJogador } from './neblina'

const ROXA = '#8a4fc4'
const passo = { id: 'a', tipo: 'pincel', forca: 0.6, raio: 20, pontos: [{ x: 10, y: 10 }, { x: 60, y: 10 }] } as const

describe('a cor da névoa, da fumaça e do perigo', () => {
  it('a cor boa fica no mapa e chega ao jogador; a torta sai sozinha, sem derrubar o resto', () => {
    expect(lerNeblina({ ligada: true, intensidade: 40, cor: ROXA.toUpperCase() })).toEqual({ ligada: true, intensidade: 40, cor: ROXA })
    expect(lerNeblina({ ligada: true, intensidade: 40, cor: 'url(x)' })).toEqual({ ligada: true, intensidade: 40 })
    // Pincel guarda a cor; a borracha não tem cor; fora da fumaça, o Ambiente também não.
    const [pincel, borracha] = lerNeblinaPintada([{ ...passo, cor: ROXA }, { ...passo, id: 'b', tipo: 'borracha', cor: ROXA }]) ?? []
    expect(pincel?.cor).toBe(ROXA)
    expect(borracha).not.toHaveProperty('cor')
    const pintado = lerAmbientePintado([{ ...passo, efeito: 'fumaca', cor: ROXA }, { ...passo, id: 'n', efeito: 'neve', cor: ROXA }]) ?? []
    expect(pintado.map((p) => p.cor)).toEqual([ROXA, undefined])
    // O recorte do jogador corta o caminho e leva a cor junto.
    const tudo = () => true
    const nada = () => false
    expect(neblinaParaJogador(pincel === undefined ? [] : [pincel], tudo, nada)?.[0]?.cor).toBe(ROXA)
    expect(ambienteParaJogador(pintado, tudo, nada)?.[0]?.cor).toBe(ROXA)
  })

  it('mexer na intensidade não perde a cor, "Normal" a tira, e a fumaça tingida não nasce dos fogos', () => {
    const base = createEmptyMap('m', 'm', 10, 10, 50)
    const tingida = comNeblina(base, { ligada: true, intensidade: 40, cor: ROXA })
    expect(comNeblina(tingida, { ligada: true, intensidade: 70 }).neblina?.cor).toBe(ROXA)
    expect(comNeblina(tingida, { ligada: true, intensidade: 40, cor: null }).neblina).not.toHaveProperty('cor')
    const gas = comAmbiente(base, { fumaca: { ligada: true, intensidade: 60, cor: ROXA } })
    expect(gas.particulas).toBeUndefined()
    expect(particulasDoAmbiente({ fumaca: { ligada: true, intensidade: 60 } })?.fumaca).toBeDefined()
    expect(comAmbiente(gas, { fumaca: { ligada: true, intensidade: 80 } }).ambiente?.fumaca).toEqual({ ligada: true, intensidade: 80, cor: ROXA })
    expect(lerAmbiente(gas.ambiente, undefined)).toEqual(gas.ambiente)
  })

  it('a cor do perigo vale para a zona inteira, anda com ela pela porta e vai ao jogador', () => {
    const map = torre({ hazards: readHazards([{ id: 'z', kind: 'fumaca', roomIds: ['sala-a'], cor: 'roxo' }]) })
    expect(map.hazards?.[0]).not.toHaveProperty('cor')
    const tingido = setRoomHazardColor(map, 'sala-a', ROXA)
    expect(setRoomHazardColor(tingido, 'sala-a', ROXA)).toBe(tingido)
    const areas = hazardAreas(advanceHazard(tingido, 'z'))
    expect(areas.map((a) => a.cor)).toEqual([ROXA, ROXA])
    expect(parsePlayerHazards(JSON.parse(JSON.stringify(areas)))?.map((a) => a.cor)).toEqual([ROXA, ROXA])
    expect(setRoomHazardColor(tingido, 'sala-a', null).hazards?.[0]).not.toHaveProperty('cor')
  })
})

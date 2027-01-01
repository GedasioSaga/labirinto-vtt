/**
 * GÁS PINTADO no recorte do jogador (`lib/nevoa/gasParaJogador.ts`): o mestre
 * pintou gás perto da ficha, longe (na névoa), numa sala secreta e um gás
 * "Oculto para jogadores", com a resposta pronta ligada. Sai só a casa que ele
 * conhece, e do gás só o desenho: nem o id do mestre, nem a resposta pronta,
 * nem a marca de segredo.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Region, Token } from '../types/map'
import type { GasDaCena } from '../types/mapa/gas'
import { comPincelada, gasEm, type Casa } from '../regras/gas'
import { mudarMancha } from '../regras/manchas/mexer'
import { createExploration, markRings } from './exploration'
import { createEmptyMap } from './mapFactory'
import { emptyPlanMemory, filterMapForPlayer, type PlanMemory } from './fogFilter'

const RAIO = 300
const CASA = 50
const ANA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 100, y: 100, size: 1, image: null }
const POSSE = { p1: ['ana'] }
const MEDIDA = { casa: CASA, largura: 2000, altura: 500 }

const SALA_SECRETA: Region = {
  id: 'cofre',
  tag: 'region',
  fillColor: '#444444',
  fillPattern: 'solid',
  data: {},
  secret: true,
  room: { shape: 'rect', name: 'Cofre' },
  points: [
    { x: 150, y: 150 },
    { x: 250, y: 150 },
    { x: 250, y: 250 },
    { x: 150, y: 250 },
  ],
}

function pintado(gas: GasDaCena | undefined, casas: Casa[], cor: string): GasDaCena {
  const novo = comPincelada(gas, { casas, modo: 'pincel', cor, piso: 0 }, MEDIDA, () => `gas-do-mestre-${cor}`)
  if (novo === null || novo === undefined) throw new Error('a pincelada não pintou')
  return novo
}

function cena(): MapData {
  // Perto da Ana (casa 2,2), longe na névoa (casa 36,2) e dentro do cofre secreto (casa 4,4): o verde, com a resposta pronta.
  const verde = pintado(undefined, [[2, 2], [36, 2], [4, 4]], '#6fa452')
  // O roxo, oculto para jogadores, colado na Ana.
  const comRoxo = pintado(verde, [[1, 2]], '#8a4fc4')
  const gas: GasDaCena = {
    ...comRoxo,
    gases: comRoxo.gases.map((g) =>
      g.cor === '#8a4fc4' ? { ...g, secret: true } : { ...g, resposta: { ligada: true, tipo: 'condicao', dano: 7, condicao: 'envenenado' } },
    ),
  }
  return { ...createEmptyMap('m-gas', 'Mundo', 40, 10, CASA), tokens: [ANA], regions: [SALA_SECRETA], gas }
}

const VERDE = '#6fa452'
const centro = ([c, l]: Casa) => ({ x: (c + 0.5) * CASA, y: (l + 0.5) * CASA })

/** O mestre usou o Mais fraca na mancha que passa por esta casa. */
function enfraquecido(map: MapData, semente: Casa, piso = 0): MapData {
  const gas = gasEm(map.gas, centro(semente), piso)?.id
  if (gas === undefined) throw new Error('sem gás ali')
  return mudarMancha(map, piso, { onde: 'gas', gas, semente }, { forca: 0.4 }, VERDE, () => 'gas-fraco').map
}

describe('Gás pintado no recorte do jogador', () => {
  it('o gás enfraquecido chega à vista; longe, só quando ela vê de novo; em zona oculta, sala secreta e outro piso, nada muda no que vai', () => {
    const com = (casas: Casa[], extra: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m-gas', 'Mundo', 40, 10, CASA), tokens: [ANA], gas: pintado(undefined, casas, VERDE), ...extra })
    const exploracao = createExploration({ width: 2000, height: 500, grid: CASA })
    let lembra: PlanMemory = emptyPlanMemory()
    const forcaQueElaVe = (map: MapData, x: number): number | undefined | null => {
      const view = filterMapForPlayer({ ...map, tokens: [{ ...ANA, x }] }, 'p1', POSSE, RAIO, exploracao, new Map(), undefined, undefined, undefined, undefined, undefined, undefined, undefined, lembra)
      markRings(exploracao, view.vision, view.blocked)
      lembra = view.plan
      const gas = gasEm(view.map.gas, centro([3, 2]), 0)
      return gas === null ? null : gas.forca
    }
    const perto = com([[2, 2], [3, 2], [36, 2]])
    expect(forcaQueElaVe(perto, 100)).toBeUndefined()
    // Ela foi embora e o mestre enfraqueceu: a lembrança é a de antes, até ela voltar.
    expect(forcaQueElaVe(perto, 1500)).toBeUndefined()
    expect(forcaQueElaVe(enfraquecido(perto, [3, 2]), 1500)).toBeUndefined()
    expect(forcaQueElaVe(enfraquecido(perto, [3, 2]), 100)).toBe(0.4)

    const oQueVai = (map: MapData): string => JSON.stringify(filterMapForPlayer(map, 'p1', POSSE, RAIO).map)
    // A zona de uma casa só, num lugar aberto à vista dela, com gás inteiro em volta: o fraco é o do meio.
    const meio: Casa = [5, 4]
    const emVolta = [3, 4, 5].flatMap((l) => [4, 5, 6].map((c): Casa => [c, l])).filter(([c, l]) => c !== meio[0] || l !== meio[1])
    const zona = { id: 'z', name: 'Ala', revealed: false, points: [{ x: 250, y: 200 }, { x: 300, y: 200 }, { x: 300, y: 250 }, { x: 250, y: 250 }] }
    const soOMeio = com([meio], { concealZones: [zona] })
    const cercado = (map: MapData): MapData => ({ ...map, gas: pintado(map.gas, emVolta, VERDE) })
    expect(oQueVai(cercado(enfraquecido(soOMeio, meio)))).toBe(oQueVai(cercado(soOMeio)))
    expect(oQueVai(enfraquecido(soOMeio, meio))).toBe(oQueVai(soOMeio))
    const comCofre = com([[4, 4], [1, 2]], { regions: [SALA_SECRETA] })
    expect(oQueVai(enfraquecido(comCofre, [4, 4]))).toBe(oQueVai(comCofre))
    const noutroPiso = comPincelada(com([[1, 2]]).gas, { casas: [[3, 2]], modo: 'pincel', cor: VERDE, piso: 1 }, MEDIDA, () => 'x') ?? undefined
    const doisPisos = com([[1, 2]], { gas: noutroPiso })
    expect(oQueVai(enfraquecido(doisPisos, [3, 2], 1))).toBe(oQueVai(doisPisos))
  })

  it('sai só a casa que ela conhece, sem a resposta pronta, sem o oculto e sem o cofre secreto', () => {
    const view = filterMapForPlayer(cena(), 'p1', POSSE, RAIO)
    const recebido = view.map.gas
    expect(gasEm(recebido, { x: 125, y: 125 }, 0)?.cor).toBe('#6fa452')
    // A casa na névoa, a do cofre secreto e a do gás oculto não chegam.
    expect(gasEm(recebido, { x: 1825, y: 125 }, 0)).toBeNull()
    expect(gasEm(recebido, { x: 225, y: 225 }, 0)).toBeNull()
    expect(gasEm(recebido, { x: 75, y: 125 }, 0)).toBeNull()
    expect(recebido?.gases).toHaveLength(1)
    const texto = JSON.stringify(view.map)
    for (const segredo of ['gas-do-mestre', 'resposta', 'envenenado', 'secret', '#8a4fc4']) expect(texto).not.toContain(segredo)
  })
})

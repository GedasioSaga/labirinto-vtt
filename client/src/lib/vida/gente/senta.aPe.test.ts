/**
 * O ASSENTO PERTO É PERTO A PÉ (20/12/2026; o vermelho do `plantaComGente.robo.test.ts`, "preso (cadeira cercada)").
 * Na casa planejada 31x15 (semente 28, Medieval, Médio), quem está em (4,5; 7,5) casas tem, a 3,2 casas em
 * linha reta, uma cadeira do outro lado da parede: a pé, pelo corredor, são 34 casas, mais de 30 s de caminho. (Até
 * 24/12/2026 era a semente 10: com as paredes de dentro longe da porta da rua, ela passou a dar outra casa.)
 * A escolha sorteava entre os 3 assentos de chegada mais perto EM LINHA RETA; tem de ser entre os 3 mais perto A PÉ
 * (`AlcanceDaSala.aPe`, a mesma busca do alcance).
 */
import { describe, expect, it } from 'vitest'
import type { MapData } from '../../../types/map'
import { SENTA_LIGADO } from '../../../types/mapa/genteDeFundo'
import { casaPlanejada } from '../../../regras/interior/planta/casaPlanejada.fixture'
import { mulberry32 } from '../../dados3d/acaso'
import { createEmptyMap } from '../../mapFactory'
import { alcanceDaCena, assentosDaCena, trechoDe } from '../assentosDaCena'
import type { Figurante } from '../tipos'
import { escolherSentar } from './senta'

const W = 31
const H = 15
const SEMENTE = 28
const ONDE_CASAS = { x: 4.5, y: 7.5 }
const SORTEIOS = 40
const VIZINHOS = 3

describe('lib/vida/gente/senta: o assento perto a pé', () => {
  it('na casa de paredes internas, o figurante reserva um dos 3 assentos mais perto A PÉ, nunca o de trás da parede', () => {
    const casa = casaPlanejada('31x15', W, H, { aresta: 2, casa: Math.floor(W / 2) }, 'medieval', 'medio', SEMENTE)
    expect(casa).not.toBeNull()
    if (casa === null) return
    const G = casa.mapa.grid
    const salaId = casa.grade.salaId
    const map: MapData = { ...createEmptyMap('m', 'Vila', W + 5, H + 5, G), ...casa.mapa, gente: [{ id: 'g', sala: salaId, quantidade: 8, senta: { ...SENTA_LIGADO } }] }
    const area = map.gente?.[0]
    const alcance = alcanceDaCena(map, salaId)
    expect(area).toBeDefined()
    expect(alcance).not.toBeNull()
    if (area === undefined || alcance === null) return
    const onde = { x: ONDE_CASAS.x * G, y: ONDE_CASAS.y * G }
    const trecho = trechoDe(alcance, onde)
    expect(trecho).toBeDefined()
    if (trecho === undefined) return
    const aPe = alcance.aPe(onde)
    const daqui = assentosDaCena(map, salaId).filter((a) => trecho(a.chegada))
    const porPe = [...daqui].sort((a, b) => aPe(a.chegada) - aPe(b.chegada))
    const emReta = [...daqui].sort((a, b) => Math.hypot(a.chegada.x - onde.x, a.chegada.y - onde.y) - Math.hypot(b.chegada.x - onde.x, b.chegada.y - onde.y))
    const tresAPe = new Set(porPe.slice(0, VIZINHOS).map((a) => a.chave))
    // O caso existe: entre os 3 mais perto em linha reta há um que, a pé, fica a mais de 30 casas.
    expect(emReta.slice(0, VIZINHOS).some((a) => aPe(a.chegada) > 30 * G)).toBe(true)
    const escolhidos = new Set<string>()
    for (let k = 1; k <= SORTEIOS; k += 1) {
      const f: Figurante = { id: 1, area: area.id, x: onde.x, y: onde.y, ang: 0, angAlvo: null, vel: 1, alvo: null, caminho: null, proximo: 0, aguardando: false, esperaAte: 0, desisteEm: 0 }
      const a = { daSala: (s: string) => assentosDaCena(map, s), ocupacao: new Map(), porArea: new Map<string, number>() }
      if (escolherSentar(f, area, salaId, 8, a, mulberry32(k), 0, trecho, alcance.aPe(f)) && f.sentadoEm !== undefined) escolhidos.add(f.sentadoEm.chave)
    }
    expect(escolhidos.size).toBeGreaterThan(0)
    const fora = [...escolhidos].filter((c) => !tresAPe.has(c))
    expect(fora, `escolhidos fora dos 3 mais perto a pé: ${fora.join(', ')}`).toEqual([])
  })
})

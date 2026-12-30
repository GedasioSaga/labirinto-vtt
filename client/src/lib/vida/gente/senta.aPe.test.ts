/**
 * O ASSENTO PERTO É PERTO A PÉ (20/12/2026; o vermelho do `plantaComGente.robo.test.ts`, "preso (cadeira cercada)").
 * Quem está de um lado da parede tem, a 4 casas em linha reta, a cadeira do outro lado: a pé, pela ponta da parede, são
 * mais de 40 casas, mais de 30 s de caminho.
 * A casa é montada à mão desde 24/12/2026. Era a casa planejada 31x15 da semente 10, e cada melhora da planta mudava a
 * casa e sumia com o caso; nas plantas em faixas, com todo cômodo no corredor, 80 sementes não têm mais nenhum.
 * A escolha sorteava entre os 3 assentos de chegada mais perto EM LINHA RETA; tem de ser entre os 3 mais perto A PÉ
 * (`AlcanceDaSala.aPe`, a mesma busca do alcance).
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Prop, Region, Wall } from '../../../types/map'
import { SENTA_LIGADO } from '../../../types/mapa/genteDeFundo'
import { mulberry32 } from '../../dados3d/acaso'
import { createEmptyMap } from '../../mapFactory'
import { alcanceDaCena, assentosDaCena, trechoDe } from '../assentosDaCena'
import type { Figurante } from '../tipos'
import { escolherSentar } from './senta'

const W = 31
const H = 15
const G = 64
const ONDE_CASAS = { x: 4, y: 6.5 }
const SORTEIOS = 40
const VIZINHOS = 3

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door })
const cadeira = (id: string, x: number, y: number): Prop => ({ id, src: '', x: x * G, y: y * G, width: G / 2, height: G / 2, linkedMapPath: null, mobilia: 'cadeira' })

/** A casa em casas, de (0, 0) a (31, 15): a parede de dentro em y = 8 vai da esquerda até x = 27, e só ali se dá a volta. */
const SALA: Region = { id: 'casa', tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Casa' }, points: [{ x: 0, y: 0 }, { x: W * G, y: 0 }, { x: W * G, y: H * G }, { x: 0, y: H * G }] }
const PAREDES = [
  parede('norte', 0, 0, W, 0), parede('leste', W, 0, W, H), parede('oeste', 0, 0, 0, H),
  parede('sul-1', 0, H, 15, H), parede('rua', 15, H, 16, H, { open: false, locked: false, kind: 'normal' }), parede('sul-2', 16, H, W, H),
  parede('dentro', 0, 8, 27, 8),
]
const CADEIRAS = [cadeira('atras-da-parede', 4, 9.5), cadeira('c1', 10, 4), cadeira('c2', 13, 4), cadeira('c3', 16, 4), cadeira('c4', 19, 4)]

describe('lib/vida/gente/senta: o assento perto a pé', () => {
  it('na casa de paredes internas, o figurante reserva um dos 3 assentos mais perto A PÉ, nunca o de trás da parede', () => {
    const salaId = SALA.id
    const map: MapData = { ...createEmptyMap('m', 'Vila', W + 5, H + 5, G), regions: [SALA], walls: PAREDES, props: CADEIRAS, gente: [{ id: 'g', sala: salaId, quantidade: 8, senta: { ...SENTA_LIGADO } }] }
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
      const a = { daSala: (s: string) => assentosDaCena(map, s), musicos: () => [], ocupacao: new Map(), porArea: new Map<string, number>() }
      if (escolherSentar(f, area, salaId, 8, a, mulberry32(k), 0, trecho, alcance.aPe(f)) && f.sentadoEm !== undefined) escolhidos.add(f.sentadoEm.chave)
    }
    expect(escolhidos.size).toBeGreaterThan(0)
    const fora = [...escolhidos].filter((c) => !tresAPe.has(c))
    expect(fora, `escolhidos fora dos 3 mais perto a pé: ${fora.join(', ')}`).toEqual([])
  })
})

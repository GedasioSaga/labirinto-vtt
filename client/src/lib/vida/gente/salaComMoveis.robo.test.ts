/**
 * A GENTE DAS SALAS DESVIA DOS MÓVEIS (28/12/2026): 24 pessoas, 60 s, num salão com mesa, balcão, banca e um lago com ponte.
 * Ninguém passa por dentro de móvel nem pela água, e quase todos andam. Depois uma mesa cai em cima de um deles e quatro balcões
 * cercam outro: os dois saem em 3 s. E os moradores: na casa comum ninguém pisa na mesa; quem não tem outro caminho (o balcão de
 * parede a parede, a cama cercada) passa, atende, dorme e levanta.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Periodo, Prop, Wall } from '../../../types/map'
import { comPortasDoNpc, motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { mulberry32 } from '../../dados3d/acaso'
import { createEmptyMap } from '../../mapFactory'
import { criarMovel } from '../../mobilia'
import { parede, porta, sala } from '../../perigoPlanta.fixture'
import { passoDosMoradores } from '../moradores/passo'
import { type Figurante, PASSO_DA_GENTE_MS, type Ponto } from '../tipos'
import { passoDaGente } from './passo'

const G = 50
const GENTE = 24
const [CAI_A_MESA_MS, TEMPO_DE_SAIR_MS, FIM_MS] = [60_000, 3000, 75_000]
/** Saiu do lugar quem chegou a ficar a isto de onde começou, em casas. */
const SAIU_DO_LUGAR_CASAS = 1.5

const movel = (id: string, tipo: Parameters<typeof criarMovel>[0], x: number, y: number, largura: number, altura: number): Prop => ({ ...criarMovel(tipo, { x: x * G, y: y * G }, G, id), width: largura * G, height: altura * G })
/** Quatro paredes, de (x1, y1) a (x2, y2) em casas, com uma porta fechada de uma casa embaixo. */
function caixa(id: string, x1: number, y1: number, x2: number, y2: number): Wall[] {
  const p = Math.floor((x1 + x2) / 2)
  return [
    parede(`${id}-n`, x1 * G, y1 * G, x2 * G, y1 * G), parede(`${id}-o`, x1 * G, y1 * G, x1 * G, y2 * G), parede(`${id}-l`, x2 * G, y1 * G, x2 * G, y2 * G),
    parede(`${id}-s1`, x1 * G, y2 * G, p * G, y2 * G), parede(`${id}-porta`, p * G, y2 * G, (p + 1) * G, y2 * G, porta(false)), parede(`${id}-s2`, (p + 1) * G, y2 * G, x2 * G, y2 * G),
  ]
}
/** O meio da pessoa está no móvel (0,3 casa de folga: o contorno do desenho é menor que a caixa). */
const noMovel = (moveis: readonly Prop[], p: Ponto): boolean => moveis.some((m) => Math.abs(p.x - m.x) < Math.max(m.width / 2 - 0.3 * G, 1) && Math.abs(p.y - m.y) < Math.max(m.height / 2 - 0.3 * G, 1))

const MOVEIS = [movel('mesa', 'mesa', 6, 5, 4, 2), movel('balcao', 'balcao', 16, 3, 5, 1), movel('banca', 'barraca', 5, 11, 2, 2)]
/** O lago: colunas 13 a 22, linhas 8 a 11; a ponte cobre as colunas 17 e 18. */
const naAgua = (p: Ponto): boolean => p.x > 13 * G && p.x < 23 * G && p.y > 8 * G && p.y < 12 * G && !(p.x >= 17 * G && p.x <= 19 * G)

function salao(): MapData {
  return {
    ...createEmptyMap('m', 'Vila', 28, 20, G),
    regions: [sala('salao', 'Salão', G, G, 25 * G, 15 * G)],
    walls: caixa('salao', 1, 1, 25, 15),
    props: [...MOVEIS, movel('ponte', 'ponte', 18, 10, 2, 5)],
    aguas: [{ id: 'lago', tipo: 'lago', cor: '#3a6a8a', reto: true, pontos: [{ x: 13 * G, y: 8 * G }, { x: 23 * G, y: 8 * G }, { x: 23 * G, y: 12 * G }, { x: 13 * G, y: 12 * G }] }],
    gente: [{ id: 'g', sala: 'salao', quantidade: GENTE }],
  }
}

/** Quatro balcões em volta de `p`, com o miolo de duas casas. */
const cerca = (p: Ponto): Prop[] => {
  const [x, y] = [p.x / G, p.y / G]
  return [movel('c-n', 'balcao', x, y - 1.3, 3.2, 0.6), movel('c-s', 'balcao', x, y + 1.3, 3.2, 0.6), movel('c-o', 'mesa', x - 1.3, y, 0.6, 3.2), movel('c-l', 'mesa', x + 1.3, y, 0.6, 3.2)]
}

/** Os moradores por `segundos` de jogo em cada período; `olhar` vê a gente a cada tique. */
function viver(inicial: MapData, horas: readonly (readonly [number, Periodo])[], olhar: (gente: readonly Figurante[], periodo: Periodo) => void): void {
  let [map, moradores, proximoId, agora]: [MapData, readonly Figurante[], number, number] = [inicial, [], 1, 0]
  const [motor, sorte] = [motorImediato(), mulberry32(7)]
  for (const [segundos, periodo] of horas) {
    for (const fim = agora + segundos * 1000; agora < fim; agora += PASSO_DA_GENTE_MS) {
      const r = passoDosMoradores({ sceneId: 'v', map, moradores, proximoId, agora, dtMs: PASSO_DA_GENTE_MS, periodo, sorte, motor })
      ;({ moradores, proximoId } = r)
      map = comPortasDoNpc(map, r.portas)
      olhar(moradores, periodo)
    }
  }
}

describe('a gente das salas desvia dos móveis', () => {
  it('ninguém dentro de móvel nem na água, todos andam, e a mesa que cai em cima de alguém não o prende; o morador passa só quando não há outro caminho', () => {
    const [motor, sorte] = [motorImediato(), mulberry32(11)]
    let [map, figurantes, proximoId]: [MapData, readonly Figurante[], number] = [salao(), [], 1]
    const comecou = new Map<number, Ponto>()
    const saiu = new Set<number>()
    const conta = { noMovel: 0, naAgua: 0, debaixoDepois: 0, cercadoDepois: 0 }
    let caiu: { readonly debaixo: number; readonly cercado: Figurante; readonly moveis: readonly Prop[] } | null = null
    for (let agora = 0; agora <= FIM_MS; agora += PASSO_DA_GENTE_MS) {
      if (agora >= CAI_A_MESA_MS && caiu === null) {
        // Um no canto de cima e outro no canto de baixo do lado esquerdo, longe da água e dos outros móveis.
        const [debaixo, cercado] = [figurantes.find((f) => f.x > 9 * G && f.x < 12 * G && f.y > 3 * G && f.y < 7 * G), figurantes.find((f) => f.x > 8 * G && f.x < 12 * G && f.y > 9 * G && f.y < 13 * G)]
        if (debaixo !== undefined && cercado !== undefined) {
          caiu = { debaixo: debaixo.id, cercado, moveis: [...MOVEIS, movel('caiu', 'mesa', debaixo.x / G, debaixo.y / G, 2, 2), ...cerca(cercado)] }
          map = { ...map, props: [...map.props, ...caiu.moveis.slice(MOVEIS.length)] }
        }
      }
      ;({ figurantes, proximoId } = passoDaGente({ sceneId: 'v', map, figurantes, proximoId, agora, dtMs: PASSO_DA_GENTE_MS, sorte, motor }))
      for (const f of figurantes) {
        const de = comecou.get(f.id)
        if (de === undefined) comecou.set(f.id, { x: f.x, y: f.y })
        else if (Math.hypot(f.x - de.x, f.y - de.y) > SAIU_DO_LUGAR_CASAS * G) saiu.add(f.id)
        if (noMovel(MOVEIS, f)) conta.noMovel += 1
        if (naAgua(f)) conta.naAgua += 1
        if (caiu === null || agora <= CAI_A_MESA_MS + TEMPO_DE_SAIR_MS) continue
        if (noMovel(caiu.moveis, f)) conta.debaixoDepois += 1
        if (f.id === caiu.cercado.id && Math.max(Math.abs(f.x - caiu.cercado.x), Math.abs(f.y - caiu.cercado.y)) < G) conta.cercadoDepois += 1
      }
    }
    console.info(`[gente nas salas] ${saiu.size}/${comecou.size} saíram do lugar; ${JSON.stringify(conta)}`)
    expect(caiu, 'havia gente nos dois lugares para a mesa e a cerca caírem').not.toBeNull()
    expect(conta).toEqual({ noMovel: 0, naAgua: 0, debaixoDepois: 0, cercadoDepois: 0 })
    expect(saiu.size).toBeGreaterThanOrEqual(comecou.size * 0.9)

    // A casa comum: a mesa no meio do cômodo, e ninguém a atravessa em dia nenhum.
    const mesa = movel('mesaDaCasa', 'mesa', 6, 5.5, 3, 2)
    const comum: MapData = {
      ...createEmptyMap('v', 'Vila', 30, 14, G), walls: caixa('c', 2, 2, 10, 10), regions: [sala('c', 'Casa', 2 * G, 2 * G, 10 * G, 10 * G)],
      props: [mesa, movel('cama', 'catre', 3, 3.5, 1, 2)], moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 4 }], lojas: [] },
    }
    let [naMesa, andaram] = [0, 0]
    viver(comum, [[120, 'dia']], (gente) => {
      for (const f of gente) {
        if (f.morador?.trecho != null) andaram += 1
        if (noMovel([mesa], f)) naMesa += 1
      }
    })
    expect(andaram).toBeGreaterThan(100)
    expect(naMesa).toBe(0)

    // O balcão de parede a parede e a cama cercada de mesas: sem outro caminho, ele passa.
    const cercada: MapData = {
      ...comum, walls: [...caixa('c', 2, 2, 10, 10), ...caixa('l', 16, 2, 24, 10)], regions: [...comum.regions, sala('l', 'Armazém', 16 * G, 2 * G, 24 * G, 10 * G)],
      props: [
        movel('cama', 'catre', 5, 5, 1, 2), movel('m-o', 'mesa', 3.9, 5, 1, 3.6), movel('m-l', 'mesa', 6.1, 5, 1, 3.6), movel('m-n', 'mesa', 5, 3.4, 3.2, 1), movel('m-s', 'mesa', 5, 6.6, 3.2, 1),
        movel('balcaoInteiro', 'balcao', 20, 5, 8, 1),
      ],
      moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'c' }, moradores: 1 }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' } }] },
    }
    const fases = new Map<Periodo, Set<string>>()
    let ultimo: Figurante | undefined
    viver(cercada, [[2, 'noite'], [120, 'dia'], [120, 'noite'], [120, 'dia']], (gente, periodo) => {
      const vistas = fases.get(periodo) ?? new Set<string>()
      fases.set(periodo, vistas)
      for (const f of gente) vistas.add(f.morador?.fase ?? '')
      ultimo = gente[0]
    })
    expect([...(fases.get('noite') ?? [])], 'dorme na cama cercada').toContain('dorme')
    expect([...(fases.get('noite') ?? [])], 'e deita nela depois de ter saído').toContain('deita')
    expect(ultimo?.morador, 'levantou, passou pelo balcão e atende').toMatchObject({ fase: 'atende' })
    expect(ultimo?.morador?.preso).toBeUndefined()
  }, 120_000)
})

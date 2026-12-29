/**
 * O TREM NOS TRILHOS (28/12/2026): em 200 viagens sorteadas (a volta, o vai e volta e as linhas emendadas), nenhum engate estica, ninguém
 * cai do vagão, nada salta e o trem para antes de quem está no trilho. E um trem não é posto dentro de outro.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData, RegionPoint } from '../../types/map'
import type { Trilho } from '../../types/mapa/ferrovia'
import type { TipoDeVagao, Trem, Vagao } from '../../types/mapa/trens'
import { quemAvisar } from './aviso'
import { linhaQueOTremPede, pontasDoCarro, posicionar, sDentroDaLinha } from './composicao'
import { alcanceDoOlhar, folgaDoCarro, quemEstaNaFrente } from './naFrente'
import { daquiDoPercurso, lugarNoPercurso, noPercurso, percursoDoTrem, type Percurso } from './percurso'
import { lugarComEstesVagoes, lugarParaOTrem } from './porNaLinha'
import { lugarNoMapa, lugarNoTrem } from './quemVai'
import { FREIO, MARCHAS, passoDoTrem, tremParado, type EstadoDoTrem, type Marcha } from './trem'

const G = 50
const DT = 0.2
const VIAGENS = 200

function sorteio(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const entre = (r: () => number, a: number, b: number): number => a + r() * (b - a)
const linhaDe = (id: string, pontos: RegionPoint[], anel = false): Trilho => ({ id, tipo: 'carga', bitola: 1.4, pontos, ...(anel ? { anel: true as const } : {}) })

/** Uma volta oval torta, com pontos a cada ~4 casas. */
function oval(r: () => number): RegionPoint[] {
  const [a, b, fase, torto] = [entre(r, 15, 24), entre(r, 15, 24), entre(r, 0, 6), entre(r, 0, 0.06)]
  const n = Math.round((Math.PI * (a + b)) / 4)
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * 2 * Math.PI
    const q = 1 + torto * Math.sin(3 * t + fase)
    return { x: (40 + Math.cos(t) * a * q) * G, y: (40 + Math.sin(t) * b * q) * G }
  })
}

/** Uma serpente que vai para o leste. */
function serpente(r: () => number): RegionPoint[] {
  const [onda, fase] = [entre(r, 0, 4), entre(r, 0, 6)]
  return Array.from({ length: Math.round(entre(r, 24, 34)) }, (_, i) => ({ x: (2 + i * 4) * G, y: (30 + onda * Math.sin(i / 3.2 + fase)) * G }))
}

/** A mesma forma em dois ou três pedaços que se tocam pelas pontas, alguns desenhados ao contrário. */
function emendada(r: () => number, pontos: RegionPoint[], volta: boolean): Trilho[] {
  const partes = r() < 0.5 ? 2 : 3
  const todos = volta ? [...pontos, pontos[0]] : pontos
  const cortes = Array.from({ length: partes + 1 }, (_, i) => Math.round((i * (todos.length - 1)) / partes))
  return cortes.slice(1).map((ate, i) => {
    const pedaco = todos.slice(cortes[i], ate + 1)
    return linhaDe(`p${i}`, r() < 0.5 ? pedaco : [...pedaco].reverse())
  })
}

function vagoes(r: () => number): Vagao[] {
  const tipos: TipoDeVagao[] = ['fechado', 'minerio', 'tanque']
  return Array.from({ length: Math.round(entre(r, 2, 8)) }, (_, i) => ({ id: `v${i}`, tipo: i === 0 ? 'diesel' : tipos[Math.floor(r() * 3)] }))
}

/** Na curva o carro de trás anda um pouco mais que o da frente no mesmo tempo: não é salto. */
const NA_CURVA = 1.05

interface Viagem {
  trilhos: Trilho[]
  percurso: Percurso
  carros: Vagao[]
  velocidade: number
  estado: EstadoDoTrem
  r: () => number
}

function viagem(i: number): Viagem {
  const r = sorteio(9001 + i)
  const volta = i % 3 !== 1
  const pontos = volta ? oval(r) : serpente(r)
  const trilhos = i % 3 === 2 || (i % 3 === 1 && r() < 0.5) ? emendada(r, pontos, volta) : [linhaDe('l', pontos, volta)]
  const percurso = percursoDoTrem(trilhos, trilhos[Math.floor(r() * trilhos.length)].id, G)
  if (percurso === null) throw new Error('sem percurso')
  const carros = vagoes(r)
  while (percurso.linha.total < linhaQueOTremPede(carros, 1.4, percurso.linha.fechada) * G + 12 * G) carros.pop()
  const rumo = r() < 0.5 ? 1 : -1
  const s = sDentroDaLinha(percurso, carros, r() * percurso.linha.total, rumo, G)
  return { trilhos, percurso, carros, velocidade: entre(r, 1, 10), estado: { ...tremParado(s, rumo), marcha: 2 }, r }
}

describe('o trem nos trilhos', () => {
  it(`em ${VIAGENS} viagens, o engate não estica, ninguém cai, nada salta e ele para antes de quem está no trilho`, () => {
    const pior = { engate: 0, salto: 0, perdidos: 0, ida: 0 }
    let voltas = 0
    const paradas: number[] = []
    for (let i = 0; i < VIAGENS; i += 1) {
      const { trilhos, percurso, carros, velocidade, r, ...comeco } = viagem(i)
      expect(percurso.pedacos).toHaveLength(trilhos.length)
      let { estado } = comeco
      let poses = posicionar(percurso, carros, estado.s, estado.rumo, G)
      const passageiros = carros.map((_, vagao) => ({ vagao, frente: entre(r, -3, 3), lado: entre(r, -1.2, 1.2) }))
      const alvo = percurso.linha.fechada ? percurso.linha.total / G : Infinity
      let viradas = 0
      let andadas = 0
      for (let tique = 0; tique < 6000 && andadas < alvo && viradas < 2; tique += 1) {
        // De vez em quando o mestre mexe no acelerador, ou manda voltar.
        if (r() < 0.02) estado = { ...estado, marcha: ([1, 2] as const)[Math.floor(r() * 2)] satisfies Marcha }
        if (percurso.linha.fechada && r() < 0.003) estado = { ...estado, invertendo: true }
        const maisRapido = Math.max(estado.v, MARCHAS[estado.marcha] * velocidade)
        const passo = passoDoTrem(estado, { vagoes: carros, velocidade, esperaS: 1 }, percurso, DT, null, G)
        andadas += Math.abs(passo.estado.andou - estado.andou)
        estado = passo.estado
        if (!percurso.linha.fechada) viradas += passo.fatos.filter((f) => f === 'inverteu').length
        const novas = posicionar(percurso, carros, estado.s, estado.rumo, G)
        novas.forEach((pose, k) => {
          pior.salto = Math.max(pior.salto, Math.hypot(pose.x - poses[k].x, pose.y - poses[k].y) / G - maisRapido * DT * NA_CURVA)
          if (k === 0) return
          const [a, b] = [pontasDoCarro(novas[k - 1]), pontasDoCarro(pose)]
          pior.engate = Math.max(pior.engate, Math.abs(Math.hypot(a.tx - b.fx, a.ty - b.fy) / G - 1))
        })
        poses = novas
        for (const p of passageiros) {
          const la = lugarNoTrem(poses, lugarNoMapa(poses[p.vagao], p, G), G)
          if (la === null || la.vagao !== p.vagao || Math.abs(la.frente - p.frente) > 1e-6 || Math.abs(la.lado - p.lado) > 1e-6) pior.perdidos += 1
        }
        // Gravar e reabrir põe a frente no mesmo lugar, na linha que for.
        const guardado = daquiDoPercurso(percurso, trilhos, estado.s, estado.rumo, G)
        const deVolta = guardado === null ? null : noPercurso(percurso, trilhos, guardado, G)
        if (deVolta === null || deVolta.rumo !== estado.rumo) pior.ida = Infinity
        else {
          const longe = Math.abs(deVolta.s - estado.s)
          pior.ida = Math.max(pior.ida, (percurso.linha.fechada ? Math.min(longe, percurso.linha.total - longe) : longe) / G)
        }
      }
      if (percurso.linha.fechada ? andadas >= alvo : viradas === 2) voltas += 1

      // Alguém parado no trilho, à frente de quem anda.
      const lado = estado.rumo * estado.dir === 1 ? 1 : -1
      const ponta = (): (typeof poses)[number] => poses[estado.dir === 1 ? 0 : poses.length - 1]
      const la = lugarNoPercurso(percurso, ponta().frente + lado * entre(r, 14, 17) * G)
      if (!percurso.linha.fechada && (la.x < 3 * G || la.x > percurso.linha.xy[percurso.linha.xy.length - 2] - 3 * G)) continue
      const ficha = { id: 'bia', x: la.x + entre(r, -1.3, 1.3) * G, y: la.y + entre(r, -1.3, 1.3) * G, raio: 0.5 * G }
      estado = { ...estado, marcha: 2, invertendo: false, espera: null }
      for (let tique = 0; tique < 400; tique += 1) {
        const achou = quemEstaNaFrente(percurso, ponta(), estado.rumo, lado, [ficha], alcanceDoOlhar(estado.v, FREIO), G)
        estado = passoDoTrem(estado, { vagoes: carros, velocidade }, percurso, DT, achou?.falta ?? null, G).estado
        poses = posicionar(percurso, carros, estado.s, estado.rumo, G)
        if (achou !== null && estado.v === 0) break
      }
      paradas.push(Math.min(...poses.map((p) => folgaDoCarro(p, ficha))) / G)
    }
    expect(voltas).toBe(VIAGENS)
    expect(pior.engate).toBeLessThanOrEqual(0.05)
    expect(pior.perdidos).toBe(0)
    expect(pior.salto).toBeLessThanOrEqual(0.02)
    expect(pior.ida).toBeLessThanOrEqual(0.01)
    expect(paradas.length).toBeGreaterThan(150)
    expect(Math.min(...paradas)).toBeGreaterThanOrEqual(0.2)
    expect(Math.max(...paradas)).toBeLessThanOrEqual(1)

    // Pôr um trem de 36 casas numa linha que já tem um igual, com a frente em 60: só cabe sem encostar, dos dois lados.
    const reta = linhaDe('reta', Array.from({ length: 201 }, (_, i) => ({ x: i * G, y: 5 * G })))
    const fila: Vagao[] = (['diesel', 'fechado', 'minerio', 'tanque'] as const).map((tipo, i) => ({ id: `f${i}`, tipo }))
    const trem = (id: string, pos: number): Trem => ({ id, trilho: 'reta', pos, sentido: 1, velocidade: 6, vagoes: fila })
    const mapa = (...trens: Trem[]): MapData => ({ ...createEmptyMap('m', 'Reta', 201, 10, G), trilhos: [reta], trens })
    const por = (casa: number): string => lugarParaOTrem(mapa(trem('a', 60)), 'reta', { x: casa * G, y: 5 * G }, fila).tipo
    expect([20, 27, 56, 60, 64, 95].map(por)).toEqual(['ocupada', 'ocupada', 'ocupada', 'ocupada', 'ocupada', 'ocupada'])
    expect([100, 160].map(por)).toEqual(['cabe', 'cabe'])
    // Com outro trem logo atrás, não há lugar para mais um vagão; com ele longe, há.
    const comMaisUm = [...fila, { id: 'f4', tipo: 'tanque' } as const]
    const crescer = (atras: number): string => lugarComEstesVagoes(mapa(trem('a', 100), trem('b', atras)), trem('a', 100), comMaisUm).tipo
    expect([59, 45].map(crescer)).toEqual(['ocupada', 'cabe'])
  })

  it('avisa quem ele pegaria, e não quem só tem um quarto de casa do corpo debaixo dele; os dois o fazem parar', () => {
    // Um quarto exato em cada rumo: a conta do ângulo erra no último algarismo, e o erro não pode decidir por ela.
    const visto = (debaixo: number, emPe: boolean, rumo: 1 | -1, grid: number): [avisada: boolean, parou: boolean] => {
      const em = (longe: number, lado: number): RegionPoint => (emPe ? { x: lado * grid, y: longe * grid } : { x: longe * grid, y: lado * grid })
      const percurso = percursoDoTrem([linhaDe('reta', Array.from({ length: 201 }, (_, i) => em(i, 5)))], 'reta', grid)
      if (percurso === null) throw new Error('sem percurso')
      const andando = { ...tremParado(100 * grid, rumo), v: 6, marcha: 2 as const }
      const carros = posicionar(percurso, [{ id: 'a', tipo: 'diesel' }], andando.s, rumo, grid)
      // Do meio do trilho à beira do carro há uma casa e meia, e a ficha tem meia de raio.
      const ficha = { id: 'bia', ...em(100 + 15 * rumo, 7 - debaixo), raio: grid / 2 }
      const parou = quemEstaNaFrente(percurso, carros[0], rumo, rumo, [ficha], 30, grid) !== null
      return [quemAvisar(percurso, { velocidade: 6, aviso: { antesS: 6, tremor: 40 } }, carros, andando, [ficha], grid).length > 0, parou]
    }
    for (const grid of [50, 70]) {
      for (const emPe of [false, true]) {
        for (const rumo of [1, -1] as const) {
          expect([0.5, 0.3, 0.25, 0].map((d) => visto(d, emPe, rumo, grid)), `${emPe ? 'em pé' : 'deitada'}, ${rumo}, ${grid}`).toEqual([[true, true], [true, true], [false, true], [false, true]])
        }
      }
    }
  })
})

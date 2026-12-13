/**
 * A TINTA EM BLOCOS SEM REPERGUNTAR (F4 da 0.6.39, 13/12/2026): arrastar uma
 * sala no mapa de 442 paredes refazia, a cada passo, a pergunta "esta meia casa
 * tem tinta?" para todas as pinceladas e baldes do mapa, 130 ms de cada vez. A
 * conta nova dá a MESMA lista de células, na mesma ordem, e só refaz o passo
 * cuja forma mudou.
 */
import { describe, expect, it } from 'vitest'
import type { Drawing, PinceladaDeTextura, Region, RegionPoint } from '../types/map'
import { celulasDoChaoPintado } from './chaoPintado'
import { celulasDeAntes } from './contornoDoChaoAntigo.fixture'

const AREA = { minX: 0, minY: 0, maxX: 1200, maxY: 900 }

/** Sorteio de semente fixa: a mesma semente dá sempre a mesma pintura. */
function sorteio(semente: number) {
  let s = semente >>> 0
  const num = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
  const entre = (a: number, b: number): number => a + num() * (b - a)
  return { num, entre, inteiro: (a: number, b: number): number => Math.floor(entre(a, b + 1)) }
}
type Sorteio = ReturnType<typeof sorteio>

/** Metade dos contornos cai em cima dos centros das células (múltiplos de 10): é onde um arredondamento trocaria a resposta. */
function contorno({ num, entre, inteiro }: Sorteio): RegionPoint[] {
  const [cx, cy, raio, n] = [entre(-60, 1260), entre(-60, 960), entre(15, 320), inteiro(3, 40)]
  const prende = num() < 0.5 ? (v: number): number => Math.round(v / 10) * 10 : (v: number): number => v
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2
    const r = raio * entre(0.4, 1)
    return { x: prende(cx + Math.cos(a) * r), y: prende(cy + Math.sin(a) * r) }
  })
}

const regiao = (id: string, points: RegionPoint[], extra: Partial<Region> = {}): Region => ({ id, points, tag: '', fillColor: '#888', fillPattern: 'solid', data: {}, filled: true, ...extra })
const desenho = (id: string, points: RegionPoint[], filled = true): Drawing => ({ id, kind: 'polygon', points, color: '#888', width: 2, filled, fillAlpha: 1 })

function passoSorteado(s: Sorteio, k: number): PinceladaDeTextura {
  const { num, entre, inteiro } = s
  const id = `t${k}`
  const alvo = [
    { tipo: 'regiao' as const, id: `r${inteiro(0, 6)}` },
    { tipo: 'desenho' as const, id: `d${inteiro(0, 4)}` },
    { tipo: 'area' as const, pontos: contorno(s) },
  ][inteiro(0, 2)]
  switch (inteiro(0, 4)) {
    case 0:
    case 1: {
      const pontos = Array.from({ length: inteiro(1, 9) }, () => ({ x: Math.round(entre(0, 1200) / 5) * 5, y: Math.round(entre(0, 900) / 5) * 5 }))
      const raio = num() < 0.5 ? inteiro(1, 12) * 10 : entre(3, 130)
      return num() < 0.6 ? { id, tipo: 'pincel', textura: 'grama', forca: 1, raio, pontos } : { id, tipo: 'borracha', forca: 1, raio, pontos }
    }
    case 2:
      return { id, tipo: 'balde', textura: 'areia', forca: 1, alvo }
    case 3:
      return { id, tipo: 'sala', regiao: `r${inteiro(0, 6)}` }
    default:
      return { id, tipo: 'esvaziar', alvo }
  }
}

function esperarIgual(passos: PinceladaDeTextura[], regioes: Region[], desenhos: Drawing[], lado: number, onde: string): void {
  const antes = JSON.stringify(celulasDeAntes(passos, regioes, desenhos, lado, AREA))
  expect(JSON.stringify(celulasDoChaoPintado(passos, regioes, desenhos, lado, AREA)) === antes, onde).toBe(true)
}

describe('as células da tinta são as de antes, na mesma ordem', () => {
  it('pinturas sorteadas: pincel, borracha, balde, sala e esvaziar, com salas e desenhos que andam, somem e voltam', () => {
    const s = sorteio(1939)
    let comTinta = 0
    for (let cena = 0; cena < 40; cena += 1) {
      const passos = Array.from({ length: s.inteiro(1, 14) }, (_, k) => passoSorteado(s, k))
      const regioes = Array.from({ length: 6 }, (_, k) => regiao(`r${k}`, contorno(s), k === 5 ? { filled: false } : {}))
      const desenhos = Array.from({ length: 4 }, (_, k) => desenho(`d${k}`, contorno(s), k !== 3))
      const lado = [20, 16, 33.5][s.inteiro(0, 2)]
      const onde = `cena ${cena}`
      if (celulasDoChaoPintado(passos, regioes, desenhos, lado, AREA).length > 0) comTinta += 1
      esperarIgual(passos, regioes, desenhos, lado, `${onde}, parada`)
      const andou = regioes.map((r, k) => (k === cena % 6 ? { ...r, points: r.points.map((p) => ({ x: p.x + 37, y: p.y - 20 })) } : r))
      esperarIgual(passos, andou, desenhos, lado, `${onde}, a sala andou`)
      esperarIgual(passos, andou, desenhos.map((d, k) => (k === cena % 4 ? desenho(d.id, contorno(s)) : d)), lado, `${onde}, o desenho mudou`)
      esperarIgual(passos, andou.slice(1), desenhos.slice(1), lado, `${onde}, a primeira sala e o primeiro desenho apagados`)
      esperarIgual(passos, regioes, desenhos, lado, `${onde}, de volta`)
      esperarIgual(passos, regioes, desenhos, lado / 2, `${onde}, noutra grade`)
      esperarIgual([...passos].reverse(), regioes, desenhos, lado, `${onde}, noutra ordem`)
    }
    expect(comTinta).toBeGreaterThan(20)
  }, 60_000)
})

describe('o custo da tinta, em leituras e não em tempo', () => {
  /** O contorno que conta cada ponto lido. */
  function contado(pontos: RegionPoint[]): { pontos: RegionPoint[]; conta: { leituras: number } } {
    const conta = { leituras: 0 }
    const lido = pontos.map(({ x, y }) =>
      Object.defineProperty({ x, y }, 'y', {
        enumerable: true,
        get: () => {
          conta.leituras += 1
          return y
        },
      }),
    )
    return { pontos: lido, conta }
  }
  const circulo = (cx: number, cy: number, r: number, n: number): RegionPoint[] => Array.from({ length: n }, (_, i) => ({ x: cx + r * Math.cos((i / n) * Math.PI * 2), y: cy + r * Math.sin((i / n) * Math.PI * 2) }))

  it('a sala grande lê o contorno por linha de células, não por célula; parada, não lê de novo quando a outra anda', () => {
    const grande = contado(circulo(600, 450, 440, 80))
    const passos: PinceladaDeTextura[] = [
      { id: 'b', tipo: 'balde', textura: 'grama', forca: 1, alvo: { tipo: 'regiao', id: 'pequena' } },
      { id: 's', tipo: 'sala', regiao: 'grande' },
    ]
    const pequena = regiao('pequena', circulo(100, 100, 60, 12))
    const salas = [regiao('grande', grande.pontos), pequena]
    expect(celulasDoChaoPintado(passos, salas, [], 10, AREA).length).toBeGreaterThan(0)
    // 88 linhas x 80 pontos, com folga para ler cada ponto algumas vezes. Por célula eram mais de 1 milhão.
    expect(grande.conta.leituras).toBeLessThan(50_000)
    grande.conta.leituras = 0
    celulasDoChaoPintado(passos, [salas[0], { ...pequena, points: circulo(140, 100, 60, 12) }], [], 10, AREA)
    expect(grande.conta.leituras).toBe(0)
  })

  it('o risco comprido do pincel só mede as células perto de cada trecho', () => {
    const risco = contado(Array.from({ length: 120 }, (_, i) => ({ x: 20 + i * 9.5, y: 60 + (i % 2) * 8 + i * 6 })))
    const passos: PinceladaDeTextura[] = [{ id: 'p', tipo: 'pincel', textura: 'grama', forca: 1, raio: 24, pontos: risco.pontos }]
    expect(celulasDoChaoPintado(passos, [], [], 10, AREA).length).toBeGreaterThan(0)
    expect(risco.conta.leituras).toBeLessThan(60_000)
  })
})

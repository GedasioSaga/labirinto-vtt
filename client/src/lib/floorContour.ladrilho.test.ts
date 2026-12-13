/**
 * CONTORNO POR LADRILHO (F4 da 0.6.39, 13/12/2026): arrastar uma sala no mapa
 * de 1321 paredes travava 1,7 s por passo, e a entrada de um jogador no de 442
 * parava o mestre por 10 s. A conta nova mede cada amostra só contra as peças
 * de perto e reaproveita o que não mudou. Aqui ela é comparada, ponto a ponto,
 * com a de antes (`contornoDoChaoAntigo.fixture.ts`): nada pode mudar na tela
 * nem em quem vê o quê.
 */
import { describe, expect, it } from 'vitest'
import type { FloorPiece, FloorShape, RegionPoint } from '../types/map'
import { aneisDeAntes, blocosDeAntes, poligonoDeAntes } from './contornoDoChaoAntigo.fixture'
import { amostrasGuardadas, TETO_DE_AMOSTRAS_GUARDADAS } from './floorAmostras'
import { blocosDistance } from './floorBlocks'
import { extractFloorRings, type ContourOptions } from './floorContour'
import { createPolygonDistance } from './polygonSdf'

/** Sorteio de semente fixa: a mesma semente dá sempre os mesmos chãos. */
function sorteio(semente: number) {
  let s = semente >>> 0
  const num = (): number => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
  const entre = (a: number, b: number): number => a + num() * (b - a)
  const inteiro = (a: number, b: number): number => Math.floor(entre(a, b + 1))
  return { num, entre, inteiro }
}
type Sorteio = ReturnType<typeof sorteio>

const CELULA = 32

function formaSorteada({ num, entre, inteiro }: Sorteio, lado: number): FloorShape {
  // Metade das formas nasce presa à grade: bordas coladas, divisa em cima de divisa.
  const naGrade = num() < 0.5
  const prende = (v: number): number => (naGrade ? Math.round(v / CELULA) * CELULA : v)
  const cx = prende(entre(0, lado))
  const cy = prende(entre(0, lado))
  const raio = entre(20, lado / 3)
  switch (inteiro(0, 5)) {
    case 0:
      return { kind: 'rect', cx, cy, w: Math.max(CELULA, prende(raio * 2)), h: Math.max(CELULA, prende(entre(20, lado))) }
    case 1:
      return { kind: 'ellipse', cx, cy, rx: raio, ry: entre(8, raio + 20) }
    case 2:
      return { kind: 'polygon', cx, cy, radius: raio, sides: inteiro(3, 8) }
    case 3: {
      const n = inteiro(3, 90)
      const points = Array.from({ length: n }, (_, k) => {
        const angulo = (k / n) * Math.PI * 2
        const r = raio * entre(0.6, 1)
        return { x: cx + Math.cos(angulo) * r, y: cy + Math.sin(angulo) * r }
      })
      return { kind: 'poly', points }
    }
    case 4: {
      const n = inteiro(1, 14)
      const cells = []
      for (let c = 0; c < n; c += 1) for (let r = 0; r < n; r += 1) if (num() < 0.8 || cells.length === 0) cells.push({ col: Math.floor(cx / CELULA) + c, row: Math.floor(cy / CELULA) + r })
      return { kind: 'blocos', cell: CELULA, cells }
    }
    default: {
      const largura = entre(20, 90)
      const varia = num() < 0.4
      const points = Array.from({ length: inteiro(2, 6) }, () => ({ x: entre(0, lado), y: entre(0, lado), width: varia ? entre(20, 90) : largura }))
      return { kind: 'corridor', points, ...(num() < 0.5 ? { suave: true } : {}) }
    }
  }
}

function pecaSorteada(s: Sorteio, id: number, lado: number): FloorPiece {
  const { num, entre, inteiro } = s
  const modifiers: FloorPiece['modifiers'] = {}
  if (num() < 0.2) modifiers.rounding = entre(0, 40)
  if (num() < 0.12) modifiers.noise = { amplitude: entre(1, 12), scale: entre(20, 90), seed: inteiro(1, 99) }
  if (num() < 0.15) modifiers.grow = entre(-12, 12)
  return {
    id: String(id),
    op: num() < 0.72 ? 'add' : 'subtract',
    shape: formaSorteada(s, lado),
    modifiers,
    ...(num() < 0.2 ? { rotation: entre(0, 360) } : {}),
    ...(num() < 0.05 ? { hidden: true } : {}),
  }
}

function movida(peca: FloorPiece, dx: number, dy: number): FloorPiece {
  const { shape } = peca
  if (shape.kind === 'blocos') {
    const dCol = Math.round(dx / shape.cell)
    const dRow = Math.round(dy / shape.cell)
    return { ...peca, shape: { ...shape, cells: shape.cells.map((c) => ({ col: c.col + dCol, row: c.row + dRow })) } }
  }
  if (shape.kind === 'poly') return { ...peca, shape: { ...shape, points: shape.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } }
  if (shape.kind === 'corridor') return { ...peca, shape: { ...shape, points: shape.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })) } }
  return { ...peca, shape: { ...shape, cx: shape.cx + dx, cy: shape.cy + dy } }
}

/** O mesmo contorno, ponto a ponto. O texto diz a primeira diferença sem despejar dois chãos inteiros. */
function esperarIgual(chao: FloorPiece[], opcoes: ContourOptions, onde: string): void {
  const novo = JSON.stringify(extractFloorRings(chao, opcoes))
  const antes = JSON.stringify(aneisDeAntes(chao, opcoes))
  if (novo === antes) return
  let k = 0
  while (novo[k] === antes[k]) k += 1
  expect.fail(`${onde}: o contorno mudou no caractere ${k}\nnovo:  ${novo.slice(Math.max(0, k - 80), k + 60)}\nantes: ${antes.slice(Math.max(0, k - 80), k + 60)}`)
}

const trocada = (chao: readonly FloorPiece[], k: number, peca: FloorPiece): FloorPiece[] => chao.map((p, i) => (i === k ? peca : p))

describe('o contorno por ladrilho é o de antes, ponto a ponto', () => {
  for (const semente of [1, 2, 3]) {
    it(`chãos sorteados, semente ${semente}: arrasto, peça que entra, que sai, que troca de ordem e a volta`, () => {
      const s = sorteio(semente * 7919)
      for (let cena = 0; cena < 4; cena += 1) {
        const lado = s.entre(300, 800)
        const inicial = Array.from({ length: s.inteiro(3, 20) }, (_, k) => pecaSorteada(s, k, lado))
        const opcoes: ContourOptions = [
          {},
          { step: s.inteiro(3, 12) },
          { step: s.inteiro(2, 6), clip: { minX: 0, minY: 0, maxX: lado * 0.9, maxY: lado * 0.8 } },
          { maxSamples: 20_000 },
        ][s.inteiro(0, 3)]
        esperarIgual(inicial, opcoes, `cena ${cena}, parada`)
        const k = s.inteiro(0, inicial.length - 1)
        let chao = inicial
        for (let passo = 0; passo < 3; passo += 1) {
          chao = trocada(chao, k, movida(chao[k], s.entre(-60, 60), s.entre(-60, 60)))
          esperarIgual(chao, opcoes, `cena ${cena}, arrasto ${passo}`)
        }
        esperarIgual([...chao, pecaSorteada(s, 99, lado)], opcoes, `cena ${cena}, peça nova`)
        esperarIgual(chao.filter((_, i) => i !== k), opcoes, `cena ${cena}, peça apagada`)
        esperarIgual([...chao.slice(1), chao[0]], opcoes, `cena ${cena}, peça trazida para a frente`)
        esperarIgual([...inicial], opcoes, `cena ${cena}, de volta ao começo`)
      }
    }, 60_000)
  }

  it('a visão do mestre e a do jogador pedem chãos diferentes um depois do outro, durante o arrasto', () => {
    const s = sorteio(42)
    const base = Array.from({ length: 12 }, (_, k) => pecaSorteada(s, k, 600))
    let chao = base
    for (let passo = 0; passo < 4; passo += 1) {
      chao = trocada(chao, 3, movida(chao[3], 24, -16))
      esperarIgual(chao, {}, `mestre ${passo}`)
      // O jogador não recebe uma das peças: mesma grade, outra lista.
      esperarIgual(chao.filter((_, i) => i !== 5), {}, `jogador ${passo}`)
      esperarIgual(chao, { step: 3, clip: { minX: 0, minY: 0, maxX: 520, maxY: 520 } }, `pintura ${passo}`)
    }
  }, 60_000)

  it('só o modificador, o giro ou a operação mudam (a forma é o mesmo objeto): o ladrilho é refeito', () => {
    const s = sorteio(77)
    const base = Array.from({ length: 10 }, (_, k): FloorPiece => ({ ...pecaSorteada(s, k, 420), hidden: undefined }))
    esperarIgual(base, {}, 'parada')
    for (let k = 0; k < base.length; k += 1) {
      esperarIgual(trocada(base, k, { ...base[k], modifiers: { ...base[k].modifiers, grow: 9 } }), {}, `peça ${k} cresceu`)
      esperarIgual(trocada(base, k, { ...base[k], rotation: (base[k].rotation ?? 0) + 30 }), {}, `peça ${k} girou`)
      esperarIgual(trocada(base, k, { ...base[k], op: base[k].op === 'add' ? 'subtract' : 'add' }), {}, `peça ${k} trocou de operação`)
    }
  }, 60_000)
})

/** Estrela de muitos pontos: passa do índice do polígono, e não da força bruta. */
function estrela(n: number, cx: number, cy: number, raio: number): RegionPoint[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    const r = raio * (i % 2 === 0 ? 1 : 0.7)
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }
  })
}

describe('os cantos em que a conta curta poderia errar', () => {
  const rect = (id: string, cx: number, cy: number, w: number, h: number, extra: Partial<FloorPiece> = {}): FloorPiece => ({ id, op: 'add', modifiers: {}, shape: { kind: 'rect', cx, cy, w, h }, ...extra })
  const poly = (id: string, points: RegionPoint[], extra: Partial<FloorPiece> = {}): FloorPiece => ({ id, op: 'add', modifiers: {}, shape: { kind: 'poly', points }, ...extra })

  it('elipse achatada (a distância dela é aproximada e passa da de verdade) com um buraco de polígono por cima', () => {
    const chao: FloorPiece[] = [
      { id: 'e', op: 'add', modifiers: {}, shape: { kind: 'ellipse', cx: 400, cy: 300, rx: 380, ry: 18 } },
      poly('furo', estrela(60, 400, 360, 90), { op: 'subtract' }),
      rect('r', 400, 80, 700, 60),
    ]
    for (const step of [2, 5]) esperarIgual(chao, { step }, `passo ${step}`)
  })

  it('risco de elipse (a distância salta de dentro para fora) e um buraco longe, que só a conta inteira vê, andando', () => {
    // No meio do risco a elipse responde centenas de px, e o buraco a 160 px dali, fora da lista do ladrilho, é que manda no número.
    const chao: FloorPiece[] = [
      { id: 'risco', op: 'add', modifiers: {}, shape: { kind: 'ellipse', cx: 400, cy: 300, rx: 380, ry: 1.2 } },
      rect('longe', 400, 900, 700, 60),
      rect('furo', 400, 560, 300, 200, { op: 'subtract' }),
    ]
    esperarIgual(chao, {}, 'parado')
    for (const dy of [12, 24, 60]) esperarIgual(trocada(chao, 2, movida(chao[2], 0, dy)), {}, `o furo desceu ${dy}`)
  })

  it('buraco tapado por um salão que o cobre inteiro, e outro buraco aberto no salão depois', () => {
    const salao = (id: string, forma: 'rect' | 'poly') => (forma === 'rect' ? rect(id, 500, 500, 900, 900) : poly(id, estrela(48, 500, 500, 640)))
    for (const forma of ['rect', 'poly'] as const) {
      const chao = [rect('sala', 300, 300, 400, 400), rect('tapado', 480, 480, 90, 90, { op: 'subtract' }), salao('salao', forma), rect('aberto', 560, 600, 70, 110, { op: 'subtract' })]
      esperarIgual(chao, {}, `${forma}, parado`)
      esperarIgual(trocada(chao, 1, movida(chao[1], 40, 10)), {}, `${forma}, o tapado andou`)
      esperarIgual(trocada(chao, 3, movida(chao[3], -60, 0)), {}, `${forma}, o aberto andou`)
      esperarIgual([chao[0], chao[2], chao[3], chao[1]], {}, `${forma}, o tapado passou para a frente`)
    }
  })

  it('polígono de muitos pontos com arredondado maior que o alcance do índice dele', () => {
    // 300 pontos num raio de 20: o índice enxerga uns 18 px, e a folga de 60 vira o sinal no resto da caixa.
    const chao = [poly('p', estrela(300, 300, 300, 20), { modifiers: { rounding: 60 } }), rect('r', 300, 560, 500, 90), rect('s', 300, 300, 24, 500, { op: 'subtract' })]
    for (const step of [1, 2]) esperarIgual(chao, { step }, `arredondado, passo ${step}`)
    esperarIgual(trocada(chao, 0, { ...chao[0], modifiers: { grow: -8 } }), {}, 'encolhido')
    esperarIgual(trocada(chao, 0, { ...chao[0], modifiers: { grow: 45 } }), {}, 'crescido')
  })

  it('peça em L: a caixa dela encosta no ladrilho e a borda está longe, com passo fino e com passo grosso', () => {
    const l = [{ x: 0, y: 0 }, { x: 900, y: 0 }, { x: 900, y: 80 }, { x: 80, y: 80 }, { x: 80, y: 900 }, { x: 0, y: 900 }]
    const chao = [poly('l', l), rect('a', 600, 600, 333, 401), rect('b', 620, 590, 64, 64, { op: 'subtract' })]
    for (const step of [1, 2, 7, 8, 9, 13]) esperarIgual(chao, { step }, `passo ${step}`)
  })

  it('salas coladas em fila e o balde no vão entre elas: nenhuma costura nasce nem some', () => {
    const salas = Array.from({ length: 6 }, (_, i) => rect(`s${i}`, 100 + i * 192, 200, 192, 256))
    const cells = []
    for (let col = 0; col < 36; col += 1) for (let row = 10; row < 14; row += 1) cells.push({ col, row })
    const chao: FloorPiece[] = [...salas, { id: 'balde', op: 'add', modifiers: {}, shape: { kind: 'blocos', cell: CELULA, cells } }]
    esperarIgual(chao, {}, 'coladas')
    for (let passo = 1; passo <= 4; passo += 1) esperarIgual(trocada(chao, 2, movida(chao[2], passo * 32, 0)), {}, `a sala 3 andou ${passo}`)
  })

  it('peça sem ponto, polígono de dois pontos e chão só de buraco', () => {
    const vazio: FloorPiece = { id: 'v', op: 'add', modifiers: {}, shape: { kind: 'blocos', cell: CELULA, cells: [] } }
    const risco = poly('risco', [{ x: 50, y: 50 }, { x: 250, y: 90 }], { op: 'subtract' })
    esperarIgual([rect('a', 200, 200, 300, 300), vazio, risco, rect('b', 420, 200, 90, 90)], {}, 'com peças vazias')
    esperarIgual([risco, rect('a', 200, 200, 300, 300, { op: 'subtract' }), rect('b', 420, 200, 90, 90, { op: 'subtract' })], {}, 'só buraco')
  })
})

describe('a distância de cada forma é a de antes', () => {
  it('polígono livre: o mesmo número em todo ponto, perto, longe e fora do índice', () => {
    const s = sorteio(5)
    for (const n of [3, 24, 25, 60, 300]) {
      const pontos = estrela(n, 300, 280, 220)
      const novo = createPolygonDistance(pontos)
      const antes = poligonoDeAntes(pontos)
      for (let i = 0; i < 1500; i += 1) {
        const x = i % 5 === 0 ? pontos[i % n].x : s.entre(-400, 1000)
        const y = i % 7 === 0 ? pontos[i % n].y : s.entre(-400, 1000)
        expect(novo(x, y), `${n} pontos em ${x},${y}`).toBe(antes(x, y))
      }
    }
  })

  it('blocos: o mesmo número dentro, fora, em cima da divisa e com células soltas bem longe', () => {
    const s = sorteio(6)
    const cells = Array.from({ length: 160 }, () => ({ col: s.inteiro(-12, 12), row: s.inteiro(-9, 9) }))
    for (const formas of [cells, [...cells, { col: 900_000, row: -400_000 }]]) {
      const forma = { kind: 'blocos' as const, cell: CELULA, cells: formas }
      const antes = blocosDeAntes(forma)
      for (let i = 0; i < 3000; i += 1) {
        const x = i % 4 === 0 ? s.inteiro(-14, 14) * CELULA : s.entre(-520, 520)
        const y = i % 6 === 0 ? s.inteiro(-11, 11) * CELULA : s.entre(-420, 420)
        expect(blocosDistance(forma, x, y), `${x},${y}`).toBe(antes(x, y))
      }
    }
  })
})

describe('o custo do contorno, em contas e não em tempo', () => {
  /** Salas em grade num mapa grande; cada leitura da operação de uma peça é uma amostra comparada com ela. */
  function salasContadas() {
    const conta = { leituras: 0 }
    const contada = (peca: FloorPiece): FloorPiece => {
      const { op } = peca
      return Object.defineProperty({ ...peca }, 'op', {
        enumerable: true,
        get: () => {
          conta.leituras += 1
          return op
        },
      })
    }
    const chao = Array.from({ length: 120 }, (_, i): FloorPiece => {
      const cx = 300 + (i % 12) * 520
      const cy = 300 + Math.floor(i / 12) * 520
      return contada({ id: `s${i}`, op: 'add', modifiers: {}, shape: { kind: 'poly', points: estrela(40, cx, cy, 240) } })
    })
    return { conta, chao, contada }
  }

  it('abrir um mapa com 120 salas compara cada amostra com as peças de perto, não com todas', () => {
    const { conta, chao } = salasContadas()
    extractFloorRings(chao)
    // Com a conta de antes eram 120 por amostra: dezenas de milhões.
    expect(conta.leituras).toBeLessThan(3_000_000)
  }, 60_000)

  it('arrastar uma sala refaz só em volta dela', () => {
    const { conta, chao, contada } = salasContadas()
    extractFloorRings(chao)
    const arrastada = trocada(chao, 65, contada(movida(chao[65], 64, 0)))
    conta.leituras = 0
    extractFloorRings(arrastada)
    expect(conta.leituras).toBeLessThan(100_000)
  }, 60_000)
})

describe('a memória do contorno tem teto', () => {
  /** Salas de borda irregular coladas, amostradas de px em px: quase nenhum ladrilho sai inteiro, é o pior caso. */
  const chaoPesado = (semente: number): FloorPiece[] =>
    Array.from({ length: 25 }, (_, i): FloorPiece => ({
      id: `${semente}-${i}`,
      op: 'add',
      modifiers: { noise: { amplitude: 10, scale: 24, seed: semente } },
      shape: { kind: 'rect', cx: 100 + (i % 5) * 210, cy: 100 + Math.floor(i / 5) * 210, w: 190, h: 190 },
    }))

  it('no máximo 4 chãos e 4 milhões de amostras; o mais antigo sai', () => {
    for (let mapa = 0; mapa < 5; mapa += 1) {
      extractFloorRings(chaoPesado(mapa), { step: 1 })
      expect(amostrasGuardadas().amostras).toBeLessThanOrEqual(TETO_DE_AMOSTRAS_GUARDADAS)
    }
    // Cada um guarda mais de 1 milhão: cinco não cabem, e o teto corta antes do quarto.
    expect(amostrasGuardadas().grades).toBeLessThan(4)
    expect(amostrasGuardadas().amostras).toBeGreaterThan(1_000_000)
    for (let k = 0; k < 6; k += 1) extractFloorRings(chaoPesado(k), { step: 12 })
    expect(amostrasGuardadas().grades).toBe(4)
  }, 60_000)
})

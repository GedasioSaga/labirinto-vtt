/**
 * O RECORTE DA ÁGUA A CADA PASSO DA FICHA (0.6.39): as células com água ficam
 * prontas por curva, e o pedaço do mar longe de tudo o que o jogador conhece
 * sai de uma vez, pela caixa. O que vai ao jogador tem de ser o mesmo.
 *
 * A conta de 13/12/2026 (célula a célula da caixa inteira) está congelada aqui, mais o canto que a margem corta entre dois
 * pontos dela (27/12/2026: a página o achava seco, e o mestre não) e a célula cheia de que ele só conhece uma quina, na beira da
 * vista (30/12/2026: ali aparecia o chão de baixo da água).
 * O custo é contado em perguntas ao conhecido, não em ms.
 */
import { describe, expect, it } from 'vitest'
import type { Agua, RegionPoint } from '../../types/map'
import { curvaGuardada } from './forma'
import { aguasParaJogador } from './recorte'

const G = 64
const PROVAS = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]] as const
const QUINAS = [[0.02, 0.02], [0.98, 0.02], [0.02, 0.98], [0.98, 0.98]] as const // as const: os quatro pares exatos

function dentroDeAntes(xy: readonly number[], x: number, y: number): boolean {
  let dentro = false
  const n = xy.length / 2
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const [xi, yi, xj, yj] = [xy[i * 2], xy[i * 2 + 1], xy[j * 2], xy[j * 2 + 1]]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

/** As provas da conta de antes que caem na água, por célula da caixa inteira: só da forma, feitas uma vez. */
function provasDeAntes(agua: Agua): Array<{ celula: string; p: RegionPoint }> {
  const xy = curvaGuardada(agua, G)
  const xs = xy.filter((_, i) => i % 2 === 0)
  const ys = xy.filter((_, i) => i % 2 === 1)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const provas: Array<{ celula: string; p: RegionPoint }> = []
  for (let lin = Math.floor(y0 / G); lin <= Math.floor(y1 / G); lin += 1) {
    for (let col = Math.floor(x0 / G); col <= Math.floor(x1 / G); col += 1) {
      for (const [fx, fy] of PROVAS) {
        const p = { x: (col + fx) * G, y: (lin + fy) * G }
        if (dentroDeAntes(xy, p.x, p.y)) provas.push({ celula: `${col},${lin}`, p })
      }
    }
  }
  return provas
}

/** As células que a conta de antes mandava: alguma prova na água, à mostra e conhecida, a cheia com uma quina assim, mais as da margem que saiu. */
function celulasDeAntes(provas: ReturnType<typeof provasDeAntes>, livre: (p: RegionPoint) => boolean, margens: readonly (readonly number[])[]): string[] {
  const celulas = new Set(provas.filter(({ p }) => livre(p)).map(({ celula }) => celula))
  const naAgua = new Map<string, number>()
  for (const { celula } of provas) naAgua.set(celula, (naAgua.get(celula) ?? 0) + 1)
  for (const [celula, quantas] of naAgua) {
    const [col, lin] = celula.split(',').map(Number)
    if (quantas === PROVAS.length && QUINAS.some(([fx, fy]) => livre({ x: (col + fx) * G, y: (lin + fy) * G }))) celulas.add(celula)
  }
  for (const m of margens) for (let i = 0; i + 1 < m.length; i += 2) celulas.add(`${Math.floor(m[i] / G)},${Math.floor(m[i + 1] / G)}`)
  return [...celulas].sort()
}

/** A margem passa por dentro da célula, conferido a cada 400 avos do trecho. */
function aMargemCorta(celula: string, margens: readonly (readonly number[])[]): boolean {
  const [col, lin] = celula.split(',').map(Number)
  return margens.some((m) =>
    m.some((_, i) => i % 2 === 0 && i + 3 < m.length && Array.from({ length: 401 }, (_nada, k) => k / 400).some((t) => Math.floor((m[i] + (m[i + 2] - m[i]) * t) / G) === col && Math.floor((m[i + 1] + (m[i + 3] - m[i + 1]) * t) / G) === lin)),
  )
}

function sorteio(semente: number): () => number {
  let s = semente
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

/** O que ele conhece: discos. Com a recusa por caixa, como o recorte do jogador a entrega. */
function discos(centros: readonly RegionPoint[], raio: number) {
  let perguntas = 0
  const conhece = (p: RegionPoint): boolean => {
    perguntas += 1
    return centros.some((c) => Math.hypot(p.x - c.x, p.y - c.y) <= raio)
  }
  const talvezNaCaixa = (minX: number, minY: number, maxX: number, maxY: number): boolean =>
    centros.some((c) => !(maxX < c.x - raio || minX > c.x + raio || maxY < c.y - raio || minY > c.y + raio))
  return { conhece, comCaixa: Object.assign((p: RegionPoint) => conhece(p), { talvezNaCaixa }), perguntas: () => perguntas }
}

const lago = (id: string, pontos: RegionPoint[], extra: Partial<Agua> = {}): Agua => ({ id, tipo: 'lago', pontos, cor: '#4b87a8', ...extra })

describe('o recorte da água pelas células prontas é o de antes', () => {
  it('lagos tortos, retos na linha das provas, com ponto repetido e um que se cruza: as mesmas células e margens', () => {
    const sorte = sorteio(39)
    const torto = (n: number, cx: number, cy: number, r: number): RegionPoint[] =>
      Array.from({ length: n }, (_, i) => ({ x: cx + Math.cos((i / n) * 6.2831853) * r * (0.3 + 0.7 * sorte()), y: cy + Math.sin((i / n) * 6.2831853) * r * (0.3 + 0.7 * sorte()) }))
    const aguas: Agua[] = [
      ...Array.from({ length: 6 }, (_, i) => lago(`torto${i}`, torto(9 + i, 2000, 2000, 900 + i * 150))),
      // Bordas em cima das provas (0,2, 0,5 e 0,8 da célula) e em cima da divisa da célula.
      lago('reto', [{ x: 10.2 * G, y: 10.5 * G }, { x: 30.8 * G, y: 10.5 * G }, { x: 30.8 * G, y: 31 * G }, { x: 10.2 * G, y: 31 * G }], { reto: true }),
      lago('repetido', torto(8, 2400, 1500, 700).flatMap((p) => [p, { ...p }]), { reto: true }),
      lago('cruzado', [{ x: 800, y: 800 }, { x: 3200, y: 3200 }, { x: 3200, y: 800 }, { x: 800, y: 3200 }], { reto: true }),
      lago('negativo', torto(11, -300, -500, 800)),
      { ...lago('mar', torto(16, 2000, 2000, 2600)), tipo: 'mar' },
    ]
    const escondido = (p: RegionPoint): boolean => p.x > 1800 && p.x < 2300 && p.y > 1700 && p.y < 2100
    const provas = aguas.map(provasDeAntes)
    let celulas = 0
    let cantos = 0
    for (let k = 0; k < 8; k += 1) {
      const { conhece, comCaixa } = discos([{ x: sorte() * 4000, y: sorte() * 4000 }, { x: sorte() * 1500 - 800, y: sorte() * 1500 - 800 }, { x: 2000, y: 2000 }], 250 + sorte() * 500)
      const livre = (p: RegionPoint): boolean => !escondido(p) && conhece(p)
      aguas.forEach((agua, i) => {
        const semCaixa = aguasParaJogador([agua], G, conhece, escondido)
        // Com a mesma chave de um passo a outro, como no jogo.
        const agora = aguasParaJogador([agua], G, comCaixa, escondido, undefined, 'k')
        expect(JSON.stringify(agora), agua.id).toBe(JSON.stringify(semCaixa))
        const recorte = agora?.[0]?.recorte
        const antes = new Set(celulasDeAntes(provas[i], livre, recorte?.margens ?? []))
        const novas = (recorte?.celulas ?? []).filter((c) => !antes.has(c))
        expect((recorte?.celulas ?? []).filter((c) => antes.has(c)), agua.id).toEqual([...antes])
        expect(novas.filter((c) => !aMargemCorta(c, recorte?.margens ?? [])), agua.id).toEqual([])
        celulas += recorte?.celulas?.length ?? 0
        cantos += novas.length
      })
    }
    expect(celulas).toBeGreaterThan(500)
    expect(cantos).toBeGreaterThan(5)
  })

  it('a água editada (objeto novo) não responde pelas células da antiga', () => {
    const { comCaixa } = discos([{ x: 1000, y: 1000 }], 500)
    const quadrado = (x: number): RegionPoint[] => [{ x, y: 600 }, { x: x + 800, y: 600 }, { x: x + 800, y: 1400 }, { x, y: 1400 }]
    const antes = aguasParaJogador([lago('l', quadrado(600), { reto: true })], G, comCaixa, () => false)
    const depois = aguasParaJogador([lago('l', quadrado(1200), { reto: true })], G, comCaixa, () => false)
    expect(antes?.[0]?.recorte?.celulas).toContain('10,14')
    expect(depois?.[0]?.recorte?.celulas).not.toContain('10,14')
    expect(depois?.[0]?.recorte?.celulas).toContain('20,14')
  })
})

describe('CUSTO de um passo da ficha ao lado do mar', () => {
  it('o mar longe do que ele conhece não é perguntado ponto a ponto', () => {
    const mar: Agua = { ...lago('mar', [{ x: 0, y: 0 }, { x: 200 * G, y: 0 }, { x: 200 * G, y: 120 * G }, { x: 0, y: 120 * G }], { reto: true }), tipo: 'mar' }
    const { comCaixa, perguntas } = discos([{ x: 40 * G, y: 60 * G }], 6 * G)
    const recorte = aguasParaJogador([mar], G, comCaixa, () => false)?.[0]?.recorte
    expect(recorte?.celulas?.length).toBeGreaterThan(100)
    // 24 mil células, 5 provas cada. Só as do pedaço em volta dele são perguntadas.
    expect(perguntas()).toBeLessThan(6000)
  })
})

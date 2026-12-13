/**
 * O CORTE DO PINCEL A CADA PASSO DA FICHA (0.6.39): penhasco, textura, neblina
 * e ambiente passam por `caminhosParaJogador`. O trecho do caminho longe de
 * tudo o que o jogador conhece sai de uma vez, pela caixa; o que vai ao jogador
 * tem de ser o mesmo da conta ponto a ponto, congelada aqui (13/12/2026).
 */
import { describe, expect, it } from 'vitest'
import type { RegionPoint } from '../types/map'
import { caminhosParaJogador, type CaminhoDePincel } from './penhasco'

type Pergunta = (p: RegionPoint) => boolean

function deAntes(lista: readonly CaminhoDePincel[], conhece: Pergunta, escondido: Pergunta, mora: Pergunta): CaminhoDePincel[] {
  const saida: CaminhoDePincel[] = []
  for (const traco of lista) {
    const { raio } = traco
    const pontos: RegionPoint[] = [{ x: traco.pontos[0].x, y: traco.pontos[0].y }]
    for (let i = 1; i < traco.pontos.length; i += 1) {
      const a = traco.pontos[i - 1]
      const b = traco.pontos[i]
      const passos = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (raio / 4)))
      for (let k = 1; k <= passos; k += 1) pontos.push({ x: a.x + ((b.x - a.x) * k) / passos, y: a.y + ((b.y - a.y) * k) / passos })
    }
    if (pontos.filter(mora).length * 2 > pontos.length) continue
    const noDisco = (p: RegionPoint): boolean => {
      if (conhece(p)) return true
      for (let i = 0; i < 8; i += 1) {
        const t = (i / 8) * Math.PI * 2
        if (conhece({ x: p.x + Math.cos(t) * raio, y: p.y + Math.sin(t) * raio })) return true
      }
      return false
    }
    const folga = (dentro: RegionPoint, fora: RegionPoint | undefined): RegionPoint[] => {
      if (fora === undefined) return []
      const d = Math.hypot(fora.x - dentro.x, fora.y - dentro.y)
      const t = d <= raio ? 1 : raio / d
      const p = { x: dentro.x + (fora.x - dentro.x) * t, y: dentro.y + (fora.y - dentro.y) * t }
      return escondido(p) ? [] : [p]
    }
    let pedaco = 0
    let inicio = -1
    const fechar = (fim: number): void => {
      saida.push({ ...traco, id: `${traco.id}~${pedaco}`, pontos: [...folga(pontos[inicio], pontos[inicio - 1]), ...pontos.slice(inicio, fim), ...folga(pontos[fim - 1], pontos[fim])] })
      pedaco += 1
      inicio = -1
    }
    pontos.forEach((p, i) => {
      if (!escondido(p) && noDisco(p)) inicio = inicio < 0 ? i : inicio
      else if (inicio >= 0) fechar(i)
    })
    if (inicio >= 0) fechar(pontos.length)
  }
  return saida
}

function sorteio(semente: number): () => number {
  let s = semente
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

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

describe('o corte do pincel com a recusa por caixa é o de antes', () => {
  it('caminhos sorteados, toque de um ponto, pincel largo, lugar escondido e caminho que mora nele', () => {
    const sorte = sorteio(77)
    const lista: CaminhoDePincel[] = Array.from({ length: 30 }, (_, i) => ({
      id: `t${i}`,
      raio: 20 + sorte() * 120,
      pontos: Array.from({ length: i % 7 === 0 ? 1 : 2 + Math.floor(sorte() * 12) }, () => ({ x: sorte() * 5000 - 500, y: sorte() * 5000 - 500 })),
    }))
    const escondido: Pergunta = (p) => p.x > 2000 && p.x < 2600 && p.y > 1000 && p.y < 2500
    const mora: Pergunta = (p) => p.x < 900
    let pedacos = 0
    for (let k = 0; k < 12; k += 1) {
      const { conhece, comCaixa } = discos([{ x: sorte() * 4000, y: sorte() * 4000 }, { x: sorte() * 4000, y: sorte() * 4000 }], 200 + sorte() * 500)
      const esperado = JSON.stringify(deAntes(lista, conhece, escondido, mora))
      expect(JSON.stringify(caminhosParaJogador(lista, comCaixa, escondido, mora))).toBe(esperado)
      expect(JSON.stringify(caminhosParaJogador(lista, conhece, escondido, mora))).toBe(esperado)
      pedacos += caminhosParaJogador(lista, comCaixa, escondido, mora).length
    }
    expect(pedacos).toBeGreaterThan(50)
  })

  it('o mesmo caminho com outro raio não reaproveita o de antes; a lista editada também não', () => {
    const pontos = [{ x: 0, y: 0 }, { x: 800, y: 0 }]
    const tudo: Pergunta = () => true
    const nada: Pergunta = () => false
    const com = (p: RegionPoint[], raio: number): CaminhoDePincel[] => caminhosParaJogador([{ id: 'a', raio, pontos: p }], tudo, nada)
    expect(com(pontos, 40)).toEqual(deAntes([{ id: 'a', raio: 40, pontos }], tudo, nada, nada))
    expect(com(pontos, 80)).toEqual(deAntes([{ id: 'a', raio: 80, pontos }], tudo, nada, nada))
    const editado = [{ x: 0, y: 0 }, { x: 800, y: 300 }]
    expect(com(editado, 80)).toEqual(deAntes([{ id: 'a', raio: 80, pontos: editado }], tudo, nada, nada))
  })
})

describe('CUSTO de um passo da ficha num mapa todo pintado', () => {
  it('os traços longe dela não são perguntados ponto a ponto', () => {
    const lista: CaminhoDePincel[] = Array.from({ length: 60 }, (_, i) => ({ id: `l${i}`, raio: 40, pontos: [{ x: 0, y: i * 200 }, { x: 12000, y: i * 200 }] }))
    const { comCaixa, perguntas } = discos([{ x: 3000, y: 3000 }], 500)
    expect(caminhosParaJogador(lista, comCaixa, () => false).length).toBeGreaterThan(3)
    // 72 mil pontos, até 9 perguntas cada. Só os trechos em volta dela são perguntados.
    expect(perguntas()).toBeLessThan(10_000)
  })
})

import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { Desafio, MapData, Prop, Token, Wall } from '../../types/map'
import { agirNoHost, empurrarNoMapaNoHost, mapaComPuzzle, type DesafioDePuzzle } from '../../net/puzzleNoHost'
import { progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import type { DirecaoDaBolinha, EstatuasNoMapa, Puzzle } from '../tipos'
import { estatuasPadrao } from './estatuas'
import { estatuasQueAndam } from './estatuasQueAndam'
import { casaDoPonto, casasDaGaleria, centroDaCasa, chaveDaCasa, empurrarNoMapa, lancesNoMapa, mapaComEmpurrao, marcasCobertas, minimoNoMapa, regraDaGaleria, type CasaNoMapa } from './noMapa'

const G = 40
const c = (col: number, row: number) => centroDaCasa({ col, row }, G)

function ficha(id: string, col: number, row: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: id, ...c(col, row), size: 1, image: null, ...extra }
}
function objeto(id: string, col: number, row: number, mobilia: Prop['mobilia'] = 'estatuaDeCavalo'): Prop {
  return { id, src: '', ...c(col, row), width: G, height: G, linkedMapPath: null, ...(mobilia === undefined ? {} : { mobilia }) } as Prop
}
function parede(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra }
}
/** A sala de `cols` x `rows` casas a partir de (1,1), murada. */
function sala(cols: number, rows: number): Wall[] {
  const [x0, y0, x1, y1] = [G, G, (cols + 1) * G, (rows + 1) * G]
  return [parede('n', x0, y0, x1, y0), parede('s', x0, y1, x1, y1), parede('o', x0, y0, x0, y1), parede('l', x1, y0, x1, y1)]
}
function mapa(patch: Partial<MapData>): MapData {
  return { ...createEmptyMap('m', 'M', 600, 600, G), ...patch }
}
const dono = { p1: ['f1'] }

function pedido(map: MapData, noMapa: EstatuasNoMapa, propId: string, direcao: DirecaoDaBolinha, extra: { puxar?: boolean; podePuxar?: boolean; barradas?: string[] } = {}) {
  return empurrarNoMapa({ map, noMapa, podePuxar: extra.podePuxar ?? false, propId, tokenId: 'f1', direcao, puxar: extra.puxar ?? false, playerId: 'p1', ownership: dono, casasBarradas: new Set(extra.barradas ?? []) })
}

describe('empurrar estátuas no mapa: a colisão', () => {
  const galeria: EstatuasNoMapa = { estatuas: [{ ...c(3, 3), propId: 'e1' }, { ...c(5, 5), propId: 'e2' }], marcas: [{ propId: 'm1' }] }
  const base = mapa({ walls: sala(8, 8), props: [objeto('e1', 3, 3), objeto('e2', 5, 5), objeto('m1', 4, 3, 'placaDePressao')], tokens: [ficha('f1', 2, 3)] })

  it('empurra uma casa com a ficha atrás, a ficha anda junto, e só encostada de lado', () => {
    const feito = pedido(base, galeria, 'e1', 'direita')
    expect(feito).toEqual({ estatua: { propId: 'e1', ...c(4, 3) }, ficha: { tokenId: 'f1', ...c(3, 3) }, nasMarcas: true })
    // De lado errado (a ficha à esquerda empurra para a direita, não para baixo) e na diagonal: longe.
    expect(pedido(base, galeria, 'e1', 'baixo')).toBe('estatua_longe')
    expect(pedido({ ...base, tokens: [ficha('f1', 2, 2)] }, galeria, 'e1', 'direita')).toBe('estatua_longe')
    // Puxar só com o puxar ligado: a ficha na frente recua mais uma casa.
    const naFrente = { ...base, tokens: [ficha('f1', 4, 3)] }
    expect(pedido(naFrente, galeria, 'e1', 'direita', { puxar: true })).toBe('mudou')
    expect(pedido(naFrente, galeria, 'e1', 'direita', { puxar: true, podePuxar: true })).toEqual({ estatua: { propId: 'e1', ...c(4, 3) }, ficha: { tokenId: 'f1', ...c(5, 3) }, nasMarcas: true })
  })

  it('parede, porta fechada, outra estátua, outra ficha e a Muralha barram; porta aberta deixa', () => {
    const comParede = (w: Wall) => ({ ...base, walls: [...base.walls, w] })
    // Parede entre a estátua e a casa da frente; e entre a ficha e a estátua.
    expect(pedido(comParede(parede('x', 4 * G, 2 * G, 4 * G, 5 * G)), galeria, 'e1', 'direita')).toBe('estatua_travada')
    expect(pedido(comParede(parede('x', 3 * G, 2 * G, 3 * G, 5 * G)), galeria, 'e1', 'direita')).toBe('estatua_travada')
    const porta = (open: boolean) => parede('d', 4 * G, 3 * G, 4 * G, 4 * G, { door: { open, locked: false, kind: 'normal' } })
    expect(pedido(comParede(porta(false)), galeria, 'e1', 'direita')).toBe('estatua_travada')
    expect(typeof pedido(comParede(porta(true)), galeria, 'e1', 'direita')).toBe('object')
    // A outra estátua na frente, outra ficha na frente e a Muralha na casa da frente.
    const outraNaFrente = { ...base, props: [objeto('e1', 3, 3), objeto('e2', 4, 3), objeto('m1', 6, 6, 'placaDePressao')] }
    expect(pedido(outraNaFrente, galeria, 'e1', 'direita')).toBe('estatua_travada')
    expect(pedido({ ...base, tokens: [ficha('f1', 2, 3), ficha('f2', 4, 3)] }, galeria, 'e1', 'direita')).toBe('estatua_travada')
    expect(pedido(base, galeria, 'e1', 'direita', { barradas: ['4,3'] })).toBe('estatua_travada')
  })
})

// ------------------------------------------------------------------ o host: a porta ligada abre na última marca

function desafioDaGaleria(noMapa: EstatuasNoMapa, porta: string): DesafioDePuzzle {
  const molde = puzzleDoModelo('porta')
  const puzzle: Puzzle = { ...molde, futuro: { ...estatuasPadrao(7), noMapa }, desfecho: { ...molde.desfecho, abrePorta: true } }
  return { id: 'd1', nome: 'Galeria', lugar: { tipo: 'nenhum' }, minigame: { jogo: 'puzzle', puzzle }, portaLigada: porta } as unknown as DesafioDePuzzle
}

describe('empurrar estátuas no mapa: o host', () => {
  it('a última estátua na marca resolve e abre a porta ligada; pelo caminho comum do puzzle, não vale', () => {
    const noMapa: EstatuasNoMapa = { estatuas: [{ ...c(3, 3), propId: 'e1' }], marcas: [{ propId: 'm1' }] }
    const porta = parede('pt', 9 * G, 1 * G, 9 * G, 2 * G, { door: { open: false, locked: true, kind: 'normal' } })
    const desafio = desafioDaGaleria(noMapa, 'pt')
    const map = mapa({ walls: [...sala(8, 8), porta], props: [objeto('e1', 3, 3), objeto('m1', 4, 3, 'placaDePressao')], tokens: [ficha('f1', 2, 3)], desafios: [desafio as Desafio] })
    expect([...estatuasQueAndam(map)]).toEqual([['e1', 'empurrar']])
    const comum = { map, personagens: [], sistema: null, nomeDoJogador: 'Bia', agora: 1, novoId: () => 'n1', pecaDoAcervo: () => null, itemParaElas: <T>(item: T) => item, documentoDaBiblioteca: () => null }
    const acao = { tipo: 'empurrarNoMapa' as const, tokenId: 'f1', direcao: 'direita' as const }
    // Quem manda a ação pelo caminho comum do puzzle não resolve nada: o motor recusa sem o host das estátuas.
    expect(agirNoHost({ ...comum, desafio, token: ficha('f1', 2, 3), acao })).toEqual({ ok: false, motivo: 'mudou' })
    const r = empurrarNoMapaNoHost({ ...comum, mapaDoPiso: map, propId: 'e1', acao, playerId: 'p1', ownership: dono })
    if (!r.ok) throw new Error(`recusado: ${r.motivo}`)
    expect(r.resolvido?.abriuPorta).toBe(true)
    const depois = mapaComPuzzle(map, r.aplicado)
    expect(depois.props.find((p) => p.id === 'e1')).toMatchObject(c(4, 3))
    expect(depois.tokens.find((t) => t.id === 'f1')).toMatchObject(c(3, 3))
    expect(depois.walls.find((w) => w.id === 'pt')?.door).toMatchObject({ open: true, locked: false })
    // Resolvida, a estátua para de andar (sai do recorte) e o host recusa com "resolvido".
    expect(estatuasQueAndam(depois).size).toBe(0)
    expect(empurrarNoMapaNoHost({ ...comum, map: depois, mapaDoPiso: depois, propId: 'e1', acao: { ...acao, direcao: 'direita' }, playerId: 'p1', ownership: dono })).toEqual({ ok: false, motivo: 'resolvido' })
    expect(progressoInicial).toBeTypeOf('function')
  })
})

// ------------------------------------------------------------------ o robô que joga como gente (regra global de teste de jogos)

/** Sorteio com semente (mulberry32): mesma semente, mesma partida. */
function sorteio(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface GaleriaPronta {
  nome: string
  map: MapData
  noMapa: EstatuasNoMapa
}

/** As 3 galerias prontas do teste. Cada uma resolve só empurrando. */
function galeriasProntas(): GaleriaPronta[] {
  const com = (nome: string, cols: number, rows: number, estatuas: [number, number][], marcas: [number, number, number?][], ficha0: [number, number], extras: Wall[] = []): GaleriaPronta => {
    const noMapa: EstatuasNoMapa = {
      estatuas: estatuas.map(([col, row], i) => ({ propId: `e${i}`, ...c(col, row) })),
      marcas: marcas.map(([, , pede], i) => ({ propId: `m${i}`, ...(pede === undefined ? {} : { estatua: `e${pede}` }) })),
    }
    const props = [...estatuas.map(([col, row], i) => objeto(`e${i}`, col, row)), ...marcas.map(([col, row], i) => objeto(`m${i}`, col, row, 'placaDePressao'))]
    return { nome, noMapa, map: mapa({ walls: [...sala(cols, rows), ...extras], props, tokens: [ficha('f1', ...ficha0)] }) }
  }
  return [
    // 1) O salão: uma estátua de cavalo, a marca do outro lado.
    com('Salão', 6, 6, [[3, 3]], [[5, 5]], [1, 1]),
    // 2) Dois pedestais: duas estátuas e duas marcas, uma coluna (parede curta) no meio.
    com('Dois pedestais', 7, 6, [[3, 3], [5, 3]], [[3, 5], [6, 5]], [1, 1], [parede('coluna', 4 * G, 2 * G, 5 * G, 2 * G)]),
    // 3) Cada uma na sua: a marca da esquerda pede a estátua 0, a da direita a 1.
    com('Cada uma na sua', 7, 6, [[3, 3], [5, 3]], [[2, 5, 0], [6, 2, 1]], [1, 1]),
  ]
}

/** As casas aonde a ficha chega andando (sem atravessar estátua nem parede). */
function alcanceDaFicha(de: CasaNoMapa, estatuas: readonly CasaNoMapa[], regra: ReturnType<typeof regraDaGaleria>): Set<string> {
  const ocupadas = new Set(estatuas.map(chaveDaCasa))
  const vistas = new Set([chaveDaCasa(de)])
  const fila = [de]
  const lados: DirecaoDaBolinha[] = ['cima', 'direita', 'baixo', 'esquerda']
  const passo = { cima: [0, -1], direita: [1, 0], baixo: [0, 1], esquerda: [-1, 0] } as const
  while (fila.length > 0) {
    const casa = fila.shift() as CasaNoMapa
    for (const lado of lados) {
      const prox = { col: casa.col + passo[lado][0], row: casa.row + passo[lado][1] }
      const k = chaveDaCasa(prox)
      if (vistas.has(k) || ocupadas.has(k) || !regra.passa(casa, lado)) continue
      vistas.add(k)
      fila.push(prox)
    }
  }
  return vistas
}

/**
 * O robô de gente: reação de ~250 ms (com ruído), 10% de erro (um lance válido
 * ao acaso), e no resto o lance que deixa o mínimo menor. Anda até a casa de
 * trás pelo caminho que existe e empurra pela regra de verdade (`empurrarNoMapa`).
 */
function jogarComoGente(g: GaleriaPronta, semente: number, teto: number): { resolveu: boolean; empurroes: number; ms: number } {
  const rand = sorteio(semente)
  const regra = regraDaGaleria(g.map, g.noMapa, false)
  let map = g.map
  let ms = 0
  for (let empurroes = 0; empurroes <= teto; empurroes++) {
    const casas = casasDaGaleria(map, g.noMapa)
    if (marcasCobertas(map.props, g.noMapa, G)) return { resolveu: true, empurroes, ms }
    if (empurroes === teto) break
    const token = map.tokens[0] as Token
    const alcance = alcanceDaFicha(casaDoPonto(token.x, token.y, G), casas.estatuas, regra)
    const opcoes = lancesNoMapa(casas.estatuas, regra, false).filter(({ lance }) => {
      const e = casas.estatuas[lance.estatua] as CasaNoMapa
      const atras = { col: e.col - (lance.direcao === 'direita' ? 1 : lance.direcao === 'esquerda' ? -1 : 0), row: e.row - (lance.direcao === 'baixo' ? 1 : lance.direcao === 'cima' ? -1 : 0) }
      return alcance.has(chaveDaCasa(atras))
    })
    if (opcoes.length === 0) break
    ms += 250 + (rand() - 0.5) * 160
    const pior = Number.POSITIVE_INFINITY
    const escolhida =
      rand() < 0.1
        ? (opcoes[Math.floor(rand() * opcoes.length)] as (typeof opcoes)[number])
        : opcoes.reduce((melhor, o) => ((minimoNoMapa(o.depois, casas.marcas, regra, false) ?? pior) < (minimoNoMapa(melhor.depois, casas.marcas, regra, false) ?? pior) ? o : melhor))
    const e = casas.estatuas[escolhida.lance.estatua] as CasaNoMapa
    const d = { cima: [0, -1], direita: [1, 0], baixo: [0, 1], esquerda: [-1, 0] }[escolhida.lance.direcao]
    const comFicha = { ...map, tokens: [{ ...token, ...c(e.col - (d[0] as number), e.row - (d[1] as number)) }] }
    const feito = pedido(comFicha, g.noMapa, `e${escolhida.lance.estatua}`, escolhida.lance.direcao)
    if (typeof feito === 'string') throw new Error(`a regra de verdade recusou um lance da busca: ${feito}`)
    map = mapaComEmpurrao(comFicha, feito)
  }
  return { resolveu: false, empurroes: teto, ms }
}

describe('empurrar estátuas no mapa: o robô que joga como gente', () => {
  // META escrita antes de rodar (01/12): em cada galeria, 30 sementes, Normal (reação ~250 ms, 10% de erro)
  // resolve em >= 90% das partidas, em até 2x o mínimo + 6 empurrões, e a busca do mínimo fecha em < 200 ms.
  it('resolve as 3 galerias prontas em >= 90% das partidas, dentro do teto de empurrões', () => {
    for (const g of galeriasProntas()) {
      const casas = casasDaGaleria(g.map, g.noMapa)
      const t0 = performance.now()
      const minimo = minimoNoMapa(casas.estatuas, casas.marcas, regraDaGaleria(g.map, g.noMapa, false), false)
      const msDaBusca = performance.now() - t0
      expect(minimo, g.nome).not.toBeNull()
      expect(msDaBusca, `${g.nome}: a busca do mínimo`).toBeLessThan(200)
      const teto = 2 * (minimo as number) + 6
      const partidas = Array.from({ length: 30 }, (_, i) => jogarComoGente(g, 1000 + i, teto))
      const taxa = partidas.filter((p) => p.resolveu).length / partidas.length
      console.info(`[robô] ${g.nome}: mínimo ${minimo}, teto ${teto}, resolveu ${Math.round(taxa * 100)}%, média ${Math.round(partidas.reduce((s, p) => s + p.empurroes, 0) / partidas.length)} empurrões, ${Math.round(partidas.reduce((s, p) => s + p.ms, 0) / partidas.length / 100) / 10} s de reação, busca ${msDaBusca.toFixed(0)} ms`)
      expect(taxa, g.nome).toBeGreaterThanOrEqual(0.9)
    }
  })
})

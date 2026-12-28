/**
 * ANDAR NA RUA (Cidade viva, B5): 24 pessoas, 60 s, numa rua de 40x4 pintada de beira a beira. Depois da pintura entraram uma
 * casa de paredes com a porta aberta, um lago que estreita a rua, um barranco, a banca e a mesa da feira e uma Sala colada. No
 * segundo minuto a gente trabalha num cais sem objeto nenhum, e as bancas caem em cima de quem já andava ali. Depois, com uma
 * jogadora olhando: ninguém some nem surge à vista dela fora da beira do mapa, a rua sem saída enche aos poucos, e na praça
 * desenhada como Sala quem sobra da hora só sai por uma porta. Por fim, só o mestre olha e a rua Cheia passa a Pouca: quem sobra
 * sai andando, e ninguém some no meio dela.
 */
import { describe, expect, it } from 'vitest'
import type { Casa } from '../../../regras/gas'
import { comRuaPintada } from '../../../regras/populacao/rua/mancha'
import type { MapData, Prop, Wall } from '../../../types/map'
import { geosDoBarranco, segmentosQueSeguram } from '../../barranco'
import { motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { segmentsIntersect } from '../../collision'
import { mulberry32 } from '../../dados3d/acaso'
import { createEmptyMap } from '../../mapFactory'
import { criarMovel } from '../../mobilia'
import { ficha, parede, porta, sala } from '../../perigoPlanta.fixture'
import { type Figurante, PASSO_DA_VIDA_MS, type Ponto } from '../tipos'
import { vistaDosJogadores } from './aVista'
import { passoDaGente } from './passo'

const G = 50
const [COLUNAS, PRIMEIRA, LINHAS] = [40, 8, 4]
const UM_MINUTO_MS = 60_000
const GENTE = 24
/** As bancas chegam com a rua cheia, e quem ficou debaixo delas tem isto para sair. */
const [POE_AS_BANCAS_MS, TEMPO_DE_SAIR_MS] = [10_000, 3000]

/** A casa por cima da pintura: colunas 10 a 14, linhas 4 a 9; a porta ABERTA dá para a rua, embaixo. */
const CASA: Wall[] = [
  parede('n', 10 * G, 4 * G, 15 * G, 4 * G), parede('o', 10 * G, 4 * G, 10 * G, 10 * G), parede('l', 15 * G, 4 * G, 15 * G, 10 * G),
  parede('s1', 10 * G, 10 * G, 12 * G, 10 * G), parede('porta', 12 * G, 10 * G, 13 * G, 10 * G, porta(true)), parede('s2', 13 * G, 10 * G, 15 * G, 10 * G),
]
const MOVEIS = [criarMovel('barraca', { x: 19 * G, y: 8.5 * G }, G, 'banca'), criarMovel('mesaRedonda', { x: 28 * G, y: 11 * G }, G, 'mesa')]

function mapa(): MapData {
  const casas: Casa[] = Array.from({ length: COLUNAS * LINHAS }, (_, i) => [i % COLUNAS, PRIMEIRA + Math.floor(i / COLUNAS)])
  const pintado = comRuaPintada(createEmptyMap('m', 'Vila', COLUNAS, 20, G), 'z-rua', { casas, piso: 0 }, false)
  return {
    ...pintado,
    gente: (pintado.gente ?? []).map((a) => ({ ...a, quantidade: GENTE })),
    walls: CASA,
    props: MOVEIS,
    regions: [sala('loja', 'Loja', 2 * G, 12 * G, 7 * G, 16 * G)],
    aguas: [{ id: 'lago', tipo: 'lago', cor: '#3a6a8a', reto: true, pontos: [{ x: 22 * G, y: 10 * G }, { x: 26 * G, y: 10 * G }, { x: 26 * G, y: 14 * G }, { x: 22 * G, y: 14 * G }] }],
    barranco: { quadrado: G, origem: { x: 0, y: 0 }, quadrados: [], rampas: [], riscos: [{ id: 'b', lado: 1, pontos: [{ x: 31 * G, y: 9 * G }, { x: 35 * G, y: 9 * G }] }] },
  }
}

/** O chão da rua, contado à mão: a faixa, menos a casa e o lago. */
function naRua(p: Ponto): boolean {
  const [c, l] = [p.x / G, p.y / G]
  const faixa = c >= 0 && c <= COLUNAS && l >= PRIMEIRA && l <= PRIMEIRA + LINHAS
  return faixa && !(c > 10 && c < 15 && l < 10) && !(c > 22 && c < 26 && l > 10)
}

/** O meio da pessoa está no móvel (0,3 casa de folga: o contorno do desenho é menor que a caixa). */
const noMovel = (moveis: readonly Prop[], p: Ponto): boolean => moveis.some((m) => Math.abs(p.x - m.x) < m.width / 2 - 0.3 * G && Math.abs(p.y - m.y) < m.height / 2 - 0.3 * G)

/** Quem sai ou entra junto da beira do mapa está a até isto dela, em casas. */
const NA_BEIRA_CASAS = 0.6
const longeDaBeira = (map: MapData, p: Ponto): boolean => Math.min(p.x, p.y, map.width * G - p.x, map.height * G - p.y) > NA_BEIRA_CASAS * G
/** Junto da porta da casa, do lado da rua, a até uma casa dela. */
const naPortaDaCasa = (p: Ponto): boolean => Math.hypot(p.x - 12.5 * G, p.y - 10 * G) <= G
/** Longe de toda saída de verdade: nem a beira do mapa, nem a porta. */
const longeDaSaida = (map: MapData, p: Ponto): boolean => longeDaBeira(map, p) && !naPortaDaCasa(p)

interface Olhos {
  readonly duraMs?: number
  /** A ficha da jogadora no mapa; ausente = só o mestre olha. */
  readonly jogadora?: string
  readonly semente?: number
}

/** Um minuto da gente. `mapaEm` dá o mapa do tique; `olhar` vê cada um com o de antes (`de` ausente = entrou, `para` ausente = saiu). */
function umMinuto(mapaEm: (agora: number, figurantes: readonly Figurante[]) => MapData, olhar: (agora: number, de: Figurante | undefined, para: Figurante | undefined) => void, { duraMs = UM_MINUTO_MS, jogadora, semente = 11 }: Olhos = {}): readonly Figurante[] {
  const motor = motorImediato()
  const sorte = mulberry32(semente)
  let [figurantes, proximoId]: [readonly Figurante[], number] = [[], 1]
  for (let agora = 0; agora <= duraMs; agora += PASSO_DA_VIDA_MS) {
    const antes = new Map(figurantes.map((f) => [f.id, f]))
    const map = mapaEm(agora, figurantes)
    const aVista = jogadora === undefined ? undefined : vistaDosJogadores(map, new Set([jogadora]))
    const passo = passoDaGente({ sceneId: 'vila', map, figurantes, proximoId, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor, ...(aVista === undefined ? {} : { aVista }) })
    ;({ figurantes, proximoId } = passo)
    for (const f of figurantes) {
      olhar(agora, antes.get(f.id), f)
      antes.delete(f.id)
    }
    for (const f of antes.values()) olhar(agora, f, undefined)
  }
  return figurantes
}

describe('a gente anda na rua pintada', () => {
  it('fica nas casas da rua, desvia de tudo, segue o comprido e entra e sai pela beira do mapa e pela porta', () => {
    const map = mapa()
    const barranco = segmentosQueSeguram(geosDoBarranco(map.barranco, 0, G))
    expect(barranco.length).toBeGreaterThan(0)
    const solidos = [...CASA.map((w) => ({ a: { x: w.x1, y: w.y1 }, b: { x: w.x2, y: w.y2 } })), ...barranco.map((s) => ({ a: { x: s.ax, y: s.ay }, b: { x: s.bx, y: s.by } }))]
    const conta = { fora: 0, atravessou: 0, noMovel: 0, dx: 0, dy: 0, sairam: 0, entraram: 0, longeDaSaida: 0 }
    umMinuto(() => map, (agora, de, para) => {
      if (para === undefined) {
        conta.sairam += 1
        if (de !== undefined && longeDaSaida(map, de)) conta.longeDaSaida += 1
        return
      }
      if (!naRua(para)) conta.fora += 1
      if (noMovel(MOVEIS, para)) conta.noMovel += 1
      if (de === undefined) {
        if (agora === 0) return
        conta.entraram += 1
        if (longeDaSaida(map, para)) conta.longeDaSaida += 1
        return
      }
      conta.dx += Math.abs(para.x - de.x)
      conta.dy += Math.abs(para.y - de.y)
      if (solidos.some((s) => segmentsIntersect(de, para, s.a, s.b))) conta.atravessou += 1
    })
    expect(conta).toMatchObject({ fora: 0, atravessou: 0, noMovel: 0, longeDaSaida: 0 })
    expect(conta.sairam).toBeGreaterThanOrEqual(6)
    expect(conta.entraram).toBeGreaterThanOrEqual(6)
    expect(conta.dx).toBeGreaterThanOrEqual(conta.dy * 3)
  })

  // Na semente 5, um deles sai de baixo da banca e o tique acaba com ele ainda encostado nela.
  it.each([{ semente: 11, vaiEVem: 6 }, { semente: 5, vaiEVem: 2 }])('no cais, quem trabalha também entra e sai, e a banca posta em cima de quem está ali não prende ninguém (semente $semente)', ({ semente, vaiEVem }) => {
    const vazio = mapa()
    const cais: MapData = { ...vazio, props: [], gente: (vazio.gente ?? []).map((a) => ({ ...a, fazer: 'trabalha' })) }
    let comBancas: MapData | null = null
    const presos = new Map<number, Ponto>()
    const conta = { sairam: 0, entraram: 0, longeDaSaida: 0, dentroDepois: 0 }
    const ficaram = umMinuto((agora, figurantes) => {
      if (agora < POE_AS_BANCAS_MS) return cais
      if (comBancas === null) {
        // Em cima de três que estão no aberto, longe uns dos outros.
        const alvos = [[2, 9], [16, 21], [27, 38]].flatMap(([de = 0, ate = 0]) => figurantes.filter((f) => f.x > de * G && f.x < ate * G && f.y > 9 * G && f.y < 11 * G).slice(0, 1))
        comBancas = { ...cais, props: alvos.map((f, i) => criarMovel('barraca', { x: f.x, y: f.y }, G, `banca-${i}`)) }
        for (const f of figurantes) if (noMovel(comBancas.props, f)) presos.set(f.id, { x: f.x, y: f.y })
      }
      return comBancas
    }, (agora, de, para) => {
      const naBeira = para ?? de
      if (agora > 0 && (de === undefined || para === undefined)) {
        conta[de === undefined ? 'entraram' : 'sairam'] += 1
        if (naBeira !== undefined && longeDaSaida(cais, naBeira)) conta.longeDaSaida += 1
      }
      if (para !== undefined && agora > POE_AS_BANCAS_MS + TEMPO_DE_SAIR_MS && noMovel(comBancas?.props ?? [], para)) conta.dentroDepois += 1
    }, { semente })
    expect(presos.size).toBeGreaterThanOrEqual(3)
    expect(conta).toMatchObject({ longeDaSaida: 0, dentroDepois: 0 })
    expect(ficaram.filter((f) => Math.hypot(f.x - (presos.get(f.id)?.x ?? Number.POSITIVE_INFINITY), f.y - (presos.get(f.id)?.y ?? 0)) < G)).toEqual([])
    expect(conta.sairam).toBeGreaterThanOrEqual(vaiEVem)
    expect(conta.entraram).toBeGreaterThanOrEqual(vaiEVem)
  })

  /** Uma rua de 5 casas de largura, da coluna `de` à `ate`, com a ficha da jogadora no meio da largura, na coluna `dela`. */
  const comJogadora = (colunas: number, [de, ate]: Casa, dela: number, walls: Wall[]): MapData => {
    const casas: Casa[] = Array.from({ length: (ate - de) * 5 }, (_, i) => [de + (i % (ate - de)), PRIMEIRA + Math.floor(i / (ate - de))])
    const pintado = comRuaPintada(createEmptyMap('m', 'Vila', colunas, 20, G), 'z-rua', { casas, piso: 0 }, false)
    return { ...pintado, walls, tokens: [ficha('jogadora', dela * G, (PRIMEIRA + 2.5) * G)], gente: (pintado.gente ?? []).map((a) => ({ ...a, quantidade: 40 })) }
  }

  it('com a jogadora a 5 casas da ponta, ninguém some nem surge à vista dela longe da beira do mapa, e o vai e vem segue', () => {
    const map = comJogadora(60, [0, 60], 5, CASA)
    const vista = vistaDosJogadores(map, new Set(['jogadora']))
    const conta = { sairam: 0, aVista: 0 }
    umMinuto(() => map, (_agora, de, para) => {
      if (de !== undefined && para !== undefined) return
      if (para === undefined) conta.sairam += 1
      const onde = para ?? de
      if (onde !== undefined && vista?.(onde, 0) === true && longeDaBeira(map, onde)) conta.aVista += 1
    }, { duraMs: 90_000, jogadora: 'jogadora' })
    expect(conta.aVista).toBe(0)
    expect(conta.sairam).toBeGreaterThanOrEqual(6)
  })

  it('a rua no meio do mapa, sem porta e toda à vista, não perde ninguém e enche aos poucos; a praça que é Sala também não', () => {
    const map = comJogadora(60, [15, 45], 30, [])
    const porSegundo = new Map<number, number>()
    const conta = { sairam: 0, entraram: 0, cheiaEm: 0 }
    umMinuto(() => map, (agora, de, para) => {
      if (para === undefined) conta.sairam += 1
      if (de !== undefined) return
      conta.entraram += 1
      if (conta.entraram === 40) conta.cheiaEm = agora
      const segundo = Math.floor(agora / 1000)
      porSegundo.set(segundo, (porSegundo.get(segundo) ?? 0) + 1)
    }, { jogadora: 'jogadora' })
    expect(conta).toMatchObject({ sairam: 0, entraram: 40 })
    expect(conta.cheiaEm).toBeGreaterThanOrEqual(20_000)
    expect(conta.cheiaEm).toBeLessThanOrEqual(45_000)
    expect(Math.max(...porSegundo.values())).toBeLessThanOrEqual(4)

    // A praça desenhada como Sala, inteira à vista dela, quando a hora muda e sobram 18 das 24. Sem parede ninguém some; com parede e
    // uma porta fechada embaixo, saem todos por ela.
    const cercada = [
      parede('n', 10 * G, 4 * G, 30 * G, 4 * G), parede('o', 10 * G, 4 * G, 10 * G, 16 * G), parede('l', 30 * G, 4 * G, 30 * G, 16 * G),
      parede('s1', 10 * G, 16 * G, 20 * G, 16 * G), parede('porta', 20 * G, 16 * G, 21 * G, 16 * G, porta(false)), parede('s2', 21 * G, 16 * G, 30 * G, 16 * G),
    ]
    const praca = (walls: Wall[], quantidade: number): MapData => ({
      ...createEmptyMap('m', 'Vila', 40, 20, G), walls, regions: [sala('praca', 'Praça', 10 * G, 4 * G, 30 * G, 16 * G)],
      tokens: [ficha('jogadora', 20 * G, 10 * G)], gente: [{ id: 'p', sala: 'praca', quantidade, zona: 'z-rua' }],
    })
    for (const { walls, ficam } of [{ walls: [], ficam: 24 }, { walls: cercada, ficam: 6 }]) {
      const [cheia, vazia] = [praca(walls, 24), praca(walls, 6)]
      let noMeio = 0
      const acabou = umMinuto((agora) => (agora < 10_000 ? cheia : vazia), (_agora, de, para) => {
        if (de !== undefined && para === undefined && Math.hypot(de.x - 20.5 * G, de.y - 16 * G) > 1.5 * G) noMeio += 1
      }, { jogadora: 'jogadora' })
      expect({ noMeio, ficaram: acabou.length }).toEqual({ noMeio: 0, ficaram: ficam })
    }
  })

  it.each([
    { rua: 'de beira a beira', trecho: [0, 60] as const, walls: CASA, temSaida: true },
    { rua: 'sem saída', trecho: [15, 45] as const, walls: [], temSaida: false },
  ])('a rua $rua que cai de 60 para 18 pessoas, sem jogadora por perto, esvazia aos poucos diante do mestre', ({ trecho, walls, temSaida }) => {
    const [MUDA_MS, ESVAZIA_MS] = [20_000, 120_000]
    const com = (quantidade: number): MapData => {
      const map = comJogadora(60, trecho, 30, walls)
      return { ...map, tokens: [], gente: (map.gente ?? []).map((a) => ({ ...a, quantidade })) }
    }
    const [cheia, pouca] = [com(60), com(18)]
    const porSegundo = new Map<number, number>()
    const conta = { eram: 0, sobram: 0, longeDaSaida: 0, caiuEm: 0 }
    umMinuto((agora) => (agora < MUDA_MS ? cheia : pouca), (agora, de, para) => {
      if (agora < MUDA_MS) {
        conta.sobram += Number(de === undefined) - Number(para === undefined)
        conta.eram = conta.sobram
        return
      }
      if (para !== undefined) {
        conta.sobram += Number(de === undefined)
        return
      }
      conta.sobram -= 1
      const segundo = Math.floor(agora / 1000)
      porSegundo.set(segundo, (porSegundo.get(segundo) ?? 0) + 1)
      if (de !== undefined && longeDaSaida(pouca, de)) conta.longeDaSaida += 1
      if (conta.caiuEm === 0 && conta.sobram <= 18) conta.caiuEm = agora - MUDA_MS
    }, { duraMs: MUDA_MS + ESVAZIA_MS })
    expect(conta.eram).toBeGreaterThanOrEqual(50)
    expect(Math.max(...porSegundo.values())).toBeLessThanOrEqual(6)
    expect(conta.caiuEm).toBeGreaterThanOrEqual(10_000)
    // De passagem, um ou outro pode ter acabado de sair: quem o repõe está chegando.
    expect(conta.sobram).toBeLessThanOrEqual(18)
    expect(conta.sobram).toBeGreaterThanOrEqual(15)
    if (temSaida) expect(conta.longeDaSaida).toBe(0)
  })
})

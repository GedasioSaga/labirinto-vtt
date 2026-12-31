import { describe, expect, it } from 'vitest'
import { recorteDaArea } from '../../lib/agua/recorteDaArea'
import { meioDaCortina } from '../../lib/agua/cachoeiraNoRelevo'
import { curvaGuardada, pontoNaAgua } from '../../lib/agua/forma'
import { quedasDaCena } from '../../lib/agua/quedasDaCena'
import { areaComSinal } from '../../lib/agua/aneis'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { criarMovel } from '../../lib/mobilia'
import { computeVisibility, visionSegments } from '../../lib/visibility'
import type { Agua, MapData } from '../../types/map'
import { distanciaAoTrecho, sorte, type Ponto } from '../cidade/contas'
import { luzesDaLava } from '../luz/lavaQueClareia'
import { celulasDoLago, pintarAgua, tirarAgua, type CenaDaAgua, type PincelDaAgua } from './aguaDaCaverna'
import { cavar, encherOResto, porSalao, type CenaDaCaverna } from './gestos'
import { encostarNaRocha, foraDaRocha } from './luzNaRocha'
import { CELULAS, CHAO, ROCHA } from './malha'
import { aparenciaNova, cenaDaCaverna, comOGesto } from './noMapa'
import { rochaNoPonto } from './paredes'

/** O robô da água e da luz: 200 sementes, cada uma com um salão cavado na pedra cheia e o traço de água dela. */
const SEMENTES = 200
const GRID = 64
const JEITO = { casca: 3, irregular: 1 }
const nascer = (semente: number) => ({ grao: semente, aparencia: aparenciaNova() })
const bola = (x: number, y: number, r: number): Ponto[] => Array.from({ length: 24 }, (_, i): Ponto => [x + Math.cos((i / 24) * Math.PI * 2) * r, y + Math.sin((i / 24) * Math.PI * 2) * r])

function comGestos(semente: number, ...gestos: ((c: CenaDaCaverna) => ReturnType<typeof cavar>)[]): MapData {
  let map = createEmptyMap('caverna', 'Caverna', 36, 28, GRID)
  for (const gesto of [encherOResto, ...gestos]) map = comOGesto(map, 0, gesto(cenaDaCaverna(map, 0, JEITO)), nascer(semente))
  return map
}
const salao = (semente: number): MapData => comGestos(semente, (c) => porSalao(c, bola(14, 14, 6 + sorte(semente, 1) * 3), semente % 2 === 0 ? 'poucas' : 'nenhuma', semente))

const daCena = (map: MapData): CenaDaAgua => ({ cena: cenaDaCaverna(map, 0, JEITO), piso: 0, grade: GRID, grid: GRID, aguas: [] })
const pincel = (muda: Partial<PincelDaAgua> = {}): PincelDaAgua => {
  let n = 0
  return { tipo: 'lago', cara: { cor: '#2f6670' }, largura: 2, novoId: () => `a${(n += 1)}-${sorte(n, 77)}`, ...muda }
}
const tracoDaAgua = (semente: number): Ponto[] => [[11 + sorte(semente, 2) * 6, 12], [14, 14 + sorte(semente, 3) * 4], [12 + sorte(semente, 4) * 5, 17]]

/** As células de chão com o meio a até `ate` quadrados da linha do traço, contadas à parte. */
function chaoPerto({ L, A, celulas }: CenaDaCaverna, traco: readonly Ponto[], ate: number): Set<number> {
  const quais = new Set<number>()
  for (let q = 0; q < L * A; q += 1) {
    const [x, y] = [((q % L) + 0.5) / CELULAS, (Math.floor(q / L) + 0.5) / CELULAS]
    if (celulas[q] === CHAO && traco.some(([bx, by], k) => k > 0 && distanciaAoTrecho(x, y, traco[k - 1][0], traco[k - 1][1], bx, by) <= ate)) quais.add(q)
  }
  return quais
}
const molhadas = (c: CenaDaAgua, aguas: readonly Agua[]): Set<number> => new Set(aguas.flatMap((a) => [...celulasDoLago(a, c.cena, GRID, GRID).entries()].filter(([, v]) => v === 1).map(([q]) => q)))
const area = (aguas: readonly Agua[]): number => aguas.reduce((soma, a) => soma + Math.abs(areaComSinal(curvaGuardada(a, GRID))), 0)

describe('a água e a luz da caverna em 200 sementes', () => {
  it('molha o chão pintado e nenhum outro, não encolhe ao repintar, e o Alt em tudo não deixa nada', () => {
    let entrouNaPedra = 0
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const c = daCena(salao(semente))
      const traco = tracoDaAgua(semente)
      const p = pincel()
      let feito = pintarAgua(c, traco, p)
      // A mão treme até meio raio; com colunas, o que fica atrás de uma delas não se molha.
      const [certo, limite] = [chaoPerto(c.cena, traco, semente % 2 === 0 ? 0 : p.largura / 4), chaoPerto(c.cena, traco, p.largura * 0.75)]
      expect(limite.size, `semente ${semente}: o traço cai no chão`).toBeGreaterThan(10)
      const agora = molhadas(c, feito.aguas)
      const noChao = new Set([...agora].filter((q) => c.cena.celulas[q] === CHAO))
      expect([...certo].filter((q) => !noChao.has(q)), `semente ${semente}: chão pintado que ficou seco`).toEqual([])
      if (feito.aviso === undefined) expect([...noChao].filter((q) => !limite.has(q)), `semente ${semente}: chão molhado sem ninguém pintar`).toEqual([])
      entrouNaPedra += agora.size - noChao.size
      const primeira = area(feito.aguas)
      for (let vez = 0; vez < 10; vez += 1) feito = pintarAgua({ ...c, aguas: feito.aguas }, traco, p)
      expect(Math.abs(area(feito.aguas) / primeira - 1), `semente ${semente}: dez vezes o mesmo traço`).toBeLessThan(0.02)
      expect(tirarAgua({ ...c, aguas: feito.aguas }, traco, p.largura + 1.5, p.novoId).aguas, `semente ${semente}: o Alt em tudo`).toEqual([])
    }
    // O traço passa pelo meio do salão: só numa parte das sementes ele encosta na parede ou numa coluna.
    expect(entrouNaPedra, 'a pedra cobre a beira').toBeGreaterThan(SEMENTES / 2)
  }, 240_000)

  it('parede de 1 e de 2 células não deixa a água passar nem aparecer do outro lado', () => {
    for (const grossura of [1, 2]) {
      const map = comGestos(1, (c) => {
        const celulas = c.celulas.slice()
        // Dois quartos de 16 por 16 células, com a parede entre eles.
        for (let j = 10; j < 26; j += 1) for (let i = 10; i < 26 + grossura + 16; i += 1) if (i < 26 || i >= 26 + grossura) celulas[j * c.L + i] = CHAO
        return { cena: { ...c, celulas }, caixa: [4, 4, 32, 14] }
      })
      const c = daCena(map)
      const traco: Ponto[] = [[8, 9], [12.6, 9]]
      const { aguas } = pintarAgua(c, traco, pincel({ largura: 4 }))
      const la = [...molhadas(c, aguas)].filter((q) => q % c.cena.L >= 26)
      expect(la, `parede de ${grossura}`).toEqual([])
      expect(pintarAgua(c, traco, pincel({ tipo: 'rio', largura: 4 })).aviso === undefined, 'o rio largo avisa').toBe(false)
    }
  })

  it('a tocha encosta na pedra e clareia o lado aberto', () => {
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const map = comGestos(semente, (c) => porSalao(c, bola(14, 14, 7), 'nenhuma', semente))
      const { cena } = daCena(map)
      const giro = sorte(semente, 9) * Math.PI * 2
      let d = 3
      while (!rochaNoPonto(map, { x: (14 + Math.cos(giro) * d) * GRID, y: (14 + Math.sin(giro) * d) * GRID })) d += 0.1
      // Metade cai um palmo para dentro da pedra, metade um palmo antes dela.
      d += semente % 2 === 0 ? 0.4 : -0.6
      const solta = criarMovel('tochaDeParede', { x: (14 + Math.cos(giro) * d) * GRID, y: (14 + Math.sin(giro) * d) * GRID }, GRID, 'tocha')
      const tocha = encostarNaRocha(solta, map, 0) ?? solta
      const daLuz = foraDaRocha(tocha, map, 0)
      expect(rochaNoPonto(map, daLuz), `semente ${semente}: a chama fica no aberto`).toBe(false)
      const raio = 4 * GRID
      const clareado = Math.abs(areaComSinal(computeVisibility(daLuz, visionSegments(map), raio, 'luz').flatMap(({ x, y }) => [x, y])))
      let aberto = 0
      cena.celulas.forEach((v, q) => {
        if (v === CHAO && Math.hypot((((q % cena.L) + 0.5) / CELULAS) * GRID - daLuz.x, ((Math.floor(q / cena.L) + 0.5) / CELULAS) * GRID - daLuz.y) <= raio) aberto += (GRID / CELULAS) ** 2
      })
      expect(clareado / aberto, `semente ${semente}: quanto do círculo aberto ela clareia`).toBeGreaterThan(0.4)
    }
  }, 120_000)

  it('a luz da lava cai sempre em lava, e a página da jogadora acha as mesmas', () => {
    let quantas = 0
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const map = salao(semente)
      const c = daCena(map)
      const cara = { cor: '#c65a28', liquido: 'lava', brilhoDaLava: 80 } as const
      const { aguas } = pintarAgua(c, tracoDaAgua(semente), pincel({ cara, tipo: semente % 4 === 0 ? 'rio' : 'lago', largura: 3 }))
      const luzes = luzesDaLava(aguas, map, 0)
      quantas += luzes.length
      for (const { x, y } of luzes) {
        const q = Math.floor((y / GRID) * CELULAS) * c.cena.L + Math.floor((x / GRID) * CELULAS)
        expect(c.cena.celulas[q] === ROCHA && rochaNoPonto(map, { x, y }), `semente ${semente}: na lava, e não na pedra`).toBe(false)
      }
      const recorte = aguas[0].tipo === 'lago' ? recorteDaArea(aguas[0], GRID, () => true, () => true) : null
      if (aguas.length === 1 && recorte !== null) expect(luzesDaLava([{ ...aguas[0], pontos: [], recorte }], map, 0).map(({ x, y }) => [x, y])).toEqual(luzes.map(({ x, y }) => [x, y]))
    }
    expect(quantas).toBeGreaterThan(SEMENTES)
  }, 120_000)

  it('o rio novo cai em cada degrau que atravessa e o antigo passa liso; o chão cercado fica ilha seca, ida e volta no arquivo', () => {
    // Três salas lado a lado, de 16 por 24 células: o alto, o chão e o fundo.
    const map = comGestos(1, (c) => {
      const celulas = c.celulas.slice()
      for (let j = 10; j < 34; j += 1) for (let i = 10; i < 58; i += 1) celulas[j * c.L + i] = i < 26 ? CHAO + 1 : i < 42 ? CHAO : CHAO - 1
      return { cena: { ...c, celulas }, caixa: [4, 4, 30, 18] }
    })
    const c = daCena(map)
    const rio = (cai?: true): Agua[] => [...pintarAgua(c, [[6, 7], [17, 7], [28, 7]], pincel({ tipo: 'rio', cara: { cor: '#2f6670', cai } })).aguas]
    const quedas = (aguas: Agua[]) => quedasDaCena({ ...map, aguas }, aguas, 0)
    expect(quedas(rio()).length).toBe(0)
    const cai = rio(true)
    const lugares = quedas(cai).map((q) => meioDaCortina(q)[0] / GRID)
    expect(lugares.map((x) => Math.round(x))).toEqual([13, 21])
    expect(quedas(cai).every((q) => (q.rumo?.[0] ?? 0) > 0.9 && q.colunas.filter((k) => k.comAgua).length > 4)).toBe(true)
    expect(quedas(deserializeMap(serializeMap({ ...map, aguas: cai })).aguas ?? [])).toHaveLength(2)

    // Um anel de água no chão do meio, com 3 quadrados de seco no meio dele, e um laguinho dentro da ilha.
    const volta = Array.from({ length: 33 }, (_, k): Ponto => [17 + Math.cos((k / 16) * Math.PI) * 3, 11 + Math.sin((k / 16) * Math.PI) * 3])
    const p = pincel({ largura: 1.5 })
    const comIlha = pintarAgua(c, volta, p)
    expect(comIlha.aviso).toBeUndefined()
    expect(comIlha.aguas.map((a) => a.ilhas?.length)).toEqual([1])
    const seca = ([lago]: readonly Agua[]): boolean => !pontoNaAgua(lago, GRID, 17 * GRID, 11 * GRID) && pontoNaAgua(lago, GRID, 20 * GRID, 11 * GRID)
    expect(seca(comIlha.aguas)).toBe(true)
    expect(pintarAgua({ ...c, aguas: comIlha.aguas }, volta, p).aguas).toBe(comIlha.aguas)
    const lido = deserializeMap(serializeMap({ ...map, aguas: [...comIlha.aguas] }))
    expect([lido.aguas, seca(lido.aguas ?? [])]).toEqual([comIlha.aguas, true])
    // O Alt no meio do lago cheio faz a mesma ilha, e o pingo pequeno demais avisa em vez de sumir calado.
    const cheio = pintarAgua(c, [[17, 11], [17.2, 11]], pincel({ largura: 7 }))
    const furado = tirarAgua({ ...c, aguas: cheio.aguas }, [[17, 11]], 3, p.novoId)
    expect(furado.aguas.map((a) => a.ilhas?.length)).toEqual([1])
    expect(tirarAgua({ ...c, aguas: cheio.aguas }, [[17, 11]], 1, p.novoId).aviso).toContain('pequeno demais')
  })
})

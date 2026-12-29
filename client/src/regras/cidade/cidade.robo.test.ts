import { describe, expect, it } from 'vitest'
import { gatherSpots, seatChecker } from '../../lib/gatherParty'
import { createEmptyMap } from '../../lib/mapFactory'
import { motivoParaNaoSoltar } from '../../lib/soltarNaCasa'
import { visionSegments } from '../../lib/visibility'
import { hasLineOfSight } from '../../lib/linhaDeVisao'
import { moveCrossesWall } from '../../lib/collision'
import type { FloorPiece, MapData, RegionPoint } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'
import { maoAlcancaPeca } from '../maoNaPeca'
import { mapaParaAndarDaFicha, paredesDoChaoParaAFicha, paredesParaAndarDaFicha } from '../movimento/paredes'
import { espacosDoPiso } from '../populacao/rua/espacos'
import { terrenoDaRua } from '../populacao/rua/casasDaRua'
import { paredesDaRua } from '../populacao/rua/paredesDaRua'
import { custoAte, ondaDoBarulho } from '../vida/onda'
import { lerBlocoDoQuintal } from './blocoDoQuintal'
import { cantosDoRetangulo, retangulosSeTocam, sorte } from './contas'
import { conferir } from './conferir.testkit'
import { caminho, comBairro, mapaDeUmBairro } from './cidadeGrande.testkit'
import { BAIRRO, N, cantosDaCasa } from './modelos'
import { cenaDoMapa, comACidade, contaDoGesto } from './noMapa'
import type { GestoDoBairro } from './gestos'

const SEMENTES = 200
const GRID = 64

const casas = (map: MapData): readonly CasaLeve[] => map.cidade?.casas ?? []
const fazer = (map: MapData, gesto: GestoDoBairro): MapData => comACidade(map, contaDoGesto(cenaDoMapa(map), gesto))
/** A casa sem o número dela: é o que se vê. */
const semNumero = (map: MapData): string => JSON.stringify(casas(map).map((c) => c.slice(1)))

/** O mapa da semente, com muro, sala, lago, trilho e gente no meio do bairro, e as escolhas do cartão variando. */
function mapaDaSemente(semente: number): MapData {
  const q = (k: number): number => sorte(semente, 3, k)
  const px = (v: number): number => v * GRID
  const base = createEmptyMap('bairro', 'Bairro', 64, 60, GRID)
  const quadro = (x: number, y: number, w: number, h: number): RegionPoint[] => [{ x: px(x), y: px(y) }, { x: px(x + w), y: px(y) }, { x: px(x + w), y: px(y + h) }, { x: px(x), y: px(y + h) }]
  const floor: FloorPiece[] = [
    caminho('rua-a', [[2, 28 + q(0) * 6], [30, 26 + q(1) * 8], [62, 28 + q(2) * 6]], 3, GRID),
    caminho('rua-b', [[28 + q(3) * 8, 2], [30 + q(4) * 6, 30], [28 + q(5) * 8, 58]], 2, GRID, 'cascalho'),
  ]
  const comTudo: MapData = {
    ...base,
    floor,
    walls: [{ id: 'muro', x1: px(12), y1: px(20), x2: px(22), y2: px(18), blocksLight: true, blocksMove: true, door: null }],
    regions: [{ id: 'sala', points: quadro(40, 14, 8, 6), tag: 'Sala', fillColor: '#888888', fillPattern: 'solid', data: {} }],
    aguas: [{ id: 'lago', tipo: 'lago', pontos: quadro(14, 38, 7, 6), cor: '#3377aa' }],
    trilhos: [{ id: 'linha', pontos: [{ x: px(40), y: px(38) }, { x: px(52), y: px(44) }], tipo: 'carga', bitola: 1.5 }],
    tokens: [{ id: 'heroi', characterId: null, name: 'Herói', x: px(24.5), y: px(24.5), size: 1, image: null }],
  }
  return comBairro(comTudo, [[8, 10], [54, 9], [55, 50], [9, 51]], semente, { aperto: 0.3 + q(6) * 0.7, torto: q(7), tamanho: q(8), becos: semente % 5 !== 0, patio: semente % 2 === 0 })
}

describe('o bairro em 200 sementes', () => {
  it('nenhuma casa em cima de outra, da rua ou do que já estava no mapa, e a frente dá para a rua', () => {
    const soma = { casas: 0, sobrepostas: 0, naRua: 0, noBarrado: 0, longeDaRua: 0, repetidas: 0 }
    let bairrosBanguelas = 0
    for (let semente = 1; semente <= SEMENTES; semente += 1) {
      const map = mapaDaSemente(semente)
      const f = conferir(cenaDoMapa(map))
      soma.casas += f.casas
      soma.sobrepostas += f.sobrepostas
      soma.naRua += f.naRua
      soma.noBarrado += f.noBarrado
      soma.longeDaRua += f.longeDaRua
      soma.repetidas += f.repetidas
      if (f.casas < 12) bairrosBanguelas += 1
      // A rua do mestre continua onde estava, a mesma peça.
      expect(map.floor.filter((p) => p.id.startsWith('rua-')).length).toBe(2)
    }
    expect({ ...soma, casas: 0, longeDaRua: 0, bairrosBanguelas }).toEqual({ casas: 0, sobrepostas: 0, naRua: 0, noBarrado: 0, longeDaRua: 0, repetidas: 0, bairrosBanguelas: 0 })
    expect(soma.longeDaRua / soma.casas).toBeLessThanOrEqual(0.05)
  }, 240_000)

  it('o lote apagado fica vazio, a mesma semente dá o mesmo bairro, e o que o mestre mexeu na rua fica', () => {
    for (let semente = 1; semente <= SEMENTES; semente += 4) {
      const map = mapaDeUmBairro(semente)
      const vitima = casas(map)[Math.floor(sorte(semente, 5) * casas(map).length)]
      const bairro = vitima[BAIRRO]
      expect(semNumero(fazer(map, { tipo: 'sortear', bairro, semente })), `semente ${semente}`).toBe(semNumero(map))

      const semEla = fazer(map, { tipo: 'apagarCasas', casas: [vitima[N]] })
      expect(casas(semEla).every((c, i) => c === casas(map).filter((v) => v !== vitima)[i])).toBe(true)
      const outro = fazer(semEla, { tipo: 'sortear', bairro, semente: semente + 1000 })
      const lote = outro.cidade?.bairros[0]?.vazios[0]
      if (lote === undefined) throw new Error('o lote vazio sumiu')
      const [x, y, giro, frente, fundo] = lote
      expect(casas(outro).filter((c) => retangulosSeTocam(cantosDaCasa(c), cantosDoRetangulo(x, y, giro, frente, fundo)))).toEqual([])
      expect(casas(fazer(semEla, { tipo: 'encher', bairro })).length).toBeGreaterThan(casas(semEla).length)

      const beco = map.floor.find((p) => p.id.startsWith('cidade-rua-'))
      if (beco === undefined) continue
      const movido: MapData = { ...map, floor: map.floor.map((p) => (p === beco && p.shape.kind === 'corridor' ? { ...p, shape: { ...p.shape, points: p.shape.points.map((v) => ({ ...v, x: v.x + 40 })) } } : p)) }
      const depois = fazer(movido, { tipo: 'sortear', bairro, semente: semente + 2000 })
      expect(depois.floor.some((p) => p.id === beco.id)).toBe(true)
      expect(fazer(depois, { tipo: 'apagarBairro', bairro }).floor.map((p) => p.id).sort()).toEqual([beco.id, 'rua-a', 'rua-b'].sort())
    }
  }, 240_000)

  it('o quintal volta do arquivo como foi gravado', () => {
    const { quintal = [] } = mapaDeUmBairro(3).cidade ?? {}
    const pecas = quintal.flatMap((b) => lerBlocoDoQuintal(b))
    expect(pecas.length).toBeGreaterThan(20)
    expect(quintal.reduce((soma, b) => soma + b.p.length, 0) / pecas.length).toBeLessThan(14)
    for (const p of pecas) expect(p.x > 7 && p.x < 56 && p.y > 8 && p.y < 52, JSON.stringify(p)).toBe(true)
  })
})

describe('a casa leve segura como parede', () => {
  /** Uma casa de 6 x 6 com o meio em (10, 10), sem rua nem bairro à volta. */
  const casa: CasaLeve = [1, 10, 10, 0, 5, 1, 0, 1, 0]
  const vazio = createEmptyMap('m', 'M', 20, 20, GRID)
  const comCasa: MapData = { ...vazio, cidade: { grade: GRID, proximo: 2, bairros: [], casas: [casa], quintal: [] } }
  const daJogadora: MapData = { ...vazio, casasVistas: [{ id: 'x', c: [10, 10, 0, 5, 1, 0] }] }
  const em = (x: number, y: number): RegionPoint => ({ x: x * GRID, y: y * GRID })
  const ficha = (x: number, y: number, piso?: number) => ({ id: 'f', ...em(x, y), ...(piso === undefined ? {} : { piso }) })
  const cruza = (paredes: Parameters<typeof paredesParaAndarDaFicha>[0], de: RegionPoint, ate: RegionPoint): boolean => paredes.some((w) => moveCrossesWall(de, ate, w))
  const [fora, atras, dentro] = [em(4.5, 10.5), em(15.5, 10.5), em(10.5, 10.5)]

  const familias: readonly [nome: string, segura: (map: MapData) => boolean][] = [
    ['o olhar, a luz, o tiro e o cone do guarda', (map) => !hasLineOfSight(fora, atras, visionSegments(map))],
    ['o passo da ficha no mestre e no host', (map) => cruza(paredesDoChaoParaAFicha(map.walls, map, ficha(4.5, 10.5)), fora, atras)],
    ['o passo com objeto e abismo', (map) => cruza(paredesParaAndarDaFicha(map.walls, map, ficha(4.5, 10.5)), fora, atras)],
    ['o clique para andar', (map) => cruza(mapaParaAndarDaFicha(map, ficha(4.5, 10.5)).walls, fora, atras)],
    ['a gente da rua', (map) => cruza(paredesDaRua(map, 0), fora, atras) && terrenoDaRua(map, 0).recusa(10, 10, 0) !== null],
    ['a chegada e o Reunir', (map) => !seatChecker(map)(dentro, 1) && gatherSpots(map, em(6.5, 10.5), [1, 1, 1, 1, 1, 1]).every((p) => p !== null && !(p.x > 7 * GRID && p.x < 13 * GRID && p.y > 7 * GRID && p.y < 13 * GRID))],
    ['soltar um item', (map) => motivoParaNaoSoltar(map, { ...em(6.5, 10.5), size: 1 }, { col: 7, row: 10 }) !== null],
    ['a mão na peça', (map) => !maoAlcancaPeca({ ...em(7.6, 10.5), width: 20, height: 20 }, em(6.5, 10.5), map, 3 * GRID, em(7.6, 10.5))],
    ['o barulho', (map) => custoAte(ondaDoBarulho(map, fora, 14), dentro, GRID) > custoAte(ondaDoBarulho(vazio, fora, 14), dentro, GRID)],
  ]
  it.each(familias)('segura %s, para o mestre e para a jogadora', (_nome, segura) => {
    expect({ semCasa: segura(vazio), mestre: segura(comCasa), jogadora: segura(daJogadora) }).toEqual({ semCasa: false, mestre: true, jogadora: true })
  })

  it('não prende quem está dentro, não existe no andar de cima e não vira lugar fechado', () => {
    expect(cruza(paredesParaAndarDaFicha(comCasa.walls, comCasa, ficha(10.5, 10.5)), dentro, fora)).toBe(false)
    expect(cruza(paredesParaAndarDaFicha(comCasa.walls, comCasa, ficha(4.5, 10.5, 1)), fora, atras)).toBe(false)
    expect(espacosDoPiso(comCasa, 0)).toEqual(espacosDoPiso(vazio, 0))
    // Quem guarda conta pela referência da lista recebe a mesma lista.
    expect(paredesParaAndarDaFicha(comCasa.walls, comCasa, ficha(4.5, 10.5))).toBe(paredesParaAndarDaFicha(comCasa.walls, comCasa, ficha(5, 11)))
  })
})

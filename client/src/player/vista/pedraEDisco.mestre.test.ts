/**
 * O QUE SEGUROU O VEÍCULO, E POR ONDE O BARCO REDONDO ANDOU (27/12/2026). A pedra que ela vê responde como a quem vai a pé, "Objeto
 * no caminho"; a que ela não vê segura igual e responde como a parede. E o barco de disco leva ao mestre o caminho da mão dela.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { guardarCaminhoDoDisco, soltarOVeiculo, type ArrastoDeQuemDirige } from './volanteNaMao'
import { objetoViraVeiculo } from '../../regras/veiculo/conversao'
import type { MapData, Prop, Token, Wall } from '../../types/map'
import { createHostSession, type HostResult } from '../../net/hostSession'

const G = 50
const objeto = (id: string, mobilia: Prop['mobilia'], x: number, y: number, extra: Partial<Prop> = {}): Prop => ({ id, src: '', x: x * G, y: y * G, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia, ...extra })
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...extra })

/** A mesa com a Ana, e a última tela dela. `visao`, em casas. */
function mesa(map: MapData, visao: number) {
  let n = 0
  const s = createHostSession({ code: 'PEDRA1', visionRadius: visao * G, now: () => 1000 * (n += 1), randomId: () => `id-${(n += 1)}` })
  let tela: MapData | null = null
  const le = (r: Pick<HostResult, 'outbound'>) => r.outbound.forEach(({ msg }) => { if (msg.type === 'snapshot') tela = msg.map })
  const r = s.handleMessage('c1', { type: 'join', code: 'PEDRA1', name: 'Ana' }, map)
  const welcome = r.outbound.find((o) => o.msg.type === 'welcome')?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  le(s.broadcast(map))
  const move = (x: number, y: number, trilha?: unknown) => s.handleMessage('c1', JSON.stringify({ type: 'token.move', reqId: 'm', tokenId: 'ana', x: x * G, y: y * G, ...(trilha === undefined ? {} : { trilha }) }), map)
  return { move, tela: () => { if (tela === null) throw new Error('sem tela'); return tela } }
}

describe('o que segura o veículo', () => {
  const pedra = objeto('pedra', 'pedraDesabada', 16, 10, { width: 2 * G, height: 2 * G, barraPassagem: true })
  /** O carro em (10, 10), a Ana nele, e a pedra seis casas à frente. */
  const estrada = (extra: Partial<MapData> = {}): MapData => {
    const map = objetoViraVeiculo({ ...createEmptyMap('m', 'Estrada', 30, 20, G), offFloor: 'free', props: [objeto('carro', 'carroModerno', 10, 10), pedra], tokens: [ficha('ana', 10, 10, { playerCharacter: true })], ...extra }, 'carro', 'v')
    return { ...map, tokens: map.tokens.map((t) => (t.veiculo === undefined ? t : { ...t, veiculo: { ...t.veiculo, passageiros: ['ana'] } })) }
  }
  const trilha = Array.from({ length: 21 }, (_, i) => [(10 + i * 0.5) * G, 10 * G, 90])

  it('a pedra à vista é um objeto no caminho, no arrasto e no passo reto; a do escuro responde como a parede, e a parede é a parede', () => {
    const muro: Wall = { id: 'muro', x1: 14 * G, y1: 0, x2: 14 * G, y2: 20 * G, blocksMove: true, blocksLight: false, door: null }
    const casos: [string, MapData, number, string][] = [
      ['à vista', estrada(), 30, 'objeto'],
      ['no escuro', estrada(), 2, 'wall'],
      ['atrás do muro', estrada({ walls: [muro] }), 30, 'wall'],
    ]
    for (const [caso, map, visao, motivo] of casos) {
      const { move } = mesa(map, visao)
      expect(move(20, 10, trilha).outbound[0]?.msg, `${caso}, na mão`).toMatchObject({ type: 'token.move.accepted', parou: motivo })
      expect(move(14, 10).outbound[0]?.msg, `${caso}, passo reto até encostar nela`).toMatchObject({ type: 'token.move.rejected', reason: motivo })
    }
  })
})

describe('o barco de disco no mapa do mestre', () => {
  it('leva o caminho da mão dela, no lugar do barco; atravessando uma parede, não leva', () => {
    const barco = ficha('barco', 11, 10.5, { size: 2, veiculo: { lugares: 3, passageiros: ['ana'] } })
    const mar = (walls: Wall[] = []): MapData => ({ ...createEmptyMap('m', 'Mar', 30, 20, G), offFloor: 'free', walls, tokens: [ficha('ana', 10, 10, { playerCharacter: true }), barco] })
    const dirige = (map: MapData) => {
      const { move, tela } = mesa(map, 30)
      const drag: ArrastoDeQuemDirige = { tokenId: 'ana', x: 10 * G, y: 10 * G, origin: { x: 10 * G, y: 10 * G }, label: null, caminho: null }
      // Desce, contorna e sobe do outro lado.
      for (const [x, y] of [[10, 12], [10, 14], [14, 14], [18, 14], [18, 12], [18, 10]] as const) {
        drag.x = x * G
        drag.y = y * G
        guardarCaminhoDoDisco(drag, tela())
      }
      return move(18, 10, soltarOVeiculo(drag))
    }
    const { applyMove } = dirige(mar())
    expect(applyMove).toMatchObject({ tokenId: 'barco', x: 19 * G, y: 10.5 * G })
    expect(applyMove?.caminho?.map(({ x, y }) => [x / G, y / G])).toEqual([[11, 12.5], [11, 14.5], [15, 14.5], [19, 14.5], [19, 12.5], [19, 10.5], [19, 10.5]])
    // Uma parede baixa, embaixo do caminho reto: o passo vale, e o desenho não passa por ela.
    const cais: Wall = { id: 'cais', x1: 15 * G, y1: 13 * G, x2: 15 * G, y2: 16 * G, blocksMove: true, blocksLight: false, door: null }
    const barrado = dirige(mar([cais])).applyMove
    expect(barrado).toMatchObject({ x: 19 * G, y: 10.5 * G })
    expect(barrado?.caminho).toBeUndefined()
  })
})

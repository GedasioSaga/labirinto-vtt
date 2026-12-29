/**
 * A PLACA DE PRESSÃO ESCONDIDA no fio (`regras/placa/`), com isca: enquanto o mestre não a revela, nada que chega à
 * jogadora leva o id, o tipo nem a versão dela, nem quando um NPC pisa e a porta que ela vê abre. O pedido forjado de tocar numa placa
 * ouve o mesmo que o de um objeto que não existe. Revelada pelo pé dela, chega o desenho, e nunca o que a placa faz.
 */
import { describe, expect, it } from 'vitest'
import { parede } from '../lib/__fixtures__/hazardTower'
import { createEmptyMap } from '../lib/mapFactory'
import { comPlaca } from '../regras/placa/estado'
import type { MapData, Prop } from '../types/map'
import { createHostSession, DOOR_TOGGLE_MIN_INTERVAL_MS, type HostResult } from './hostSession'

const CODE = 'AB12CD'
const ISCA = 'isca-7f3'
const ESCONDIDA: Prop = {
  id: ISCA, src: '', x: 260, y: 200, width: 40, height: 40, linkedMapPath: null, mobilia: 'placaDePressao', mobiliaVersao: 'escondida', secret: true, placa: { semNpcs: true, som: 0.3 },
  automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 0, efeitos: [{ tipo: 'porta', ligado: true, alvo: 'porta-1', valor: 'abrir' }] },
}
const A_VISTA: Prop = { ...ESCONDIDA, id: 'a-vista', x: 200, y: 260, mobiliaVersao: undefined, secret: undefined }
const SEGREDOS = [ISCA, 'escondida', '"placa"', 'semNpcs', 'automacao', 'efeitos']

function salao(placa: Prop, portaAberta = false): MapData {
  return {
    ...createEmptyMap('salao', 'Salão', 1000, 1000, 40),
    walls: [{ ...parede('porta-1', 400, 160, 400, 240), door: { open: portaAberta, locked: false, kind: 'normal' } }],
    props: [placa, A_VISTA],
    tokens: [{ id: 'lara', characterId: null, name: 'Lara', x: 200, y: 200, size: 1, image: null }],
  }
}

describe('a placa escondida no fio', () => {
  it('nada dela chega antes de revelar, o pedido forjado não a denuncia, e revelada só chega o desenho', () => {
    let clock = 1_000_000
    let n = 0
    const s = createHostSession({ code: CODE, visionRadius: 2000, now: () => clock, randomId: () => `id-${(n += 1)}`, getEstadosDoMundo: () => [] })
    const recebido: unknown[] = []
    const guardar = (r: HostResult): HostResult => {
      for (const o of r.outbound) recebido.push(o.msg)
      return r
    }
    const entrou = guardar(s.handleMessage('c1', { type: 'join', code: CODE, name: 'Lara' }, salao(ESCONDIDA))).outbound[0]?.msg
    if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(entrou.playerId, 'lara')
    guardar(s.broadcast(salao(ESCONDIDA)))
    const tocar = (propId: string): HostResult => {
      clock += DOOR_TOGGLE_MIN_INTERVAL_MS
      return guardar(s.handleMessage('c1', { type: 'objeto.acionar', propId }, salao(ESCONDIDA)))
    }
    const deNinguem = tocar('nao-existe')
    expect(tocar(ISCA), 'a escondida').toEqual(deNinguem)
    expect(tocar('a-vista'), 'nem a que ela vê se toca com a mão').toEqual(deNinguem)

    // Um NPC pisa: a placa afunda e a porta abre. Ela vê a porta, e só.
    const antesDoNpc = recebido.length
    guardar(s.broadcast(salao(comPlaca(ESCONDIDA, true), true)))
    expect(JSON.stringify(recebido.slice(antesDoNpc)), 'a porta que ela vê').toContain('porta-1')
    for (const segredo of SEGREDOS) expect(JSON.stringify(recebido), segredo).not.toContain(segredo)

    // Ela pisa: o mestre tira o "secreta" e chega o desenho afundado, sem as regras nem a lista.
    const { secret: _revelada, ...revelada } = comPlaca(ESCONDIDA, true)
    const antesDela = recebido.length
    guardar(s.broadcast(salao(revelada, true)))
    const depois = JSON.stringify(recebido.slice(antesDela))
    expect(depois).toContain(ISCA)
    expect(depois).toContain('escondidaAfundada')
    for (const segredo of ['"placa"', 'semNpcs', 'automacao', 'efeitos']) expect(depois, segredo).not.toContain(segredo)
  })
})

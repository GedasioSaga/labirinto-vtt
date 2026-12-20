import { describe, expect, it } from 'vitest'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import type { AutomacaoDoAcionavel, MapData, Pin, Prop, Token } from '../types/map'
import { createHostSession, DOOR_TOGGLE_MIN_INTERVAL_MS, type HostResult } from './hostSession'

/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (e): o ACEITE da sessão (plano `docs/design/mecanicas/automacao-dos-acionaveis/
 * PLANO.md` §5, (e) 1): o recorte nunca leva a lista; a recusa chega só a quem tocou; 2 toques no mesmo instante dão 1
 * mudança; longe dá `far`. Mais: só o mestre recusa como objeto enfeite, "eu aprovo" pede o Deixar, o toque direto na
 * comporta continua só do mestre (decisão de 14/12) e o mapa sem o campo segue igual a hoje.
 *
 * Lara está encostada na Válvula de B; Caio está do outro lado do salão, longe de tudo.
 */
const CODE = 'AB12CD'
const FRASE = 'A válvula não gira: falta a engrenagem.'
const SEGREDOS = ['automacao', 'efeitos', 'agua-coletor-b7', 'Engrenagem', FRASE, 'quemTocou', 'emperrada']

function lista(extra: Partial<AutomacaoDoAcionavel> = {}): AutomacaoDoAcionavel {
  return {
    quem: 'sozinho',
    soDePerto: true,
    deNovo: 'volta',
    travaS: 2,
    efeitos: [
      { ligado: true, tipo: 'nivel', alvo: 'agua-coletor-b7', valor: 'baixa' },
      { ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'O manômetro sobe.' },
    ],
    ...extra,
  }
}

function objeto(id: string, mobilia: string, x: number, y: number, automacao?: AutomacaoDoAcionavel): Prop {
  // Só o que a sessão lê de um objeto; o resto do Prop não entra na conta do toque.
  const base = { id, src: '', x, y, width: 40, height: 40, linkedMapPath: null, mobilia } as Prop
  return automacao === undefined ? base : { ...base, automacao }
}

function salao(trocas: { valvula?: Partial<AutomacaoDoAcionavel> } = {}): MapData {
  const alavanca: Pin = { ...buildPin('alavanca-b', { x: 240, y: 200 }, 'alavanca'), description: 'Alavanca B', automacao: lista() }
  const lara: Token = { id: 'lara', characterId: null, name: 'Lara', x: 200, y: 240, size: 1, image: null }
  const caio: Token = { id: 'caio', characterId: null, name: 'Caio', x: 800, y: 800, size: 1, image: null }
  return {
    ...createEmptyMap('salao', 'Salão', 1000, 1000, 40),
    pins: [alavanca],
    props: [
      objeto('valvula', 'manivelaDeValvula', 160, 240, lista(trocas.valvula)),
      objeto('presa', 'manivelaDeValvula', 240, 280, lista({ emperrada: { ligada: true, quando: { tipo: 'semItem', item: 'Engrenagem' }, frase: FRASE, fraseAoJogador: true } })),
      objeto('muda', 'manivelaDeValvula', 200, 300, lista({ emperrada: { ligada: true, quando: { tipo: 'semItem', item: 'Engrenagem' }, frase: FRASE, fraseAoJogador: false } })),
      objeto('so-mestre', 'alavancaDeParede', 260, 240, lista({ quem: 'mestre' })),
      objeto('aprova', 'alavancaDeParede', 160, 200, lista({ quem: 'aprova' })),
      objeto('comporta', 'comporta', 200, 200, lista()),
      objeto('solta', 'alavancaDeParede', 220, 220),
    ],
    tokens: [lara, caio],
  }
}

function mesa(mapa: MapData) {
  let clock = 1_000_000
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 2000, now: () => clock, randomId: () => `id-${(n += 1)}`, getEstadosDoMundo: () => [] })
  const recebidoPor = new Map<string, unknown[]>([['c1', []], ['c2', []]])
  const guardar = (r: HostResult) => {
    for (const o of r.outbound) recebidoPor.get(o.clientId)?.push(o.msg)
    return r
  }
  const entrar = (clientId: string, nome: string, ficha: string) => {
    const welcome = guardar(s.handleMessage(clientId, { type: 'join', code: CODE, name: nome }, mapa)).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, ficha)
    return welcome.playerId
  }
  const lara = entrar('c1', 'Lara', 'lara')
  entrar('c2', 'Caio', 'caio')
  guardar(s.broadcast(mapa))
  const tocar = (clientId: string, propId: string) => {
    clock += DOOR_TOGGLE_MIN_INTERVAL_MS
    return guardar(s.handleMessage(clientId, { type: 'objeto.acionar', propId }, mapa))
  }
  const puxarPino = (clientId: string, pinId: string) => {
    clock += DOOR_TOGGLE_MIN_INTERVAL_MS
    return guardar(s.handleMessage(clientId, { type: 'pin.lever', pinId }, mapa))
  }
  return { lara, recebidoPor, tocar, puxarPino, mesmoInstante: (clientId: string, propId: string) => guardar(s.handleMessage(clientId, { type: 'objeto.acionar', propId }, mapa)) }
}

const PUXOU = { type: 'pin.lever.answer', answer: 'pulled' }

describe('a automação no toque do jogador (fatia e)', () => {
  it('o toque de perto vira o pedido ao app, sem nada da lista no fio; longe dá far', () => {
    const { lara, recebidoPor, tocar } = mesa(salao())
    const toque = tocar('c1', 'valvula')
    expect(toque.outbound).toEqual([{ clientId: 'c1', msg: PUXOU }])
    expect(toque.automacao).toEqual({ origem: { tipo: 'objeto', id: 'valvula' }, aprovar: false, playerId: lara, playerName: 'Lara' })
    // Caio, longe da válvula: `far`, e nada vai ao app.
    const longe = tocar('c2', 'valvula')
    expect(longe.outbound).toEqual([{ clientId: 'c2', msg: { type: 'pin.lever.rejected', reason: 'far' } }])
    expect(longe.automacao).toBeUndefined()
    // O recorte, a resposta e a recusa nunca levam a lista, o alvo, o item nem a frase.
    const tudo = JSON.stringify([...recebidoPor.values()])
    for (const segredo of SEGREDOS) expect(tudo, segredo).not.toContain(segredo)
  })

  it('"só de perto" desligado deixa o Caio puxar de longe', () => {
    const { tocar } = mesa(salao({ valvula: { soDePerto: false } }))
    const toque = tocar('c2', 'valvula')
    expect(toque.outbound).toEqual([{ clientId: 'c2', msg: PUXOU }])
    expect(toque.automacao?.origem).toEqual({ tipo: 'objeto', id: 'valvula' })
  })

  it('2 toques no mesmo instante dão 1 mudança: o segundo cai na trava', () => {
    const { tocar, mesmoInstante } = mesa(salao({ valvula: { soDePerto: false } }))
    const primeiro = tocar('c1', 'valvula')
    const segundo = mesmoInstante('c2', 'valvula')
    expect(primeiro.automacao).toBeDefined()
    expect(segundo.outbound).toEqual([{ clientId: 'c2', msg: PUXOU }])
    expect(segundo.automacao).toBeUndefined()
  })

  it('a recusa com frase chega só a quem tocou, e só com a opção ligada', () => {
    const { tocar, recebidoPor } = mesa(salao())
    const antesDoCaio = recebidoPor.get('c2')?.length
    const emperrada = tocar('c1', 'presa')
    expect(emperrada.outbound).toEqual([{ clientId: 'c1', msg: { type: 'pin.lever.rejected', reason: 'stuck', frase: FRASE } }])
    expect(emperrada.automacao).toBeUndefined()
    expect(recebidoPor.get('c2')?.length).toBe(antesDoCaio)
    const muda = tocar('c1', 'muda')
    expect(muda.outbound).toEqual([{ clientId: 'c1', msg: { type: 'pin.lever.rejected', reason: 'stuck' } }])
  })

  it('só o mestre recusa como enfeite; "eu aprovo" pede o Deixar; a comporta direta segue só do mestre', () => {
    const { tocar } = mesa(salao())
    expect(tocar('c1', 'so-mestre').outbound).toEqual([{ clientId: 'c1', msg: { type: 'pin.lever.rejected', reason: 'unavailable' } }])
    expect(tocar('c1', 'aprova').automacao?.aprovar).toBe(true)
    const comporta = tocar('c1', 'comporta')
    expect(comporta.outbound).toEqual([{ clientId: 'c1', msg: { type: 'pin.lever.rejected', reason: 'unavailable' } }])
    expect(comporta.automacao).toBeUndefined()
  })

  it('o pino Alavanca com a lista pede ao app; o objeto sem o campo responde como hoje', () => {
    const { lara, tocar, puxarPino } = mesa(salao())
    const solta = tocar('c1', 'solta')
    expect(solta).toEqual({ outbound: [{ clientId: 'c1', msg: PUXOU }] })
    const pino = puxarPino('c1', 'alavanca-b')
    expect(pino.outbound).toEqual([{ clientId: 'c1', msg: PUXOU }])
    expect(pino.automacao).toEqual({ origem: { tipo: 'pino', id: 'alavanca-b' }, aprovar: false, playerId: lara, playerName: 'Lara' })
  })
})

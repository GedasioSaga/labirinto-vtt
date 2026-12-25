/**
 * CANHÃO QUE ATIRA (ideia 18), o vazamento: o canhão inimigo atira do escuro, atrás da parede, numa jogadora no claro.
 * Ela recebe a queda que cai na luz dela e o pedaço do caminho que ela vê; nunca a boca do canhão, o pedaço da faixa
 * atrás da parede, o id da peça nem a ficha do canhão (o recorte do mapa é lista branca). O controle prova que, com o
 * canhão à vista, a boca vai: o teste enxerga a diferença. De outro andar não chega nada além do tremor: o "Vai cair aqui.
 * Corra!" é só para quem está no andar onde a bala cai. Quem só sente o chão recebe a força do tremor, e mais nada, na hora
 * em que a bala cai: nem que canhão foi, nem quanto a bala voou.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Prop, Token, Wall } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { TiroDoMestre } from './canhaoNoHost'
import { parseCanhaoHostMessage } from './protocoloDoCanhao'

const CODE = 'CN12AB'
const G = 50
const PAREDE_X = 15 * G
const BOCA = { x: 25 * G, y: 5 * G }
const QUEDA = { x: 5 * G, y: 5 * G }

function mapa(comParede: boolean): MapData {
  const base = createEmptyMap('m-patio', 'Patio', 30, 10, G)
  const ana: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x: 3 * G + G / 2, y: 5 * G + G / 2, size: 1, image: null }
  const canhao = { id: 'p-canhao-inimigo', src: '', x: BOCA.x, y: BOCA.y, width: 3 * G, height: 1.5 * G, rotation: 180, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: { modelo: 'muralha', lado: 'inimigo', quem: 'mestre' } } as Prop
  const parede: Wall = { id: 'w-meio', x1: PAREDE_X, y1: 0, x2: PAREDE_X, y2: 10 * G, blocksLight: true, blocksMove: true, door: null }
  return {
    ...base,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 15 * G, cy: 5 * G, w: 30 * G - 20, h: 10 * G - 20 }, op: 'add', modifiers: {} }],
    walls: comParede ? [parede] : [],
    props: [canhao],
    tokens: [ana],
  } as MapData
}

const tiro: TiroDoMestre = { id: 'tiro-1', peca: 'p-canhao-inimigo', mapId: 'm-patio', modelo: 'muralha', forma: 'reta', voo: 0.8, area: 0.5, tremor: 2, inimigo: true, origem: BOCA, quedas: [QUEDA] }

function mesa(comParede: boolean, extra: Partial<MapData> = {}) {
  let n = 0
  const mundo: HostWorld = { open: { sceneId: 's-patio', name: 'Patio', map: { ...mapa(comParede), ...extra } }, background: [] }
  const s = createHostSession({ code: CODE, visionRadius: 1400, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const entrada = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, mundo)
  const welcome = entrada.outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'tok-ana')
  const tela = s.broadcast(mundo)
  return { s, mundo, telas: [entrada, tela] as HostResult[] }
}

describe('tiro de canhão: a jogadora só recebe o que a luz dela vê', () => {
  it('o canhão inimigo no escuro atira: vai a queda e o pedaço de faixa no claro, nunca a boca nem o que está atrás da parede', () => {
    const { s, mundo, telas } = mesa(true)
    const r = s.tiroDeCanhao(tiro, mundo)
    const dela = r.outbound.filter((o) => o.clientId === 'c1').map((o) => o.msg)
    expect(dela).toHaveLength(1)
    const msg = dela[0]
    if (msg.type !== 'canhao.tiro') throw new Error('esperava canhao.tiro')
    expect(msg.tiro.quedas).toEqual([QUEDA])
    expect(msg.tiro.origem).toBeUndefined()
    expect(msg.tiro.faixa?.length ?? 0).toBeGreaterThan(0)
    for (const [a, b] of msg.tiro.faixa ?? []) {
      expect(a.x).toBeLessThan(PAREDE_X)
      expect(b.x).toBeLessThan(PAREDE_X)
    }
    // Nada do canhão viaja: nem no tiro, nem na tela do mapa que ela recebeu.
    const tudo = JSON.stringify([...telas.map((t) => t.outbound), r.outbound])
    for (const segredo of ['p-canhao-inimigo', '"lado"', '"inimigo"', String(BOCA.x)]) expect(tudo).not.toContain(segredo)
  })

  it('o morteiro inimigo avisa onde cai, só na luz dela; o do grupo não avisa', () => {
    const atira = (extra: Partial<TiroDoMestre>) => {
      const { s, mundo } = mesa(true)
      const msg = s.tiroDeCanhao({ ...tiro, modelo: 'morteiro', forma: 'arco', voo: 1.5, area: 2.1, ...extra }, mundo).outbound.find((o) => o.clientId === 'c1')?.msg
      return msg?.type === 'canhao.tiro' ? parseCanhaoHostMessage(JSON.parse(JSON.stringify(msg))) : null
    }
    // Sem a boca, sem a faixa: só o círculo, do tamanho do tiro.
    expect(atira({})).toMatchObject({ tiro: { aviso: true, area: 2.1, quedas: [QUEDA] } })
    expect(JSON.stringify(atira({}))).not.toContain('"origem"')
    const doGrupo = JSON.stringify([atira({ inimigo: false }), atira({ inimigo: false, forma: 'reta' })])
    for (const campo of ['"aviso"', '"faixa"']) expect(doGrupo).not.toContain(campo)
    // Atrás da parede ela só sente o chão: nada diz que vem um tiro, nem onde.
    expect(atira({ quedas: [{ x: PAREDE_X + 2 * G, y: QUEDA.y }], tremor: 3 })).toBeNull()
  })

  it('controle: sem a parede, ela vê o canhão e recebe a boca', () => {
    const { s, mundo } = mesa(false)
    const msg = s.tiroDeCanhao(tiro, mundo).outbound.find((o) => o.clientId === 'c1')?.msg
    if (msg?.type !== 'canhao.tiro') throw new Error('esperava canhao.tiro')
    expect(msg.tiro.origem).toEqual(BOCA)
  })

  it('o canhão que ela não tem no mapa, num lugar que ela enxerga: vai a queda, nunca a boca nem a faixa que sai dela', () => {
    const [canhao] = mapa(false).props
    const emVolta = [{ x: 20 * G, y: G }, { x: 29 * G, y: G }, { x: 29 * G, y: 9 * G }, { x: 20 * G, y: 9 * G }]
    const casos: Record<string, Partial<MapData>> = {
      'na zona oculta': { concealZones: [{ id: 'z', name: 'Emboscada', points: emVolta, revealed: false }] },
      secreto: { props: [{ ...canhao, secret: true }] },
      escondido: { props: [{ ...canhao, hidden: true }] },
    }
    for (const [caso, extra] of Object.entries(casos)) {
      const { s, mundo } = mesa(false, extra)
      const msg = s.tiroDeCanhao(tiro, mundo).outbound.find((o) => o.clientId === 'c1')?.msg
      if (msg?.type !== 'canhao.tiro') throw new Error('esperava canhao.tiro')
      expect(msg.tiro.quedas, caso).toEqual([QUEDA])
      expect(msg.tiro.origem, caso).toBeUndefined()
      expect(msg.tiro.faixa, caso).toBeUndefined()
    }
  })

  it('quem não vê nada do tiro (outro andar, ou tudo no escuro) só sente o chão, e só quando a bala cai: nem o modelo, nem o voo', () => {
    const [canhao] = mapa(false).props
    const noEscuro = { quedas: [{ x: PAREDE_X + 2 * G, y: QUEDA.y }] }
    const casos: ReadonlyArray<readonly [string, ReturnType<typeof mesa>, Partial<TiroDoMestre>]> = [
      ['outro andar', mesa(false, { props: [{ ...canhao, piso: 1 }] }), {}],
      ['tudo atrás da parede', mesa(true), noEscuro],
    ]
    for (const [caso, { s, mundo }, extra] of casos) {
      const fios = (['muralha', 'gigante'] as const).map((modelo, i) => {
        const id = `t-${modelo}`
        const saiu = s.tiroDeCanhao({ ...tiro, tremor: 3, id, modelo, voo: 1 + i, area: 1 + i, ...extra }, mundo).outbound
        expect(saiu, `${caso}: nada no disparo`).toEqual([])
        const caiu = s.quedaDoCanhao(id).outbound
        expect(s.quedaDoCanhao(id).outbound, `${caso}: treme uma vez só`).toEqual([])
        return caiu
      })
      expect(fios[0], caso).toEqual([{ clientId: 'c1', msg: { type: 'canhao.tremor', px: expect.any(Number), s: expect.any(Number) } }])
      expect(fios[1], `${caso}: o gigante e a muralha chegam iguais`).toEqual(fios[0])
      expect(parseCanhaoHostMessage(JSON.parse(JSON.stringify(fios[0][0].msg))), caso).toEqual(fios[0][0].msg)
    }
  })
})

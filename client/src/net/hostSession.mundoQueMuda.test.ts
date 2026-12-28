import { describe, expect, it } from 'vitest'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { aplicarEstadoNoMapa } from '../lib/estadoDoMundo'
import { PERCEBEM_PADRAO } from '../regras/mundoQueMuda'
import type { DoorState, Light, MapData, Pin, Prop, Region, Token, Wall } from '../types/map'
import { createHostSession, DOOR_TOGGLE_MIN_INTERVAL_MS, type HostResult } from './hostSession'

/**
 * O MUNDO QUE MUDA (ideia 8): o VAZAMENTO. Lara puxa a Chave geral (pino) e gira a roda de válvula (objeto), as duas
 * ligadas à Energia → Desligada. Ela recebe só a resposta de sempre e, depois da mudança, a porta que ela VÊ trancada.
 * Nunca recebe o nome do estado, o valor futuro, a ligação, nem a porta da sala do outro lado do muro (que também
 * obedece à Energia). A roda ligada e a alavanca de parede solta respondem igual: ela não descobre qual faz algo.
 *
 * Volta 2 do conselho, os RECADOS: a Lara, que VÊ a porta da cozinha trancar, lê "Uma porta trancou."; o Caio, do
 * outro lado do muro e atrás de um biombo, só OUVE a porta escondida: "Você ouve uma tranca.". Nenhum recado diz o
 * estado, o valor nem qual porta, e o Desfazer do mestre recolhe o recado das duas telas. A porta que o recorte não entrega
 * a ela não se ouve, nem de perto.
 */
const CODE = 'AB12CD'
const ENERGIA = 'estado_energia_4f1'
const SEGREDOS = ['mudaOMundo', ENERGIA, 'Energia', 'Desligada', 'porEstado', 'porta-escondida-7c1', 'perguntar']

const obedeceAEnergia = (open: boolean): DoorState => ({
  open,
  locked: false,
  kind: 'normal',
  porEstado: { estadoId: ENERGIA, efeitos: [{ valor: 'Ligada', efeito: 'aberta' }, { valor: 'Desligada', efeito: 'trancada' }] },
})

function parede(id: string, x1: number, y1: number, x2: number, y2: number, door: DoorState | null): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door }
}

function objeto(id: string, mobilia: string, x: number, y: number, ligado: boolean): Prop {
  const base = { id, src: '', x, y, width: 40, height: 40, linkedMapPath: null, mobilia } as Prop // só o que a sessão lê
  return ligado ? { ...base, mudaOMundo: { estadoId: ENERGIA, valor: 'Desligada', perguntar: true, deNovo: 'volta' } } : base
}

function salao(): MapData {
  const chave: Pin = { ...buildPin('chave', { x: 200, y: 200 }, 'alavanca'), description: 'Chave geral', mudaOMundo: { estadoId: ENERGIA, valor: 'Desligada', perguntar: false, deNovo: 'nada' } }
  const lara: Token = { id: 'lara', characterId: null, name: 'Lara', x: 200, y: 240, size: 1, image: null }
  const teo: Token = { id: 'teo', characterId: null, name: 'Téo', x: 650, y: 240, size: 1, image: null }
  return {
    ...createEmptyMap('salao', 'Salão', 1000, 1000, 40),
    walls: [
      parede('muro', 500, 0, 500, 1000, null),
      parede('porta-cozinha', 120, 400, 280, 400, obedeceAEnergia(true)),
      parede('porta-escondida-7c1', 700, 400, 860, 400, obedeceAEnergia(true)),
      parede('biombo', 600, 320, 900, 320, null),
    ],
    pins: [chave],
    props: [objeto('roda', 'manivelaDeValvula', 150, 240, true), objeto('decoy', 'alavancaDeParede', 250, 240, false)],
    tokens: [lara, teo],
  }
}

describe('o mundo que muda não vaza para o jogador', () => {
  it('ela recebe a resposta de sempre e só o que vê depois da mudança', () => {
    let clock = 0
    let n = 0
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => clock, randomId: () => `id-${(n += 1)}` })
    const recebido: unknown[] = []
    const guardar = (r: HostResult) => recebido.push(...r.outbound.filter((o) => o.clientId === 'c1').map((o) => o.msg))
    const antes = salao()
    const entrada = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Lara' }, antes)
    guardar(entrada)
    const welcome = entrada.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'lara')
    const doCaio = s.handleMessage('c2', { type: 'join', code: CODE, name: 'Caio' }, antes).outbound[0]?.msg
    if (doCaio?.type !== 'welcome') throw new Error('esperava welcome do Caio')
    s.assignToken(doCaio.playerId, 'teo')
    guardar(s.broadcast(antes))

    // A Chave geral (pino): a resposta de sempre; o pedido vai só ao app, sem dizer o que muda.
    clock += DOOR_TOGGLE_MIN_INTERVAL_MS
    const puxou = s.handleMessage('c1', { type: 'pin.lever', pinId: 'chave' }, antes)
    guardar(puxou)
    expect(puxou.outbound).toEqual([{ clientId: 'c1', msg: { type: 'pin.lever.answer', answer: 'pulled' } }])
    expect(puxou.mudarOMundo).toEqual({ origem: { tipo: 'pino', id: 'chave' }, playerId: welcome.playerId, playerName: 'Lara' })

    // A roda ligada e a alavanca solta: a mesma resposta; só a ligada pede a mudança.
    clock += DOOR_TOGGLE_MIN_INTERVAL_MS
    const roda = s.handleMessage('c1', { type: 'objeto.acionar', propId: 'roda' }, antes)
    clock += DOOR_TOGGLE_MIN_INTERVAL_MS
    const solta = s.handleMessage('c1', { type: 'objeto.acionar', propId: 'decoy' }, antes)
    guardar(roda)
    guardar(solta)
    expect(roda.outbound).toEqual(puxou.outbound)
    expect(solta.outbound).toEqual(puxou.outbound)
    expect(roda.mudarOMundo?.origem).toEqual({ tipo: 'objeto', id: 'roda' })
    expect(solta.mudarOMundo).toBeUndefined()

    // O app muda o mundo. Antes de difundir, o recado de cada um: só o que a ficha dele percebeu.
    const depois = aplicarEstadoNoMapa(antes, ENERGIA, 'Desligada')
    const recados = s.recadosDoMundo(antes, depois)
    guardar(recados)
    const id = recados.idDosRecados
    expect(id).not.toBeNull()
    expect(recados.outbound).toEqual([
      { clientId: 'c1', msg: { type: 'scene.note', id, text: 'Uma porta trancou.', at: clock } },
      { clientId: 'c2', msg: { type: 'scene.note', id, text: 'Você ouve uma tranca.', at: clock } },
    ])

    // A vista dela traz a porta que ela vê, trancada.
    const mudou = s.broadcast(depois)
    guardar(mudou)
    const vistaNova = JSON.stringify(mudou.outbound.filter((o) => o.clientId === 'c1'))
    expect(vistaNova).toMatch(/"porta-cozinha"[^}]*"door":\{[^}]*"open":false/)

    // O Desfazer recolhe o recado da tela dos dois, e só uma vez.
    const recolhe = s.recolherRecadosDoMundo(id ?? '')
    guardar(recolhe)
    expect(recolhe.outbound).toEqual([
      { clientId: 'c1', msg: { type: 'notes.recolher', ids: [id] } },
      { clientId: 'c2', msg: { type: 'notes.recolher', ids: [id] } },
    ])
    expect(s.recolherRecadosDoMundo(id ?? '').outbound).toEqual([])

    // Nada do que ela recebeu, em nenhuma mensagem, diz o que o mestre preparou ou o que está escondido.
    const tudo = JSON.stringify(recebido)
    for (const segredo of SEGREDOS) expect(tudo, segredo).not.toContain(segredo)
  })

  it('a porta que não está no mapa dela (zona oculta, sala secreta) não vira "Uma porta trancou."', () => {
    const recado = (extra: Partial<MapData>): string[] => {
      const antes: MapData = { ...salao(), ...extra }
      let n = 0
      const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
      const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Lara' }, antes).outbound[0]?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, 'lara')
      s.broadcast(antes)
      // Sem a audição: só o que ela VIU. O que se ouve pela parede é outra regra.
      const r = s.recadosDoMundo(antes, aplicarEstadoNoMapa(antes, ENERGIA, 'Desligada'), { ...PERCEBEM_PADRAO, ouvirCasas: 0 })
      return r.outbound.flatMap((o) => (o.msg.type === 'scene.note' ? [o.msg.text] : []))
    }
    const emVolta = [{ x: 100, y: 350 }, { x: 300, y: 350 }, { x: 300, y: 600 }, { x: 100, y: 600 }]
    const despensa: Region = { id: 'despensa', tag: 'sala', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Despensa' }, secret: true, points: [{ x: 120, y: 400 }, { x: 280, y: 400 }, { x: 280, y: 600 }, { x: 120, y: 600 }] }
    expect(recado({}), 'controle').toEqual(['Uma porta trancou.'])
    expect(recado({ concealZones: [{ id: 'z', name: 'Emboscada', points: emVolta, revealed: false }] }), 'zona oculta').toEqual([])
    expect(recado({ regions: [despensa], walls: salao().walls.map((w) => (w.id === 'porta-cozinha' ? { ...w, regionId: 'despensa' } : w)) }), 'sala secreta').toEqual([])
    // Solta e atravessada na borda, com o meio lá dentro: o recorte também não a entrega. No meio da borda, entrega.
    const adega = (y0: number): Region => ({ ...despensa, points: [{ x: 60, y: y0 }, { x: 260, y: y0 }, { x: 260, y: 600 }, { x: 60, y: 600 }] })
    expect(recado({ regions: [adega(380)] }), 'solta, com o meio na sala secreta').toEqual([])
    expect(recado({ regions: [adega(400)] }), 'solta, em cima da borda').toEqual(['Uma porta trancou.'])
  })

  it('a porta que ela não conhece (zona oculta, sala secreta, passagem por achar) não se ouve; a mesma porta às claras, sim', () => {
    const biombo = parede('biombo-da-lara', 0, 320, 500, 320, null)
    const comBiombo = (mexe: (porta: Wall) => Wall, extra: Partial<MapData> = {}): MapData => {
      const base = salao()
      return { ...base, walls: [...base.walls.map((w) => (w.id === 'porta-cozinha' ? { ...mexe(w), id: 'segredo-porta' } : w)), biombo], ...extra }
    }
    const laraEm = (map: MapData, y: number): MapData => ({ ...map, tokens: map.tokens.map((t) => (t.id === 'lara' ? { ...t, y } : t)) })
    /** As telas que ela teve até aqui, na ordem; a Energia cai na última. */
    const recado = (...telas: [MapData, ...MapData[]]): string[] => {
      let n = 0
      const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
      const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Lara' }, telas[0]).outbound[0]?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, 'lara')
      for (const tela of telas) s.broadcast(tela)
      const agora = telas[telas.length - 1] ?? telas[0]
      const r = s.recadosDoMundo(agora, aplicarEstadoNoMapa(agora, ENERGIA, 'Desligada'))
      return r.outbound.flatMap((o) => (o.msg.type === 'scene.note' ? [o.msg.text] : []))
    }
    const quadro = [{ x: 120, y: 400 }, { x: 280, y: 400 }, { x: 280, y: 600 }, { x: 120, y: 600 }]
    const adega: Region = { id: 'segredo-adega', tag: 'sala', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'segredo-adega' }, secret: true, points: quadro }
    const zona = { id: 'segredo-zona', name: 'segredo-zona', revealed: false, points: [{ x: 100, y: 350 }, { x: 300, y: 350 }, { x: 300, y: 600 }, { x: 100, y: 600 }] }
    const asClaras = comBiombo((w) => w)
    expect(recado(asClaras), 'o controle').toEqual(['Você ouve uma tranca.'])
    expect(recado({ ...asClaras, concealZones: [zona] }), 'na zona oculta').toEqual([])
    expect(recado(comBiombo((w) => ({ ...w, regionId: adega.id }), { regions: [adega] })), 'na sala secreta').toEqual([])
    // Ela viu ali uma parede, voltou para trás do biombo, e o mestre revelou a passagem: para ela, segue parede.
    const comoParede = comBiombo((w) => ({ ...w, door: w.door === null ? null : { ...w.door, secret: true } }))
    expect(recado(laraEm(comoParede, 360), comoParede, asClaras), 'na passagem por achar').toEqual([])
    expect(recado(laraEm(asClaras, 360), asClaras), 'o controle, de quem já viu a porta').toEqual(['Você ouve uma tranca.'])
  })

  it('a luz que não está no mapa dela (zona oculta, sala secreta, teto fechado, presa em ficha escondida) não vira "A luz apagou."', () => {
    const luz: Light = { id: 'lampiao', x: 200, y: 450, radius: 400, color: '#ffcc66', intensity: 1, porEstado: { estadoId: ENERGIA, efeitos: [{ valor: 'Ligada', efeito: 'acesa' }, { valor: 'Desligada', efeito: 'apagada' }] } }
    const recado = (extra: Partial<MapData>): string[] => {
      const antes: MapData = { ...salao(), walls: [], lights: [luz], ...extra }
      let n = 0
      const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
      const welcome = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Lara' }, antes).outbound[0]?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, 'lara')
      s.broadcast(antes)
      const r = s.recadosDoMundo(antes, aplicarEstadoNoMapa(antes, ENERGIA, 'Desligada'))
      return r.outbound.flatMap((o) => (o.msg.type === 'scene.note' ? [o.msg.text] : []))
    }
    const quadro = [{ x: 100, y: 350 }, { x: 300, y: 350 }, { x: 300, y: 600 }, { x: 100, y: 600 }]
    const cripta: Region = { id: 'cripta', tag: 'sala', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cripta' }, points: quadro }
    const vulto: Token = { id: 'vulto', characterId: null, name: 'Vulto', x: 200, y: 450, size: 1, image: null, hidden: true }
    expect(recado({}), 'controle').toEqual(['A luz apagou.'])
    expect(recado({ concealZones: [{ id: 'z', name: 'Emboscada', points: quadro, revealed: false }] }), 'zona oculta').toEqual([])
    expect(recado({ regions: [{ ...cripta, secret: true }] }), 'sala secreta').toEqual([])
    expect(recado({ regions: [{ ...cripta, room: { shape: 'rect', name: 'Cripta', roof: true } }] }), 'casa de teto fechado').toEqual([])
    expect(recado({ tokens: [...salao().tokens, vulto], lights: [{ ...luz, attachedTokenId: 'vulto' }] }), 'a tocha de quem está escondido').toEqual([])
  })
})

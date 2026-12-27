/**
 * LASER DO JOGADOR no host: o lote de Ana vai ao mestre (inteiro) e a quem
 * joga NA MESMA CENA, na cor da ficha dela. Quem está em outra cena não recebe
 * nem o frame; e de cada lote, cada um só recebe os pontos que já conhece e
 * que estão fora de zona oculta ativa e de sala secreta.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { SIGNAL_NEUTRAL_COLOR, signalColor } from '../lib/signals'
import type { MapData, Region, Token, Wall } from '../types/map'
import { createHostSession, PLAYER_LASER_MAX_PER_WINDOW, PLAYER_LASER_WINDOW_MS, type HostResult, type HostScene, type HostWorld } from './hostSession'

const CODE = 'AB12CD'
const COR_ANA = '#3cff00'

function ficha(id: string, x: number, y: number, color?: string): Token {
  const base: Token = { id, characterId: null, name: `ficha-${id}`, x, y, size: 1, image: null }
  return color === undefined ? base : { ...base, color }
}

function mapa(id: string, nome: string, tokens: Token[], extra: Partial<MapData> = {}): MapData {
  return { ...createEmptyMap(id, nome, 30, 10, 50), tokens, ...extra }
}

/** Salão (aberto no editor): Ana (verde-limão) e Caio; Cripta (de fundo): Bruno. */
function mundoCom(salaoExtra: Partial<MapData> = {}): HostWorld {
  const salao: HostScene = {
    sceneId: 's-salao',
    name: 'Salao Norte',
    map: mapa('m-salao', 'Salao Norte', [ficha('lanterna', 100, 100, COR_ANA), ficha('adaga', 300, 100)], salaoExtra),
  }
  const cripta: HostScene = { sceneId: 's-cripta', name: 'Cripta Rubra', map: mapa('m-cripta', 'Cripta Rubra', [ficha('machado', 200, 100)]) }
  return { open: salao, background: [cripta] }
}

function mesa(mundo: HostWorld = mundoCom()) {
  let clock = 0
  const s = createHostSession({ code: CODE, visionRadius: 5000, now: () => clock, randomId: (() => {
    let n = 0
    return () => `id-${(n += 1)}`
  })() })
  const entra = (clientId: string, name: string): string => {
    const welcome = s.handleMessage(clientId, { type: 'join', code: CODE, name }, mundo).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    return welcome.playerId
  }
  const ana = entra('c1', 'Ana')
  const bruno = entra('c2', 'Bruno')
  const caio = entra('c3', 'Caio')
  s.assignToken(ana, 'lanterna')
  s.assignToken(bruno, 'machado')
  s.assignToken(caio, 'adaga')
  // Snapshot de todo mundo: é ele que diz o que cada um já conhece.
  s.broadcast(mundo)
  return { s, mundo, ana, bruno, caio, advance: (ms: number) => (clock += ms) }
}

const para = (r: HostResult, clientId: string) => r.outbound.filter((o) => o.clientId === clientId)

describe('hostSession: laser do jogador', () => {
  it('vai a quem está na mesma cena, com o nome e a cor da ficha de quem aponta; não volta a quem aponta', () => {
    const t = mesa()
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }, { x: 180, y: 300 }] }, t.mundo)
    expect(para(r, 'c3')).toEqual([{ clientId: 'c3', msg: { type: 'laser', points: [{ x: 120, y: 300 }, { x: 180, y: 300 }], from: 'ficha-lanterna', key: expect.any(String), color: COR_ANA } }])
    expect(para(r, 'c1')).toEqual([])
  })

  it('segurança: quem está em OUTRA cena não recebe nem o frame, nem o nome de quem aponta', () => {
    const t = mesa()
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    expect(para(r, 'c2')).toEqual([])
    expect(JSON.stringify(r.outbound)).not.toContain('"c2"')
    const fim = t.s.handleMessage('c1', { type: 'laser', off: true }, t.mundo)
    expect(para(fim, 'c2')).toEqual([])
  })

  it('o mestre recebe o lote inteiro, marcado como da cena aberta; o de quem está na cena de fundo não é', () => {
    const t = mesa()
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    expect(r.playerLaser).toEqual({ playerId: t.ana, name: 'Ana', color: COR_ANA, update: { points: [{ x: 120, y: 300 }] }, onOpenScene: true })
    const daCripta = t.s.handleMessage('c2', { type: 'laser', points: [{ x: 50, y: 50 }] }, t.mundo)
    expect(daCripta.playerLaser).toMatchObject({ name: 'Bruno', onOpenScene: false })
    // Ficha sem cor: a da paleta de sinais, a mesma do sinal dele.
    expect(daCripta.playerLaser?.color).toBe(signalColor(t.bruno))
  })

  it('segurança: ponto dentro de zona oculta ativa vai no lote como os outros (o vão no traço desenharia a zona)', () => {
    const zona = [{ x: 400, y: 200 }, { x: 600, y: 200 }, { x: 600, y: 400 }, { x: 400, y: 400 }]
    const t = mesa(mundoCom({ concealZones: [{ id: 'z', name: 'cofre', revealed: false, points: zona }] }))
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 200, y: 300 }, { x: 500, y: 300 }, { x: 700, y: 300 }] }, t.mundo)
    expect(para(r, 'c3')).toEqual([{ clientId: 'c3', msg: expect.objectContaining({ points: [{ x: 200, y: 300 }, { x: 500, y: 300 }, { x: 700, y: 300 }] }) }])
    expect(JSON.stringify(para(r, 'c3'))).not.toContain('cofre')
    expect(r.playerLaser?.update).toEqual({ points: [{ x: 200, y: 300 }, { x: 500, y: 300 }, { x: 700, y: 300 }] })
  })

  it('segurança: ponto dentro de sala secreta que os dois não conhecem também vai no lote', () => {
    const quadrado = [{ x: 400, y: 200 }, { x: 600, y: 200 }, { x: 600, y: 400 }, { x: 400, y: 400 }]
    const sala: Region = { id: 'cofre', points: quadrado, tag: '', fillColor: '#654', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cofre' }, secret: true }
    const t = mesa(mundoCom({ regions: [sala] }))
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 500, y: 300 }] }, t.mundo)
    expect(para(r, 'c3')).toEqual([{ clientId: 'c3', msg: expect.objectContaining({ points: [{ x: 500, y: 300 }] }) }])
    expect(JSON.stringify(para(r, 'c3'))).not.toContain('Cofre')
  })

  it('segurança: ponto que o outro nunca viu (atrás da parede) não chega a ele', () => {
    // Parede em x=500 de ponta a ponta: Caio (x=700) nunca viu o lado de Ana.
    const parede: Wall = { id: 'div', x1: 500, y1: 0, x2: 500, y2: 500, blocksLight: true, blocksMove: true, door: null }
    const mundo = mundoCom({ walls: [parede] })
    const salao = { ...mundo.open, map: { ...mundo.open.map, tokens: [ficha('lanterna', 100, 100, COR_ANA), ficha('adaga', 700, 100)] } }
    const t = mesa({ ...mundo, open: salao })
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 200, y: 300 }] }, t.mundo)
    expect(para(r, 'c3')).toEqual([])
    // Controle positivo: do lado de Caio, ele recebe.
    const visto = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 800, y: 300 }] }, t.mundo)
    expect(para(visto, 'c3')).toHaveLength(1)
  })

  it('o off vai só a quem recebeu algum ponto do gesto; depois do off, o próximo gesto recomeça do zero', () => {
    const t = mesa()
    t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    const fim = t.s.handleMessage('c1', { type: 'laser', off: true }, t.mundo)
    expect(fim.outbound).toEqual([{ clientId: 'c3', msg: { type: 'laser', off: true, from: 'ficha-lanterna', key: expect.any(String), color: COR_ANA } }])
    expect(fim.playerLaser).toMatchObject({ update: { off: true } })
    expect(t.s.handleMessage('c1', { type: 'laser', off: true }, t.mundo).outbound).toEqual([])
  })

  /** O mesmo mundo com as fichas redistribuídas: `salao` e `cripta` dizem quem está em cada cena agora. */
  const redistribuido = (mundo: HostWorld, salao: Token[], cripta: Token[]): HostWorld => ({
    open: { ...mundo.open, map: { ...mundo.open.map, tokens: salao } },
    background: mundo.background.map((cena) => ({ ...cena, map: { ...cena.map, tokens: cripta } })),
  })

  it('segurança: quem recebeu pontos e trocou de cena no meio do gesto não recebe o off', () => {
    const t = mesa()
    const lote = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    expect(para(lote, 'c3')).toHaveLength(1)
    // Caio (ficha `adaga`) desce para a Cripta antes de Ana soltar.
    const depois = redistribuido(t.mundo, [ficha('lanterna', 100, 100, COR_ANA)], [ficha('machado', 200, 100), ficha('adaga', 300, 100)])
    const fim = t.s.handleMessage('c1', { type: 'laser', off: true }, depois)
    expect(para(fim, 'c3')).toEqual([])
    expect(JSON.stringify(fim.outbound)).not.toContain('Ana')
    // O mestre continua sabendo que o gesto acabou.
    expect(fim.playerLaser).toMatchObject({ update: { off: true } })
  })

  it('segurança: quem aponta e viaja no meio do gesto não manda o off a quem ficou na cena antiga', () => {
    const t = mesa()
    t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    // Ana (ficha `lanterna`) viaja para a Cripta; Caio fica no Salão.
    const depois = redistribuido(t.mundo, [ficha('adaga', 300, 100)], [ficha('machado', 200, 100), ficha('lanterna', 100, 100, COR_ANA)])
    const fim = t.s.handleMessage('c1', { type: 'laser', off: true }, depois)
    expect(fim.outbound).toEqual([])
  })

  it('segurança: off perdido na viagem não leva a lista antiga para o gesto da cena nova', () => {
    const t = mesa()
    t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    // O off do gesto do Salão não chega; Ana já aponta na Cripta, para Bruno.
    const depois = redistribuido(t.mundo, [ficha('adaga', 300, 100)], [ficha('machado', 200, 100), ficha('lanterna', 100, 100, COR_ANA)])
    // A chegada dela à Cripta sai no broadcast: é ele que entrega a ficha dela ao Bruno.
    t.s.broadcast(depois)
    const lote = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, depois)
    expect(para(lote, 'c2')).toHaveLength(1)
    const fim = t.s.handleMessage('c1', { type: 'laser', off: true }, depois)
    expect(fim.outbound).toEqual([{ clientId: 'c2', msg: { type: 'laser', off: true, from: 'ficha-lanterna', key: expect.any(String), color: COR_ANA } }])
  })

  it('segurança: off perdido não passa ao gesto seguinte na mesma cena quem nada viu dele', () => {
    const t = mesa()
    t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    // Off do Salão perdido; Ana vai à Cripta, aponta lá, e volta ao Salão.
    const naCripta = redistribuido(t.mundo, [ficha('adaga', 300, 100)], [ficha('machado', 200, 100), ficha('lanterna', 100, 100, COR_ANA)])
    t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, naCripta)
    t.advance(PLAYER_LASER_WINDOW_MS)
    // De volta ao Salão, ela aponta: Caio vê. Bruno, que só viu o gesto da Cripta, está lá.
    const lote = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    expect(para(lote, 'c3')).toHaveLength(1)
    const fim = t.s.handleMessage('c1', { type: 'laser', off: true }, t.mundo)
    expect(fim.outbound).toEqual([{ clientId: 'c3', msg: { type: 'laser', off: true, from: 'ficha-lanterna', key: expect.any(String), color: COR_ANA } }])
  })

  it('de quem não entrou devolve not_joined; de quem aguarda ou fora do mapa morre em silêncio', () => {
    const t = mesa()
    expect(t.s.handleMessage('cx', { type: 'laser', points: [{ x: 1, y: 1 }] }, t.mundo).outbound).toEqual([{ clientId: 'cx', msg: { type: 'error', reason: 'not_joined' } }])
    t.s.handleMessage('c4', { type: 'join', code: CODE, name: 'Dora' }, t.mundo)
    expect(t.s.handleMessage('c4', { type: 'laser', points: [{ x: 1, y: 1 }] }, t.mundo)).toEqual({ outbound: [] })
    expect(t.s.handleMessage('c1', { type: 'laser', points: [{ x: -5, y: 1 }] }, t.mundo)).toEqual({ outbound: [] })
    expect(t.s.handleMessage('c1', { type: 'laser', points: [{ x: 1, y: 99999 }] }, t.mundo)).toEqual({ outbound: [] })
  })

  it('segurança: nome e cor mandados pelo jogador são ignorados — quem aponta é quem a conexão diz', () => {
    const t = mesa()
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }], from: 'Mestre', color: '#ff2d2d' }, t.mundo)
    expect(para(r, 'c3')[0]?.msg).toMatchObject({ from: 'ficha-lanterna', color: COR_ANA })
  })

  it('teto de lotes por jogador a cada janela; a janela seguinte volta a aceitar', () => {
    const t = mesa()
    const lote = () => t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    for (let i = 0; i < PLAYER_LASER_MAX_PER_WINDOW; i += 1) expect(lote().playerLaser).toBeDefined()
    expect(lote()).toEqual({ outbound: [] })
    t.advance(PLAYER_LASER_WINDOW_MS)
    expect(lote().playerLaser).toBeDefined()
  })
})

describe('hostSession: o laser do jogador não entrega o disfarce', () => {
  /** O Salão com as fichas da Ana trocadas: `lanterna` ganha `lanterna` por cima; `extra` entra no Salão. */
  function disfarcada(lanterna: Partial<Token>, extra: Token[] = []): HostWorld {
    const mundo = mundoCom()
    const tokens = [...mundo.open.map.tokens.map((tk) => (tk.id === 'lanterna' ? { ...tk, ...lanterna } : tk)), ...extra]
    return { ...mundo, open: { ...mundo.open, map: { ...mundo.open.map, tokens } } }
  }

  it('ficha disfarçada e sem cor: o Caio lê o nome da ficha no cinza neutro; nem "Ana" nem a cor fixa dela chegam', () => {
    const t = mesa(disfarcada({ name: 'Contínua do 9', color: undefined }))
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    expect(para(r, 'c3')).toEqual([{ clientId: 'c3', msg: { type: 'laser', points: [{ x: 120, y: 300 }], from: 'Contínua do 9', key: expect.any(String), color: SIGNAL_NEUTRAL_COLOR } }])
    const fim = t.s.handleMessage('c1', { type: 'laser', off: true }, t.mundo)
    const aoCaio = JSON.stringify([...para(r, 'c3'), ...para(fim, 'c3')])
    expect(aoCaio).not.toContain('Ana')
    expect(aoCaio).not.toContain(signalColor(t.ana))
    // O mestre continua vendo a jogadora real, na cor fixa dela.
    expect(r.playerLaser).toMatchObject({ playerId: t.ana, name: 'Ana', color: signalColor(t.ana) })
  })

  it('com "Nome para os jogadores", o Caio não lê nem a máscara: só jogador aponta, e o nome dela diria que o Mensageiro é um', () => {
    const t = mesa(disfarcada({ name: 'Duda de verdade', publicName: 'Mensageiro' }))
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    expect(para(r, 'c3')[0]?.msg).toMatchObject({ type: 'laser', from: '', color: SIGNAL_NEUTRAL_COLOR })
    expect(JSON.stringify(r.outbound)).not.toContain('Mensageiro')
    expect(JSON.stringify(r.outbound)).not.toContain('verdade')
  })

  it('segurança: ficha da Ana que o mestre ocultou não dá nome nem cor ao laser que o Caio vê', () => {
    const gemeo: Token = { ...ficha('gemeo', 120, 300, '#7a1f1f'), name: 'Lobisomem', hidden: true }
    const t = mesa(disfarcada({ name: 'Contínua do 9', color: undefined }, [gemeo]))
    t.s.assignToken(t.ana, 'gemeo')
    t.s.broadcast(t.mundo)
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    expect(para(r, 'c3')[0]?.msg).toMatchObject({ type: 'laser', from: 'Contínua do 9', color: SIGNAL_NEUTRAL_COLOR })
    expect(JSON.stringify(r.outbound)).not.toContain('Lobisomem')
    expect(JSON.stringify(r.outbound)).not.toContain('#7a1f1f')
  })

  it('ficha da Ana dentro de zona oculta continua à vista do Caio (0.6.39): o laser leva o nome da mais perto, como fora da zona', () => {
    // 'corvo' é da Ana e não está oculta: a zona só esconde o que é do mestre.
    const corvo: Token = { ...ficha('corvo', 1200, 300, '#123456'), name: 'Corvo' }
    const cofre = [{ x: 1150, y: 250 }, { x: 1250, y: 250 }, { x: 1250, y: 350 }, { x: 1150, y: 350 }]
    const mundo = disfarcada({}, [corvo])
    const comZona: HostWorld = { ...mundo, open: { ...mundo.open, map: { ...mundo.open.map, concealZones: [{ id: 'z', name: 'cofre', revealed: false, points: cofre }] } } }
    const t = mesa(comZona)
    t.s.assignToken(t.ana, 'corvo')
    t.s.broadcast(t.mundo)
    const r = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 1200, y: 450 }] }, t.mundo)
    const fim = t.s.handleMessage('c1', { type: 'laser', off: true }, t.mundo)
    // Vale a mais perto entre as que CHEGARAM ao Caio, e o Corvo chega: outro nome contaria que ele está num lugar especial.
    expect(para(r, 'c3')).toEqual([{ clientId: 'c3', msg: { type: 'laser', points: [{ x: 1200, y: 450 }], from: 'Corvo', key: expect.any(String), color: '#123456' } }])
    expect(para(fim, 'c3')).toEqual([{ clientId: 'c3', msg: { type: 'laser', off: true, from: 'Corvo', key: expect.any(String), color: '#123456' } }])
    const aoCaio = JSON.stringify([...para(r, 'c3'), ...para(fim, 'c3')])
    expect(aoCaio).not.toContain('cofre')
    // Controle: o mestre continua vendo o rastro inteiro, da jogadora real.
    expect(r.playerLaser).toMatchObject({ playerId: t.ana, name: 'Ana', update: { points: [{ x: 1200, y: 450 }] } })
  })

  it('a chave do rastro não é o nome nem o id da jogadora; fica a mesma no gesto inteiro e separa duas fichas de mesmo nome', () => {
    const mundo = mundoCom()
    const tokens = mundo.open.map.tokens.map((tk) => ({ ...tk, name: 'Guarda' }))
    const t = mesa({ ...mundo, open: { ...mundo.open, map: { ...mundo.open.map, tokens } } })
    const lote1 = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 120, y: 300 }] }, t.mundo)
    const lote2 = t.s.handleMessage('c1', { type: 'laser', points: [{ x: 140, y: 300 }] }, t.mundo)
    const fim = t.s.handleMessage('c1', { type: 'laser', off: true }, t.mundo)
    const doCaio = t.s.handleMessage('c3', { type: 'laser', points: [{ x: 320, y: 300 }] }, t.mundo)
    const chave = (r: HostResult, clientId: string): unknown => {
      const msg = para(r, clientId)[0]?.msg
      return msg !== undefined && 'key' in msg ? msg.key : undefined
    }
    const daAna = chave(lote1, 'c3')
    expect(typeof daAna).toBe('string')
    expect(chave(lote2, 'c3')).toBe(daAna)
    expect(chave(fim, 'c3')).toBe(daAna)
    expect(daAna).not.toBe(t.ana)
    expect(String(daAna)).not.toContain('Ana')
    expect(para(doCaio, 'c1')[0]?.msg).toMatchObject({ from: 'Guarda' })
    expect(chave(doCaio, 'c1')).not.toBe(daAna)
  })
})

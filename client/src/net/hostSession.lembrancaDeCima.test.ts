/**
 * A LEMBRANÇA DO PISO DE BAIXO, VISTA DE CIMA (`net/sessao/lembrancaDeCima.ts`): todas as situações juntas. A Bia anda na
 * passarela do 1º andar, olha o térreo de perto, vai para longe, o mestre muda o lugar e ela volta. Em toda situação: o que ela
 * olhou fica como ela viu, sem fichas; o que está embaixo do chão dela ou nunca foi visto não vai pela rede; e a tela montada
 * com os remendos é a tela inteira.
 */
import { describe, expect, it } from 'vitest'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { decodeExploration, isPointExplored } from '../lib/exploration'
import { createEmptyMap, setMapSize } from '../lib/mapFactory'
import type { Drawing, FloorPiece, MapData, Periodo, RoomMeta, Token, Wall } from '../types/map'
import { createHostSession, tableSceneKey, type HostResult, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'
import { applyViewPatch, type PlayerViewContent } from './viewPatch'

const CODIGO = 'ALTO01'
const CHAVE_DA_TV = 'chave-da-tv-0123456789abcdef'
const RAIO = 320
/** As duas pontas da passarela: de uma não se vê o que está embaixo da outra. */
const PERTO = 240
const LONGE = 1000
const AO_LADO = 960
/** No térreo, a céu aberto e perto da passarela. */
const VISTO = { x: 220, y: 300 }
const EMBAIXO_DO_CHAO_DELA = { x: 220, y: 200 }
const NUNCA_VISTO = { x: 220, y: 900 }

type Snapshot = Extract<HostMessage, { type: 'snapshot' }>
type Ponto = { x: number; y: number }

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null, ...extra })
const parede = (id: string, x1: number, y1: number, x2: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door })
const texto = (id: string, x: number, y: number, text: string): Drawing => ({ id, kind: 'text', x, y, text, color: '#ffffff', fontSize: 12 })
const chao = (id: string, x0: number, y0: number, x1: number, y1: number, extra: Partial<FloorPiece> = {}): FloorPiece => ({
  id, shape: { kind: 'rect', cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }, op: 'add', modifiers: {}, ...extra,
})

/** `mudado`: o mestre derrubou o muro, abriu a porta e reescreveu o bilhete. */
function cena(x: number, mudado = false): MapData {
  return {
    ...createEmptyMap('patio', 'Pátio', 30, 30, 40),
    externa: true,
    floor: [chao('praca', 0, 0, 1200, 1200), chao('embaixo-da-passarela', 200, 170, 280, 230), chao('passarela', 0, 160, 1200, 240, { piso: 1 })],
    walls: [
      mudado ? parede('muro-novo', 160, 310, 240, 310) : parede('muro', 160, 320, 240, 320),
      parede('porta', 280, 320, 320, 320, { open: mudado, locked: false, kind: 'normal' }),
      parede('nunca-visto', 200, 900, 300, 900),
    ],
    drawings: [texto('bilhete', 200, 290, mudado ? 'bilhete reescrito' : 'bilhete antigo'), texto('embaixo', 260, 200, 'escondido pela passarela')],
    tokens: [ficha('guarda', x, 200, { piso: 1 }), ficha('lia', 600, 1000), ficha('aldeao', 260, 300)],
  }
}

function comSala(m: MapData, room: Partial<RoomMeta>, secret = false, [x0, y0, x1, y1] = [400, 280, 520, 400]): MapData {
  const { region, walls } = buildRoomFromDraft('sala', ['s1', 's2', 's3', 's4'], { x: x0, y: y0 }, { x: x1, y: y1 }, undefined, undefined, 'Oficina')
  const sala = { ...region, ...(secret ? { secret } : {}), room: { shape: 'rect' as const, name: 'Oficina', ...room } }
  return { ...m, regions: [...m.regions, sala], walls: [...m.walls, ...walls] }
}

const telaDe = (snap: Snapshot): PlayerViewContent => ({
  map: snap.map,
  vision: snap.vision,
  explored: snap.explored,
  ownTokens: snap.ownTokens,
  concealed: snap.concealed,
  porAtravessar: snap.porAtravessar ?? [],
  olhares: snap.olhares ?? [],
  ...(snap.alto === undefined ? {} : { alto: snap.alto }),
})
const peloFio = (valor: unknown): unknown => JSON.parse(JSON.stringify(valor))

/** Uma mesa com a Bia em cima, a Ana embaixo e a TV; `patch`: a Bia recebe só o que mudou. */
function abrirMesa(inicio: MapData, patch: boolean, periodo: Periodo | null) {
  let n = 0
  const s = createHostSession({ code: CODIGO, visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, tableKey: CHAVE_DA_TV, patchMinSnapshotLength: 0, getPeriodo: () => periodo })
  const entrar = (clientId: string, name: string, resume?: string) => {
    const r = s.handleMessage(clientId, { type: 'join', code: CODIGO, name, ...(resume === undefined ? {} : { resume }) }, inicio)
    const welcome = r.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    if (patch) s.handleMessage(clientId, { type: 'view.patches' }, inicio)
    return { ...welcome, r }
  }
  const bia = entrar('bia', 'Bia')
  const ana = entrar('ana', 'Ana')
  s.assignToken(bia.playerId, 'guarda')
  s.assignToken(ana.playerId, 'lia')
  s.handleMessage('tv', { type: 'join', code: CODIGO, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, inicio)
  s.setTableScene(tableSceneKey({ sceneId: null, name: inicio.name, map: inicio }))
  const telas = new Map<string, PlayerViewContent>()
  const guardar = (r: Pick<HostResult, 'outbound'>): void => {
    for (const { clientId, msg } of r.outbound) {
      if (msg.type === 'snapshot') telas.set(clientId, telaDe(msg))
      const antes = telas.get(clientId)
      if (msg.type !== 'patch' || antes === undefined) continue
      const depois = applyViewPatch(antes, msg)
      if (depois === null) throw new Error('o remendo não encaixou')
      telas.set(clientId, depois)
    }
  }
  return { s, bia, ana, entrar, guardar, tela: (clientId = 'bia') => telas.get(clientId) }
}

/** Duas mesas iguais, uma com remendos e a outra só com telas inteiras: a cada passo a tela da Bia tem de ser a mesma. */
function jogar(inicio: MapData, periodo: Periodo | null = null) {
  const [comRemendo, inteira] = [abrirMesa(inicio, true, periodo), abrirMesa(inicio, false, periodo)]
  const nasDuas = (faz: (mesa: ReturnType<typeof abrirMesa>) => Pick<HostResult, 'outbound'> | void): PlayerViewContent => {
    for (const mesa of [comRemendo, inteira]) mesa.guardar(faz(mesa) ?? { outbound: [] })
    const tela = inteira.tela()
    if (tela === undefined) throw new Error('a Bia não recebeu tela')
    expect(peloFio(comRemendo.tela())).toEqual(peloFio(tela))
    return tela
  }
  return { nasDuas, passo: (mundo: MapData | HostWorld) => nasDuas(({ s }) => s.broadcast(mundo)), tela: inteira.tela }
}

const baixo = (tela: PlayerViewContent | undefined) => tela?.alto?.abaixo
function lembra(tela: PlayerViewContent, ponto: Ponto): boolean {
  const fio = baixo(tela)?.explored
  const exp = fio === undefined ? null : decodeExploration(fio)
  return exp !== null && isPointExplored(exp, ponto)
}
const paredes = (tela: PlayerViewContent): string[] => (baixo(tela)?.map.walls ?? []).map((w) => w.id)
const porta = (tela: PlayerViewContent): boolean | undefined => baixo(tela)?.map.walls.find((w) => w.id === 'porta')?.door?.open
const fichas = (tela: PlayerViewContent): string[] => (baixo(tela)?.map.tokens ?? []).map((t) => t.id)

type Muda = (m: MapData) => MapData
const igual: Muda = (m) => m
/** Vê de perto, vai para longe, o mestre muda o lugar, ela dá um passo e volta. Confere o que vale em toda situação. */
function conferirOPasseio(muda: Muda, periodo: Periodo | null = null) {
  const mesa = jogar(muda(cena(PERTO)), periodo)
  const perto = mesa.passo(muda(cena(PERTO)))
  expect(fichas(perto)).toContain('aldeao')
  const longe = mesa.passo(muda(cena(LONGE)))
  const mudado = mesa.passo(muda(cena(LONGE, true)))
  const aoLado = mesa.passo(muda(cena(AO_LADO, true)))
  for (const tela of [longe, mudado, aoLado]) {
    expect(lembra(tela, VISTO)).toBe(true)
    expect(lembra(tela, EMBAIXO_DO_CHAO_DELA)).toBe(false)
    expect(lembra(tela, NUNCA_VISTO)).toBe(false)
    expect(paredes(tela)).toContain('muro')
    expect(porta(tela)).toBe(false)
    expect(fichas(tela)).toEqual([])
    expect(JSON.stringify(tela)).toContain('bilhete antigo')
    expect(JSON.stringify(tela)).not.toMatch(/muro-novo|reescrito|nome-aldeao/)
  }
  const volta = mesa.passo(muda(cena(PERTO, true)))
  expect(paredes(volta)).toContain('muro-novo')
  expect(paredes(volta)).not.toContain('muro')
  expect(porta(volta)).toBe(true)
  expect(fichas(volta)).toContain('aldeao')
  for (const tela of [perto, longe, mudado, aoLado, volta]) expect(JSON.stringify(tela)).not.toMatch(/embaixo-da-passarela|escondido pela passarela|nunca-visto/)
  return { mesa, perto, longe, aoLado, volta }
}

const SITUACOES: Readonly<Record<string, () => void>> = {
  'beirada, de dia': () => void conferirOPasseio(igual, 'dia'),
  'beirada, à noite': () => void conferirOPasseio(igual, 'noite'),
  'sacada: a peça que avança cobre o que está embaixo dela': () => {
    const { aoLado } = conferirOPasseio((m) => ({ ...m, floor: [...m.floor, chao('sacada', 400, 240, 480, 320, { piso: 1 })] }))
    expect(lembra(aoLado, { x: 440, y: 280 })).toBe(false)
    expect(lembra(aoLado, { x: 380, y: 280 })).toBe(true)
  },
  'buraco: só o que se vê por ele': () => {
    const { aoLado } = conferirOPasseio((m) => ({ ...m, floor: [...m.floor, chao('laje', 0, 240, 480, 560, { piso: 1 }), chao('furo', 120, 260, 360, 460, { piso: 1, op: 'subtract' })] }))
    expect(lembra(aoLado, { x: 60, y: 300 })).toBe(false)
  },
  'escada: no térreo a tela é a de quem nunca subiu, e de cima ela não ganha o que só viu embaixo': () => {
    const noTerreo: Muda = (m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === 'guarda' ? ficha('guarda', 220, 700) : t)) })
    const subiu = jogar(cena(PERTO))
    subiu.passo(cena(PERTO))
    const nunca = jogar(noTerreo(cena(PERTO)))
    const [dela, daOutra] = [subiu.passo(noTerreo(cena(PERTO, true))), nunca.passo(noTerreo(cena(PERTO, true)))]
    expect(peloFio(dela)).toEqual(peloFio(daOutra))
    const deNovo = subiu.passo(cena(LONGE, true))
    expect([lembra(deNovo, VISTO), lembra(deNovo, { x: 220, y: 700 })]).toEqual([true, false])
    expect(paredes(deNovo)).toContain('muro')
  },
  'dois pisos de diferença: do 2º só o 1º': () => {
    const noSegundo: Muda = (m) => ({
      ...m,
      floor: m.floor.map((f) => (f.id === 'passarela' ? { ...f, piso: 2 } : f)),
      walls: [...m.walls, { ...parede('muro-do-1', 160, 300, 240, 300), piso: 1 }],
      tokens: m.tokens.map((t) => (t.id === 'guarda' ? { ...t, piso: 2 } : t)),
    })
    const mesa = jogar(noSegundo(cena(PERTO)))
    const [perto, longe] = [mesa.passo(noSegundo(cena(PERTO))), mesa.passo(noSegundo(cena(LONGE)))]
    expect(lembra(longe, VISTO)).toBe(true)
    expect(paredes(longe)).toEqual(['muro-do-1'])
    for (const tela of [perto, longe]) expect(JSON.stringify(tela)).not.toMatch(/"muro"|bilhete|nome-aldeao/)
  },
  'sala secreta fechada: a mesma tela da mesa sem ela; quando abre, nasce preta': () => {
    const [com, sem] = [jogar(comSala(cena(PERTO), {}, true)), jogar(cena(PERTO))]
    for (const x of [PERTO, LONGE, AO_LADO]) expect(peloFio(baixo(com.passo(comSala(cena(x), {}, true))))).toEqual(peloFio(baixo(sem.passo(cena(x)))))
    const dentro = { x: 460, y: 340 }
    expect(lembra(sem.passo(cena(LONGE)), dentro)).toBe(true)
    const abriu = com.passo(comSala(cena(LONGE), {}))
    expect(lembra(abriu, dentro)).toBe(false)
    expect(JSON.stringify(abriu)).not.toContain('Oficina')
  },
  'sala secreta aberta: lembrada como as outras': () => {
    const { aoLado } = conferirOPasseio((m) => comSala(m, {}))
    expect(lembra(aoLado, { x: 460, y: 340 })).toBe(true)
    expect(JSON.stringify(aoLado)).toContain('Oficina')
  },
  'telhado: fechado, ela lembra a casa por fora; aberto, só o de dentro que ela olhou': () => {
    const casa = (m: MapData, roof: boolean): MapData => ({ ...comSala(m, { roof }), drawings: [...m.drawings, texto('bau', 460, 340, 'baú do quarto')] })
    const { mesa, perto, aoLado } = conferirOPasseio((m) => casa(m, true))
    const dentro = { x: 460, y: 340 }
    expect(lembra(aoLado, dentro)).toBe(true)
    expect(baixo(aoLado)?.map.regions.map((r) => r.id)).toEqual(['sala'])
    mesa.passo(casa(cena(LONGE, true), true))
    const semTelhado = mesa.passo(casa(cena(LONGE, true), false))
    expect(lembra(semTelhado, dentro)).toBe(false)
    for (const tela of [perto, aoLado, semTelhado]) expect(JSON.stringify(tela)).not.toContain('baú do quarto')
    // Voltou, olhou o cômodo já aberto e se afastou: agora ela o viu por dentro, e é assim que ele fica lembrado.
    mesa.passo(casa(cena(PERTO, true), false))
    const viuPorDentro = mesa.passo(casa(cena(LONGE, true), false))
    expect(lembra(viuPorDentro, dentro)).toBe(true)
    expect(JSON.stringify(viuPorDentro)).toContain('baú do quarto')
    // O teto fechou longe dela: nem o de dentro, nem o telhado que ela não viu voltar.
    const fechouDeNovo = mesa.passo(casa(cena(LONGE, true), true))
    expect(lembra(fechouDeNovo, dentro)).toBe(false)
    expect(JSON.stringify(fechouDeNovo)).not.toContain('baú do quarto')
  },
  'cômodo que passa por baixo do chão dela: só o pedaço de fora': () => {
    const { perto, aoLado } = conferirOPasseio((m) => ({ ...comSala(m, { comodo: true }, false, [360, 160, 480, 360]), drawings: [...m.drawings, texto('fora', 420, 300, 'mesa posta'), texto('dentro', 420, 200, 'cofre no canto')] }))
    expect(JSON.stringify(aoLado)).toContain('mesa posta')
    for (const tela of [perto, aoLado]) expect(JSON.stringify(tela)).not.toContain('cofre no canto')
  },
  'zona oculta: a mesma tela da mesa sem nada ali': () => {
    const comZona: Muda = (m) => ({
      ...m,
      concealZones: [{ id: 'zona', name: 'Zona', revealed: false, points: [{ x: 400, y: 280 }, { x: 520, y: 280 }, { x: 520, y: 400 }, { x: 400, y: 400 }] }],
      walls: [...m.walls, parede('segredo', 420, 340, 500, 340)],
      tokens: [...m.tokens, ficha('espiao', 460, 320)],
    })
    const [com, sem] = [jogar(comZona(cena(PERTO))), jogar(cena(PERTO))]
    for (const x of [PERTO, LONGE, AO_LADO]) expect(peloFio(baixo(com.passo(comZona(cena(x)))))).toEqual(peloFio(baixo(sem.passo(cena(x)))))
  },
  'planta revelada: não mostra o de baixo que ela não olhou; "Esconder planta" apaga': () => {
    const mesa = jogar(cena(PERTO))
    mesa.nasDuas(({ s, bia }) => (s.revealPlan(bia.playerId, cena(PERTO)), s.broadcast(cena(PERTO))))
    const longe = mesa.passo(cena(LONGE))
    expect([lembra(longe, VISTO), lembra(longe, NUNCA_VISTO), lembra(longe, EMBAIXO_DO_CHAO_DELA)]).toEqual([true, false, false])
    const apagada = mesa.nasDuas(({ s, bia }) => (s.hidePlan(bia.playerId, cena(LONGE)), s.broadcast(cena(LONGE))))
    expect(lembra(apagada, VISTO)).toBe(false)
    expect(paredes(apagada)).not.toContain('muro')
  },
  'mapa que diminui e cresce: o pedaço que saiu volta preto, o que ficou segue lembrado': () => {
    const mesa = jogar(cena(LONGE))
    mesa.passo(cena(LONGE))
    expect(lembra(mesa.passo(cena(PERTO)), { x: 1000, y: 300 })).toBe(true)
    mesa.passo(setMapSize(cena(PERTO), 20, 30))
    mesa.passo(setMapSize(cena(700), 20, 30))
    const cresceu = mesa.passo(cena(700, true))
    expect([lembra(cresceu, { x: 1060, y: 300 }), lembra(cresceu, VISTO)]).toEqual([false, true])
    expect(paredes(cresceu)).toContain('muro')
  },
  'troca de cena e volta': () => {
    const [semEla, outra]: [Muda, MapData] = [(m) => ({ ...m, tokens: m.tokens.filter((t) => t.id !== 'guarda') }), { ...createEmptyMap('adega', 'Adega', 10, 10, 40), tokens: [ficha('guarda', 200, 200)] }]
    const mundo = (patio: MapData, adega: MapData): HostWorld => ({ open: { sceneId: 's-patio', name: 'Pátio', map: patio }, background: [{ sceneId: 's-adega', name: 'Adega', map: adega }] })
    const vazia = { ...outra, tokens: [] }
    const mesa = jogar(cena(PERTO))
    mesa.passo(mundo(cena(PERTO), vazia))
    expect(baixo(mesa.passo(mundo(semEla(cena(PERTO)), outra)))).toBeUndefined()
    const voltou = mesa.passo(mundo(cena(LONGE, true), vazia))
    expect(lembra(voltou, VISTO)).toBe(true)
    expect(paredes(voltou)).toContain('muro')
  },
  'passar fichas e mapa: quem recebe soma o que a outra olhou, menos a sala que abriu para uma só': () => {
    const segredo = (m: MapData, secret: boolean): MapData => comSala(m, {}, secret)
    const asDuas = (bia: number, ana: number, secret = true): MapData => {
      const m = segredo(cena(bia), secret)
      return { ...m, tokens: m.tokens.map((t) => (t.id === 'lia' ? ficha('lia', ana, 200, { piso: 1 }) : t)) }
    }
    const { s, bia, ana, guardar, tela } = abrirMesa(asDuas(LONGE, PERTO), false, null)
    const passo = (m: MapData): void => guardar(s.broadcast(m))
    passo(asDuas(LONGE, PERTO))
    s.disconnect('ana')
    passo(asDuas(LONGE, LONGE, false))
    expect(s.handOverPlayer(ana.playerId, bia.playerId)).not.toBeNull()
    passo(asDuas(LONGE, LONGE, false))
    const dela = tela()
    if (dela === undefined) throw new Error('a Bia não recebeu tela')
    expect([lembra(dela, VISTO), lembra(dela, { x: 1000, y: 300 }), lembra(dela, { x: 460, y: 340 }), lembra(dela, EMBAIXO_DO_CHAO_DELA)]).toEqual([true, true, false, false])
    expect(paredes(dela)).toContain('muro')
    expect(JSON.stringify(dela)).not.toMatch(/Oficina|nome-aldeao/)
  },
  'recarregar a página': () => {
    const mesa = jogar(cena(PERTO))
    mesa.passo(cena(PERTO))
    mesa.passo(cena(LONGE))
    const recarregada = mesa.nasDuas(({ s, bia, entrar }) => (s.disconnect('bia'), entrar('bia', 'Bia', bia.resumeToken).r))
    expect(lembra(recarregada, VISTO)).toBe(true)
    expect(paredes(recarregada)).toContain('muro')
  },
  'duas jogadoras em pisos diferentes e a TV: a lembrança é só de quem olhou de cima': () => {
    const { mesa } = conferirOPasseio(igual)
    expect(baixo(mesa.tela('ana'))).toBeUndefined()
    expect(mesa.tela('tv')).toBeDefined()
    expect(mesa.tela('tv')?.alto).toBeUndefined()
  },
}

describe('hostSession: a lembrança do piso de baixo, vista de cima', () => {
  it.each(Object.entries(SITUACOES))('%s', (_, confere) => confere())
})

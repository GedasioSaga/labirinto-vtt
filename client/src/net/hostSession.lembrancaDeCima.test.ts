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
import { parseSavedExploration, type SavedSeat, type SavedSeatExploration } from '../lib/savedTable'
import { celula, gravarMancha } from '../regras/relevo/celulas'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import type { Drawing, FloorPiece, MapData, Periodo, Prop, RoomMeta, Token, Wall } from '../types/map'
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

interface MesaGuardada {
  restoreSeats: readonly SavedSeat[]
  restoreExploration: readonly SavedSeatExploration[]
}

/** Uma mesa com a Bia em cima, a Ana embaixo e a TV; `patch`: a Bia recebe só o que mudou; `guardada`: a mesa reaberta. */
function abrirMesa(inicio: MapData, patch: boolean, periodo: Periodo | null, guardada?: MesaGuardada) {
  let n = 0
  const s = createHostSession({ code: CODIGO, visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, tableKey: CHAVE_DA_TV, patchMinSnapshotLength: 0, getPeriodo: () => periodo, ...guardada })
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

const movel = (id: string, x: number, y: number, extra: Partial<Prop> = {}): Prop => ({ id, x, y, width: 40, height: 40, src: 'C:/arte/movel.png', linkedMapPath: null, mobilia: 'bau', ...extra })
/** Do mestre, no baú que ela viu: nada disto fica na lembrança. */
const SO_DO_MESTRE: Partial<Prop> = {
  conteudo: { itens: [], moedas: 7, armadilha: null, minigame: true },
  som: { fonte: 'pronto:sino', volume: 1, alcance: 8 },
  playerLabel: 'Baú de ferro',
  rotation: 90,
}
/** O baú a céu aberto, o que está embaixo da passarela, o que ninguém viu, o item do chão e o fogo; e a arca, perto da Ana. */
const comMoveis = (m: MapData, muda: (p: Prop) => Prop[] = (p) => [p]): MapData => ({
  ...m,
  props: [
    movel('bau-visto', 260, 340, SO_DO_MESTRE),
    movel('caixa-vista', 340, 300, { mobilia: 'caixa' }),
    movel('embaixo-dela', 240, 200),
    movel('nunca-visto-bau', 220, 860),
    movel('item-no-chao', 200, 360, { mobilia: undefined, item: { nome: 'Adaga' } }),
    movel('fogo-no-chao', 300, 360, { mobilia: 'fogo' }),
    movel('arca-da-ana', 640, 1000),
  ].flatMap(muda),
})
/** Três quadrados de chão erguido em volta do baú, do 5 ao 8 e do 7 ao 10. */
const MORRO: MapData['alturas'] = [gravarMancha(Array.from({ length: 36 }, (_, k) => celula(10 + (k % 6), 14 + Math.floor(k / 6))))].flatMap((celulas) =>
  celulas === null ? [] : [{ grade: 40, proximo: 2, formas: [{ id: '1', tipo: 'pincel' as const, sobe: 3, celulas }], cara: CARA_PADRAO }],
)
const lembrados = (tela: PlayerViewContent): readonly Prop[] => baixo(tela)?.map.moveisLembrados ?? []
const idsLembrados = (tela: PlayerViewContent): string[] => lembrados(tela).map((p) => p.id)
const idsNaTela = (tela: PlayerViewContent): string[] => (baixo(tela)?.map.props ?? []).map((p) => p.id)

const SITUACOES: Readonly<Record<string, () => void>> = {
  'móveis: ficam como ela os viu, de cima e no piso dela, com o que o mestre moveu e apagou, e só com a aparência': () => {
    const mudou = (p: Prop): Prop[] => (p.id === 'bau-visto' ? [{ ...p, x: 900, y: 860 }] : p.id === 'caixa-vista' ? [] : [p])
    const { mesa, perto, longe, aoLado, volta } = conferirOPasseio((m) => comMoveis(m, m.drawings[0]?.kind === 'text' && m.drawings[0].text === 'bilhete reescrito' ? mudou : undefined))
    expect(idsNaTela(perto)).toEqual(['bau-visto', 'caixa-vista', 'item-no-chao', 'fogo-no-chao'])
    expect(idsLembrados(perto)).toEqual([])
    for (const tela of [longe, aoLado]) {
      expect(idsNaTela(tela)).toEqual([])
      expect(lembrados(tela)).toEqual([
        { id: 'bau-visto', x: 260, y: 340, width: 40, height: 40, src: '', linkedMapPath: null, rotation: 90, mobilia: 'bau', playerLabel: 'Baú de ferro' },
        { id: 'caixa-vista', x: 340, y: 300, width: 40, height: 40, src: '', linkedMapPath: null, mobilia: 'caixa' },
      ])
    }
    expect([idsNaTela(volta), idsLembrados(volta)]).toEqual([['item-no-chao', 'fogo-no-chao'], []])
    for (const tela of [perto, longe, aoLado, volta]) expect(JSON.stringify(tela)).not.toMatch(/embaixo-dela|nunca-visto-bau|arca-da-ana|arte\/movel/)
    // A Ana vê o baú no lugar novo, que está à vista dela; da lembrança da Bia, nada.
    const daAna = mesa.tela('ana')
    expect(daAna?.map.props.filter((p) => p.id === 'bau-visto').map((p) => [p.x, p.y])).toEqual([[900, 860]])
    expect(daAna?.map.moveisLembrados ?? []).toEqual([])
    expect(JSON.stringify(daAna)).not.toMatch(/caixa-vista/)
    // Pelo buraco da laje: só o que se vê por ele.
    const comBuraco: Muda = (m) => {
      const base = comMoveis(m)
      return { ...base, floor: [...m.floor, chao('laje', 0, 240, 480, 560, { piso: 1 }), chao('furo', 120, 260, 300, 460, { piso: 1, op: 'subtract' })], props: [...base.props, movel('sob-a-laje', 420, 340)] }
    }
    const furada = jogar(comBuraco(cena(PERTO)))
    furada.passo(comBuraco(cena(PERTO)))
    const peloBuraco = furada.passo(comBuraco(cena(LONGE)))
    expect(idsLembrados(peloBuraco)).toEqual(['bau-visto'])
    expect(JSON.stringify(peloBuraco)).not.toMatch(/sob-a-laje|caixa-vista/)
    // Andando no próprio piso, a mesma conta.
    const noTerreo = (y: number): MapData => ((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === 'guarda' ? ficha('guarda', 400, y) : t)) }))(comMoveis(cena(PERTO)))
    const aPe = jogar(noTerreo(420))
    aPe.passo(noTerreo(420))
    const seAfastou = aPe.passo(noTerreo(1100))
    expect((seAfastou.map.moveisLembrados ?? []).map((p) => p.id)).toEqual(['bau-visto', 'caixa-vista', 'embaixo-dela'])
    expect(seAfastou.map.props.map((p) => p.id)).toEqual(['arca-da-ana'])
    // No alto do morro: de baixo ela não vê o baú, e nada fica; de cima, fica como os outros.
    const noMorro = (x: number, y: number): MapData => ({ ...noTerreo(y), alturas: MORRO, tokens: noTerreo(y).tokens.map((t) => (t.id === 'guarda' ? { ...t, x } : t)) })
    const deBaixo = jogar(noMorro(400, 420))
    expect(JSON.stringify(deBaixo.passo(noMorro(400, 420)))).not.toContain('bau-visto')
    expect((deBaixo.passo(noMorro(400, 1100)).map.moveisLembrados ?? []).map((p) => p.id)).not.toContain('bau-visto')
    deBaixo.passo(noMorro(220, 340))
    expect((deBaixo.passo(noMorro(400, 1100)).map.moveisLembrados ?? []).map((p) => p.id)).toContain('bau-visto')
    // A página recarregada abre com ela de volta ao começo: o que está ali é de agora, e a arca de antes de recarregar continua lembrada.
    const recarregada = aPe.nasDuas(({ s, bia, entrar }) => (s.disconnect('bia'), entrar('bia', 'Bia', bia.resumeToken).r))
    expect((recarregada.map.moveisLembrados ?? []).map((p) => p.id)).toEqual(['arca-da-ana'])
    expect(recarregada.map.props.map((p) => p.id)).toEqual(expect.arrayContaining(['bau-visto', 'caixa-vista', 'embaixo-dela']))
  },
  'móveis: a planta que cresce sem ela ver não mexe neles, e a mesa reaberta os devolve onde ela os viu': () => {
    const mudou = (p: Prop): Prop[] => (p.id === 'bau-visto' ? [{ ...p, x: 900, y: 860 }] : [p])
    const comPoco: Muda = (m) => ({ ...m, props: [...m.props, movel('poco-visto', 480, 360, { mobilia: 'poco' })] })
    const noTerreo = (y: number, muda?: (p: Prop) => Prop[]): MapData =>
      ((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === 'guarda' ? ficha('guarda', 400, y) : t)) }))(comPoco(comMoveis(cena(PERTO), muda)))
    const longe = noTerreo(1100, mudou)
    const lugares = (tela: PlayerViewContent | undefined): unknown[] => (tela?.map.moveisLembrados ?? []).map((p) => [p.id, p.x, p.y])
    const COMO_ELA_VIU = [['bau-visto', 260, 340], ['caixa-vista', 340, 300], ['embaixo-dela', 240, 200]]
    const crescer: Readonly<Record<string, (mesa: ReturnType<typeof abrirMesa>) => void>> = {
      'dar o que o grupo viu': ({ s, bia }) => void expect(s.giveGroupView(bia.playerId, longe)).toBe(1),
      'revelar a planta': ({ s, bia }) => s.revealPlan(bia.playerId, longe),
    }
    for (const [como, faz] of Object.entries(crescer)) {
      const mesa = jogar(noTerreo(420))
      mesa.passo(noTerreo(420))
      const antes = mesa.passo(longe)
      expect(lugares(antes), como).toEqual(COMO_ELA_VIU)
      const cresceu = mesa.nasDuas((m) => (faz(m), m.s.broadcast(longe)))
      expect(cresceu.explored?.bits, como).not.toBe(antes.explored?.bits)
      for (const tela of [cresceu, mesa.passo(noTerreo(1090, mudou))]) {
        expect(lugares(tela), como).toEqual(COMO_ELA_VIU)
        expect(tela.map.props.map((p) => p.id), como).toEqual(['arca-da-ana', 'poco-visto'])
        expect(JSON.stringify(tela), como).not.toContain('nunca-visto-bau')
      }
    }
    // O app fechou com o baú no lugar em que ela o viu; ao reabrir, o mestre já o tinha levado: só volta o que segue igual.
    const ontem = abrirMesa(noTerreo(420), false, null)
    ontem.guardar(ontem.s.broadcast(noTerreo(420)))
    ontem.guardar(ontem.s.broadcast(noTerreo(1100)))
    const lida = parseSavedExploration(peloFio({ version: 1, seats: ontem.s.savedExploration() }))
    const hoje = abrirMesa(longe, false, null, { restoreSeats: ontem.s.savedSeats(), restoreExploration: lida?.seats ?? [] })
    // Antes de qualquer tela, a mesa gravada de novo ainda os leva.
    hoje.guardar(hoje.bia.r)
    for (const y of [1100, 1090]) {
      hoje.guardar(hoje.s.broadcast(noTerreo(y, mudou)))
      expect(lugares(hoje.tela())).toEqual([['caixa-vista', 340, 300], ['embaixo-dela', 240, 200]])
      expect(hoje.tela()?.map.props.map((p) => p.id)).toEqual(['arca-da-ana', 'poco-visto'])
      expect(JSON.stringify(hoje.tela())).not.toMatch(/bau-visto|nunca-visto-bau/)
    }
  },
  'móveis: o que virou secreto, o de zona oculta, o de sala secreta e o de teto fechado dão a mesma tela da mesa sem eles': () => {
    const semOBau = (m: MapData): MapData => comMoveis(m, (p) => (p.id === 'bau-visto' ? [] : [p]))
    const comoSeNaoHouvesse = (depois: Muda): void => {
      const [com, sem] = [jogar(comMoveis(cena(PERTO))), jogar(semOBau(cena(PERTO)))]
      com.passo(comMoveis(cena(PERTO)))
      sem.passo(semOBau(cena(PERTO)))
      expect(idsLembrados(com.passo(comMoveis(cena(LONGE))))).toEqual(['bau-visto', 'caixa-vista'])
      sem.passo(semOBau(cena(LONGE)))
      expect(peloFio(com.passo(depois(comMoveis(cena(LONGE)))))).toEqual(peloFio(sem.passo(depois(semOBau(cena(LONGE))))))
    }
    const mudaOBau = (extra: Partial<Prop>): Muda => (m) => ({ ...m, props: m.props.map((p) => (p.id === 'bau-visto' ? { ...p, ...extra } : p)) })
    comoSeNaoHouvesse(mudaOBau({ secret: true }))
    comoSeNaoHouvesse(mudaOBau({ hidden: true }))
    const quadrado = [{ x: 220, y: 330 }, { x: 300, y: 330 }, { x: 300, y: 400 }, { x: 220, y: 400 }]
    comoSeNaoHouvesse((m) => ({ ...m, concealZones: [{ id: 'zona', name: 'Zona', revealed: false, points: quadrado }] }))
    comoSeNaoHouvesse((m) => comSala(m, {}, true, [220, 330, 300, 400]))
    // Sob o telhado: fechado não vai; aberto e olhado, fica; fechou de novo, sai; abriu, volta.
    const casa = (m: MapData, roof: boolean): MapData => ({ ...comSala(m, { roof }), props: [movel('cama-do-quarto', 460, 340, { mobilia: 'catre' })] })
    const mesa = jogar(casa(cena(PERTO), true))
    expect(JSON.stringify(mesa.passo(casa(cena(PERTO), true)))).not.toContain('cama-do-quarto')
    expect(idsNaTela(mesa.passo(casa(cena(PERTO), false)))).toEqual(['cama-do-quarto'])
    expect(idsLembrados(mesa.passo(casa(cena(LONGE), false)))).toEqual(['cama-do-quarto'])
    expect(JSON.stringify(mesa.passo(casa(cena(LONGE), true)))).not.toContain('cama-do-quarto')
    expect(idsLembrados(mesa.passo(casa(cena(LONGE), false)))).toEqual(['cama-do-quarto'])
  },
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
    const comTelhado = mesa.passo(casa(cena(LONGE, true), true))
    // O telhado aberto longe dela: a casa segue como ela a viu, até ela voltar.
    const semTelhado = mesa.passo(casa(cena(LONGE, true), false))
    expect(baixo(semTelhado)).toEqual(baixo(comTelhado))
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

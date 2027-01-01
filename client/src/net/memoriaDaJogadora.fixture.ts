/**
 * AS SITUAÇÕES DA MEMÓRIA DA JOGADORA, uma mesa nova para cada: duas jogadoras e a tela da mesa, e a cada passo a foto do que cada
 * uma conhece (o que está no mapa dela e tudo o que a névoa desenha). `memoriaDaJogadora.antes.json` guarda as mesmas fotos tiradas
 * com a memória de antes (um bitset do mapa inteiro), em 01/01/2027: quem compara é `hostSession.memoriaDaJogadora.test.ts`.
 */
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { decodeExploration, forEachExploredNotch, forEachExploredRun } from '../lib/exploration'
import { createEmptyMap, setMapSize } from '../lib/mapFactory'
import { parseSavedExploration } from '../lib/savedTable'
import { celula, gravarMancha } from '../regras/relevo/celulas'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import type { FloorPiece, MapData, Region, RoomMeta, Token, Wall } from '../types/map'
import { createHostSession, tableSceneKey, type HostResult, type HostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'
import { applyViewPatch, type PlayerViewContent } from './viewPatch'

const CODIGO = 'BLOCO1'
const CHAVE_DA_TV = 'chave-da-tv-0123456789abcdef'
const GRADE = 50
const MINUTO = 60_000
type Ponto = readonly [x: number, y: number]
type Quem = 'ana' | 'bia' | 'tv'

/** Os lugares do mapa, em px: o pátio fica a oeste da divisa, a rua a leste. */
const PATIO: Ponto = [700, 750]
const PORTA: Ponto = [960, 750]
const RUA: Ponto = [1150, 750]
const COFRE: Ponto = [700, 300]
const PERTO_DA_ZONA: Ponto = [400, 780]
const CASA: Ponto = [1450, 450]
const EM_CIMA: Ponto = [1450, 1050]
const LONGE: Ponto = [1850, 1350]

const ficha = (id: string, [x, y]: Ponto, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })
const parede = (id: string, [x1, y1]: Ponto, [x2, y2]: Ponto, door: Wall['door'] = null): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door })
const chao = (id: string, [x0, y0]: Ponto, [x1, y1]: Ponto, extra: Partial<FloorPiece> = {}): FloorPiece => ({
  id, shape: { kind: 'rect', cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }, op: 'add', modifiers: {}, ...extra,
})

function sala(m: MapData, id: string, [x0, y0]: Ponto, [x1, y1]: Ponto, room: Partial<RoomMeta>, extra: Partial<Region> = {}): MapData {
  const { region, walls } = buildRoomFromDraft(id, [1, 2, 3, 4].map((n) => `${id}-${n}`), { x: x0, y: y0 }, { x: x1, y: y1 }, undefined, undefined, id)
  return { ...m, regions: [...m.regions, { ...region, ...extra, room: { shape: 'rect', name: id, ...room } }], walls: [...m.walls, ...walls] }
}

const anel = ([x0, y0]: Ponto, [x1, y1]: Ponto): { x: number; y: number }[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]

const MORRO: MapData['alturas'] = [gravarMancha(Array.from({ length: 48 }, (_, k) => celula(8 + (k % 8), 42 + Math.floor(k / 8))))].flatMap((celulas) =>
  celulas === null ? [] : [{ grade: 25, proximo: 2, formas: [{ id: '1', tipo: 'pincel' as const, sobe: 3, celulas }], cara: CARA_PADRAO }],
)

interface Cena {
  readonly aberta?: boolean
  readonly secreta?: boolean
  readonly revelada?: boolean
  readonly teto?: boolean
  readonly livre?: boolean
  readonly pintada?: readonly string[]
}

/** 40 x 30 quadrados: a divisa com porta, o cofre secreto, a zona oculta, a casa de teto, o piso de cima e o morro. */
function patio(ana: Ponto | Token, bia: Ponto = LONGE, { aberta = false, secreta = true, revelada = false, teto = true, livre = false, pintada = [] }: Cena = {}): MapData {
  const base: MapData = {
    ...createEmptyMap('patio', 'Pátio', 40, 30, GRADE),
    externa: true,
    ...(livre ? { offFloor: 'free' as const } : {}),
    floor: [chao('chao', [0, 0], [1900, 1500]), chao('passarela', [1200, 950], [1750, 1150], { piso: 1 })],
    walls: [
      parede('divisa-norte', [1000, 0], [1000, 700]),
      parede('porta', [1000, 700], [1000, 800], { open: aberta, locked: false, kind: 'normal' }),
      parede('divisa-sul', [1000, 800], [1000, 1500]),
      parede('torta', [1150, 100], [1275, 260]),
    ],
    concealZones: [{ id: 'zona', name: 'Zona', revealed: revelada, points: anel([300, 900], [500, 1100]), ...(pintada.length === 0 ? {} : { unveiled: [...pintada] }) }],
    alturas: MORRO,
    tokens: [Array.isArray(ana) ? ficha('ana', ana as Ponto) : (ana as Token), ficha('bia', bia)], // as: uma lista aqui é sempre o ponto; o resto é a ficha
  }
  return sala(sala(base, 'cofre', [600, 200], [800, 400], {}, secreta ? { secret: true } : {}), 'casa', [1300, 300], [1600, 600], teto ? { roof: true } : {})
}

const emCima = (p: Ponto): Token => ficha('ana', p, { piso: 1 })

/** Resumo curto de um texto: diz se mudou, sem guardar o texto (FNV-1a). */
function digital(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193) >>> 0
  return h.toString(16)
}

/** Tudo o que a névoa desenha desta memória: os trechos de casas, os contornos e os dentes da borda. */
function fotoDoExplorado(fio: unknown): string {
  const exp = decodeExploration(fio)
  if (exp === null) throw new Error('explorado que não se lê')
  const trechos: number[] = []
  const dentes: number[] = []
  let casas = 0
  forEachExploredRun(exp, (linha, de, ate) => {
    casas += ate - de
    trechos.push(linha * exp.cell, de * exp.cell, ate * exp.cell)
  })
  forEachExploredNotch(exp, (...p) => dentes.push(...p))
  const aneis = exp.rings.map((r) => r.points.map((p) => [p.x, p.y]))
  return `casas ${casas} aneis ${aneis.length} dentes ${dentes.length / 6} #${digital(JSON.stringify([trechos, aneis, dentes]))}`
}

function fotoDaTela(tela: PlayerViewContent, andares: readonly { rotulo: string; explored: unknown }[]): string {
  const { map, alto } = tela
  const ids = (lista: readonly { id: string }[]): string => lista.map((i) => i.id).join(',')
  const oMapa = [ids(map.walls), ids(map.regions), ids(map.tokens), ids(map.floor), JSON.stringify(tela.concealed), JSON.stringify(tela.vision)]
  const partes = [`paredes ${map.walls.length} salas ${map.regions.length} fichas ${map.tokens.length} mapa #${digital(oMapa.join('|'))}`, fotoDoExplorado(tela.explored)]
  if (alto?.abaixo?.explored !== undefined) partes.push(`embaixo: ${fotoDoExplorado(alto.abaixo.explored)}`)
  for (const a of andares) partes.push(`andar ${a.rotulo}: ${fotoDoExplorado(a.explored)}`)
  return partes.join(' | ')
}

interface Guardado {
  readonly restoreSeats: ReturnType<HostSession['savedSeats']>
  readonly restoreExploration: ReturnType<HostSession['savedExploration']>
}

export interface Mesa {
  readonly s: HostSession
  readonly ids: Readonly<Record<'ana' | 'bia', string>>
  /** A mesa passa a ter este mapa; guarda a foto de cada tela. */
  readonly passo: (mundo: MapData | HostWorld) => void
  readonly leva: (r: Pick<HostResult, 'outbound'>) => void
  readonly cai: (quem: 'ana' | 'bia') => void
  readonly volta: (quem: 'ana' | 'bia', mundo: MapData | HostWorld) => void
  readonly passaOTempo: (ms: number) => void
  readonly tela: (quem: Quem) => PlayerViewContent | undefined
  readonly fotos: string[]
  readonly fio: HostMessage[]
}

/** `avisos`: o que a página de cada uma diz que sabe ler (`view.patches`). */
export function abrirMesa(inicio: MapData | HostWorld, avisos: Readonly<Record<string, unknown>> = { grupo: true, blocos: true }, guardado?: Guardado, raio = 450): Mesa {
  let n = 0
  let agora = 1_000 * MINUTO
  const s = createHostSession({
    code: CODIGO, visionRadius: raio, now: () => agora, randomId: () => `id-${(n += 1)}`, tableKey: CHAVE_DA_TV, patchMinSnapshotLength: 0, getNevoaDoGrupo: () => ({ quemFaltouRecebe: true }), ...guardado,
  })
  const telas = new Map<string, PlayerViewContent>()
  const andares = new Map<string, readonly { rotulo: string; explored: unknown }[]>()
  const voltas = new Map<string, string>()
  const ids: Record<'ana' | 'bia', string> = { ana: '', bia: '' }
  const fotos: string[] = []
  const fio: HostMessage[] = []
  const leva = (r: Pick<HostResult, 'outbound'>): void => {
    for (const { clientId, msg: cru } of r.outbound) {
      // Como na rede: o que chega é outro objeto.
      const msg = JSON.parse(JSON.stringify(cru)) as HostMessage // as: é a cópia da mensagem que acabou de sair
      if (clientId === 'ana') fio.push(msg)
      if (msg.type === 'snapshot') {
        telas.set(clientId, { map: msg.map, vision: msg.vision, explored: msg.explored, ownTokens: msg.ownTokens, concealed: msg.concealed, porAtravessar: msg.porAtravessar ?? [], olhares: msg.olhares ?? [], ...(msg.alto === undefined ? {} : { alto: msg.alto }) })
        andares.set(clientId, msg.andares?.outros ?? [])
      }
      const antes = telas.get(clientId)
      if (msg.type !== 'patch' || antes === undefined) continue
      const depois = applyViewPatch(antes, msg)
      if (depois === null) throw new Error('o remendo não encaixou')
      telas.set(clientId, depois)
    }
  }
  const entra = (quem: 'ana' | 'bia', mundo: MapData | HostWorld): void => {
    const resume = voltas.get(quem)
    const r = s.handleMessage(quem, { type: 'join', code: CODIGO, name: quem, ...(resume === undefined ? {} : { resume }) }, mundo)
    const welcome = r.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    voltas.set(quem, welcome.resumeToken)
    ids[quem] = welcome.playerId
    leva(r)
    leva(s.handleMessage(quem, { type: 'view.patches', ...avisos }, mundo))
    if (resume === undefined && guardado === undefined) s.assignToken(welcome.playerId, quem)
  }
  entra('ana', inicio)
  entra('bia', inicio)
  leva(s.handleMessage('tv', { type: 'join', code: CODIGO, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, inicio))
  const aberta = 'open' in inicio ? inicio.open : { sceneId: null, name: inicio.name, map: inicio }
  s.setTableScene(tableSceneKey(aberta))
  const fotografa = (): void => {
    for (const quem of ['ana', 'bia', 'tv'] as const) {
      const tela = telas.get(quem)
      if (tela !== undefined) fotos.push(`${quem}: ${fotoDaTela(tela, andares.get(quem) ?? [])}`)
    }
  }
  return {
    s, ids, leva, fotos, fio,
    passo: (mundo) => {
      leva(s.broadcast(mundo))
      fotografa()
    },
    cai: (quem) => {
      s.disconnect(quem)
      telas.delete(quem)
    },
    volta: entra,
    passaOTempo: (ms) => {
      agora += ms
    },
    tela: (quem) => telas.get(quem),
  }
}

const cena = (sceneId: string, map: MapData): HostWorld['open'] => ({ sceneId, name: map.name, map })
const porao = (ana: Ponto | null): MapData => ({
  ...createEmptyMap('porao', 'Porão', 24, 20, GRADE),
  andar: { predio: 'Mansão', rotulo: 'B1' },
  walls: [parede('adega', [600, 0], [600, 620])],
  tokens: ana === null ? [] : [ficha('ana', ana)],
})
const terreo = (ana: Ponto | null, bia: Ponto = LONGE): MapData => {
  const m = patio([0, 0], bia)
  return { ...m, andar: { predio: 'Mansão', rotulo: '1F' }, tokens: [...(ana === null ? [] : [ficha('ana', ana)]), ficha('bia', bia)] }
}
const noPorao = (ana: Ponto): HostWorld => ({ open: cena('s-porao', porao(ana)), background: [cena('s-patio', terreo(null))] })
const noTerreo = (ana: Ponto): HostWorld => ({ open: cena('s-patio', terreo(ana)), background: [cena('s-porao', porao(null))] })

/** As fotos de uma situação, passo a passo. */
const jogar = (inicio: MapData | HostWorld, faz: (m: Mesa) => void): string[] => {
  const m = abrirMesa(inicio)
  faz(m)
  return m.fotos
}
const passando = (...mapas: readonly (MapData | HostWorld)[]): string[] => jogar(mapas[0], (m) => mapas.forEach(m.passo))

export const SITUACOES: Readonly<Record<string, () => string[]>> = {
  'andar e ver, e voltar ao lugar': () => passando(patio(PATIO), patio([700, 1100]), patio([300, 600]), patio(PATIO), patio(PATIO)),
  'sala secreta fechada, aberta e fechada de novo': () =>
    passando(patio([700, 480]), patio([700, 480], LONGE, { secreta: false }), patio(COFRE, LONGE, { secreta: false }), patio(PATIO, LONGE, { secreta: false }), patio(PATIO), patio([500, 300])),
  'zona oculta posta, tirada, pintada e reposta': () =>
    passando(patio(PERTO_DA_ZONA), patio(PERTO_DA_ZONA, LONGE, { revelada: true }), patio([400, 1250], LONGE, { revelada: true }), patio([400, 1250]), patio(PERTO_DA_ZONA, LONGE, { pintada: ['32,92', '33,92', '34,92', '33,93'] }), patio(PATIO)),
  'porta fechada, aberta e fechada': () => passando(patio(PORTA), patio(PORTA, LONGE, { aberta: true }), patio(RUA, LONGE, { aberta: true }), patio(RUA), patio([1150, 300])),
  'cidade e telhado: a casa abre, ela entra e a casa fecha': () => passando(patio([1150, 450]), patio(CASA, LONGE, { teto: false }), patio(RUA, LONGE, { teto: false }), patio(RUA), patio([1450, 700])),
  'piso de cima, com o de baixo lembrado': () => passando(patio(emCima(EM_CIMA)), patio(emCima([1250, 1050])), patio(emCima([1700, 1050])), patio(EM_CIMA), patio(emCima(EM_CIMA))),
  'morro: a beira vista de baixo e do alto': () => passando(patio([350, 1200]), patio([300, 1120]), patio([600, 1300])),
  'fora do chão livre e bloqueado': () => passando(patio([1850, 700], LONGE, { livre: true }), patio([1950, 700], LONGE, { livre: true }), patio([1700, 700])),
  'troca de cena e de andar, e volta': () => passando(noTerreo(PATIO), noPorao([300, 300]), noPorao([300, 800]), noTerreo([1150, 1000]), noPorao([900, 300])),
  'mapa aumentado, diminuído e com a grade mudada': () => {
    const m = patio(PATIO)
    return passando(m, patio([400, 400]), setMapSize(m, 50, 36), setMapSize(patio([1150, 1300]), 50, 36), setMapSize(m, 24, 18), m, { ...m, grid: 40 }, { ...m, grid: 25 })
  },
  'o mestre desfaz: o mapa volta ao que era': () => passando(patio(PATIO), patio([700, 1100], LONGE, { secreta: false }), patio(PATIO), patio([700, 1100], LONGE, { secreta: false })),
  'reiniciar a névoa de uma e de todas': () =>
    jogar(patio(PATIO), (m) => {
      const aqui = patio([700, 1100])
      m.passo(patio(PATIO))
      m.passo(aqui)
      m.s.reiniciarNevoa({ playerId: m.ids.ana }, 'cena', aqui)
      m.passo(aqui)
      m.s.reiniciarNevoa('todos', 'tudo', patio(RUA))
      m.passo(patio(RUA))
    }),
  'revelar a planta e esconder de novo': () =>
    jogar(patio(PATIO), (m) => {
      m.passo(patio(PATIO))
      m.s.revealPlan(m.ids.ana, patio(PATIO))
      m.passo(patio(PATIO))
      m.passo(patio(RUA))
      m.s.hidePlan(m.ids.ana, patio(RUA))
      m.passo(patio(RUA))
    }),
  'passar o mapa, a visão do grupo e as salas': () =>
    jogar(patio(PATIO), (m) => {
      m.passo(patio(PATIO))
      m.passo(patio([300, 500]))
      m.leva(m.s.shareMap(m.ids.ana, m.ids.bia, patio(PATIO)))
      m.passo(patio(PATIO))
      m.s.giveGroupView(m.ids.ana, patio(PATIO))
      m.leva(m.s.giveRoomsMap(m.ids.ana, null, ['casa', 'cofre'], patio(PATIO)))
      m.passo(patio([700, 1100]))
    }),
  'quem faltou recebe a névoa do grupo': () =>
    jogar(patio(PATIO), (m) => {
      m.passo(patio(PATIO))
      m.s.savedGroupFog()
      m.passaOTempo(MINUTO)
      m.cai('ana')
      m.passaOTempo(MINUTO)
      m.passo(patio(PATIO, RUA))
      m.s.savedGroupFog()
      m.passo(patio(PATIO, [1750, 800]))
      m.s.savedGroupFog()
      m.passaOTempo(30 * MINUTO)
      m.volta('ana', patio(PATIO, [1750, 800]))
      m.passo(patio(PATIO, [1750, 800]))
    }),
  'reconectar no meio': () =>
    jogar(patio(PATIO), (m) => {
      m.passo(patio(PATIO))
      m.passo(patio([300, 500]))
      m.cai('ana')
      m.passo(patio([300, 600]))
      m.volta('ana', patio([300, 600]))
      m.passo(patio([300, 600]))
      m.passo(patio([400, 600]))
    }),
  'salvar, fechar e abrir a mesa': () => {
    const ontem = abrirMesa(patio(PATIO))
    ontem.passo(patio(PATIO))
    ontem.passo(patio(RUA, [300, 500]))
    const disco = parseSavedExploration(JSON.parse(JSON.stringify({ version: 1, seats: ontem.s.savedExploration() })))
    const hoje = abrirMesa(patio(RUA, [300, 500]), undefined, { restoreSeats: ontem.s.savedSeats(), restoreExploration: disco?.seats ?? [] })
    hoje.passo(patio(RUA, [300, 500]))
    hoje.passo(patio([1150, 1300], [300, 500]))
    return [...ontem.fotos, ...hoje.fotos]
  },
}

/** Os passos da Ana na mesa gravada por uma versão antiga: no chão, e depois em cima da passarela. `lado` em quadrados. */
export const PASSOS_DE_ONTEM: readonly (readonly [dx: number, dy: number, piso?: number])[] = [[0, 0], [14, 3], [20, 20], [-6, -5, 1], [-12, -5, 1]]

/** O mapa da mesa antiga: um quadrado de `lado` casas, com uma passarela e uma parede perto do meio, onde ela anda. */
export function mapaDeOntem(lado: number, [dx, dy, piso]: (typeof PASSOS_DE_ONTEM)[number]): MapData {
  const meio = (lado / 2) * GRADE
  const em = (x: number, y: number): Ponto => [meio + x * GRADE, meio + y * GRADE]
  return {
    ...createEmptyMap(`ontem-${lado}`, 'Ontem', lado, lado, GRADE),
    externa: true,
    floor: [chao('chao', [0, 0], [lado * GRADE, lado * GRADE]), chao('passarela', em(-16, -7), em(-2, -3), { piso: 1 })],
    walls: [parede('muro', em(6, -8), em(6, 9))],
    tokens: [ficha('ana', em(dx, dy), piso === undefined ? {} : { piso }), ficha('bia', em(0, 4))],
  }
}

/** Mapa de 1.000 x 1.000 com um corredor de um quadrado e meio de largura: a memória antiga, de casas de um quadrado inteiro, o esquecia. */
export function corredorNoMapaGrande(ana: Ponto): MapData {
  const vazio = createEmptyMap('grande', 'Grande', 1000, 1000, GRADE)
  return { ...vazio, tokens: [ficha('ana', ana), ficha('bia', [40_000, 40_000])], walls: [parede('norte', [20_000, 20_010], [22_000, 20_010]), parede('sul', [20_000, 20_085], [22_000, 20_085])] }
}

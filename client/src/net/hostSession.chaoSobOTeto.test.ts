/**
 * O CHÃO E O TETO FECHADO NA SESSÃO (30/12/2026): a peça de chão que passa para fora da casa continua na tela de quem está fora, e o
 * que está debaixo do teto fica com a casa. Todas as situações juntas, cada uma com o que se vê de cada lado; e, à parte, a prova de
 * que duas casas iguais por fora dão as mesmas mensagens, seja qual for o chão de dentro.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { pieceDistance } from '../lib/floorSdf'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import type { FloorPiece, FloorShape, MapData, Region, RegionPoint, Token, Wall } from '../types/map'
import { createHostSession, type HostResult } from './hostSession'
import { hostPlayerChanges } from './playerChanges'

const G = 40
const CODIGO = 'TETO30'
const CHAVE_DA_TV = 'chave-da-tv-0123456789abcdef'
/** Dezenas de mesas por teste: com a máquina cheia, os 5 s de fábrica não bastam. */
const SEM_PRESSA_MS = 90_000

type Ponto = readonly [x: number, y: number]
const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: x * G, y: y * G }))
const peca = (id: string, shape: FloorShape, extra: Partial<FloorPiece> = {}): FloorPiece => ({ id, op: 'add', modifiers: {}, shape, ...extra })
const ret = (x0: number, y0: number, x1: number, y1: number): FloorShape => ({ kind: 'rect', cx: ((x0 + x1) / 2) * G, cy: ((y0 + y1) / 2) * G, w: (x1 - x0) * G, h: (y1 - y0) * G })
const poly = (...pontos: Ponto[]): FloorShape => ({ kind: 'poly', points: pontos.map(([x, y]) => ({ x: x * G, y: y * G })) })
const caminho = (largura: number, ...pontos: Ponto[]): FloorShape => ({ kind: 'corridor', points: pontos.map(([x, y]) => ({ x: x * G, y: y * G, width: largura * G })) })
const parede = (id: string, a: Ponto, b: Ponto, extra: Partial<Wall> = {}): Wall => ({ id, x1: a[0] * G, y1: a[1] * G, x2: b[0] * G, y2: b[1] * G, blocksMove: true, blocksLight: true, door: null, regionId: 'casa', ...extra })
const ficha = (id: string, [x, y]: Ponto, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, playerCharacter: true, ...extra })
const sala = (id: string, points: RegionPoint[], extra: Partial<Region> = {}): Region => ({ id, points, tag: '', fillColor: '#777777', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id }, ...extra })

/** A casa vai de (16, 16) a (24, 24), com a porta aberta no meio da parede do sul. */
const PAREDES: Wall[] = [
  parede('n', [16, 16], [24, 16]),
  parede('l', [24, 16], [24, 24]),
  parede('o', [16, 24], [16, 16]),
  parede('s1', [24, 24], [20.5, 24]),
  parede('s2', [19.5, 24], [16, 24]),
  parede('porta', [20.5, 24], [19.5, 24], { door: { open: true, locked: false, kind: 'normal' } }),
]
const CASA = sala('casa', caixa(16, 16, 24, 24), { room: { shape: 'rect', name: 'Casa', roof: true } })
/** Onde a Ana anda do lado de fora, sem encostar na peça da situação a não ser pelo norte. */
const PATIO = peca('patio', ret(8, 27, 34, 36))

const PLATAFORMA: Partial<FloorPiece> = { flutua: { cara: 'ferro', altura: 60 }, material: 'ferro-rebitado-latao', fillColor: '#445566' }
/** Cada peça e quanto dela está debaixo do teto: a forma, um ponto dela do lado de fora, e outra forma igual por fora e diferente lá dentro. */
const PECAS = {
  'chão liso, a casa no meio': { forma: ret(14, 14, 26, 27.5), fora: [20, 26] },
  'pintura, metade': { forma: ret(12, 20, 28, 28), fora: [14, 26], extra: { soPintura: true, material: 'grama' }, outra: poly([12, 20], [16.5, 20], [18, 18], [22, 18], [23, 20], [28, 20], [28, 28], [12, 28]) },
  'plataforma, a casa no meio': { forma: ret(14, 14, 26, 27.5), fora: [15, 26], extra: PLATAFORMA },
  'plataforma, quase toda': { forma: ret(17, 17, 23, 27), fora: [20, 26], extra: PLATAFORMA, outra: poly([19, 20], [19, 22], [17, 22], [17, 27], [23, 27], [23, 18], [21, 20]) },
  'plataforma, metade': { forma: ret(12, 20, 28, 28), fora: [14, 26], extra: PLATAFORMA, outra: poly([12, 20], [16.5, 20], [16.5, 22], [23, 18], [23, 20], [28, 20], [28, 28], [12, 28]) },
  'plataforma, um canto': { forma: ret(22, 22, 32, 28), fora: [28, 25], extra: PLATAFORMA, outra: poly([22, 28], [22, 23], [19, 18], [23, 18], [23, 22], [32, 22], [32, 28]) },
  'plataforma redonda, um pedaço': { forma: { kind: 'ellipse', cx: 14 * G, cy: 22 * G, rx: 6 * G, ry: 6 * G }, fora: [11, 25], extra: PLATAFORMA },
  'ponte que acaba lá dentro': { forma: caminho(2, [20, 18], [20, 28]), fora: [20, 26], extra: { flutua: { cara: 'ponte' } }, outra: caminho(2, [18, 20], [20, 22], [20, 28]) },
  'passarela que atravessa': { forma: caminho(1.5, [16.8, 26], [18, 22], [30, 22]), fora: [27, 22], extra: { flutua: { cara: 'passarela' } } },
} satisfies Record<string, { forma: FloorShape; fora: Ponto; extra?: Partial<FloorPiece>; outra?: FloorShape }>
type NomeDaPeca = keyof typeof PECAS
const NOMES = Object.keys(PECAS).filter((nome): nome is NomeDaPeca => nome in PECAS)

/** O chão do cômodo, a escada de um buraco e a tinta de dentro: nada disto é do lado de fora. */
const RECHEIO = {
  floor: [
    peca('segredo-piso', ret(16, 16, 24, 24), { fillColor: '#ff00ff', material: 'grama' }),
    peca('segredo-furo', ret(18, 18, 19.5, 19.5), { op: 'subtract' }),
  ],
  texturas: [{ id: 'segredo-tinta', tipo: 'pincel', textura: 'lava', forca: 1, raio: G / 2, pontos: [18, 19, 20].map((x) => ({ x: x * G, y: 21 * G })) }],
} satisfies Partial<MapData>

interface Cena {
  chao: FloorPiece[]
  ana?: Ponto
  bia?: Ponto
  teto?: boolean
  noite?: boolean
  piso?: 1
  aoAr?: true
  recheio?: boolean
  tv?: boolean
  mais?: (map: MapData) => MapData
}

function abrirMesa({ chao, ana = [20, 30], bia, teto = true, noite = false, piso, aoAr, recheio = false, tv = false, mais = (m) => m }: Cena) {
  let [n, agora] = [0, 1_000_000]
  const recados: { para: string; msg: HostResult['outbound'][number]['msg'] }[] = []
  const noPiso = <T extends object>(coisa: T): T => (piso === undefined ? coisa : { ...coisa, piso })
  const nave: Token[] = aoAr === undefined ? [] : [ficha('nave', ana, {
    playerCharacter: undefined, movimento: { jeito: 'voar', altura: 3 }, veiculo: { lugares: 2, passageiros: ['ana'], motorista: 'ana' },
    corpo: { objeto: { id: 'nave', src: '', x: ana[0] * G, y: ana[1] * G, width: 3 * G, height: 2 * G, rotation: 0, linkedMapPath: null, mobilia: 'dirigivelPequeno' } },
  })]
  useMapStore.getState().loadMap(mais({
    ...createEmptyMap('m', 'Base', 48, 40, G),
    offFloor: 'free',
    dark: noite,
    ladoDeFora: { paisagem: 'nuvens', altura: 'media' },
    floor: [PATIO, ...chao, ...(recheio ? RECHEIO.floor : [])].map(noPiso),
    ...(recheio ? { texturas: RECHEIO.texturas.map(noPiso) } : {}),
    walls: PAREDES.map(noPiso),
    regions: [noPiso({ ...CASA, room: { shape: 'rect', name: 'Casa', ...(teto ? { roof: true } : {}) } })],
    tokens: [ficha('ana', ana), ...(bia === undefined ? [] : [ficha('bia', bia)]), ...nave].map(noPiso),
    lights: noite ? [ficha('ana', ana), ...(bia === undefined ? [] : [ficha('bia', bia)])].map(({ id, x, y }) => noPiso({ id: `luz-${id}`, x, y, radius: 9 * G, color: '#ffffff', intensity: 1, attachedTokenId: id })) : [],
  }))
  const mapa = (): MapData => useMapStore.getState().map
  const s = createHostSession({ code: CODIGO, visionRadius: 14 * G, tableKey: CHAVE_DA_TV, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const guarda = ({ outbound }: Pick<HostResult, 'outbound'>): void => {
    for (const { clientId, msg } of outbound) recados.push({ para: clientId, msg })
  }
  for (const id of bia === undefined ? ['ana'] : ['ana', 'bia']) {
    const r = s.handleMessage(id, { type: 'join', code: CODIGO, name: id }, mapa())
    const welcome = r.outbound.find((o) => o.msg.type === 'welcome')?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    guarda(r)
    s.assignToken(welcome.playerId, id)
  }
  if (tv) {
    guarda(s.handleMessage('tv', { type: 'join', code: CODIGO, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, mapa()))
    s.setTableScene('m')
  }
  guarda(s.broadcast(mapa()))
  /** Anda em linha reta até a casa. */
  const anda = ([x, y]: Ponto): void => {
    agora += 1000
    const feito = s.handleMessage('ana', JSON.stringify({ type: 'token.move', reqId: 'm', tokenId: 'ana', x: x * G, y: y * G }), mapa())
    guarda(feito)
    if (feito.applyMove !== undefined) hostPlayerChanges.applyMove(feito.applyMove.tokenId, feito.applyMove.x, feito.applyMove.y, feito.applyMove.sceneId, feito.applyMove.rumo)
    guarda(s.broadcast(mapa()))
  }
  const chaoDe = (quem: string): FloorPiece[] => recados.filter((r) => r.para === quem).map((r) => r.msg).filter((m) => m.type === 'snapshot').at(-1)?.map.floor ?? []
  /** Há chão neste ponto na tela dela? */
  const temChao = (quem: string, [x, y]: Ponto): boolean =>
    chaoDe(quem).reduce((tem, f) => (pieceDistance(f, x * G, y * G) > 0 ? tem : f.op === 'add'), false)
  const ditas = (quem: string): string => JSON.stringify(recados.filter((r) => r.para === quem).map((r) => r.msg))
  return { anda, chaoDe, temChao, ditas }
}

const daPeca = (nome: NomeDaPeca, forma: FloorShape = PECAS[nome].forma): FloorPiece => {
  const linha: { extra?: Partial<FloorPiece> } = PECAS[nome]
  return peca('base', forma, linha.extra)
}

describe('o chão e o teto fechado', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it('em todas as situações, quem está fora vê o chão de fora, e quem está dentro, o de dentro', { timeout: SEM_PRESSA_MS }, () => {
    const erros: string[] = []
    const confere = (onde: string, foi: boolean, esperado: boolean): void => {
      if (foi !== esperado) erros.push(`${onde}: ${foi ? 'com' : 'sem'} chão`)
    }
    const CANTO: Ponto = [17.5, 17.5]
    for (const nome of NOMES) {
      const { forma, fora } = PECAS[nome]
      const noMeio = nome.endsWith('no meio')
      const contem = (p: Ponto): boolean => pieceDistance(peca('x', forma), p[0] * G, p[1] * G) <= 0
      const dentro = ([[20, 20], [18, 22], [22.5, 22.5]] as const).find(contem) ?? CANTO
      for (const noite of [false, true]) {
        const quando = `${nome}, ${noite ? 'noite' : 'dia'}`
        // Ela de fora, e a Bia dentro da casa.
        const mesa = abrirMesa({ chao: [daPeca(nome)], bia: [20, 20], noite, tv: true })
        // Longe da porta, para o vão não mostrar nada.
        mesa.anda([14, 28.5])
        mesa.anda([28, 28.5])
        confere(`${quando}, de fora, lado de fora`, mesa.temChao('ana', fora), true)
        if (!noMeio) confere(`${quando}, de fora, debaixo do teto`, mesa.temChao('ana', dentro), false)
        confere(`${quando}, a outra, de dentro`, mesa.temChao('bia', dentro), contem(dentro))
        confere(`${quando}, na TV`, mesa.temChao('tv', fora), true)
        confere(`${quando}, na TV, de dentro`, mesa.temChao('tv', dentro), contem(dentro))
        // A lembrança: longe dali, o chão que ela viu continua.
        mesa.anda([33, 35])
        confere(`${quando}, lembrado`, mesa.temChao('ana', fora), true)
      }
      const outras: Record<string, Cena> = {
        'teto aberto': { chao: [daPeca(nome)], teto: false },
        'no andar de cima': { chao: [daPeca(nome)], piso: 1 },
        'voando por cima': { chao: [daPeca(nome)], ana: [20, 29], aoAr: true },
        'com um muro escondido': { chao: [daPeca(nome)], mais: (m) => ({ ...m, walls: [...m.walls, parede('segredo-muro', [12, 27], [28, 27], { regionId: undefined, hidden: true, blocksLight: false })] }) },
        'com uma sala secreta na ponta': { chao: [daPeca(nome)], mais: (m) => ({ ...m, regions: [...m.regions, sala('segredo-sala', caixa(28.5, 20.5, 31.5, 23.5), { secret: true })], walls: [...m.walls, parede('segredo-parede', [28.5, 20.5], [28.5, 23.5], { regionId: 'segredo-sala' })] }) },
        'com a zona oculta ao lado': { chao: [daPeca(nome)], mais: (m) => ({ ...m, concealZones: [{ id: 'z', name: 'segredo', revealed: false, points: caixa(2, 2, 8, 8) }] }) },
      }
      for (const [qual, cena] of Object.entries(outras)) {
        const mesa = abrirMesa(cena)
        confere(`${nome}, ${qual}, lado de fora`, mesa.temChao('ana', fora), true)
        if (mesa.ditas('ana').includes('segredo')) erros.push(`${nome}, ${qual}: o escondido saiu`)
      }
      const deDentro = abrirMesa({ chao: [daPeca(nome)], ana: [20, 20] })
      confere(`${nome}, ela dentro`, deDentro.temChao('ana', dentro), contem(dentro))
      const naPorta = abrirMesa({ chao: [daPeca(nome)], ana: [20, 24.8] })
      if (contem([20, 22.5])) confere(`${nome}, ela na porta, em frente`, naPorta.temChao('ana', [20, 22.5]), true)
      if (!noMeio) confere(`${nome}, ela na porta, fora do olhar`, naPorta.temChao('ana', [16.6, 23.4]), false)
    }
    // A que está toda debaixo do teto, com a sobra do piso além da parede, continua com a casa.
    const toda = abrirMesa({ chao: [peca('toda', ret(15.8, 15.8, 24.2, 24.2), PLATAFORMA)] })
    expect(toda.chaoDe('ana').map((f) => f.id)).toEqual(['patio'])
    expect(erros).toEqual([])
  })

  it('duas casas iguais por fora dão as mesmas mensagens, seja qual for o chão do cômodo', { timeout: SEM_PRESSA_MS }, () => {
    const erros: string[] = []
    for (const nome of NOMES) {
      const linha: { outra?: FloorShape } = PECAS[nome]
      for (const noite of [false, true]) {
        const passeio = (chao: FloorPiece[], recheio: boolean): string => {
          const mesa = abrirMesa({ chao, recheio, noite, tv: true })
          for (const para of [[14, 28.5], [20, 28.5], [20, 26.5], [20, 28.5], [28, 28.5], [30, 24], [33, 35]] as const) mesa.anda(para)
          return mesa.ditas('ana') + mesa.ditas('tv')
        }
        const vazia = passeio([daPeca(nome)], false)
        const cheia = passeio([daPeca(nome)], true)
        if (cheia !== vazia) erros.push(`${nome}, ${noite ? 'noite' : 'dia'}: o recheio mudou a mensagem`)
        if (cheia.includes('segredo') || cheia.includes('#ff00ff')) erros.push(`${nome}: o recheio saiu`)
        if (linha.outra !== undefined && passeio([daPeca(nome, linha.outra)], true) !== vazia) erros.push(`${nome}, ${noite ? 'noite' : 'dia'}: a forma de dentro mudou a mensagem`)
      }
    }
    expect(erros).toEqual([])
  })
})

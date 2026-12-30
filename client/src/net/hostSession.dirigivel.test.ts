/**
 * O DIRIGÍVEL E O QUE ELE SOBREVOA (29/12/2026). Duas mesas iguais, uma com o que o mestre esconde no caminho (a zona oculta, a sala secreta, o chão
 * alto dentro delas, quem está debaixo do telhado), a outra sem nada ali: a Ana voa por cima de tudo, a Bia olha do chão, a TV mostra as duas, de dia e no escuro com a
 * lanterna presa nele, e depois pousa, desce e pula em cima de cada um. Toda mensagem que sai tem de ser a mesma. E o que o ar muda para ela: vê
 * por cima do muro, e não alcança nada do chão.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { APARENCIA_PADRAO } from '../regras/caverna/aparencia'
import { cavar, encherOResto } from '../regras/caverna/gestos'
import { CELULAS, CHAO, DESCONHECIDA, ROCHA, celulaEm, lerBlocos } from '../regras/caverna/malha'
import { cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { celula as celulaDe, gravarMancha } from '../regras/relevo/celulas'
import { CARA_PADRAO } from '../regras/relevo/medidas'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import { useMapStore } from '../stores/mapStore'
import type { FloorPiece, MapData, Pin, Prop, Region, RegionPoint, Token, Wall } from '../types/map'
import type { AcoesDoCanhao } from './canhaoNoHost'
import { createHostSession, type HostResult } from './hostSession'
import { hostPlayerChanges } from './playerChanges'
import type { HostMessage } from './protocol'
import type { MochilaResultadoMessage } from './protocoloDaMochila'

const G = 50
const CODIGO = 'VOAR29'
/** Cada um destes passeios monta dezenas de mesas: com a máquina cheia, os 5 s de fábrica não bastam. */
const SEM_PRESSA_MS = 60_000
const CHAVE_DA_TV = 'chave-da-tv-0123456789abcdef'

const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0 * G, y: y0 * G }, { x: x1 * G, y: y0 * G }, { x: x1 * G, y: y1 * G }, { x: x0 * G, y: y1 * G }]
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...extra })
const parede = (id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksMove: true, blocksLight: true, door: null, ...extra })
const sala = (id: string, points: RegionPoint[], extra: Partial<Region>): Region => ({ id, points, tag: '', fillColor: '#777777', fillPattern: 'solid', data: {}, ...extra })
const emVolta = (id: string, x0: number, y0: number, x1: number, y1: number): Wall[] => {
  const cantos = caixa(x0, y0, x1, y1).map((p) => ({ x: p.x / G, y: p.y / G }))
  return cantos.map((a, i) => {
    const b = cantos[(i + 1) % 4] ?? a
    return parede(`${id}-${i}`, a.x, a.y, b.x, b.y, { regionId: id })
  })
}

/** O casco dele em (31, 10) fica bem em cima disto: sem a zona, a parede e o telhado não o deixariam pousar, e pela torre se desceria sem pular. */
const TORRE_ESCONDIDA: Prop = { id: 'segredo-torre', src: '', x: 32.5 * G, y: 12.6 * G, width: 2 * G, height: 2 * G, linkedMapPath: null, mobilia: 'torreDeAtracar' }
const DIRIGIVEL: Prop = { id: 'balao', src: '', x: 6 * G, y: 10 * G, width: 7 * G, height: 3.5 * G, linkedMapPath: null, mobilia: 'dirigivelPequeno' }
/** Ligada ao caixote que o gancho ergue. */
const ALAVANCA_ESCONDIDA: Pin = {
  id: 'segredo-alavanca',
  x: 25 * G,
  y: 15 * G,
  kind: 'alavanca',
  description: 'segredo-alavanca',
  image: null,
  hidden: true,
  automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: 2, efeitos: [{ ligado: true, tipo: 'versao', alvo: 'caixote', valor: 'aberta' }] },
}
const CARTA: Pin = { id: 'carta', x: 6 * G, y: 9 * G, kind: 'exclamacao', description: 'Uma carta no chão', image: null, lerDePerto: 2 }

const movel = (id: string, x: number, y: number, extra: Partial<Prop> = {}): Prop => ({ id, src: '', x: x * G, y: y * G, width: G, height: G, linkedMapPath: null, mobilia: 'caixa', ...extra })
const chao = (id: string, x0: number, y0: number, x1: number, y1: number): FloorPiece => ({ id, shape: { kind: 'rect', cx: ((x0 + x1) / 2) * G, cy: ((y0 + y1) / 2) * G, w: (x1 - x0) * G, h: (y1 - y0) * G }, op: 'add', modifiers: {} })

/** Um morro à vista, fora do caminho. */
const MORRO = [36, 21, 41, 26, 3] as const

interface Recado {
  para: string
  msg: HostMessage | MochilaResultadoMessage
}

/** Pedaços de chão erguidos, do canto ao canto oposto e a quantos quadrados. */
const comAltura = (grade: number, ...morros: readonly (readonly [x0: number, y0: number, x1: number, y1: number, sobe: number])[]): MapData['alturas'] => [
  {
    grade,
    proximo: morros.length + 1,
    cara: { ...CARA_PADRAO, veLonge: true },
    formas: morros.flatMap(([x0, y0, x1, y1, sobe], n) => {
      const celulas = gravarMancha(Array.from({ length: (y1 - y0) * 2 }, (_, j) => Array.from({ length: (x1 - x0) * 2 }, (_v, i) => celulaDe(x0 * 2 + i, y0 * 2 + j))).flat())
      return celulas === null ? [] : [{ id: `r${n + 1}`, tipo: 'pincel' as const, sobe, celulas }]
    }),
  },
]

/** Rocha de fora a fora, com um salão cavado bem embaixo do dirigível. */
function comCaverna(map: MapData): MapData {
  const jeito = { casca: 3, irregular: 0 }
  const cara = { grao: 3, aparencia: APARENCIA_PADRAO }
  const cheia = comOGesto(map, 0, encherOResto(cenaDaCaverna(map, 0, jeito)), cara)
  return comOGesto(cheia, 0, cavar(cenaDaCaverna(cheia, 0, jeito), [[4, 10], [8, 10]], 6), cara)
}

function abrirMesa({ segredo = false, escuro = false, caverna = false, soNoChao = false, duas = false, nave = 'dirigivelPequeno' }: { duas?: boolean; segredo?: boolean; escuro?: boolean; caverna?: boolean; soNoChao?: boolean; nave?: Prop['mobilia'] } = {}) {
  let n = 0
  let agora = 1_000_000
  const recados: Recado[] = []
  // No caminho do voo, de oeste para leste: o muro do campo (12), a casa de telhado (13 a 18), o campo do segredo (20 a 34).
  const base: MapData = {
    ...createEmptyMap('m', 'Campo', 44, 30, G),
    offFloor: soNoChao ? 'blocked' : 'free',
    // Com `soNoChao`, só se anda no Chão, e no campo do segredo há um vão sem ele.
    floor: soNoChao ? [chao('campo', 0, 0, 20, 30), chao('fundo', 27, 0, 44, 30)] : [],
    dark: escuro,
    props: [{ ...DIRIGIVEL, mobilia: nave }, ...(nave === 'dirigivelDeCarga' ? [movel('caixote', 27, 12)] : [])],
    walls: [parede('muro', 12, 0, 12, 30), parede('porta', 3, 13, 5, 13, { door: { open: false, locked: false, kind: 'normal' } }), ...emVolta('casa', 13, 7, 18, 13)],
    regions: [sala('casa', caixa(13, 7, 18, 13), { room: { shape: 'rect', name: 'Casa', roof: true } })],
    pins: [CARTA],
    alturas: comAltura(G, MORRO),
    tokens: [ficha('ana', 6, 12.4, { playerCharacter: true }), ficha('bia', 27, 17, { playerCharacter: true }), ficha('sentinela', 12.8, 16)],
  }
  const recheio: Partial<MapData> = {
    walls: [...base.walls, ...emVolta('segredo-sala', 21, 7, 26, 13), parede('segredo-parede', 31, 8, 31, 12), parede('segredo-invisivel', 36, 8, 36, 12, { hidden: true, blocksLight: false })],
    regions: [
      ...base.regions,
      sala('segredo-sala', caixa(21, 7, 26, 13), { secret: true, room: { shape: 'rect', name: 'segredo-sala' } }),
      sala('segredo-telhado', caixa(29, 8, 33, 11), { room: { shape: 'rect', name: 'segredo-telhado', roof: true } }),
      sala('segredo-na-sala-telhado', caixa(22, 8, 25, 12), { parentId: 'segredo-sala', room: { shape: 'rect', name: 'segredo-quarto', roof: true } }),
    ],
    props: [...base.props, TORRE_ESCONDIDA, movel('segredo-na-sala-caixa', 24.5, 11.2), movel('segredo-caixa', 37, 9, { secret: true }), ...(nave === 'dirigivelDeCarga' ? [movel('segredo-caixote', 26.6, 11.4, { secret: true }), movel('segredo-vaso', 27, 12, { secret: true, emCima: true })] : [])],
    pins: [CARTA, ...(nave === 'dirigivelDeCarga' ? [ALAVANCA_ESCONDIDA] : [])],
    floor: soNoChao ? [...base.floor, chao('segredo-chao', 21, 7, 26, 13)] : base.floor,
    alturas: comAltura(G, MORRO, [22, 8, 25, 12, 5], [29, 8, 33, 12, 4]),
    concealZones: [{ id: 'z', name: 'segredo-zona', revealed: false, points: caixa(28, 6, 34, 14) }],
    tokens: [...base.tokens, ficha('segredo-na-casa', 15, 10), ficha('segredo-na-sala', 23, 10), ficha('segredo-na-zona', 31, 10), ficha('segredo-ficha', 36.5, 11, { secret: true })],
  }
  const semCasa: MapData = { ...base, walls: [], regions: [], pins: [] }
  const comVeiculo = objetoViraVeiculo(segredo ? { ...base, ...recheio } : caverna ? comCaverna(semCasa) : base, 'balao', 'v')
  // Com `duas`, a Bia tem a dela, por baixo da rota da Ana.
  const comAsDuas = duas ? objetoViraVeiculo({ ...comVeiculo, props: [...comVeiculo.props, { ...DIRIGIVEL, id: 'balao-2', x: 27 * G, y: 19 * G }] }, 'balao-2', 'v2') : comVeiculo
  const lanterna: MapData['lights'][number] = { id: 'lanterna', x: 6 * G, y: 10 * G, radius: 6 * G, color: '#ffcc88', intensity: 1, attachedTokenId: 'v' }
  useMapStore.getState().loadMap({ ...comAsDuas, lights: [lanterna] })
  const mapa = (): MapData => useMapStore.getState().map
  const naMesa = (id: string): Token | undefined => mapa().tokens.find((t) => t.id === id)
  const canhao: AcoesDoCanhao = { mestreEstaCom: () => false, mudouQuemUsa: () => undefined, tiroDaJogadora: () => undefined, sorte: () => 0.5 }
  const s = createHostSession({ code: CODIGO, visionRadius: 12 * G, tableKey: CHAVE_DA_TV, now: () => agora, randomId: () => `id-${(n += 1)}`, canhao })
  const guarda = ({ outbound }: Pick<HostResult, 'outbound'>): void => {
    for (const { clientId, msg } of outbound) recados.push({ para: clientId, msg })
  }
  for (const id of ['ana', 'bia']) {
    const r = s.handleMessage(id, { type: 'join', code: CODIGO, name: id }, mapa())
    const welcome = r.outbound.find((o) => o.msg.type === 'welcome')?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    guarda(r)
    s.assignToken(welcome.playerId, id)
  }
  guarda(s.handleMessage('tv', { type: 'join', code: CODIGO, name: 'Mesa', role: 'table', tableKey: CHAVE_DA_TV }, mapa()))
  s.setTableScene('m')
  guarda(s.broadcast(mapa()))

  const manda = (quem: string, msg: Record<string, unknown>): HostMessage | undefined => {
    agora += 1000
    const r = s.handleMessage(quem, JSON.stringify(msg), mapa())
    guarda(r)
    if (r.applyVehicle !== undefined) hostPlayerChanges.applyVehicle(r.applyVehicle)
    for (const passo of r.volante ?? []) if (passo.tipo === 'altura' || passo.tipo === 'guindaste') hostPlayerChanges.applyVehicle(passo.change)
    if (r.applyMove !== undefined) hostPlayerChanges.applyMove(r.applyMove.tokenId, r.applyMove.x, r.applyMove.y, r.applyMove.sceneId, r.applyMove.rumo)
    guarda(s.broadcast(mapa()))
    return r.outbound.find((o) => o.clientId === quem)?.msg
  }
  const nivel = (qual: 'pousado' | 'baixo' | 'alto') => manda('ana', { type: 'volante.altura', nivel: qual })
  /** O arrasto da Ana em linha reta até a casa `x`, de frente para lá ou com o rumo dito. */
  const voa = (x: number, comRumo?: number): HostMessage | undefined => {
    const v = naMesa('v')
    const [x0, y0] = [v?.x ?? 0, v?.y ?? 0]
    const rumo = comRumo ?? (x * G >= x0 ? 90 : 270)
    const partes = Math.max(1, Math.ceil(Math.abs(x * G - x0) / 12))
    const trilha = [[x0, y0, v?.rotation ?? 0], ...Array.from({ length: partes }, (_, i) => [x0 + ((x * G - x0) * (i + 1)) / partes, y0, rumo])]
    const [fx, fy] = trilha[trilha.length - 1] ?? []
    return manda('ana', { type: 'token.move', reqId: 'm', tokenId: 'ana', x: fx, y: fy, trilha })
  }
  const sobe = (quem: string, vehicleId = 'v') => manda(quem, { type: 'vehicle.board', reqId: 's', tokenId: quem, vehicleId })
  const ultimaTela = (quem: string): MapData | undefined => recados.filter((r) => r.para === quem).map((r) => r.msg).filter((m) => m.type === 'snapshot').at(-1)?.map
  const naTelaDe = (quem: string): string[] => (ultimaTela(quem)?.tokens ?? []).map((t) => t.id).sort()
  return { recados, mapa, naMesa, manda, nivel, voa, sobe, ultimaTela, naTelaDe }
}

describe('o dirigível na sessão', () => {
  beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G)))

  it.each([{ escuro: false }, { escuro: true }])('voando por cima do que o mestre esconde, nada muda para ninguém (escuro: $escuro)', ({ escuro }) => {
    const passeio = (mesa: ReturnType<typeof abrirMesa>): void => {
      mesa.sobe('ana')
      mesa.nivel('alto')
      for (const x of [10, 15, 19, 23, 27, 31, 36, 31, 23, 15, 6]) {
        expect(mesa.voa(x), `até a casa ${x}`).toMatchObject({ type: 'token.move.accepted' })
        expect(mesa.naTelaDe('ana'), `ela se vê na casa ${x}`).toEqual(expect.arrayContaining(['ana', 'v']))
      }
      mesa.voa(27)
      for (const tela of ['bia', 'tv']) expect(mesa.naTelaDe(tela), `${tela} vê o dirigível em cima dela`).toEqual(expect.arrayContaining(['ana', 'v']))
      mesa.voa(31)
      mesa.nivel('pousado')
      expect(mesa.naMesa('v')?.movimento, 'ele pousa em cima da zona').toBeUndefined()
      mesa.nivel('alto')
      expect(mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana' }), 'a torre que ela não vê não a deixa descer').toMatchObject({ type: 'vehicle.rejected', reason: 'no_ar' })
      mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana', cair: true })
      const { x, y, conditions } = mesa.naMesa('ana') ?? {}
      expect({ x, y, conditions }, 'ela cai bem embaixo').toEqual({ x: 30.5 * G, y: 9.5 * G, conditions: ['caido'] })
    }
    const sem = abrirMesa({ escuro })
    passeio(sem)
    const com = abrirMesa({ escuro, segredo: true })
    passeio(com)
    expect(JSON.stringify(com.recados)).not.toContain('segredo')
    com.recados.forEach((r, i) => expect(r, `mensagem ${i}, para ${r.para}`).toEqual(sem.recados[i]))
    expect(com.recados.length).toBe(sem.recados.length)
  })

  /** O mesmo passeio nas duas mesas: as mensagens de todos, uma por uma. */
  const compara = (opcoes: Parameters<typeof abrirMesa>[0], passeio: (mesa: ReturnType<typeof abrirMesa>) => void): void => {
    const [sem, com] = [abrirMesaE(opcoes, false, passeio), abrirMesaE(opcoes, true, passeio)]
    expect(JSON.stringify(com.recados)).not.toContain('segredo')
    com.recados.forEach((r, i) => expect(r, `mensagem ${i}, para ${r.para}`).toEqual(sem.recados[i]))
    expect(com.recados.length).toBe(sem.recados.length)
  }
  const abrirMesaE = (opcoes: Parameters<typeof abrirMesa>[0], segredo: boolean, passeio: (mesa: ReturnType<typeof abrirMesa>) => void): ReturnType<typeof abrirMesa> => {
    const mesa = abrirMesa({ ...opcoes, segredo })
    passeio(mesa)
    return mesa
  }

  it.each([{ escuro: false }, { escuro: true }])('o pouso, a descida e o que sai da nave seguem o que a tela de quem pilota mostra (escuro: $escuro)', ({ escuro }) => {
    const pousa = (mesa: ReturnType<typeof abrirMesa>, x: number): void => {
      mesa.nivel('alto')
      mesa.voa(x)
      mesa.nivel('pousado')
      expect(mesa.naMesa('v')?.movimento, `pousa na casa ${x}`).toBeUndefined()
      for (const tela of ['ana', 'bia', 'tv']) expect(mesa.naTelaDe(tela), `${tela} o vê pousado na casa ${x}`).toEqual(mesa.naTelaDe(tela).includes('v') ? expect.arrayContaining(['ana', 'v']) : expect.not.arrayContaining(['v']))
    }
    /** O que se compara aqui é a casa: no chão, vale para ela a regra de sempre de quem anda. */
    const saiEm = (x: number, comoSai: (mesa: ReturnType<typeof abrirMesa>) => void) => {
      const casas = [false, true].map((segredo) => {
        const mesa = abrirMesa({ escuro, segredo })
        mesa.sobe('ana')
        mesa.nivel('alto')
        mesa.voa(x)
        comoSai(mesa)
        const { x: ondeX, y: ondeY, conditions } = mesa.naMesa('ana') ?? {}
        expect(mesa.naMesa('v')?.veiculo?.passageiros, `saiu na casa ${x}`).toBeUndefined()
        return { ondeX, ondeY, conditions }
      })
      expect(casas[1], `a casa em que ela assenta, na ${x}`).toEqual(casas[0])
    }
    compara({ escuro }, (mesa) => {
      mesa.sobe('ana')
      // Com o meio dentro, só com o casco por cima, em cima da zona, e em cima da parede invisível, do móvel e da ficha secretos.
      for (const x of [23, 27.4, 31, 36]) pousa(mesa, x)
      mesa.nivel('alto')
      mesa.voa(6)
    })
    // A Bia no Baixo, embaixo da rota: ela também olha do ar.
    compara({ escuro, duas: true }, (mesa) => {
      mesa.sobe('bia', 'v2')
      mesa.manda('bia', { type: 'volante.altura', nivel: 'baixo' })
      mesa.sobe('ana')
      for (const x of [23, 31]) pousa(mesa, x)
      mesa.nivel('alto')
      mesa.voa(27)
      expect(mesa.naTelaDe('bia')).toEqual(expect.arrayContaining(['ana', 'bia', 'v', 'v2']))
    })
    // Só se anda no Chão, e ali não há nenhum: a resposta a ela e a casa em que ela cai são as mesmas.
    const semChao = [false, true].map((segredo) => {
      const mesa = abrirMesa({ escuro, soNoChao: true, segredo })
      mesa.sobe('ana')
      mesa.nivel('alto')
      mesa.voa(23.5)
      expect(mesa.nivel('pousado')).toMatchObject({ type: 'volante.nao', motivo: 'semPouso' })
      mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana', cair: true })
      return [mesa.naMesa('ana')?.x, mesa.naMesa('ana')?.y]
    })
    expect(semChao[1]).toEqual(semChao[0])
    for (const x of [23, 27.4, 36]) {
      saiEm(x, (mesa) => mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana', cair: true }))
      saiEm(x, (mesa) => {
        mesa.nivel('baixo')
        mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana' })
      })
      saiEm(x, (mesa) => {
        mesa.nivel('pousado')
        mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana' })
      })
    }
  }, SEM_PRESSA_MS)

  it.each([{ escuro: false }, { escuro: true }])('o gancho e o canhão de bordo seguem o que a tela de quem os usa mostra (escuro: $escuro)', ({ escuro }) => {
    const noMapa = (mesa: ReturnType<typeof abrirMesa>) => mesa.mapa().props.find((p) => p.id === 'caixote')
    compara({ escuro, nave: 'dirigivelDeCarga' }, (mesa) => {
      const gancho = () => mesa.manda('ana', { type: 'volante.guindaste' })
      mesa.sobe('ana')
      mesa.nivel('baixo')
      // De frente para leste, o gancho fica 3,4 casas para trás e 0,85 à direita do meio. Aqui embaixo dele não há nada que ela veja.
      mesa.voa(40.4, 90)
      expect(gancho()).toMatchObject({ type: 'volante.nao', motivo: 'semCarga' })
      mesa.voa(30.4, 90)
      gancho()
      expect(noMapa(mesa), 'o objeto subiu').toBeUndefined()
      expect(mesa.ultimaTela('ana')?.tokens.find((t) => t.id === 'v')?.corpo?.carga, 'e vai na nave, na tela dela').toMatchObject({ objeto: { id: '', mobilia: 'caixa' } })
      for (const [x, onde] of [[26.4, 23], [34.4, 31], [40.4, 37]] as const) {
        mesa.voa(x, 90)
        gancho()
        expect(noMapa(mesa), `a carga desceu na casa ${onde}`).toMatchObject({ x: onde * G, y: 10.85 * G })
        expect(mesa.ultimaTela('ana')?.props.map((p) => p.id), `e ela a vê na casa ${onde}`).toContain('caixote')
        if (onde !== 37) {
          // Pousada atrás do muro do campo, ela não vê mais a carga.
          mesa.voa(6)
          mesa.nivel('pousado')
          expect(mesa.ultimaTela('ana')?.props.map((p) => p.id), `de longe, a da casa ${onde} sai da vista`).not.toContain('caixote')
          expect(mesa.ultimaTela('ana')?.moveisLembrados?.map((p) => p.id), 'e fica na lembrança').toContain('caixote')
          mesa.nivel('baixo')
          mesa.voa(x, 90)
        }
        gancho()
        expect(noMapa(mesa), 'e subiu de novo').toBeUndefined()
      }
      mesa.voa(26.4, 90)
      gancho()
      mesa.nivel('alto')
      mesa.voa(6)
    })
    compara({ escuro, nave: 'dirigivelDeGuerra' }, (mesa) => {
      mesa.sobe('ana')
      mesa.nivel('alto')
      mesa.voa(27, 90)
      const tiro = (lado: string, x: number, y: number): void => {
        const pegou = mesa.manda('ana', { type: 'canhao.pegar', propId: `bordo:${lado}` })
        expect(pegou).toMatchObject({ type: 'canhao.naMao', altura: 8 })
        const propId = pegou?.type === 'canhao.naMao' ? pegou.peca : ''
        for (let i = 0; i < 30; i += 1) mesa.manda('ana', { type: 'nada' })
        expect(mesa.manda('ana', { type: 'canhao.atirar', propId, x: x * G, y: y * G, firmeza: 1 }), `o tiro na casa ${x}, ${y}`).toMatchObject({ type: 'canhao.foi' })
        mesa.manda('ana', { type: 'canhao.largar' })
      }
      tiro('esquerda', 27, 2)
      tiro('direita', 27, 20)
      mesa.voa(23, 90)
      tiro('direita', 23, 17)
      // De frente para o norte, os lados olham para oeste e leste: os tiros caem dentro de cada lugar que o mestre esconde, no meio e atrás da parede dele.
      mesa.voa(36, 0)
      tiro('esquerda', 23.5, 10)
      tiro('esquerda', 25.5, 10)
      mesa.voa(40, 0)
      tiro('esquerda', 30.6, 10)
      mesa.voa(27, 0)
      tiro('direita', 36.5, 11)
    })
  }, SEM_PRESSA_MS)

  it('no ar ela vê por cima do muro, para na borda e não alcança a porta nem o pino; pousada, o muro volta a valer', () => {
    const mesa = abrirMesa()
    mesa.sobe('ana')
    expect(mesa.naTelaDe('ana'), 'pousada, o muro tapa').not.toContain('sentinela')
    const alcance = (): (boolean | undefined)[] => (mesa.ultimaTela('ana')?.pins ?? []).map((p) => p.description !== '')
    expect(alcance()).toEqual([true])
    mesa.nivel('baixo')
    expect(mesa.naTelaDe('ana')).toContain('sentinela')
    expect(alcance(), 'a carta fica embaixo, longe demais para ler').toEqual([false])
    expect(mesa.manda('ana', { type: 'door.toggle', wallId: 'porta' })).toMatchObject({ type: expect.stringContaining('rejected') })
    expect(mesa.mapa().walls.find((w) => w.id === 'porta')?.door?.open).toBe(false)
    expect(mesa.voa(60)).toMatchObject({ type: 'token.move.accepted', parou: 'outside_map' })
    // Encostada na borda ela não gira: volta de ré e só então vira.
    expect(mesa.voa(30, 90)).toMatchObject({ type: 'token.move.accepted' })
    expect(mesa.voa(15)).toMatchObject({ type: 'token.move.accepted' })
    expect(mesa.nivel('pousado'), 'em cima do telhado').toMatchObject({ type: 'volante.nao', motivo: 'semPouso' })
    // Sair no ar sem escada nem torre só com a resposta dela, e quem cai fica Caída no chão.
    mesa.nivel('alto')
    mesa.voa(36)
    expect(mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana' })).toMatchObject({ type: 'vehicle.rejected', reason: 'no_ar' })
    mesa.manda('ana', { type: 'vehicle.leave', reqId: 'd', tokenId: 'ana', cair: true })
    expect(mesa.naMesa('ana')?.conditions).toEqual(['caido'])
    expect(mesa.naMesa('v')?.veiculo?.passageiros).toBeUndefined()
  })

  it('por cima da caverna ela vê a pedra maciça, como quem olha do andar de cima; no chão, só a que encosta no salão', () => {
    const mesa = abrirMesa({ caverna: true })
    const celula = (x: number, y: number): number => celulaEm(lerBlocos(mesa.ultimaTela('ana')?.cavernaVista ?? [], DESCONHECIDA), Math.floor(x * CELULAS), Math.floor(y * CELULAS))
    mesa.sobe('ana')
    expect([celula(6, 10), celula(6, 17)], 'pousada').toEqual([CHAO, DESCONHECIDA])
    expect(mesa.naTelaDe('ana')).not.toContain('bia')
    mesa.nivel('alto')
    expect(mesa.naTelaDe('ana'), 'na cena com relevo, do alto se vê mais longe').toContain('bia')
    expect([celula(6, 10), celula(6, 17), celula(40, 10)], 'no alto').toEqual([CHAO, ROCHA, DESCONHECIDA])
  })
})

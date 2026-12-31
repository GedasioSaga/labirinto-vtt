/**
 * A VISTA DO JOGADOR, o vazamento: a Bia, no N08 da torre, nunca recebe o andar secreto (N07) que não achou, nem o
 * nome dele, nem o do prédio, nem quem está no andar de baixo pela abertura na "Imagem parada". Ver de cima não
 * conta como visitar: o retrato continua sem o N07 depois que ela olhou para baixo.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { caminho } from '../regras/cidade/cidadeGrande.testkit'
import { MURALHA_PADRAO } from '../regras/cidade/muralha'
import { cenaDoMapa, comACidade, contaDoGesto } from '../regras/cidade/noMapa'
import type { AberturaParaBaixo, MapData, Region, SceneFloor, Token, Wall } from '../types/map'
import { createHostSession, type HostResult, type HostScene, type HostWorld } from './hostSession'
import { parseVistaDoPredio, type BaixoNoFio } from './protocoloDaVista'
import type { PedidoDoRetrato } from './vistaDoPredioNoHost'

const CODE = 'VIS001'
const TORRE = 'Torre do Pico'
const ficha = (id: string, name: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name, x, y, size: 1, image: null, ...extra })
const quadro = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
const ADEGA: Region = { id: 'r-adega', tag: 'sala', fillColor: '#553322', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Adega Secreta' }, points: [{ x: 250, y: 50 }, { x: 600, y: 50 }, { x: 600, y: 350 }, { x: 250, y: 350 }] }
const abertura = (mostrar: AberturaParaBaixo['mostrar']): AberturaParaBaixo => ({
  id: 'ab', tipo: 'sacada', fundo: 'andar', mostrar, deOnde: 'beira', altura: 'media', cenaDeBaixo: 's-n07',
  pontos: [{ x: 300, y: 100 }, { x: 500, y: 100 }, { x: 500, y: 300 }, { x: 300, y: 300 }],
})

function cena(sceneId: string, andar: SceneFloor, extra: Partial<MapData> = {}): HostScene {
  return { sceneId, name: `Cena ${sceneId}`, map: { ...createEmptyMap(`m-${sceneId}`, `Mapa ${sceneId}`, 30, 10, 50), andar, ...extra } }
}

function mundo(mostrar: AberturaParaBaixo['mostrar']): HostWorld {
  const n08 = cena('s-n08', { predio: TORRE, rotulo: 'N08' }, { tokens: [ficha('bia', 'Bia', 275, 200)], retrato: { imagem: 'farol', divisas: [], em: 1 }, aberturas: [abertura(mostrar)] })
  const n07 = cena('s-n07', { predio: TORRE, rotulo: 'N07', secreto: true }, { regions: [ADEGA], tokens: [ficha('guarda', 'Guarda Vermelho', 420, 200)] })
  const n06 = cena('s-n06', { predio: TORRE, rotulo: 'N06' })
  return { open: n08, background: [n07, n06] }
}

const paraBia = (r: HostResult) => r.outbound.filter((o) => o.clientId === 'c-bia').map((o) => o.msg)

it('"Fundo no lugar do escuro" vai para a jogadora nos fundos novos, e não na vista do alto de antes nem na cena escura', () => {
  const chega = (extra: Partial<MapData>): boolean | undefined => {
    const aberta: HostWorld = { open: cena('s-mar', { predio: '', rotulo: '' }, { tokens: [ficha('bia', 'Bia', 275, 200)], ...extra }), background: [] }
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => 'id' })
    const welcome = s.handleMessage('c-bia', { type: 'join', code: CODE, name: 'Bia' }, aberta).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'bia')
    const vista = paraBia(s.broadcast(aberta)).find((m) => m.type === 'vista.predio')
    if (vista?.type !== 'vista.predio' || vista.fora === undefined) throw new Error('o fundo deveria chegar')
    return vista.fora.noEscuro
  }
  expect(chega({ ladoDeFora: { paisagem: 'marAberto', altura: 'rente' } })).toBe(true)
  expect(chega({ ladoDeFora: { paisagem: 'marAberto', altura: 'rente', noEscuro: false } })).toBeUndefined()
  expect(chega({ ladoDeFora: { paisagem: 'marAberto', altura: 'rente' }, dark: true })).toBeUndefined()
  expect(chega({ ladoDeFora: { paisagem: 'mar', altura: 'alta' } })).toBeUndefined()
})

describe('a vista do jogador não entrega o segredo', () => {
  it('sem o N07, sem nomes escondidos e sem o guarda na imagem parada; ao vivo, o guarda aparece', () => {
    const pedidos: PedidoDoRetrato[] = []
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => 'id', comporRetrato: (p) => (pedidos.push(p), 'data:image/png;base64,AAAA') })
    const parada = mundo('parada')
    const join = s.handleMessage('c-bia', { type: 'join', code: CODE, name: 'Bia' }, parada)
    const welcome = join.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'bia')
    const r = s.broadcast(parada)
    const vista = paraBia(r).find((m) => m.type === 'vista.predio')
    if (vista?.type !== 'vista.predio') throw new Error('a Bia deveria receber a vista')

    // Retrato: o N08 aceso e a fumaça; o secreto não entra nem no que o mestre monta para ela.
    expect(vista.retrato?.andares.map((a) => a.nome)).toEqual(['N08'])
    expect(pedidos.flatMap((p) => p.pedacos.map((x) => x.rotulo))).not.toContain('N07')
    // Olhar para baixo: a planta da Adega aparece (o mestre foi avisado de que ela é secreta), ninguém lá dentro.
    expect(vista.baixo?.[0]?.alcanca).toBe(true)
    expect(vista.baixo?.[0]?.salas?.length).toBe(1)
    expect(vista.baixo?.[0]?.fichas).toBeUndefined()
    const texto = JSON.stringify(paraBia(r))
    for (const segredo of ['"N07"', 'N07', TORRE, 'Adega Secreta', 'Guarda', 'guarda', 's-n07', 'Cena s-n07', 'Mapa s-n07']) expect(texto, segredo).not.toContain(segredo)

    // "Ao vivo": quem anda lá embaixo aparece; o retrato continua sem o N07 (ver de cima não é visitar).
    const r2 = s.broadcast(mundo('aoVivo'))
    const aoVivo = paraBia(r2).find((m) => m.type === 'vista.predio')
    if (aoVivo?.type !== 'vista.predio') throw new Error('mudou a abertura: a vista deveria sair de novo')
    expect(aoVivo.baixo?.[0]?.fichas?.map((f) => f.letra)).toEqual(['G'])
    expect(aoVivo.retrato?.andares.map((a) => a.nome)).toEqual(['N08'])
    expect(pedidos.flatMap((p) => p.pedacos.map((x) => x.rotulo))).not.toContain('N07')
    // Nada mudou: a vista não sai de novo (a imagem não viaja a cada passo).
    expect(paraBia(s.broadcast(mundo('aoVivo'))).some((m) => m.type === 'vista.predio')).toBe(false)
  })

  it('dois andares iguais no pedaço que a sacada mostra dão a mesma mensagem', () => {
    const pelaSacada = (ate: number, comPiso = true): string => {
      const world = mundo('parado')
      const parede = { id: 'w-adega', x1: 250, y1: 200, x2: ate, y2: 200, blocksLight: true, blocksMove: true, door: null }
      world.background[0].map = { ...world.background[0].map, regions: comPiso ? [{ ...ADEGA, points: quadro(250, 50, ate, 350) }] : [], walls: [parede] }
      const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => 'id' })
      const welcome = s.handleMessage('c-bia', { type: 'join', code: CODE, name: 'Bia' }, world).outbound[0]?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, 'bia')
      return JSON.stringify(paraBia(s.broadcast(world)).filter((m) => m.type === 'vista.predio'))
    }
    expect(pelaSacada(1100)).toBe(pelaSacada(900))
    expect(pelaSacada(1100)).not.toBe(pelaSacada(1100, false))
  })

  it('a sacada fica lembrada quando ela se afasta: como ela viu, sem ninguém; o que o mestre mudou lá só chega quando ela volta', () => {
    const adega = (fillColor: string): Region => ({ ...ADEGA, fillColor })
    const em = (x: number, cor: string, aberturas = [abertura('aoVivo')], muro = false): HostWorld => {
      const { open, background } = mundo('aoVivo')
      const parede: Wall = { id: 'muro', x1: 700, y1: 0, x2: 700, y2: 500, blocksLight: true, blocksMove: true, door: null }
      return {
        open: { ...open, map: { ...open.map, aberturas, walls: muro ? [parede] : [], tokens: [ficha('bia', 'Bia', x, 200)] } },
        background: background.map((s) => (s.sceneId === 's-n07' ? { ...s, map: { ...s.map, regions: [adega(cor)] } } : s)),
      }
    }
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => 'id' })
    const [ANTES, DEPOIS] = ['#553322', '#118844']
    const welcome = s.handleMessage('c-bia', { type: 'join', code: CODE, name: 'Bia' }, em(275, ANTES)).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'bia')
    let ultima: BaixoNoFio | undefined
    const passo = (mundoDeAgora: HostWorld): BaixoNoFio | undefined => {
      const vista = paraBia(s.broadcast(mundoDeAgora)).find((m) => m.type === 'vista.predio')
      if (vista?.type === 'vista.predio') ultima = parseVistaDoPredio(JSON.parse(JSON.stringify(vista)))?.baixo?.[0]
      return ultima
    }
    const naBeira = passo(em(275, ANTES))
    expect([naBeira?.salas?.[0]?.cor, naBeira?.fichas?.length, naBeira?.lembrada]).toEqual([ANTES, 1, undefined])
    const { fichas: _fichas, ...planta } = naBeira ?? {}
    // À vista, longe da beira: apagada. Atrás do muro: a mesma, e quem a escurece é a névoa dela.
    expect(passo(em(650, DEPOIS))).toEqual({ ...planta, lembrada: true })
    expect(passo(em(900, DEPOIS, undefined, true))).toEqual(planta)
    expect(passo(em(900, DEPOIS, [], true))).toEqual(planta)
    // Ela vê o lugar sem a abertura, e esquece. A abertura volta: de longe, o escuro de sempre; da beira, a de agora.
    expect(passo(em(650, DEPOIS, []))).toBeUndefined()
    expect(passo(em(650, DEPOIS))).toMatchObject({ alcanca: false })
    expect(passo(em(275, DEPOIS))?.salas?.[0]?.cor).toBe(DEPOIS)
  })

  it.each(['secreta', 'zona'] as const)('a sacada lembrada segue o que está aberto a cada uma agora (%s): escondido depois, sai; reaberto, volta; quem recebe a lembrança fica com o que é dela', (esconde) => {
    const [PERTO, LONGE] = [275, 650]
    const dentro = quadro(380, 120, 440, 180)
    const em = (ana: number, escondida = false): HostWorld => {
      const { open, background } = mundo('aoVivo')
      const cripta: Region = { ...ADEGA, id: 'r-cripta', room: { shape: 'rect', name: 'Cripta' }, points: dentro, secret: escondida && esconde === 'secreta' }
      const parede: Wall = { id: 'p-cripta', x1: 380, y1: 120, x2: 440, y2: 120, blocksLight: true, blocksMove: true, door: null, regionId: 'r-cripta' }
      const zonas = [{ id: 'so-dela', name: 'Toca', points: quadro(380, 200, 440, 260), revealed: false }, ...(escondida && esconde === 'zona' ? [{ id: 'nova', name: 'Emboscada', points: quadro(375, 115, 445, 185), revealed: false }] : [])]
      const toca: Region = { ...ADEGA, id: 'r-toca', room: { shape: 'rect', name: 'Toca' }, points: quadro(385, 205, 435, 255) }
      return {
        open: { ...open, map: { ...open.map, tokens: [ficha('ana', 'Ana', ana, 200), ficha('bia', 'Bia', LONGE, 250)] } },
        background: background.map((s) => (s.sceneId === 's-n07' ? { ...s, map: { ...s.map, regions: [ADEGA, cripta, toca], walls: [parede], concealZones: zonas } } : s)),
      }
    }
    let n = 0
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
    const [ana, bia] = (['ana', 'bia'] as const).map((id) => {
      const welcome = s.handleMessage(`c-${id}`, { type: 'join', code: CODE, name: id }, em(PERTO)).outbound[0]?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, id)
      return welcome.playerId
    })
    s.setSecretReveal('so-dela', [ana])
    const telas = new Map<string, BaixoNoFio | undefined>()
    const passo = (w: HostWorld): void => {
      for (const { clientId, msg } of s.broadcast(w).outbound) if (msg.type === 'vista.predio') telas.set(clientId, msg.baixo?.[0])
    }
    const planta = (clientId: string) => [telas.get(clientId)?.lembrada, telas.get(clientId)?.salas?.length ?? 0, telas.get(clientId)?.paredes?.length ?? 0]
    passo(em(PERTO))
    expect([planta('c-ana'), planta('c-bia')]).toEqual([[undefined, 3, 1], [undefined, 0, 0]])
    passo(em(LONGE))
    expect(planta('c-ana')).toEqual([true, 3, 1])
    passo(em(LONGE, true))
    expect(planta('c-ana')).toEqual([true, 2, 0])
    passo(em(LONGE))
    expect(planta('c-ana')).toEqual([true, 3, 1])
    // A Toca foi aberta só à Ana: a Bia fica com a lembrança dela, sem a Toca.
    s.disconnect('c-ana')
    expect(s.handOverPlayer(ana, bia)).not.toBeNull()
    passo(em(LONGE))
    expect(planta('c-bia')).toEqual([true, 2, 1])
  })

  it.each(['secreta', 'zona'] as const)('a abertura segue o lugar em que está no mapa de cima, à vista e na lembrança (%s)', (esconde) => {
    const [PERTO, LONGE] = [275, 700]
    const volta = quadro(290, 90, 510, 310)
    const fechado: Partial<MapData> =
      esconde === 'zona'
        ? { concealZones: [{ id: 'z', name: 'Zona', points: volta, revealed: false }] }
        : { regions: [{ ...ADEGA, id: 'r-mirante', secret: true, points: volta }], walls: volta.map((a, i): Wall => ({ id: `m${i}`, x1: a.x, y1: a.y, x2: volta[(i + 1) % 4].x, y2: volta[(i + 1) % 4].y, blocksLight: true, blocksMove: true, door: null, regionId: 'r-mirante' })) }
    const em = (x: number, extra: Partial<MapData> = {}): HostWorld => {
      const { open, background } = mundo('aoVivo')
      return { open: { ...open, map: { ...open.map, tokens: [ficha('bia', 'Bia', x, 200)], ...extra } }, background }
    }
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => 'id' })
    const welcome = s.handleMessage('c-bia', { type: 'join', code: CODE, name: 'Bia' }, em(PERTO)).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'bia')
    let tela: readonly BaixoNoFio[] = []
    const passo = (w: HostWorld): (boolean | undefined)[] => {
      const msg = paraBia(s.broadcast(w)).find((m) => m.type === 'vista.predio')
      if (msg?.type === 'vista.predio') tela = msg.baixo ?? []
      return tela.map((b) => b.lembrada)
    }
    expect(passo(em(PERTO, fechado))).toEqual([])
    expect(passo(em(PERTO))).toEqual([undefined])
    expect(passo(em(LONGE))).toEqual([true])
    expect(passo(em(LONGE, fechado))).toEqual([])
    expect(passo(em(LONGE))).toEqual([true])
  })

  it('o portão da muralha segue na sacada a mesma conta do mapa em que ela anda, à vista e na lembrança', () => {
    const [PERTO, LONGE] = [275, 650]
    const rua: MapData = { ...cena('s-n07', { predio: TORRE, rotulo: 'N07', secreto: true }).map, floor: [caminho('rua', [[1, 3], [29, 3]], 2, 50)] }
    const murada = comACidade(rua, contaDoGesto(cenaDoMapa(rua), { tipo: 'puxarMuralha', traco: [[8, 0.5], [8, 9]], medidas: MURALHA_PADRAO }))
    expect(murada.walls.map((w) => w.door !== null)).toEqual([true])
    const ESTADOS: Readonly<Record<string, Partial<MapData>>> = {
      comum: {},
      secreto: { walls: murada.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, secret: true } })) },
      'sem telhados': { versaoDasCamadas: 2, ocultasDoJogador: ['telhados'] },
      apagado: { walls: [] },
    }
    const em = (x: number, estado: string): HostWorld => {
      const { open, background } = mundo('aoVivo')
      return {
        open: { ...open, map: { ...open.map, tokens: [ficha('bia', 'Bia', x, 200)] } },
        background: background.map((s) => (s.sceneId === 's-n07' ? { ...s, map: { ...murada, ...ESTADOS[estado] } } : s)),
      }
    }
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => 'id' })
    const welcome = s.handleMessage('c-bia', { type: 'join', code: CODE, name: 'Bia' }, em(PERTO, 'comum')).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'bia')
    let tela: BaixoNoFio | undefined
    const portoes = (x: number, estado: string): number => {
      const msg = paraBia(s.broadcast(em(x, estado))).find((m) => m.type === 'vista.predio')
      if (msg?.type === 'vista.predio') tela = msg.baixo?.[0]
      return tela?.paredes?.length ?? 0
    }
    const passeio: readonly (readonly [number, string, number])[] = [
      [PERTO, 'secreto', 0], [PERTO, 'sem telhados', 0], [PERTO, 'comum', 1],
      [LONGE, 'comum', 1], [LONGE, 'secreto', 0], [LONGE, 'comum', 1], [LONGE, 'sem telhados', 0], [LONGE, 'apagado', 1],
    ]
    expect(passeio.map(([x, estado]) => [x, estado, portoes(x, estado)])).toEqual(passeio)
  })

  /** O que a Bia recebe pela abertura "Ao vivo", com o N07 acrescido de `extra`. */
  function pelaAbertura(extra: Partial<MapData>) {
    const base = mundo('aoVivo')
    const [n07, n06] = base.background
    const comExtra: HostWorld = { ...base, background: [{ ...n07, map: { ...n07.map, ...extra } }, n06] }
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => 'id' })
    const welcome = s.handleMessage('c-bia', { type: 'join', code: CODE, name: 'Bia' }, comExtra).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, 'bia')
    const vista = paraBia(s.broadcast(comExtra)).find((m) => m.type === 'vista.predio')
    if (vista?.type !== 'vista.predio') throw new Error('a Bia deveria receber a vista')
    return vista.baixo?.[0]
  }

  it('ao vivo, quem está na sala secreta, na zona oculta ou noutro piso não aparece, nem a sala de dentro da zona', () => {
    const sala = (id: string, points: Region['points'], extra: Partial<Region> = {}): Region => ({ ...ADEGA, id, room: { shape: 'rect', name: id }, points, ...extra })
    const parede = (id: string, x1: number, y1: number, x2: number, y2: number, regionId: string): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, regionId })
    const baixo = pelaAbertura({
      regions: [ADEGA, sala('r-cripta', quadro(380, 120, 440, 180), { secret: true }), sala('r-toca', quadro(385, 205, 435, 255))],
      walls: [parede('p-cripta', 380, 120, 440, 120, 'r-cripta'), parede('p-toca', 385, 205, 435, 205, 'r-toca')],
      concealZones: [{ id: 'z', name: 'Emboscada', points: quadro(380, 200, 440, 260), revealed: false }],
      tokens: [ficha('guarda', 'Guarda', 350, 200), ficha('n1', 'Zeca', 410, 150), ficha('n2', 'Beto', 410, 230), ficha('n3', 'Caio', 470, 200, { piso: 1 })],
    })
    expect(baixo?.fichas?.map((f) => f.letra)).toEqual(['G'])
    // Só o chão da Adega: nem a sala da zona, nem parede que desenhe a cripta ou a toca.
    expect(baixo?.salas).toHaveLength(1)
    expect(baixo?.paredes).toBeUndefined()
  })

  it('a Área e o cômodo sem vínculo desenhados dentro da sala secreta não mostram a forma dela', () => {
    const cripta: Region = { ...ADEGA, id: 'r-cripta', room: { shape: 'rect', name: 'Cripta' }, points: quadro(360, 130, 480, 270), secret: true }
    // O tijolo é Área (sem `room`) e o nicho foi desenhado antes da Cripta: nenhum dos dois tem `parentId`.
    const tijolo: Region = { ...ADEGA, id: 'a-tijolo', room: undefined, points: quadro(365, 135, 475, 265) }
    const nicho: Region = { ...ADEGA, id: 'r-nicho', room: { shape: 'rect', name: 'Nicho' }, points: quadro(390, 170, 450, 230) }
    expect(pelaAbertura({ regions: [nicho, cripta, tijolo], tokens: [] })?.salas).toBeUndefined()
    // Controle: a Adega, que tem a Cripta dentro dela, continua à mostra.
    expect(pelaAbertura({ regions: [nicho, ADEGA, cripta, tijolo], tokens: [] })?.salas).toHaveLength(1)
  })

  it('a letra do disco sai do nome que a jogadora recebe, não do nome de trabalho', () => {
    const baixo = pelaAbertura({ tokens: [ficha('n', 'Vampiro', 420, 200, { publicName: 'Mendigo' })] })
    expect(baixo?.fichas?.map((f) => f.letra)).toEqual(['M'])
  })
})

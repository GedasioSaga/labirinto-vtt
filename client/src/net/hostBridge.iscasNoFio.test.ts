/**
 * ISCAS NO FIO (28/12/2026): a ponte de verdade de um lado e a página da Ana do outro (`createPlayerConnection`), com o que o mestre
 * esconde marcado no nome. Lê tudo o que sai para ela e o que a página monta com isso: a luz de quem ela não vê, o contorno "há 2 s"
 * e a arma da mochila. Dados inventados (o repositório é público).
 */
import { describe, expect, it, vi } from 'vitest'
import { armasDe } from '../lib/batalha/leituraDaFicha'
import type { PenteDaVaga, RegraDaVaga } from '../lib/itens/modelo'
import { createEmptyMap } from '../lib/mapFactory'
import { idOpaco } from '../lib/nevoa/idOpaco'
import { novoPersonagem } from '../lib/personagem'
import { verbeteNovo } from '../lib/preparo/enciclopedia'
import { montarPreludioDaMesa } from '../lib/preparo/preludioDaMesa'
import { alvoDoVerbete, comRevelacoes, reveladoVazio } from '../lib/preparo/revelado'
import type { Verbete } from '../lib/preparo/tipos'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { EMPTY_LAST_SEEN, rememberSnapshot } from '../player/lastSeen'
import { createPlayerConnection, type SocketLike } from '../player/playerConnection'
import { idNoAcervoDoVerbete } from '../regras/idDoVerbeteNoAcervo'
import { itemEmDia } from '../regras/nomeDoVerbete'
import type { CarriedItem, MapData, Region, RegionPoint, Token, Wall } from '../types/map'
import { createHostBridge, type HostBridgeDeps } from './hostBridge'

const ROOM = { code: 'ISCA28', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const ANA = 'ficha-da-ana'

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })

class SocketDaPagina implements SocketLike {
  readyState = 0
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  send(): void {}
  close(): void {}
}

/** A sala com a Ana e, com ela, a TV. `muda`: o mestre troca o mapa; volta o que saiu para ela por isso. */
async function sala(comeco: MapData, deps: Partial<HostBridgeDeps> = {}) {
  let mapa = comeco
  const socket = new SocketDaPagina()
  const pagina = createPlayerConnection({ url: 'ws://host/ws', code: ROOM.code, name: 'Ana', storage: null, createSocket: () => socket })
  socket.readyState = 1
  socket.onopen?.(new Event('open'))
  let memoria = EMPTY_LAST_SEEN
  let agora = 0
  const fio: { para: string; msg: { type: string } }[] = []
  const ouvintes = new Map<string, (event: { payload: unknown }) => void>()
  const invoke = vi.fn(async (cmd: string, args?: unknown) => {
    if (cmd === 'net_start_room') return ROOM
    if (cmd !== 'net_send') return undefined
    const { clientId, msg }: { clientId: string; msg: { type: string } } = JSON.parse(JSON.stringify(args))
    fio.push({ para: clientId, msg })
    if (clientId !== 'c-ana') return undefined
    socket.onmessage?.(new MessageEvent('message', { data: JSON.stringify(msg) }))
    const { map, ownTokens, semMarca } = pagina.getState()
    if (map !== undefined) memoria = rememberSnapshot(memoria, map, ownTokens ?? [], (agora += 1000), semMarca)
    return undefined
  })
  const listen = vi.fn(async (nome: string, handler: (event: { payload: unknown }) => void) => {
    ouvintes.set(nome, handler)
    return () => undefined
  })
  const bridge = createHostBridge({ invoke, listen, getMap: () => mapa, applyMove: vi.fn(), applyDoor: vi.fn(), ...deps })
  await bridge.start()
  bridge.setTableScene(comeco.id)
  const pede = (clientId: string, msg: object): void => ouvintes.get('net:message')?.({ payload: { clientId, msg } })
  pede('c-ana', { type: 'join', code: ROOM.code, name: 'Ana' })
  bridge.assignToken(bridge.players()[0]?.playerId ?? '', ANA)
  pede('c-tv', { type: 'join', code: ROOM.code, name: 'Tela da mesa', role: 'table', tableKey: bridge.tableKey() })
  bridge.notifyBatalhaChanged()
  const saiuPara = (para: string, desde = 0) => fio.slice(desde).flatMap((envio) => (envio.para === para ? [envio.msg] : []))
  return {
    muda: (novo: MapData) => {
      const desde = fio.length
      mapa = novo
      bridge.notifyBatalhaChanged()
      return { ana: saiuPara('c-ana', desde), tv: saiuPara('c-tv', desde) }
    },
    tudo: () => JSON.stringify(saiuPara('c-ana')),
    tela: (): MapData => {
      const { map } = pagina.getState()
      if (map === undefined) throw new Error('a página deveria ter o mapa')
      return map
    },
    contornos: () => [...memoria.ghosts.keys()],
  }
}

describe('a luz de quem ela não vê', () => {
  const LANTERNA = 'lanterna-do-capataz'
  /** O capataz com a lanterna que se vê de longe: longe demais para ela ver a ficha. `null` = fora da cena. */
  const patio = (x: number | null): MapData => ({
    ...createEmptyMap('m-patio', 'Pátio', 60, 10, 50),
    tokens: [ficha(ANA, 125, 125), ...(x === null ? [] : [ficha('capataz', x, 125)])],
    lights: x === null ? [] : [{ id: LANTERNA, x, y: 125, radius: 150, color: '#ffcc66', intensity: 1, attachedTokenId: 'capataz', vistaDeLonge: true }],
  })

  it.each([false, true])('batalha %s: o id é outro a cada vez que ela aparece, o mesmo enquanto está na tela, e nenhum é o de sempre', async (batalha) => {
    const { muda, tela, tudo } = await sala(patio(null), { getBatalha: () => batalha })
    const luz = (x: number | null): string | undefined => {
      muda(patio(x))
      expect(tela().tokens.map((t) => t.id)).toEqual([ANA])
      return tela().lights[0]?.id
    }
    const primeira = luz(2025)
    expect(primeira).toBeDefined()
    expect(luz(2075)).toBe(primeira)
    expect(luz(null)).toBeUndefined()
    const segunda = luz(2025)
    expect(segunda).toBeDefined()
    expect(segunda).not.toBe(primeira)
    for (const isca of [LANTERNA, idOpaco(LANTERNA), 'capataz', 'solta:']) expect(tudo()).not.toContain(isca)
  })
})

describe('o contorno "há 2 s"', () => {
  const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
  const cantos = caixa(600, 150, 800, 300)
  const paredes = cantos.map((p, i): Wall => ({ id: `w${i}`, x1: p.x, y1: p.y, x2: cantos[(i + 1) % 4].x, y2: cantos[(i + 1) % 4].y, blocksLight: true, blocksMove: true, door: null, regionId: 'sala' }))
  const secreta: Region = { id: 'sala', points: cantos, tag: '', fillColor: '#000000', fillPattern: 'solid', data: {}, secret: true }
  const cena = (zeca: Partial<Token>): MapData => ({
    ...createEmptyMap('m-cena', 'Cena', 60, 20, 50),
    tokens: [ficha(ANA, 225, 225), ficha('zeca', 525, 225, zeca)],
    regions: [secreta],
    walls: paredes,
    concealZones: [{ id: 'zona', name: '', revealed: false, points: caixa(450, 400, 600, 550) }],
  })
  const AVISO = 'ficha.semMarca'

  it.each([
    ['entrou numa sala secreta fechada', { x: 700, y: 225 }],
    ['entrou numa zona oculta', { x: 525, y: 475 }],
    ['o mestre a escondeu', { hidden: true }],
  ])('%s: some sem contorno; de volta à vista, andando para longe, ele aparece como sempre', async (_caso, escondida) => {
    const { muda, contornos } = await sala(cena({}))
    const some = muda(cena(escondida))
    // O recado vem antes da tela em que ela já não está. A TV também o recebe.
    expect(some.ana[0]).toEqual({ type: AVISO, tokenIds: ['zeca'] })
    expect(some.tv[0]).toEqual({ type: AVISO, tokenIds: ['zeca'] })
    expect(contornos()).toEqual([])
    muda(cena({}))
    expect(muda(cena({ x: 2500, y: 900 })).ana.map((m) => m.type)).not.toContain(AVISO)
    expect(contornos()).toEqual(['zeca'])
  })

  it.each([
    ['andou para fora da visão', { x: 2500, y: 900 }],
    ['subiu de andar', { piso: 1 }],
  ])('%s: o contorno fica, e nada diz que o mestre a escondeu', async (_caso, novo) => {
    const { muda, contornos } = await sala(cena({}))
    expect(muda(cena(novo)).ana.map((m) => m.type)).not.toContain(AVISO)
    expect(contornos()).toEqual(['zeca'])
  })
})

describe('a arma da mochila dela', () => {
  /** O número só existe na bala: é a isca do dano. */
  const REGRA_DA_BALA: RegraDaVaga = { bala: { modo: 'soma', valor: 4747 } }
  const BALA = idNoAcervoDoVerbete('vb-bala')
  const pente = (balaId: string): PenteDaVaga => ({ balaId, n: 3, nome: 'ISCA-BALA', regra: REGRA_DA_BALA })
  const arma = (id: string, nome: string, extra: Partial<CarriedItem>): CarriedItem => ({
    id,
    nome,
    tipo: 'fogo',
    equipado: true,
    regra: { ataque: { dano: 20, soma: 'percepcao', acao: 'Ação Simples', alvos: 1 }, pente: { capacidade: 6, aceita: [BALA], recarga: { acao: 'Ação Simples', rodadas: 0 } } },
    ...extra,
  })
  const MOCHILA: CarriedItem[] = [
    // A arma é de um verbete; a pistola é comum, e a bala dentro dela é que é.
    arma('v-rifle', 'ISCA-RIFLE', { itemId: idNoAcervoDoVerbete('vb-rifle'), doVerbete: { verbeteId: 'vb-rifle' }, pente: pente('item_bala-comum') }),
    arma('v-pistola', 'Pistola', { itemId: 'item_pistola', municoes: [{ itemId: BALA, nome: 'ISCA-BALA' }], pente: pente(BALA) }),
  ]
  /** Com um texto que o mestre ainda não mostrou. */
  const verbete = (id: string, titulo: string): [string, Verbete] => [
    id,
    { ...verbeteNovo('item', titulo, { campanhas: ['camp'] }), id, formas: [{ id: 'f', nome: '', resumo: '', imagens: [], secoes: [{ id: 's', titulo: '', segredo: false, texto: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'ISCA-TEXTO' }] }] } }] }], formaAtivaId: 'f' },
  ]
  const verbetes = new Map([verbete('vb-rifle', 'ISCA-RIFLE'), verbete('vb-bala', 'ISCA-BALA')])
  const mochilaCom = async (sabeONomeDe: readonly string[]) => {
    const revelado = comRevelacoes(reveladoVazio(), sabeONomeDe.map((id) => ({ alvo: alvoDoVerbete(id), para: 'todos' as const, so: 'nomeERetrato' as const })), '2026-12-28T10:00:00.000Z')
    const preludio = montarPreludioDaMesa({ campanhaId: 'camp', verbetes, revelados: new Map([['camp', { revelado }]]), imagemDe: () => null })
    // A mochila como a mesa do mestre a guarda: o item do verbete que ninguém conhece já é "Item desconhecido", com o de verdade dentro.
    const naMesa = MOCHILA.map((vaga) => itemEmDia(vaga, (id) => (sabeONomeDe.includes(id) ? 'soNome' : 'esconde')))
    const { tela, tudo } = await sala({ ...createEmptyMap('m', 'M', 20, 20, 50), tokens: [ficha(ANA, 225, 225, { mochila: naMesa })] }, { getPreludio: () => preludio, getBatalha: () => true })
    const mochila = tela().tokens.find((t) => t.id === ANA)?.mochila ?? []
    return { tudo: tudo(), mochila, armas: armasDe({ ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Ana'), mochila }) }
  }

  it('verbetes ocultos: nem o nome nem o dano da arma e da bala saem; a pistola segue com as balas contadas', async () => {
    const { tudo, mochila, armas } = await mochilaCom([])
    expect(tudo).not.toContain('ISCA')
    expect(tudo).not.toContain('4747')
    expect(mochila.map((vaga) => [vaga.nome, vaga.pente?.n])).toEqual([['Item desconhecido', undefined], ['Pistola', 3]])
    expect(armas.map((a) => [a.nome, a.pente?.n])).toEqual([['Pistola', 3]])
  })

  it('só com os nomes: ela lê como se chamam, e a arma não aparece na batalha com o dano, nem a bala', async () => {
    const { tudo, mochila, armas } = await mochilaCom(['vb-rifle', 'vb-bala'])
    expect(tudo).not.toContain('4747')
    expect(mochila.map((vaga) => [vaga.nome, vaga.regra === undefined, vaga.pente?.nome])).toEqual([['ISCA-RIFLE', true, undefined], ['Pistola', false, 'ISCA-BALA']])
    expect(armas.map((a) => a.nome)).toEqual(['Pistola'])
  })
})

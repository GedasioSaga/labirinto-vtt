/**
 * O GRUPO NO REMENDO (`partyTokens` no `patch`): a lista das fichas de colega com rosto viajava fora do remendo, e
 * todo colega que cruzava a metade do raio (vira vulto, volta a ter rosto) mandava a tela inteira a quem o via.
 *
 * O segredo do mestre vale mais que a economia. Duas mesas iguais correm o mesmo roteiro, com o mestre de verdade e
 * páginas de verdade: numa a página avisa que lê o grupo no remendo; na outra o aviso se perde no caminho, e ela só
 * recebe telas inteiras, como sempre. A cada passo:
 *  - tudo o que saiu no remendo está, igual, na tela inteira que a outra mesa mandou no mesmo passo;
 *  - as duas mandam o mesmo tanto de mensagens (uma a mais diria que algo se mexeu onde ele não vê);
 *  - a tela montada na página é a mesma.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { decodeExploration, encodeExploration, type ExploredWire } from '../lib/exploration'
import { createEmptyMap } from '../lib/mapFactory'
import type { TerrenoAlto } from '../lib/terrenoAlto'
import { createHostSession, type HostResult, type HostWorld } from '../net/hostSession'
import type { HostMessage } from '../net/protocol'
import { applyExploredEdits, type MapPatch, type TokenListPatch } from '../net/viewPatch'
import type { ConcealZone, FloorPiece, MapData, Token, Wall } from '../types/map'
import { createPlayerConnection, type PlayerConnection, type SocketLike, type StorageLike } from './playerConnection'

const CODE = 'ABC123'
/** Vulto começa na metade: a ficha de colega a mais de 250 px chega sem rosto. */
const RAIO = 500
/** Passa do intervalo mínimo entre duas trocas de vista do mesmo jogador. */
const ENTRE_TROCAS_DE_VISTA_MS = 1_000
/** De quanto em quanto o relógio anda até a página abrir outro socket depois da queda. */
const PASSO_DA_VOLTA_MS = 100

type Nome = 'Ana' | 'Bia' | 'Caio' | 'Duda'
type Inteira = Extract<HostMessage, { type: 'snapshot' }>
type Remendo = Extract<HostMessage, { type: 'patch' }>

class SocketDaMesa implements SocketLike {
  readyState = 0
  saida: string[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  constructor(readonly clientId: string) {}
  send(data: string): void {
    this.saida.push(data)
  }
  close(): void {
    this.readyState = 3
  }
  abre(): void {
    this.readyState = 1
    this.onopen?.(new Event('open'))
  }
  recebe(data: string): void {
    this.onmessage?.(new MessageEvent('message', { data }))
  }
  cai(): void {
    this.readyState = 3
    this.onclose?.(new CloseEvent('close', { code: 1006 }))
  }
}

function memoriaDoAparelho(): StorageLike {
  const guardado = new Map<string, string>()
  return { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => void guardado.set(k, v), removeItem: (k) => void guardado.delete(k) }
}

function ficha(id: string, x: number, y: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null, ...extra }
}

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

const PASSARELA: FloorPiece = { id: 'passarela', shape: { kind: 'rect', cx: 300, cy: 100, w: 500, h: 80 }, op: 'add', modifiers: {}, piso: 1 }

/** Em volta de (300, 300): a ficha do mestre some com a zona; a de jogador, não. */
const ZONA_SOBRE_O_GUARDA: ConcealZone = { id: 'z-guarda', name: 'Zona', revealed: false, points: [{ x: 270, y: 270 }, { x: 330, y: 270 }, { x: 330, y: 330 }, { x: 270, y: 330 }] }

/**
 * 30x30 casas de 40 px. A Ana fica parada em (100, 100); o muro em x = 600 esconde o resto do salão: `espreita` e
 * `sala-escondida` estão atrás dele. O `traidor` está ao lado da Ana, mas o mestre o escondeu.
 */
const SALAO: MapData = {
  ...createEmptyMap('m-salao', 'Salao', 30, 30, 40),
  floor: [PASSARELA],
  walls: [parede('muro', 600, 0, 600, 1200), parede('sala-escondida', 900, 400, 1100, 400)],
  tokens: [
    ficha('f-ana', 100, 100),
    ficha('f-bia', 200, 100),
    ficha('f-caio', 150, 200),
    ficha('f-duda', 250, 200),
    ficha('guarda', 300, 300),
    ficha('traidor', 120, 300, { hidden: true }),
    ficha('espreita', 900, 300),
  ],
}
const CRIPTA: MapData = { ...createEmptyMap('m-cripta', 'Cripta', 30, 30, 40), tokens: [ficha('coisa-da-cripta', 300, 300)] }

/** O que nunca pode aparecer em mensagem nenhuma de cada um. Só a Bia passa para trás do muro. */
const ATRAS_DO_MURO = /traidor|espreita|sala-escondida/
const SEGREDO_PARA: Readonly<Record<Nome, RegExp>> = { Ana: ATRAS_DO_MURO, Bia: /traidor/, Caio: ATRAS_DO_MURO, Duda: ATRAS_DO_MURO }

interface Lugar {
  clientId: string
  socket: SocketDaMesa
  storage: StorageLike
  conexao: PlayerConnection
  playerId: string
  /** As mensagens deste passo, como o mestre as mandou. */
  doPasso: HostMessage[]
  /** A próxima tela se perde no caminho (fila do cliente cheia). */
  perderProxima: boolean
}

function abrirMesa(soTelaInteira: boolean) {
  let ids = 0
  let sockets = 0
  let batalha = false
  const host = createHostSession({ code: CODE, visionRadius: RAIO, now: () => Date.now(), randomId: () => `id-${(ids += 1)}`, patchMinSnapshotLength: 0, getBatalha: () => batalha })
  let salao = SALAO
  let cripta = CRIPTA
  const mundo = (): HostWorld => ({ open: { sceneId: 's-salao', name: 'Salao', map: salao }, background: [{ sceneId: 's-cripta', name: 'Cripta', map: cripta }] })
  const lugares = new Map<Nome, Lugar>()
  /** O que saiu para conexão que não é a de ninguém agora: a aba velha de quem abriu outra. */
  const paraAbasVelhas: string[] = []

  const entrega = (r: HostResult): void => {
    for (const { clientId, msg } of r.outbound) {
      const lugar = [...lugares.values()].find((l) => l.clientId === clientId)
      if (lugar === undefined) {
        paraAbasVelhas.push(msg.type)
        continue
      }
      if (msg.type === 'welcome') lugar.playerId = msg.playerId
      if (lugar.perderProxima && (msg.type === 'patch' || msg.type === 'snapshot')) {
        lugar.perderProxima = false
        continue
      }
      lugar.doPasso.push(msg)
      lugar.socket.recebe(JSON.stringify(msg))
    }
  }
  /** O que as páginas mandaram chega ao mestre, e a resposta volta. */
  const escoa = (): void => {
    for (const lugar of lugares.values()) {
      for (let texto = lugar.socket.saida.shift(); texto !== undefined; texto = lugar.socket.saida.shift()) {
        // A página desta mesa é a de antes do remendo: o aviso não chega, e o mestre só manda telas inteiras.
        if (soTelaInteira && texto.includes('"view.patches"')) continue
        entrega(host.handleMessage(lugar.clientId, texto, mundo()))
      }
    }
  }
  const difunde = (): void => {
    entrega(host.broadcast(mundo()))
    entrega(host.partyUpdates(mundo()))
    escoa()
  }
  const doLugar = (nome: Nome): Lugar => {
    const lugar = lugares.get(nome)
    if (lugar === undefined) throw new Error(`${nome} não está na mesa`)
    return lugar
  }
  /** Página nova (primeira entrada, F5 ou outra aba), com a memória do aparelho de antes. `digitado`: o nome na entrada. */
  const abrePagina = (nome: Nome, digitado: string = nome): void => {
    const storage = lugares.get(nome)?.storage ?? memoriaDoAparelho()
    const abertos: SocketDaMesa[] = []
    const conexao = createPlayerConnection({
      url: 'ws://host/ws',
      code: CODE,
      name: digitado,
      storage,
      createSocket: () => {
        const socket = new SocketDaMesa(`c-${nome}-${(sockets += 1)}`)
        abertos.push(socket)
        // A volta de queda abre outro socket sozinha: o lugar passa a ser ele.
        const lugar = lugares.get(nome)
        if (lugar !== undefined) Object.assign(lugar, { socket, clientId: socket.clientId })
        return socket
      },
    })
    const socket = abertos[0]
    if (socket === undefined) throw new Error('socket não criado')
    lugares.set(nome, { clientId: socket.clientId, socket, storage, conexao, playerId: lugares.get(nome)?.playerId ?? '', doPasso: [], perderProxima: false })
    socket.abre()
    escoa()
  }

  return {
    abrePagina,
    difunde,
    daFicha(nome: Nome, tokenId: string): void {
      entrega(host.assignToken(doLugar(nome).playerId, tokenId))
      difunde()
    },
    mexe(noSalao: (map: MapData) => MapData, naCripta: (map: MapData) => MapData = (map) => map): void {
      salao = noSalao(salao)
      cripta = naCripta(cripta)
      difunde()
    },
    ligaBatalha(ligada: boolean): void {
      batalha = ligada
      difunde()
    },
    sai(nome: Nome): void {
      const { clientId, conexao } = doLugar(nome)
      conexao.close()
      entrega(host.disconnect(clientId))
      difunde()
    },
    expulsa(nome: Nome): void {
      entrega(host.kick(doLugar(nome).clientId))
      difunde()
    },
    /** O jogador troca a cena que olha, pela ficha que tem nela. */
    olha(nome: Nome, tokenId: string): void {
      if (!doLugar(nome).conexao.switchView(tokenId)) throw new Error(`${nome} não pôde olhar ${tokenId}`)
      escoa()
    },
    /** O mestre responde "É ela": quem entrou como `nova` é a pessoa que era `antes`. */
    ehEla(nova: Nome, antes: Nome): void {
      entrega(host.confirmReturn(doLugar(nova).playerId, doLugar(antes).playerId, mundo()))
      escoa()
    },
    /** A rede cai: a página fica com a tela de antes e tenta voltar sozinha. */
    cai(nome: Nome): void {
      const { clientId, socket } = doLugar(nome)
      entrega(host.disconnect(clientId))
      socket.cai()
      difunde()
    },
    /** O socket que a página abriu sozinha depois da queda ainda não entrou na sala. */
    tentaVoltar: (nome: Nome): boolean => doLugar(nome).socket.readyState === 0,
    volta(nome: Nome): void {
      doLugar(nome).socket.abre()
      escoa()
      difunde()
    },
    perdeProxima(nome: Nome): void {
      doLugar(nome).perderProxima = true
    },
    /** O que saiu para cada um desde a última leitura. */
    leMensagens(): Map<Nome, HostMessage[]> {
      return new Map([...lugares].map(([nome, lugar]) => [nome, lugar.doPasso.splice(0)]))
    },
    tela(nome: Nome): unknown {
      // O `rev` conta os envios e os pedidos de tela: é a única coisa que pode ser outra.
      const { rev: _rev, ...resto } = doLugar(nome).conexao.getState()
      return peloFio(embaixoEmBlocos(resto))
    },
    grupo: (nome: Nome): string[] => doLugar(nome).conexao.getState().partyTokens ?? [],
    mapaNaTela: (nome: Nome): string | undefined => doLugar(nome).conexao.getState().map?.id,
    paraAbasVelhas: (): string[] => paraAbasVelhas.splice(0),
    lugarDeAgora: (nome: Nome): string | undefined => doLugar(nome).conexao.getState().place,
  }
}
type Mesa = ReturnType<typeof abrirMesa>

const peloFio = (valor: unknown): unknown => (valor === undefined ? undefined : JSON.parse(JSON.stringify(valor)))

// ------------------------------------------------------------------ a conferência do fio

/** Cada ficha que o remendo leva é a da tela inteira; a que ele tira, a página já tinha. */
function conferirFichas(remendo: TokenListPatch, agora: readonly Token[], antes: readonly Token[]): void {
  for (const mudanca of remendo.change) {
    const naInteira = agora.find((t) => t.id === mudanca.id)
    expect(naInteira, `a ficha ${mudanca.id} não está na tela inteira`).toBeDefined()
    expect(peloFio(naInteira)).toMatchObject(Object(peloFio('token' in mudanca ? mudanca.token : mudanca.set)))
  }
  expect(antes.map((t) => t.id)).toEqual(expect.arrayContaining(remendo.remove))
  if (remendo.order !== undefined) expect(remendo.order).toEqual(agora.map((t) => t.id))
}

function conferirMapa(remendo: MapPatch, agora: MapData, antes: MapData): void {
  expect(peloFio(agora)).toMatchObject(Object(peloFio(remendo.set)))
  if (remendo.tokens !== undefined) conferirFichas(remendo.tokens, agora.tokens, antes.tokens)
  const [listasDeAgora, listasDeAntes] = [new Map<string, unknown>(Object.entries(agora)), new Map<string, unknown>(Object.entries(antes))]
  for (const [campo, itens] of Object.entries(remendo.items ?? {})) {
    expect(peloFio(listasDeAgora.get(campo))).toEqual(expect.arrayContaining(itens.change.map(peloFio)))
    for (const id of itens.remove) expect(peloFio(listasDeAntes.get(campo))).toEqual(expect.arrayContaining([expect.objectContaining({ id })]))
  }
}

/** Nada no remendo que a tela inteira do mesmo passo não entregasse. Campo que esta conta não conhece reprova. */
function conferirRemendo(remendo: Remendo, inteira: Inteira, antes: Inteira): void {
  // Os trechos do explorado são texto cortado: quem os confere é a igualdade da tela montada.
  const { type: _tipo, rev: _rev, base: _base, map, alto, exploredEdits: _trechos, vision, explored, ownTokens, concealed, partyTokens, porAtravessar, olhares, ondas, caminhos, ...desconhecido } = remendo
  expect(desconhecido).toEqual({})
  if (map !== undefined) conferirMapa(map, inteira.map, antes.map)
  if (alto !== undefined) {
    const { inteiro, acima, mapaDeBaixo, visaoDeBaixo, ocultoDeBaixo, altura, exploradoDeBaixo, trechosDeBaixo, ...resto } = alto
    expect(resto).toEqual({})
    const [embaixo, embaixoAntes] = [inteira.alto?.abaixo, antes.alto?.abaixo]
    if (inteiro !== undefined) expect(peloFio(inteiro)).toEqual(peloFio(inteira.alto ?? {}))
    if (acima !== undefined) conferirFichas(acima, inteira.alto?.acima ?? [], antes.alto?.acima ?? [])
    if (mapaDeBaixo !== undefined) {
      if (embaixo === undefined || embaixoAntes === undefined) throw new Error('mapa do piso de baixo para quem não o tem')
      conferirMapa(mapaDeBaixo, embaixo.map, embaixoAntes.map)
    }
    if (visaoDeBaixo !== undefined) expect(peloFio(visaoDeBaixo)).toEqual(peloFio(embaixo?.vision))
    if (ocultoDeBaixo !== undefined) expect(peloFio(ocultoDeBaixo)).toEqual(peloFio(embaixo?.concealed))
    if (altura !== undefined) expect(altura).toBe(embaixo?.altura)
    if (exploradoDeBaixo !== undefined) expect(peloFio(exploradoDeBaixo)).toEqual(peloFio(embaixo?.explored))
    // Os trechos em cima da lembrança de antes dão a da tela inteira, letra por letra.
    if (trechosDeBaixo !== undefined) expect(embaixoAntes?.explored === undefined ? null : applyExploredEdits(embaixoAntes.explored, trechosDeBaixo)).toEqual(embaixo?.explored)
  }
  const iguais: [string, unknown, unknown][] = [
    ['vision', vision, inteira.vision],
    ['explored', explored, inteira.explored],
    ['ownTokens', ownTokens, inteira.ownTokens],
    ['concealed', concealed, inteira.concealed],
    ['partyTokens', partyTokens, inteira.partyTokens ?? []],
    ['porAtravessar', porAtravessar, inteira.porAtravessar ?? []],
    ['olhares', olhares, inteira.olhares ?? []],
    ['ondas', ondas, inteira.ondas ?? []],
    ['caminhos', caminhos, inteira.caminhos ?? null],
  ]
  for (const [campo, doRemendo, daInteira] of iguais) if (doRemendo !== undefined) expect(peloFio(doRemendo), campo).toEqual(peloFio(daInteira))
}

function emBlocos(explored: ExploredWire): ExploredWire {
  const exp = decodeExploration(explored)
  if (exp === null) throw new Error('explorado que não se lê')
  return encodeExploration(exp)
}

/** A página de antes do remendo recebe o explorado no formato de antes, e a de hoje também até avisar: para comparar, os dois em blocos. */
const comBlocos = (msg: HostMessage): HostMessage => (msg.type === 'snapshot' ? embaixoEmBlocos({ ...msg, explored: emBlocos(msg.explored) }) : msg)

function embaixoEmBlocos<T extends { alto?: TerrenoAlto }>(tela: T): T {
  const abaixo = tela.alto?.abaixo
  return abaixo?.explored === undefined ? tela : { ...tela, alto: { ...tela.alto, abaixo: { ...abaixo, explored: emBlocos(abaixo.explored) } } }
}

const semRev = (msg: HostMessage): unknown => ('rev' in msg ? { ...msg, rev: 0 } : msg)

/** Um passo do roteiro nas duas mesas, com tudo conferido. Devolve o que cada um recebeu na mesa do remendo. */
function criarConferencia(doRemendo: Mesa, daInteira: Mesa) {
  const ultimaInteira = new Map<Nome, Inteira>()
  return (passo: string, faz: (mesa: Mesa) => void): Map<Nome, HostMessage[]> => {
    faz(doRemendo)
    faz(daInteira)
    const [novas, antigas] = [doRemendo.leMensagens(), daInteira.leMensagens()]
    for (const [nome, mensagens] of novas) {
      const esperadas = (antigas.get(nome) ?? []).map(comBlocos)
      const onde = `${passo}, ${nome}`
      expect(mensagens.map((m) => (m.type === 'patch' ? 'snapshot' : m.type)), onde).toEqual(esperadas.map((m) => m.type))
      mensagens.map(comBlocos).forEach((msg, i) => {
        const esperada = esperadas[i]
        if (esperada === undefined) return
        if (msg.type !== 'patch' || esperada.type !== 'snapshot') expect(peloFio(semRev(msg)), onde).toEqual(peloFio(semRev(esperada)))
        else {
          const antes = ultimaInteira.get(nome)
          if (antes === undefined) throw new Error(`${onde}: remendo antes da primeira tela`)
          conferirRemendo(msg, esperada, antes)
        }
        if (esperada.type === 'snapshot') ultimaInteira.set(nome, esperada)
      })
      expect(doRemendo.tela(nome), onde).toEqual(daInteira.tela(nome))
      // O que o mestre esconde não aparece em texto nenhum, no remendo nem na inteira.
      expect(JSON.stringify(mensagens), onde).not.toMatch(SEGREDO_PARA[nome])
    }
    return novas
  }
}

const moveNoSalao = (id: string, muda: Partial<Token>) => (mesa: Mesa): void => mesa.mexe((map) => ({ ...map, tokens: map.tokens.map((t) => (t.id === id ? { ...t, ...muda } : t)) }))
const semFicha = (id: string) => (map: MapData): MapData => ({ ...map, tokens: map.tokens.filter((t) => t.id !== id) })
const comFicha = (nova: Token) => (map: MapData): MapData => ({ ...map, tokens: [...map.tokens, nova] })

function duasMesas(nomes: readonly Nome[]) {
  const [doRemendo, daInteira] = [abrirMesa(false), abrirMesa(true)]
  const passo = criarConferencia(doRemendo, daInteira)
  passo('a mesa abre', (mesa) => {
    for (const nome of nomes) mesa.abrePagina(nome)
    for (const nome of nomes) mesa.daFicha(nome, `f-${nome.toLowerCase()}`)
  })
  return { doRemendo, daInteira, passo }
}

const telasDe = (mensagens: Map<Nome, HostMessage[]>, nome: Nome): string[] => (mensagens.get(nome) ?? []).map((m) => m.type).filter((t) => t === 'patch' || t === 'snapshot')

describe('o grupo no remendo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('SEGREDO: em todo o roteiro, o remendo não leva nada que a tela inteira não levaria, e o grupo na tela é o mesmo', () => {
    const { doRemendo, passo } = duasMesas(['Ana', 'Bia', 'Caio'])
    expect(doRemendo.grupo('Ana')).toEqual(['f-bia', 'f-caio'])

    // O colega cruza a metade do raio nos dois sentidos: antes, duas telas inteiras; agora, dois remendos.
    const virouVulto = passo('a Bia vira vulto', moveNoSalao('f-bia', { x: 450 }))
    expect(telasDe(virouVulto, 'Ana')).toEqual(['patch'])
    expect(doRemendo.grupo('Ana')).toEqual(['f-caio'])
    const voltou = passo('a Bia volta a ter rosto', moveNoSalao('f-bia', { x: 200 }))
    expect(telasDe(voltou, 'Ana')).toEqual(['patch'])
    expect(doRemendo.grupo('Ana')).toEqual(['f-bia', 'f-caio'])

    passo('a Bia some atrás do muro', moveNoSalao('f-bia', { x: 800 }))
    expect(doRemendo.grupo('Ana')).toEqual(['f-caio'])
    expect(telasDe(passo('a Bia anda lá atrás', moveNoSalao('f-bia', { x: 840 })), 'Ana')).toEqual([])
    passo('a Bia volta', moveNoSalao('f-bia', { x: 200 }))

    for (const publicName of ['Mercador', '', null]) {
      passo(`disfarçada: ${String(publicName)}`, moveNoSalao('f-bia', { publicName }))
      expect(doRemendo.grupo('Ana')).toEqual(['f-caio'])
      passo('sem o disfarce', moveNoSalao('f-bia', { publicName: undefined }))
      expect(doRemendo.grupo('Ana')).toEqual(['f-bia', 'f-caio'])
    }
    passo('o mestre esconde a Bia', moveNoSalao('f-bia', { hidden: true }))
    expect(doRemendo.grupo('Ana')).toEqual(['f-caio'])
    passo('a Bia anda escondida', moveNoSalao('f-bia', { x: 240 }))
    passo('o mestre mostra a Bia', moveNoSalao('f-bia', { hidden: false }))
    passo('uma zona oculta cobre o guarda enquanto a Bia cruza o meio do raio', (mesa) =>
      mesa.mexe((map) => ({ ...map, concealZones: [ZONA_SOBRE_O_GUARDA], tokens: map.tokens.map((t) => (t.id === 'f-bia' ? { ...t, x: 450 } : t)) })),
    )
    passo('o guarda anda dentro da zona', moveNoSalao('guarda', { x: 310 }))
    expect(JSON.stringify(doRemendo.tela('Ana'))).not.toContain('nome-guarda')
    passo('o mestre revela a zona', (mesa) => mesa.mexe((map) => ({ ...map, concealZones: [{ ...ZONA_SOBRE_O_GUARDA, revealed: true }] })))
    expect(JSON.stringify(doRemendo.tela('Ana'))).toContain('nome-guarda')
    passo('a Bia volta para perto', moveNoSalao('f-bia', { x: 240 }))

    passo('o mestre mexe só no que eles não veem', (mesa) => {
      moveNoSalao('traidor', { x: 160 })(mesa)
      moveNoSalao('espreita', { x: 940 })(mesa)
    })
    passo('a ordem das fichas troca', (mesa) => mesa.mexe((map) => ({ ...map, tokens: [...map.tokens].reverse() })))
    expect(doRemendo.grupo('Ana')).toEqual(['f-caio', 'f-bia'])

    passo('a Duda entra', (mesa) => mesa.abrePagina('Duda'))
    passo('a Duda ganha a ficha', (mesa) => mesa.daFicha('Duda', 'f-duda'))
    expect(doRemendo.grupo('Ana')).toEqual(['f-duda', 'f-caio', 'f-bia'])
    passo('a ficha da Duda passa ao Caio', (mesa) => mesa.daFicha('Caio', 'f-duda'))
    expect(doRemendo.grupo('Caio')).toEqual(['f-bia', 'f-ana'])
    passo('e volta', (mesa) => mesa.daFicha('Duda', 'f-duda'))

    passo('a Bia sobe de piso', moveNoSalao('f-bia', { piso: 1 }))
    expect(doRemendo.grupo('Ana')).toEqual(['f-duda', 'f-caio'])
    passo('a Bia anda lá em cima', moveNoSalao('f-bia', { x: 280 }))
    passo('a Bia desce', moveNoSalao('f-bia', { piso: undefined }))

    passo('o Caio vai para a Cripta', (mesa) => mesa.mexe(semFicha('f-caio'), comFicha(ficha('f-caio', 200, 200))))
    expect(doRemendo.grupo('Ana')).toEqual(['f-duda', 'f-bia'])
    expect(doRemendo.grupo('Caio')).toEqual([])
    passo('o Caio volta', (mesa) => mesa.mexe(comFicha(ficha('f-caio', 150, 200)), semFicha('f-caio')))

    passo('a batalha liga', (mesa) => mesa.ligaBatalha(true))
    passo('a Bia cai na batalha', moveNoSalao('f-bia', { conditions: ['caido'] }))
    passo('a Bia morre: o mestre tira a ficha', (mesa) => mesa.mexe(semFicha('f-bia')))
    expect(doRemendo.grupo('Ana')).toEqual(['f-duda', 'f-caio'])
    passo('a batalha acaba', (mesa) => mesa.ligaBatalha(false))

    passo('a Duda sai da mesa', (mesa) => mesa.sai('Duda'))
    passo('a Ana anda', moveNoSalao('f-ana', { x: 140 }))
    passo('o mestre tira o Caio da sala', (mesa) => mesa.expulsa('Caio'))
    expect(doRemendo.grupo('Ana')).not.toContain('f-caio')
    // O lugar de agora não se perde no remendo: sem ele a miniatura de "Lugares" congela.
    expect(doRemendo.lugarDeAgora('Ana')).toBeDefined()
  })

  it('remendo perdido, queda de rede e F5 no meio da troca: o grupo volta a ser o da tela inteira', () => {
    const { doRemendo, daInteira } = duasMesas(['Ana', 'Bia', 'Caio'])
    const nasDuas = (faz: (mesa: Mesa) => void): void => [doRemendo, daInteira].forEach(faz)
    const telasIguais = (onde: string): void => {
      for (const nome of ['Ana', 'Bia', 'Caio'] as const) expect(doRemendo.tela(nome), `${onde}, ${nome}`).toEqual(daInteira.tela(nome))
    }

    doRemendo.perdeProxima('Ana')
    nasDuas(moveNoSalao('f-bia', { x: 450 }))
    expect(doRemendo.grupo('Ana')).toEqual(['f-bia', 'f-caio'])
    // O remendo seguinte parte de uma tela que ela não tem: a página pede a inteira, que traz a lista certa.
    nasDuas(moveNoSalao('guarda', { x: 320 }))
    expect(doRemendo.grupo('Ana')).toEqual(['f-caio'])
    telasIguais('remendo perdido')

    nasDuas((mesa) => mesa.cai('Ana'))
    // O relógio é um só para as duas mesas: as duas páginas tentam voltar na mesma hora.
    while (!doRemendo.tentaVoltar('Ana')) vi.advanceTimersByTime(PASSO_DA_VOLTA_MS)
    nasDuas((mesa) => mesa.volta('Ana'))
    telasIguais('queda de rede')
    nasDuas(moveNoSalao('f-bia', { x: 200 }))
    expect(doRemendo.grupo('Ana')).toEqual(['f-bia', 'f-caio'])
    telasIguais('depois da queda')

    nasDuas((mesa) => {
      mesa.sai('Ana')
      mesa.abrePagina('Ana')
      mesa.difunde()
    })
    telasIguais('F5')
    doRemendo.leMensagens()
    nasDuas(moveNoSalao('f-bia', { x: 450 }))
    expect(telasDe(doRemendo.leMensagens(), 'Ana')).toEqual(['patch'])
    expect(doRemendo.grupo('Ana')).toEqual(['f-caio'])
    telasIguais('depois do F5')
  })

  it('ida e volta de cena pela troca de vista, e a segunda aba: o remendo parte da tela que a página tem', () => {
    const { doRemendo, daInteira, passo } = duasMesas(['Ana', 'Bia', 'Caio'])
    const nasDuas = (faz: (mesa: Mesa) => void): void => [doRemendo, daInteira].forEach(faz)
    passo('a Ana ganha uma ficha na Cripta', (mesa) => mesa.daFicha('Ana', 'coisa-da-cripta'))

    passo('a Ana olha a Cripta', (mesa) => mesa.olha('Ana', 'coisa-da-cripta'))
    passo('a Bia vira vulto enquanto a Ana olha a Cripta', moveNoSalao('f-bia', { x: 450 }))
    expect([doRemendo.mapaNaTela('Ana'), doRemendo.grupo('Ana')]).toEqual(['m-cripta', []])
    vi.advanceTimersByTime(ENTRE_TROCAS_DE_VISTA_MS)
    passo('a Ana volta a olhar o Salão', (mesa) => mesa.olha('Ana', 'f-ana'))
    expect([doRemendo.mapaNaTela('Ana'), doRemendo.grupo('Ana')]).toEqual(['m-salao', ['f-caio']])
    expect(telasDe(passo('a Bia volta a ter rosto', moveNoSalao('f-bia', { x: 200 })), 'Ana')).toEqual(['patch'])

    // Ida e volta sem nenhum envio no meio: o mestre não pode achar que a página segue na tela de antes da ida.
    vi.advanceTimersByTime(ENTRE_TROCAS_DE_VISTA_MS)
    passo('a Ana olha a Cripta de novo', (mesa) => mesa.olha('Ana', 'coisa-da-cripta'))
    vi.advanceTimersByTime(ENTRE_TROCAS_DE_VISTA_MS)
    passo('a Ana volta ao Salão', (mesa) => mesa.olha('Ana', 'f-ana'))
    expect(telasDe(passo('a Bia vira vulto outra vez', moveNoSalao('f-bia', { x: 450 })), 'Ana')).toEqual(['patch'])
    expect([doRemendo.mapaNaTela('Ana'), doRemendo.grupo('Ana')]).toEqual(['m-salao', ['f-caio']])
    passo('a Bia volta', moveNoSalao('f-bia', { x: 200 }))

    nasDuas((mesa) => mesa.paraAbasVelhas())
    passo('a Ana abre outra aba', (mesa) => mesa.abrePagina('Ana'))
    expect(telasDe(passo('a Bia vira vulto para a aba nova', moveNoSalao('f-bia', { x: 450 })), 'Ana')).toEqual(['patch'])
    expect(doRemendo.grupo('Ana')).toEqual(['f-caio'])
    // A aba velha só fica sabendo que parou: nem tela, nem remendo.
    for (const mesa of [doRemendo, daInteira]) expect(mesa.paraAbasVelhas()).toEqual(['session.replaced'])
  })

  it('"É ela" com a "Ana (2)" já jogando em outra cena: a página recebe a tela da Ana, e o remendo seguinte parte dela', () => {
    const { doRemendo, daInteira, passo } = duasMesas(['Ana', 'Bia'])
    passo('a Ana sai', (mesa) => mesa.sai('Ana'))
    // Outro aparelho, com o mesmo nome na entrada.
    passo('a outra Ana chega', (mesa) => mesa.abrePagina('Duda', 'Ana'))
    passo('o mestre põe a outra Ana na Cripta', (mesa) => mesa.daFicha('Duda', 'coisa-da-cripta'))
    expect(doRemendo.mapaNaTela('Duda')).toBe('m-cripta')

    passo('É ela', (mesa) => mesa.ehEla('Duda', 'Ana'))
    // A página antiga (só tela inteira) também: o conserto é do mestre.
    expect([daInteira.mapaNaTela('Duda'), doRemendo.mapaNaTela('Duda')]).toEqual(['m-salao', 'm-salao'])
    expect(telasDe(passo('a Bia vira vulto', moveNoSalao('f-bia', { x: 450 })), 'Duda')).toEqual(['patch'])
    expect([doRemendo.mapaNaTela('Duda'), doRemendo.grupo('Duda')]).toEqual(['m-salao', []])
  })

  it('controle: a conferência reprova o remendo com uma ficha, um colega ou um campo a mais', () => {
    const { doRemendo, daInteira } = duasMesas(['Ana', 'Bia', 'Caio'])
    const anterior = inteiraDaAna(daInteira, { x: 200 })
    moveNoSalao('f-bia', { x: 440 })(doRemendo)
    doRemendo.leMensagens()
    moveNoSalao('f-bia', { x: 200 })(doRemendo)
    const remendo = (doRemendo.leMensagens().get('Ana') ?? []).find((m): m is Remendo => m.type === 'patch')
    if (remendo === undefined) throw new Error('esperava um remendo')
    const inteira = inteiraDaAna(daInteira, { x: 200 })
    const tentar = (extra: object) => () => conferirRemendo({ ...remendo, ...extra }, inteira, anterior)
    expect(tentar({})).not.toThrow()
    expect(tentar({ partyTokens: [...(inteira.partyTokens ?? []), 'traidor'] })).toThrow()
    expect(tentar({ map: { set: {}, tokens: { change: [{ id: 'traidor', set: { x: 160 } }], remove: [] } } })).toThrow()
    expect(tentar({ map: { set: {}, tokens: { change: [], remove: ['espreita'] } } })).toThrow()
    expect(tentar({ sairam: ['f-bia'] })).toThrow()
  })
})

/** A tela inteira da Ana com a Bia em `para` (a mesa sem remendo a manda a cada mudança). */
function inteiraDaAna(mesa: Mesa, para: Partial<Token>): Inteira {
  moveNoSalao('f-bia', { x: 210 })(mesa)
  mesa.leMensagens()
  moveNoSalao('f-bia', para)(mesa)
  const inteira = (mesa.leMensagens().get('Ana') ?? []).find((m): m is Inteira => m.type === 'snapshot')
  if (inteira === undefined) throw new Error('esperava a tela inteira')
  return inteira
}

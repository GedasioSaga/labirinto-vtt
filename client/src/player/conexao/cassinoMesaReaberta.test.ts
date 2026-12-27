import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { criarSorteio } from '../../lib/jogosDeMesa/sorteio'
import { cassinoDaPeca } from '../../minigames/cassino/tipos'
import type { HostResult } from '../../net/hostSession'
import type { MapData, Prop, Token } from '../../types/map'
import type { PlayerConnection, SocketLike } from '../playerConnection'

/**
 * A MESA REABERTA COM ELA DENTRO DA MÁQUINA (27/12/2026), com a página, a sessão e o mapa de verdade: o mestre salva, fecha o
 * programa e retoma; ou a rede engole a resposta. Nenhum pedido dela fica sem resposta, e nenhuma ficha é cobrada duas vezes.
 */
vi.mock('../../regras/cassino/chave', () => ({ CASSINO_COM_JOGO: true }))
vi.mock('@tauri-apps/plugin-fs', () => ({ writeTextFile: vi.fn(), rename: vi.fn(), mkdir: vi.fn(), exists: vi.fn(async () => false), readTextFile: vi.fn(async () => Promise.reject(new Error('sem disco'))), readDir: vi.fn(async () => []), stat: vi.fn(async () => ({ mtime: null })), remove: vi.fn(), copyFile: vi.fn() }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p.slice(0, p.lastIndexOf('/'))) }))

const { applyItemsInScene, useAdventureStore } = await import('../../stores/adventureStore')
const { useMapStore } = await import('../../stores/mapStore')
const { createEmptyMap } = await import('../../lib/mapFactory')
const { deserializeMap, serializeMap } = await import('../../lib/mapFile')
const { novoDesafio } = await import('../../lib/desafios')
const { createHostSession } = await import('../../net/hostSession')
const { createPlayerConnection } = await import('../playerConnection')
const { textoDaRecusaDoCassino } = await import('../estadoDoCassino')

const APOSTA = { valor: 1, linhas: 1 }
const ANA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 225, y: 225, size: 1, image: null }
const MAQUINA: Prop = { id: 'maq', src: '', x: 225, y: 175, width: 50, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'cacaNiquelAntigo' }
const salao = (): MapData => ({
  ...createEmptyMap('m', 'Salão', 1000, 1000, 50),
  tokens: [ANA],
  props: [MAQUINA],
  desafios: [{ ...novoDesafio('d1', 'cassino', { tipo: 'objeto', propId: 'maq' }), minigame: cassinoDaPeca('antigo') }],
  cassino: { contas: [{ de: 'ana', nome: 'Ana', mentira: 100 }] },
})

class Fio implements SocketLike {
  readyState = 0
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  constructor(readonly id: string, private readonly leva: (id: string, texto: string) => void) {}
  /** Como na rede: a resposta nunca chega antes de o pedido sair. */
  send(texto: string): void {
    setTimeout(() => this.leva(this.id, texto), 0)
  }
  close(): void {
    this.readyState = 3
  }
}

let fechar: (() => void) | undefined

function mesa() {
  useMapStore.getState().loadMap(salao())
  let ids = 0
  let fio: Fio | undefined
  /** `chega`: o que ela manda alcança o mestre. `volta`: a resposta da máquina alcança a página (o resto da mesa segue de pé). */
  const rede = { chega: true, volta: true }
  const pedidos: Record<string, unknown>[] = []
  /** A aba dela: é por ela que a página volta ao mesmo lugar depois de uma queda. */
  const aba = new Map<string, string>()
  const mundo = () => ({ open: { sceneId: 's', name: 'Salão', map: useMapStore.getState().map }, background: [] })
  const sessao = (guardada: Partial<Parameters<typeof createHostSession>[0]> = {}) =>
    createHostSession({ code: 'PR12AB', visionRadius: 900, now: () => Date.now(), randomId: () => `id-${(ids += 1)}`, sorteioDoCassino: criarSorteio(2612), ...guardada })
  let s = sessao()
  const entrega = (r: HostResult): void => {
    if (r.applyItems !== undefined) applyItemsInScene(r.applyItems)
    for (const { clientId, msg } of r.outbound) if ((rede.volta || !msg.type.startsWith('cassino.')) && fio?.id === clientId && fio.readyState === 1) fio.onmessage?.(new MessageEvent('message', { data: JSON.stringify(msg) }))
  }
  const pagina: PlayerConnection = createPlayerConnection({
    url: 'ws://host/ws',
    code: 'PR12AB',
    name: 'Ana',
    storage: { getItem: (chave) => aba.get(chave) ?? null, setItem: (chave, valor) => void aba.set(chave, valor), removeItem: (chave) => void aba.delete(chave) },
    createSocket: () =>
      (fio = new Fio(`c-${(ids += 1)}`, (id, texto) => {
        const msg = JSON.parse(texto) as Record<string, unknown>
        if (String(msg.type).startsWith('cassino.')) pedidos.push(msg)
        if (rede.chega) entrega(s.handleMessage(id, texto, mundo()))
      })),
  })
  fechar = () => pagina.close()
  const abre = (): void => {
    if (fio === undefined) throw new Error('sem fio')
    fio.readyState = 1
    fio.onopen?.(new Event('open'))
    vi.advanceTimersByTime(1)
    entrega(s.broadcast(mundo()))
  }
  const cai = (): void => {
    if (fio === undefined) throw new Error('sem fio')
    fio.readyState = 3
    entrega(s.disconnect(fio.id))
    fio.onclose?.(new CloseEvent('close'))
  }
  const cassino = () => {
    const aberta = pagina.getState().cassino
    if (aberta === undefined) throw new Error('a máquina fechou')
    return aberta
  }
  abre()
  const id = pagina.getState().playerId
  if (id === undefined) throw new Error('não entrou')
  entrega(s.assignToken(id, 'ana'))
  entrega(s.broadcast(mundo()))
  if (!pagina.pedirCassino('d1')) throw new Error('não pediu a máquina')
  vi.advanceTimersByTime(1)
  pedidos.length = 0
  /** A puxada, e a resposta se a rede deixar. */
  const puxa = (): void => {
    if (!pagina.girarNoCassino(APOSTA)) throw new Error('o giro não saiu')
    vi.advanceTimersByTime(1)
  }
  return {
    pagina,
    rede,
    pedidos,
    cassino,
    puxa,
    cai,
    volta: () => {
      for (let i = 0; i < 60 && fio?.readyState !== 0; i++) vi.advanceTimersByTime(500)
      abre()
    },
    /** O mestre salva, fecha o programa, abre o arquivo e clica em "Retomar a mesa": outra sessão, com os lugares guardados. */
    reabre: (mexer: (map: MapData) => MapData = (map) => map, arquivo = serializeMap(useMapStore.getState().map)) => {
      const restoreSeats = s.savedSeats()
      cai()
      useAdventureStore.getState().reset()
      useMapStore.getState().loadMap(mexer(deserializeMap(arquivo)))
      s = sessao({ restoreSeats })
    },
    /** O arquivo do último Salvar. */
    salva: () => serializeMap(useMapStore.getState().map),
    /** As fichas dela no mapa do mestre. */
    fichas: () => useMapStore.getState().map.cassino?.contas?.[0]?.mentira,
    /** Um giro inteiro, com resposta: devolve quantas fichas ele mudou de verdade. */
    gira: () => {
      const antes = useMapStore.getState().map.cassino?.contas?.[0]?.mentira ?? 0
      puxa()
      const { giro, esperando } = cassino()
      if (giro === undefined || esperando) throw new Error('os rolos não param')
      return { pagou: giro.giro.premio - 1, mudou: (useMapStore.getState().map.cassino?.contas?.[0]?.mentira ?? 0) - antes }
    },
  }
}

beforeEach(() => {
  useAdventureStore.getState().reset()
  vi.useFakeTimers()
})
afterEach(() => {
  fechar?.()
  vi.useRealTimers()
})

it('o mestre reabre a mesa com ela na máquina: a página volta com as fichas certas, e o giro que estava no ar tem resposta', () => {
  const m = mesa()
  m.gira()
  // A puxada saiu com o programa já fechando: o mestre nunca a viu.
  m.rede.chega = false
  m.puxa()
  m.rede.chega = true
  const guardadas = m.fichas()
  m.reabre()
  m.volta()
  expect(m.cassino()).toMatchObject({ esperando: false, conta: { saldo: guardadas }, recusa: { motivo: 'reaberta' } })
  // Sem sair nem entrar de novo: a próxima puxada é uma puxada nova, contada uma vez.
  const { mudou, pagou } = m.gira()
  expect(mudou).toBe(pagou)
  expect(m.cassino()).toMatchObject({ conta: { saldo: m.fichas() }, encenar: true })
  expect(m.cassino().recusa).toBeUndefined()

  // Reabriu sem ela na frente da máquina: diz o que houve em vez de girar para sempre.
  m.reabre((map) => ({ ...map, tokens: [{ ...ANA, x: 825, y: 825 }] }))
  m.volta()
  expect(m.cassino()).toMatchObject({ esperando: false, recusa: { motivo: 'longe' } })
  m.puxa()
  expect(m.cassino()).toMatchObject({ esperando: false, recusa: { motivo: 'longe' } })
})

it('ela girou depois do último Salvar e o mestre reabre com a ficha longe ou sem a máquina: a tela mostra as fichas do mestre', () => {
  const casos: [string, string, (map: MapData) => MapData][] = [
    ['longe', 'Chegue mais perto', (map) => ({ ...map, tokens: [{ ...ANA, x: 825, y: 825 }] })],
    ['sumiu', 'não está mais no mapa', (map) => ({ ...map, props: [], desafios: [] })],
  ]
  for (const [motivo, oQueFazer, mexer] of casos) {
    useAdventureStore.getState().reset()
    const m = mesa()
    // O arquivo é de antes do giro: o mestre volta com 100 fichas, e a página ainda tem as de depois.
    const salvo = m.salva()
    m.gira()
    m.reabre(mexer, salvo)
    m.volta()
    expect(m.fichas()).toBe(100)
    expect(m.cassino(), motivo).toMatchObject({ esperando: false, conta: { saldo: 100 }, recusa: { motivo } })
    const aviso = textoDaRecusaDoCassino(m.cassino().recusa ?? { motivo: 'perdido' })
    expect(aviso).toContain('O mestre reabriu a mesa')
    expect(aviso).toContain(oQueFazer)
    expect(aviso).not.toContain('Nada foi gasto')
    m.puxa()
    expect(m.cassino(), 'e nada se cria nem se perde').toMatchObject({ esperando: false, conta: { saldo: 100 }, recusa: { motivo } })
    expect(m.fichas()).toBe(100)
    fechar?.()
  }
})

it('sem resposta, os rolos param sozinhos e a tela avisa; de novo, o mesmo giro não é cobrado duas vezes, com ou sem queda', () => {
  const m = mesa()
  const giros = () => m.pedidos.filter(({ type }) => type === 'cassino.girar').map(({ vez }) => vez)
  // O mestre contou o giro, e a resposta se perdeu.
  m.rede.volta = false
  m.puxa()
  const paga = m.fichas()
  vi.advanceTimersByTime(60_000)
  expect(m.cassino()).toMatchObject({ esperando: false, recusa: { motivo: 'semResposta' } })
  expect(giros().length, 'e para de repetir').toBeLessThanOrEqual(3)
  m.rede.volta = true
  m.puxa()
  expect(new Set(giros()), 'o mesmo número').toEqual(new Set([1]))
  expect(m.cassino()).toMatchObject({ esperando: false, encenar: true, conta: { saldo: paga } })
  expect(m.fichas()).toBe(paga)

  // A rede cai no meio do giro, com o mestre já tendo contado: para, avisa, e na volta mostra o que saiu.
  m.rede.volta = false
  m.puxa()
  m.cai()
  m.rede.volta = true
  const depois = m.fichas()
  vi.advanceTimersByTime(20_000)
  expect(m.cassino()).toMatchObject({ esperando: false, recusa: { motivo: 'semResposta' } })
  m.volta()
  expect(m.cassino()).toMatchObject({ encenar: true, giro: { vez: 2 }, conta: { saldo: depois } })
  expect(m.fichas()).toBe(depois)
})

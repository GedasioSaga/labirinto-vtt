/**
 * PONTE COM PÁGINAS, só para os testes: a ponte do mestre de verdade (`createHostBridge`) ligada às páginas de verdade
 * (`createPlayerConnection`), fio a fio, com a rede que cai e a página que volta. De mentira, só o Tauri do meio.
 * Prima da `mesaComQueda.fixture.ts`, que fala direto com a sessão: aqui entra o que mora na ponte (a conta, a cutscene).
 */
import { createHostBridge, type HostBridgeDeps } from '../../net/hostBridge'
import type { HostWorld } from '../../net/hostSession'
import { createPlayerConnection, type PlayerConnection, type PlayerConnectionOptions, type SocketLike, type StorageLike } from '../playerConnection'

const SALA = { code: 'AB12CD', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }

class SocketDaPonte implements SocketLike {
  readyState = 0
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  constructor(
    readonly id: string,
    readonly manda: (id: string, texto: string) => void,
  ) {}
  send(data: string): void {
    if (this.readyState === 1) this.manda(this.id, data)
  }
  close(): void {
    this.readyState = 3
  }
}

function memoria(): StorageLike {
  const data = new Map<string, string>()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) }
}

/** O `net_send` que saiu, lido sem confiar na forma. */
function lerEnvio(args: unknown): { para: string; tipo: string; msg: object } | null {
  if (typeof args !== 'object' || args === null || !('clientId' in args) || !('msg' in args)) return null
  const { clientId, msg } = args
  if (typeof clientId !== 'string' || typeof msg !== 'object' || msg === null || !('type' in msg) || typeof msg.type !== 'string') return null
  return { para: clientId, tipo: msg.type, msg }
}

export async function ponteComPaginas(world: () => HostWorld, extra: Partial<HostBridgeDeps> = {}) {
  const ouvintes = new Map<string, (event: { payload: unknown }) => void>()
  const sockets = new Map<string, SocketDaPonte>()
  const enviadas: { para: string; tipo: string; msg: object }[] = []
  const bridge = createHostBridge({
    invoke: async (cmd, args) => {
      if (cmd === 'net_start_room') return SALA
      const envio = cmd === 'net_send' ? lerEnvio(args) : null
      if (envio === null) return undefined
      // Com a fila do app ligada, a entrega é como na rede: só depois do gesto que a causou.
      if (extra.enviosEmFila === true) await Promise.resolve()
      enviadas.push(envio)
      const socket = sockets.get(envio.para)
      if (socket?.readyState === 1) socket.onmessage?.(new MessageEvent('message', { data: JSON.stringify(envio.msg) }))
      return undefined
    },
    listen: async (nome, ouvinte) => {
      ouvintes.set(nome, ouvinte)
      return () => undefined
    },
    getMap: () => world().open.map,
    getWorld: world,
    applyMove: () => undefined,
    applyDoor: () => undefined,
    ...extra,
  })
  await bridge.start()

  const pagina = (nome: string, conta?: PlayerConnectionOptions['conta']) => {
    const meus: SocketDaPonte[] = []
    const conexao: PlayerConnection = createPlayerConnection({
      url: 'ws://host/ws',
      code: SALA.code,
      name: nome,
      storage: memoria(),
      createSocket: () => {
        const socket = new SocketDaPonte(`c-${nome}-${meus.length + 1}`, (clientId, texto) => ouvintes.get('net:message')?.({ payload: { clientId, msg: JSON.parse(texto) } }))
        meus.push(socket)
        sockets.set(socket.id, socket)
        return socket
      },
      ...(conta === undefined ? {} : { conta }),
    })
    const atual = (): SocketDaPonte => {
      const socket = meus.at(-1)
      if (socket === undefined) throw new Error('sem socket')
      return socket
    }
    const abre = (): void => {
      atual().readyState = 1
      atual().onopen?.(new Event('open'))
    }
    return {
      conexao,
      estado: () => conexao.getState(),
      /** O id da conexão de agora: muda a cada volta. */
      clientId: () => atual().id,
      abre,
      /** A rede piscou: a página e o mestre viram a queda. */
      cai(): void {
        const socket = atual()
        socket.readyState = 3
        ouvintes.get('net:peer')?.({ payload: { clientId: socket.id, event: 'disconnected' } })
        socket.onclose?.(new CloseEvent('close'))
      },
      /** A rede voltou (`online`): a página tenta na hora, sem a espera crescente. */
      volta(): void {
        conexao.wake()
        abre()
      },
    }
  }

  return {
    bridge,
    pagina,
    /** Os tipos do que saiu para esta conexão, na ordem. */
    tiposPara: (clientId: string): string[] => enviadas.filter((envio) => envio.para === clientId).map((envio) => envio.tipo),
    /** Tudo o que esta conexão recebeu, num texto só: é onde se procura o que não podia ter ido. */
    tudoPara: (clientId: string): string => enviadas.filter((envio) => envio.para === clientId).map((envio) => JSON.stringify(envio.msg)).join('\n'),
    /** Uma mensagem escrita à mão, como a de uma página adulterada. */
    mandaCrua: (clientId: string, msg: Record<string, unknown>): void => ouvintes.get('net:message')?.({ payload: { clientId, msg } }),
    /** Uma mensagem do mestre escrita à mão: é onde se vê a página recusar a torta. */
    paraAPagina: (clientId: string, msg: Record<string, unknown>): void => void sockets.get(clientId)?.onmessage?.(new MessageEvent('message', { data: JSON.stringify(msg) })),
    esquecerEnviadas: (): void => void enviadas.splice(0),
  }
}

/**
 * MESA COM QUEDA, só para os testes: o mestre de verdade (`createHostSession`) ligado às páginas de verdade
 * (`createPlayerConnection`), com a rede que cai e a página que volta sozinha. O relógio é o falso do vitest.
 */
import { vi } from 'vitest'
import { createHostSession, type HostResult, type HostWorld } from '../../net/hostSession'
import { createPlayerConnection, reconnectDelayMs, type PlayerConnection, type SocketLike, type StorageLike } from '../playerConnection'

const CODE = 'AB12CD'
const PASSO_DO_FIO_MS = 10

class SocketDaMesa implements SocketLike {
  readyState = 0
  saida: string[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  /** Quando o fio fica livre para a mensagem seguinte (`fio.msPorMensagem`). */
  livreEm = 0
  constructor(readonly id: string) {}
  send(data: string): void {
    this.saida.push(data)
  }
  close(): void {
    this.readyState = 3
  }
}

function memoria(): StorageLike {
  const data = new Map<string, string>()
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) }
}

export interface PaginaDaMesa {
  /** A conexão da página de agora: o `recarrega` troca. */
  readonly conexao: PlayerConnection
  estado(): ReturnType<PlayerConnection['getState']>
  /** A rede piscou e a página viu. `mestreViu: false` = para o mestre a conexão ainda está de pé, e o que ele manda se perde. */
  cai(opcoes?: { mestreViu: boolean }): void
  /** O Wi-Fi some sem avisar: nada mais chega de um lado nem do outro, e o socket da página segue "aberto". O mestre já a deu como caída. */
  emudece(): void
  /** A volta sozinha, no tempo da primeira tentativa, com o mestre difundindo como a ponte faz. */
  volta(): void
  /** F5: a página some sem avisar e outra abre no mesmo aparelho. Só a memória do navegador passa de uma para a outra. */
  recarrega(): void
}

/** `quem`: o nome de cada jogadora e a ficha que o mestre dá a ela. */
export function mesaComQueda(mundo: HostWorld, quem: Readonly<Record<string, string>>, extra: Partial<Parameters<typeof createHostSession>[0]> = {}) {
  let ids = 0
  let aberturas = 0
  const sessao = (guardada: Partial<Parameters<typeof createHostSession>[0]> = {}) =>
    createHostSession({ code: CODE, visionRadius: 700, now: () => Date.now(), randomId: () => `id-${(ids += 1)}`, mesa: `mesa-${(aberturas += 1)}`, ...extra, ...guardada })
  let s = sessao()
  const sockets = new Map<string, SocketDaMesa>()
  const resultados: HostResult[] = []
  /** Quanto cada mensagem do mestre demora no fio dela, uma atrás da outra. 0 = chega na hora. */
  const fio = { msPorMensagem: 0 }

  const entrega = (r: HostResult): void => {
    resultados.push(r)
    for (const { clientId, msg } of r.outbound) {
      const socket = sockets.get(clientId)
      if (socket?.readyState !== 1) continue
      const chega = (): void => {
        if (socket.readyState === 1 && sockets.has(clientId)) socket.onmessage?.(new MessageEvent('message', { data: JSON.stringify(msg) }))
      }
      if (fio.msPorMensagem === 0) {
        chega()
        continue
      }
      socket.livreEm = Math.max(socket.livreEm, Date.now()) + fio.msPorMensagem
      setTimeout(chega, socket.livreEm - Date.now())
    }
  }
  /** O que as páginas mandaram chega ao mestre, e a resposta volta, até todas se calarem. */
  const escoa = (): void => {
    for (let mudou = true; mudou; ) {
      mudou = false
      for (const [id, socket] of [...sockets]) {
        for (let texto = socket.saida.shift(); texto !== undefined; texto = socket.saida.shift()) {
          mudou = true
          if (socket.readyState === 1) entrega(s.handleMessage(id, texto, mundo))
        }
      }
    }
  }

  const abrirPagina = (nome: string): PaginaDaMesa & { abre(): void } => {
    const meus: SocketDaMesa[] = []
    const storage = memoria()
    const liga = (): PlayerConnection =>
      createPlayerConnection({
        url: 'ws://host/ws',
        code: CODE,
        name: nome,
        storage,
        createSocket: () => {
          const socket = new SocketDaMesa(`c-${nome}-${meus.length + 1}`)
          meus.push(socket)
          sockets.set(socket.id, socket)
          return socket
        },
      })
    let conexao = liga()
    const atual = (): SocketDaMesa => {
      const socket = meus.at(-1)
      if (socket === undefined) throw new Error('sem socket')
      return socket
    }
    const abre = (): void => {
      atual().readyState = 1
      atual().onopen?.(new Event('open'))
      escoa()
    }
    return {
      get conexao() {
        return conexao
      },
      estado: () => conexao.getState(),
      abre,
      cai({ mestreViu } = { mestreViu: true }) {
        const socket = atual()
        socket.readyState = 3
        sockets.delete(socket.id)
        if (mestreViu) entrega(s.disconnect(socket.id))
        socket.onclose?.(new CloseEvent('close'))
        escoa()
      },
      emudece() {
        const socket = atual()
        sockets.delete(socket.id)
        entrega(s.disconnect(socket.id))
      },
      volta() {
        vi.advanceTimersByTime(reconnectDelayMs(1))
        abre()
        entrega(s.broadcast(mundo))
        escoa()
      },
      recarrega() {
        const socket = atual()
        sockets.delete(socket.id)
        conexao.close()
        entrega(s.disconnect(socket.id))
        conexao = liga()
        abre()
        entrega(s.broadcast(mundo))
        escoa()
      },
    }
  }

  const paginas = new Map<string, PaginaDaMesa>()
  for (const [nome, ficha] of Object.entries(quem)) {
    const pagina = abrirPagina(nome)
    pagina.abre()
    const id = pagina.estado().playerId
    if (id === undefined) throw new Error(`${nome} não entrou`)
    entrega(s.assignToken(id, ficha))
    entrega(s.broadcast(mundo))
    escoa()
    paginas.set(nome, pagina)
  }

  const pagina = (nome: string): PaginaDaMesa => {
    const achada = paginas.get(nome)
    if (achada === undefined) throw new Error(`${nome} não está na mesa`)
    return achada
  }
  return {
    get s() {
      return s
    },
    /** O mestre fecha o programa com todas na mesa, abre o arquivo e clica em "Retomar a mesa". Cada página volta com `volta()`. */
    reabre(): void {
      for (const cada of paginas.values()) cada.cai()
      s = sessao({ restoreSeats: s.savedSeats() })
    },
    mundo,
    pagina,
    entrega,
    escoa,
    resultados,
    fio,
    /** O tempo passa com o fio andando: o que cada lado manda chega ao outro no caminho. */
    passa(ms: number): void {
      for (let falta = ms; falta > 0; falta -= PASSO_DO_FIO_MS) {
        vi.advanceTimersByTime(Math.min(PASSO_DO_FIO_MS, falta))
        escoa()
      }
    },
    idDe(nome: string): string {
      const id = pagina(nome).estado().playerId
      if (id === undefined) throw new Error(`${nome} sem playerId`)
      return id
    },
  }
}

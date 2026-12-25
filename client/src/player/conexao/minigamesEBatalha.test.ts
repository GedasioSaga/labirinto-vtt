/**
 * Caracterização da Fase 3: os pedidos dos minigames, do objeto, do puzzle,
 * do documento e da batalha que não tinham teste próprio. Sem minigame nem
 * batalha aberta: prende o que sai para o mestre e o que cada um devolve,
 * antes de saírem da closure de `createPlayerConnection`.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { createPlayerConnection, type SocketLike } from '../playerConnection'

class FakeSocket implements SocketLike {
  readyState = 0
  sent: unknown[] = []
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  send(data: string): void {
    this.sent.push(JSON.parse(data))
  }
  close(): void {}
  open(): void {
    this.readyState = 1
    this.onopen?.(new Event('open'))
  }
  receive(message: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(message) }))
  }
}

function jogando() {
  const sockets: FakeSocket[] = []
  const connection = createPlayerConnection({
    url: 'ws://host/ws',
    code: 'ABC123',
    name: 'Diego',
    storage: null,
    createSocket: () => {
      const socket = new FakeSocket()
      sockets.push(socket)
      return socket
    },
  })
  const socket = sockets[0]
  if (!socket) throw new Error('socket não criado')
  socket.open()
  socket.receive({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Diego' })
  socket.receive({ type: 'snapshot', rev: 1, map: createEmptyMap('m1', '', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
  if (connection.getState().status !== 'playing') throw new Error('esperava jogando')
  socket.sent.length = 0
  return { connection, socket }
}

describe('minigames sem minigame aberto', () => {
  it('pedidos e respostas', () => {
    const { connection, socket } = jogando()
    const ouvidos: unknown[] = []
    const largarFogo = connection.ouvirFogo((msg) => ouvidos.push(msg))
    const largarAlavanca = connection.ouvirAlavanca((msg) => ouvidos.push(msg))
    const retornos = {
      prontoFogo: connection.prontoFogo('mangueira'),
      pedirFogo: connection.pedirFogo('pino-fogo'),
      entradasFogo: connection.entradasFogo(0, []),
      hashFogo: connection.hashFogo(1, 2),
      falhouFogo: connection.falhouFogo(),
      prontoBolha: connection.prontoBolha(),
      pedirBolha: connection.pedirBolha('pino-bolha'),
      falhouBolha: connection.falhouBolha(),
      prontoAlavanca: connection.prontoAlavanca(),
      pedirAlavanca: connection.pedirAlavanca('pino-alavanca'),
      giroAlavanca: connection.giroAlavanca(),
      pausarAlavanca: connection.pausarAlavanca(),
      continuarAlavanca: connection.continuarAlavanca(),
      abrirObjeto: connection.abrirObjeto('bau-1'),
      abrirMesaDeJogo: connection.abrirMesaDeJogo('mesa-1'),
      assistirMesaDeJogo: connection.assistirMesaDeJogo('mesa-1'),
      cancelarConviteDeMesa: connection.cancelarConviteDeMesa('convite-1'),
      desistirNaMesa: connection.desistirNaMesa('partida-1'),
      venceuObjeto: connection.venceuObjeto(),
      entrarNoPuzzle: connection.entrarNoPuzzle('puzzle-1', 't1'),
      lerDocumentoNoMapa: connection.lerDocumentoNoMapa('papel-1', 't1'),
      lerDocumentoDaLista: connection.lerDocumentoDaLista('doc-1'),
      documentoLido: connection.documentoLido('doc-1'),
      pedirTiro: connection.pedirTiro('pino-tiro'),
      prontoTiro: connection.prontoTiro('normal'),
    }
    connection.motorCarregando(true)
    connection.fecharFogo()
    connection.fecharBolha()
    connection.fecharAlavanca()
    connection.fecharPartidaDeMesa()
    connection.fecharEscolhaDeMesa()
    connection.fecharObjeto()
    connection.sairDoPuzzle()
    connection.fecharDocumento()
    connection.fecharTiro()
    largarFogo()
    largarAlavanca()
    expect(retornos).toMatchInlineSnapshot(`
      {
        "abrirMesaDeJogo": false,
        "abrirObjeto": false,
        "assistirMesaDeJogo": true,
        "cancelarConviteDeMesa": true,
        "continuarAlavanca": false,
        "desistirNaMesa": true,
        "documentoLido": true,
        "entradasFogo": false,
        "entrarNoPuzzle": true,
        "falhouBolha": false,
        "falhouFogo": false,
        "giroAlavanca": false,
        "hashFogo": false,
        "lerDocumentoDaLista": true,
        "lerDocumentoNoMapa": true,
        "pausarAlavanca": false,
        "pedirAlavanca": false,
        "pedirBolha": false,
        "pedirFogo": false,
        "pedirTiro": false,
        "prontoAlavanca": false,
        "prontoBolha": false,
        "prontoFogo": false,
        "prontoTiro": false,
        "venceuObjeto": false,
      }
    `)
    expect(socket.sent).toMatchInlineSnapshot(`
      [
        {
          "propId": "mesa-1",
          "type": "jogoDeMesa.assistir",
        },
        {
          "convite": "convite-1",
          "type": "jogoDeMesa.cancelar",
        },
        {
          "partida": "partida-1",
          "type": "jogoDeMesa.desistir",
        },
        {
          "desafioId": "puzzle-1",
          "tokenId": "t1",
          "type": "puzzle.entrar",
        },
        {
          "noMapaId": "papel-1",
          "tokenId": "t1",
          "type": "documento.ler",
        },
        {
          "daLista": true,
          "docId": "doc-1",
          "type": "documento.ler",
        },
        {
          "docId": "doc-1",
          "type": "documento.lido",
        },
        {
          "away": true,
          "motor": true,
          "n": 1,
          "type": "ping",
        },
      ]
    `)
    expect(ouvidos).toEqual([])
  })
})

describe('batalha sem batalha aberta', () => {
  it('pedidos e respostas', () => {
    const { connection, socket } = jogando()
    const retornos = {
      passarVez: connection.passarVezNaBatalha('carta-1', 1),
      desfazer: connection.desfazerNaBatalha('linha-1'),
      darDano: connection.darDanoEmMim('t1', 3),
      armas: connection.escolherArmasNaBatalha('pers-1', ['arma-1']),
      zerarCarga: connection.zerarCargaNaBatalha('pers-1'),
      contador: connection.ganharContadorNaBatalha('t1', 'cartao-1'),
      companions: connection.escolherCompanionsNaBatalha('pers-1', ['c1']),
      declararDBT: connection.declararNaBatalhaDBT('comb-1', null),
      agirDBT: connection.agirNaBatalhaDBT('comb-1', 'atacar', ['comb-2']),
      responderDBT: connection.responderNaBatalhaDBT('pend-1', 'comb-1', 'aceitar', { aposta: 2 }),
      passarVezDBT: connection.passarVezNaBatalhaDBT('comb-1'),
      desfazerDBT: connection.desfazerNaBatalhaDBT('linha-1'),
    }
    expect(retornos).toMatchInlineSnapshot(`
      {
        "agirDBT": false,
        "armas": false,
        "companions": false,
        "contador": false,
        "darDano": false,
        "declararDBT": false,
        "desfazer": false,
        "desfazerDBT": false,
        "passarVez": false,
        "passarVezDBT": false,
        "responderDBT": false,
        "zerarCarga": false,
      }
    `)
    expect(socket.sent).toMatchInlineSnapshot(`[]`)
  })
})

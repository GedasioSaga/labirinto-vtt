import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { CadernoNaTela } from '../regras/alquimia/bancadaLivre'
import { createPlayerConnection, type SocketLike } from './playerConnection'

/** O CADERNO DE ALQUIMIA na conexão do jogador: o mestre o manda uma vez por conexão, e por isso a página não o deixa cair. */

class FakeSocket implements SocketLike {
  readyState = 0
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  send(): void {}
  close(): void {}
  recebe(message: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(message) }))
  }
}

const CADERNO: CadernoNaTela = {
  paginas: [{ secao: 'uma', nome: 'Extrato de Teste', faz: 'Cura um pouco.', forma: 'Poção', cor: '#ea808b', receita: [{ id: 'vitalis', gesto: 'extrair' }], quem: 'Ana' }],
  faltam: { uma: 12 },
}

it('o caderno que chega antes do mapa vale, e a espera, a ficha nova e a cena nova não o apagam', () => {
  const socket = new FakeSocket()
  const conexao = createPlayerConnection({ url: 'ws://host/ws', code: 'ABC123', name: 'Bia', storage: null, createSocket: () => socket })
  const nomes = () => conexao.getState().cadernoDeAlquimia?.paginas.map(({ nome }) => nome)
  const cena = (id: string, rev: number) => socket.recebe({ type: 'snapshot', rev, map: createEmptyMap(id, '', 10, 10, 50), vision: [], ownTokens: [], concealed: [] })
  socket.readyState = 1
  socket.onopen?.(new Event('open'))
  socket.recebe({ type: 'welcome', playerId: 'p1', resumeToken: 'tok', name: 'Bia' })
  // A mesa reabriu e o mestre ainda não abriu um mapa: ela tem ficha, e o mapa não veio.
  socket.recebe({ type: 'lobby.waiting', motivo: 'sem-mapa' })
  socket.recebe({ type: 'alquimia.caderno', caderno: CADERNO })
  cena('m1', 1)
  expect(conexao.getState().status).toBe('playing')
  expect(nomes()).toEqual(['Extrato de Teste'])
  // O mestre tira a ficha e dá outra, noutra cena.
  socket.recebe({ type: 'lobby.waiting' })
  socket.recebe({ type: 'scene.changed', mapId: 'm2', reason: 'master' })
  cena('m2', 2)
  expect(nomes()).toEqual(['Extrato de Teste'])
  conexao.close()
})

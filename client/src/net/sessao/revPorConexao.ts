import { type HostMessage } from '../protocol'
import { type SnapshotMessage, type TelaMontada, type TelaSemRev } from '../telaEnviadaNoHost'

// O NÚMERO DE VERSÃO DE CADA CONEXÃO (R0.2b da rotina de NPC, `docs/planos/imersao/ROTINA-ARQUITETURA.md`, §4
// item 2). Antes o `rev` era um `let` só para a mesa (`lerRev`, `definirRev`, `avancarRev`, `rev += 1` no closure
// de `hostSession.ts`): todo envio subia o contador, e o pulo entre dois patches de uma jogadora contava quanto se
// mexeu fora da vista dela. Agora cada conexão tem o seu, que só sobe quando sai uma tela para ela.
//
// O carimbo vai na HORA DO ENVIO, nunca na montagem: o `snapshotFor` e a `tableView` montam a tela sem `rev`
// (`TelaSemRev`), e quem a manda a uma conexão carimba ali (`carimbarTela`, ou `carimbarRev` no patch). O recorte
// que não sai (o do dono da ficha emprestada) não sobe contador nenhum.
//
// A página não mudou: ela descarta tela de `rev` menor ou igual ao último e só aplica o patch cuja `base` é a
// última tela que recebeu (`player/conexao/telaDoMestre.ts`). A conexão nova começa do zero (a primeira tela é a 1),
// como a página, que volta a -1 na queda. A troca de ficha na mesma conexão ("Ana (2)" que vira Ana) segue o
// contador dela. A TV da mesa é uma conexão como as outras.

type Espera = Extract<HostMessage, { type: 'lobby.waiting' }>

export interface RevPorConexao {
  /** O `rev` da última tela que saiu para `clientId`; 0 = nenhuma ainda. A única leitura do número. */
  revDaConexao(clientId: string): number
  /** Uma tela sai agora para `clientId`: sobe o contador dela e devolve o `rev` novo (o do patch). */
  carimbarRev(clientId: string): number
  /** A tela montada sai agora para `clientId`, com o `rev` novo dela. A espera não leva número nem sobe o contador. */
  carimbarTela(clientId: string, tela: TelaSemRev): SnapshotMessage
  carimbarTela(clientId: string, tela: TelaMontada): SnapshotMessage | Espera
  /** A conexão caiu ou saiu (`porConexao`, e a queda da TV): o contador some. */
  delete(clientId: string): boolean
}

export function criarRevPorConexao(): RevPorConexao {
  const revs = new Map<string, number>()
  const revDaConexao = (clientId: string): number => revs.get(clientId) ?? 0
  const carimbarRev = (clientId: string): number => {
    const rev = revDaConexao(clientId) + 1
    revs.set(clientId, rev)
    return rev
  }
  function carimbarTela(clientId: string, tela: TelaSemRev): SnapshotMessage
  function carimbarTela(clientId: string, tela: TelaMontada): SnapshotMessage | Espera
  function carimbarTela(clientId: string, tela: TelaMontada): SnapshotMessage | Espera {
    return tela.type === 'lobby.waiting' ? tela : { ...tela, rev: carimbarRev(clientId) }
  }
  return {
    revDaConexao,
    carimbarRev,
    carimbarTela,
    delete: (clientId) => revs.delete(clientId),
  }
}

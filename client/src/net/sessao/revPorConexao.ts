import { comExploradoDeAntes } from '../exploradoDeAntes'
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
//
// O FORMATO DA MEMÓRIA (01/01/2027) também é decidido aqui, por ser a única saída das telas: quem ainda não avisou que lê os blocos
// recebe o explorado como era antes (`exploradoDeAntes.ts`). O patch sai do recorte, que pergunta aqui o que ela lê (`leBlocos`) e o
// que ela tem (`temMemoriaDeAntes`: a tela do `join` sai antes do aviso).

type Espera = Extract<HostMessage, { type: 'lobby.waiting' }>

export interface RevPorConexao {
  /** O `rev` da última tela que saiu para `clientId`; 0 = nenhuma ainda. A única leitura do número. */
  revDaConexao(clientId: string): number
  /** Uma tela sai agora para `clientId`: sobe o contador dela e devolve o `rev` novo (o do patch). */
  carimbarRev(clientId: string): number
  /** A tela montada sai agora para `clientId`, com o `rev` novo dela. A espera não leva número nem sobe o contador. */
  carimbarTela(clientId: string, tela: TelaSemRev): SnapshotMessage
  carimbarTela(clientId: string, tela: TelaMontada): SnapshotMessage | Espera
  /** A página desta conexão (jogadora ou TV) lê a memória em blocos. */
  leBlocos(clientId: string): boolean
  /** Ela avisou que lê. `true` = a tela que ela tem foi com a memória mais grossa (mapa grande), e a fina tem de ir já. */
  avisouBlocos(clientId: string): boolean
  /** O explorado que esta página tem está no formato de antes: o patch parte dele. */
  temMemoriaDeAntes(clientId: string): boolean
  /** Um patch saiu com o explorado inteiro em blocos: é o que ela tem agora. */
  mandouBlocos(clientId: string): void
  /** A conexão caiu ou saiu (`porConexao`, e a queda da TV): o contador some. */
  delete(clientId: string): boolean
}

export function criarRevPorConexao(): RevPorConexao {
  const revs = new Map<string, number>()
  const leemBlocos = new Set<string>()
  /** Quem tem a memória no formato de antes; `true` = e mais grossa que a daqui. */
  const comMemoriaDeAntes = new Map<string, boolean>()
  const revDaConexao = (clientId: string): number => revs.get(clientId) ?? 0
  const carimbarRev = (clientId: string): number => {
    const rev = revDaConexao(clientId) + 1
    revs.set(clientId, rev)
    return rev
  }
  function carimbarTela(clientId: string, tela: TelaSemRev): SnapshotMessage
  function carimbarTela(clientId: string, tela: TelaMontada): SnapshotMessage | Espera
  function carimbarTela(clientId: string, tela: TelaMontada): SnapshotMessage | Espera {
    if (tela.type === 'lobby.waiting') return tela
    const rev = carimbarRev(clientId)
    if (leemBlocos.has(clientId)) {
      comMemoriaDeAntes.delete(clientId)
      return { ...tela, rev }
    }
    const deAntes = comExploradoDeAntes(tela)
    comMemoriaDeAntes.set(clientId, deAntes.explored.cell !== tela.explored.cell)
    return { ...deAntes, rev }
  }
  return {
    revDaConexao,
    carimbarRev,
    carimbarTela,
    leBlocos: (clientId) => leemBlocos.has(clientId),
    avisouBlocos: (clientId) => {
      leemBlocos.add(clientId)
      return comMemoriaDeAntes.get(clientId) === true
    },
    temMemoriaDeAntes: (clientId) => comMemoriaDeAntes.has(clientId),
    mandouBlocos: (clientId) => {
      comMemoriaDeAntes.delete(clientId)
    },
    delete: (clientId) => {
      leemBlocos.delete(clientId)
      comMemoriaDeAntes.delete(clientId)
      return revs.delete(clientId)
    },
  }
}

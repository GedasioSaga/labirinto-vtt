import { useEffect, useState, type JSX } from 'react'
import { sorteioDoSistema } from '../../../lib/jogosDeMesa/sorteio'
import { criarPachinkoNoHost } from '../../../net/pachinkoNoHost'
import type { PachinkoHostMessage } from '../../../net/protocoloDoPachinko'
import { receberDoPachinko, type CassinoDoJogador } from '../../../player/estadoDoCassino'
import type { Token } from '../../../types/map'
import { CassinoOverlay, type AcoesDoCassino } from '../tela/CassinoOverlay'
import { FORCA_CHEIA, type MinigameCassino } from '../tipos'

/**
 * VER COMO É, no painel do mestre: ele joga com a mão dele, com os números desta máquina e o mesmo mestre das bolas, só nesta tela.
 * "Ver a festa" troca uma coisa só: o primeiro giro dá 777. Nada daqui toca a cena nem as fichas.
 */

type Mostra = 'jogo' | 'festa'
const FALA: Readonly<Record<Mostra, string>> = { jogo: 'Jogue à vontade: nada daqui conta.', festa: 'Lance até uma bola cair na boca do meio. O primeiro giro dá 777.' }
const LUGAR = { playerId: 'ele', sessao: 'mostra', tokenId: 'mostra', mapId: 'mostra', pinId: 'mostra', propId: null, chamada: false, jogando: true, conectada: true } as const
const FICHA: Token = { id: 'mostra', characterId: null, name: 'mostra', x: 0, y: 0, size: 1, image: null }
/** Fichas para não acabar no meio da mostra. */
const APOSTAS = 1_000

function maquinaDeMostra({ apostaMinima, som, festa, partes }: MinigameCassino, mostra: Mostra): CassinoDoJogador {
  return {
    sessao: LUGAR.sessao,
    convite: {
      sessao: LUGAR.sessao, pinId: LUGAR.pinId, tokenId: LUGAR.tokenId, peca: 'pachinko', npc: 'Só um exemplo', fala: FALA[mostra],
      apostaMinima, balcaoAqui: false, som: som ?? FORCA_CHEIA, festa: festa ?? FORCA_CHEIA, ...(partes === undefined ? {} : { partes }),
    },
    perguntando: false,
    conta: { saldo: APOSTAS * apostaMinima, modo: 'mentira', cotacao: 1, bolsa: 0, pilha: 0, pote: 0 },
    vez: 0,
    esperando: false,
    encenar: false,
  }
}

/** A máquina inteira, sem rede: `aoMudar` recebe a tela a cada resposta. */
function criarMostra(minigame: MinigameCassino, mostra: Mostra, aoMudar: (cassino: CassinoDoJogador) => void) {
  let cassino = maquinaDeMostra(minigame, mostra)
  let faltaAFesta = mostra === 'festa'
  /** O primeiro sorteio de um trecho é a semente da bola; os outros, os três números. */
  let daBola = false
  const mesa = criarPachinkoNoHost({
    agora: () => performance.now(),
    sorteio: () => {
      const doGiro = !daBola
      daBola = false
      if (!doGiro || !faltaAFesta) return sorteioDoSistema()
      faltaAFesta = false
      return 0
    },
    conexaoDe: () => 'tela',
    quemJoga: () => [LUGAR],
  })
  mesa.acertar(LUGAR, { minigame, cassino: { contas: [{ de: FICHA.id, nome: FICHA.name, mentira: cassino.conta.saldo }] }, token: FICHA })
  const receber = (mensagens: readonly PachinkoHostMessage[]): void => {
    for (const msg of mensagens) cassino = receberDoPachinko(cassino, msg) ?? cassino
    aoMudar(cassino)
  }
  const fotos = (): void => receber(mesa.fotosQueMudaram().map(({ msg }) => msg))
  const pedir: Pick<AcoesDoCassino, 'andarNoPachinko' | 'verOPachinko'> = {
    andarNoPachinko(trecho) {
      daBola = true
      const saidas = mesa.andar(LUGAR.playerId, { sessao: LUGAR.sessao, ...trecho })
      if (typeof saidas !== 'string') receber(saidas.map(({ msg }) => msg))
      return true
    },
    verOPachinko() {
      mesa.ver(LUGAR.playerId, LUGAR.sessao)
      fotos()
      return true
    },
  }
  return { fotos, pedir }
}

function PachinkoDeMostra({ minigame, mostra: qual, aoFechar }: { minigame: MinigameCassino; mostra: Mostra; aoFechar: () => void }): JSX.Element {
  const [cassino, setCassino] = useState(() => maquinaDeMostra(minigame, qual))
  const [mostra] = useState(() => criarMostra(minigame, qual, setCassino))
  useEffect(() => mostra.fotos(), [mostra])
  const acoes: AcoesDoCassino = { entrarNoCassino: () => undefined, girarNoCassino: () => false, trocarNoCassino: () => false, pilhaDoCassino: () => false, fecharCassino: aoFechar, ...mostra.pedir }
  // Os atalhos do editor ouvem a janela: a tecla que passou pela tela para aqui.
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <CassinoOverlay cassino={cassino} acoes={acoes} />
    </div>
  )
}

export function BotoesVerOPachinko({ minigame, className }: { minigame: MinigameCassino; className: string }): JSX.Element {
  const [vendo, setVendo] = useState<Mostra | null>(null)
  return (
    <>
      <button type="button" className={className} onClick={() => setVendo('jogo')}>
        Ver como é
      </button>
      <button type="button" className={className} onClick={() => setVendo('festa')}>
        Ver a festa
      </button>
      {vendo !== null && <PachinkoDeMostra key={vendo} minigame={minigame} mostra={vendo} aoFechar={() => setVendo(null)} />}
    </>
  )
}

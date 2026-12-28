import { useEffect, useMemo, useRef, useState, type JSX } from 'react'
import { CassinoOverlay, type AcoesDoCassino, type MestreNaPeca } from '../../minigames/cassino/tela/CassinoOverlay'
import { FORCA_CHEIA, type MinigameCassino } from '../../minigames/cassino/tipos'
import type { MesaDoBingo } from '../../player/estadoDoBingo'
import type { CassinoDoJogador } from '../../player/estadoDoCassino'
import type { BingoAoVivo, ComandoNoBingo } from '../../tipos/rede'

/**
 * O MESTRE NO BINGO: a mesma tela de quem joga, com as cartelas dele e as mesmas bolas, no lugar de um robô e sem fichas. Com
 * "Eu canto", o botão de cantar vem junto, para ele não ter de escolher entre jogar e conduzir.
 */

/** Do relógio do sistema para o desta página. */
const daqui = (hora: number): number => hora - Date.now() + performance.now()

export const mesaDoMestre = ({ mesa, proximaEm, desde }: BingoAoVivo): MesaDoBingo => ({
  ...mesa,
  ...(proximaEm === undefined ? {} : { proximaEm: daqui(proximaEm) }),
  ...(desde === undefined ? {} : { bolaEm: daqui(desde) }),
})

interface MestreNoBingoProps {
  minigame: MinigameCassino
  bingo: BingoAoVivo
  mandar: (comando: ComandoNoBingo) => boolean
  aoFechar: () => void
}

export function MestreNoBingo({ minigame, bingo, mandar, aoFechar }: MestreNoBingoProps): JSX.Element {
  const mesa = useMemo(() => mesaDoMestre(bingo), [bingo])
  // Ele levantou e voltou no meio da rodada: o que já saiu vem marcado, como para quem recarregou a página.
  const [jaMarcadas] = useState(() => ({ rodada: mesa.rodada, numeros: mesa.sairam }))
  const { npc, apostaMinima, som, festa, partes, bingo: opcoes } = minigame
  const cassino: CassinoDoJogador = {
    sessao: 'mestre',
    convite: {
      sessao: 'mestre', pinId: 'mestre', tokenId: 'mestre', peca: 'bingo', npc, fala: '', apostaMinima, balcaoAqui: false, som: som ?? FORCA_CHEIA, festa: festa ?? FORCA_CHEIA,
      ...(partes === undefined ? {} : { partes }), ...(opcoes?.deGraca === true ? { deGraca: true } : {}),
    },
    perguntando: false,
    conta: { saldo: 0, modo: 'mentira', cotacao: 1, bolsa: 0, pilha: 0, pote: 0 },
    vez: 0,
    esperando: false,
    encenar: false,
    bingo: { mesa, jaMarcadas },
  }
  const { rodada, preco, sorte = 0 } = mesa
  const acoes: AcoesDoCassino = {
    entrarNoCassino: () => undefined,
    girarNoCassino: () => false,
    trocarNoCassino: () => false,
    pilhaDoCassino: () => false,
    fecharCassino: aoFechar,
    cartelasDoBingo: (quantas, trocar) => mandar({ tipo: 'cartelas', rodada, quantas, sorte: trocar === true ? sorte + 1 : sorte, preco }),
    gritarNoBingo: (premio) => mandar({ tipo: 'gritar', rodada, premio }),
  }
  // O painel fechou com ele sentado (outra peça escolhida, a cena trocou): ele levanta, e a casa cuida das cartelas dele.
  const levantar = useRef(aoFechar)
  useEffect(() => {
    levantar.current = aoFechar
  })
  const saida = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    // Só quando ele sai de verdade: o modo estrito do React desmonta e monta de novo na abertura.
    clearTimeout(saida.current)
    return () => {
      saida.current = setTimeout(() => levantar.current(), 0)
    }
  }, [])
  const { cantaDesde } = bingo
  const mestre: MestreNaPeca = {
    ...(opcoes?.cantador === 'mestre' ? { canta: true as const } : {}),
    ...(cantaDesde === undefined ? {} : { cantaDesde: daqui(cantaDesde), cantar: () => void mandar({ tipo: 'cantar' }) }),
  }
  // Os atalhos do editor ouvem a janela: a tecla que passou pela tela para aqui.
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <CassinoOverlay cassino={cassino} acoes={acoes} mestre={mestre} />
    </div>
  )
}

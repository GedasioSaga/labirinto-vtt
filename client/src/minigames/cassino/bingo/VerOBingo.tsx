import { useEffect, useState, type JSX } from 'react'
import { sorteioDoSistema } from '../../../lib/jogosDeMesa/sorteio'
import { criarBingoNoHost } from '../../../net/bingoNoHost'
import { receberDoBingo, type CassinoDoJogador } from '../../../player/estadoDoCassino'
import { escolhasDoBingo } from '../../../regras/cassino/bingo/opcoes'
import { CassinoOverlay, type AcoesDoCassino } from '../tela/CassinoOverlay'
import { FORCA_CHEIA, type MinigameCassino } from '../tipos'

/**
 * VER COMO É, no painel do mestre: uma rodada de verdade, com as regras e os robôs da mesa, só nesta tela. De graça e rápida, para
 * caber em pouco mais de um minuto. Nada daqui toca a cena nem as fichas.
 */

const LUGAR = { mapId: 'mostra', pinId: 'mostra' } as const
const ELA = 'ela'
/** Sem robô nenhum não há o que ver. */
const SALA_DE_MOSTRA = 24

function globoDeMostra({ apostaMinima, som, festa, partes }: MinigameCassino): CassinoDoJogador {
  return {
    sessao: 'mostra',
    convite: {
      sessao: 'mostra', pinId: 'mostra', tokenId: 'mostra', peca: 'bingo', npc: 'Só um exemplo', fala: 'Uma rodada rápida contra os fregueses do salão.',
      apostaMinima, balcaoAqui: false, som: som ?? FORCA_CHEIA, festa: festa ?? FORCA_CHEIA, deGraca: true, ...(partes === undefined ? {} : { partes }),
    },
    perguntando: false,
    conta: { saldo: 0, modo: 'mentira', cotacao: 1, bolsa: 0, pilha: 0, pote: 0 },
    vez: 0,
    esperando: false,
    encenar: false,
    bingo: {},
  }
}

/** A mesa inteira, com o relógio dela, sem rede: `aoMudar` recebe a tela a cada foto. */
function criarMostra(minigame: MinigameCassino, aoMudar: (cassino: CassinoDoJogador) => void) {
  let cassino = globoDeMostra(minigame)
  let relogio: ReturnType<typeof setTimeout> | undefined
  const mesa = criarBingoNoHost({
    agora: () => performance.now(),
    randomId: () => crypto.randomUUID(),
    sorteio: sorteioDoSistema,
    conexaoDe: () => 'tela',
    nomeDe: () => 'Você',
    quemJoga: () => [{ playerId: ELA, sessao: 'mostra', tokenId: 'mostra', ...LUGAR, propId: null, chamada: false, jogando: true, conectada: true }],
  })
  const escolhas = escolhasDoBingo({ ...minigame.bingo, deGraca: true, ritmo: 'rapido' })
  mesa.regras(LUGAR, { ...escolhas, mestreCanta: false, sala: escolhas.sala === 0 ? SALA_DE_MOSTRA : escolhas.sala, preco: minigame.apostaMinima, nivel: minigame.nivel })
  const mostrar = (): void => {
    for (const { msg } of mesa.mesasQueMudaram()) cassino = receberDoBingo(cassino, msg, performance.now()) ?? cassino
    aoMudar(cassino)
    clearTimeout(relogio)
    const espera = mesa.espera()
    if (espera !== null) relogio = setTimeout(andar, espera)
  }
  const andar = (): void => {
    const servico = mesa.passo()
    if (servico?.tipo === 'vender') mesa.vender(servico, 'mentira', new Map(servico.cartelas.map(({ playerId }) => [playerId, null])))
    else if (servico?.tipo === 'pagar') mesa.pagou(servico, new Map(), new Set())
    mostrar()
  }
  const { apostaMinima: preco } = minigame
  const pedir: Pick<AcoesDoCassino, 'cartelasDoBingo' | 'gritarNoBingo'> = {
    cartelasDoBingo(quantas, trocar) {
      const foto = cassino.bingo?.mesa
      if (foto === undefined) return false
      const { rodada, sorte = 0 } = foto
      mesa.comprar(ELA, { sessao: 'mostra', rodada, quantas, sorte: trocar === true ? sorte + 1 : sorte, preco })
      mostrar()
      return true
    },
    gritarNoBingo(premio) {
      const rodada = cassino.bingo?.mesa?.rodada
      if (rodada === undefined) return false
      mesa.gritar(ELA, { sessao: 'mostra', rodada, premio })
      mostrar()
      return true
    },
  }
  return { mostrar, pedir, parar: () => clearTimeout(relogio) }
}

function BingoDeMostra({ minigame, aoFechar }: { minigame: MinigameCassino; aoFechar: () => void }): JSX.Element {
  const [cassino, setCassino] = useState(() => globoDeMostra(minigame))
  const [mostra] = useState(() => criarMostra(minigame, setCassino))
  useEffect(() => {
    mostra.mostrar()
    return mostra.parar
  }, [mostra])
  const acoes: AcoesDoCassino = { entrarNoCassino: () => undefined, girarNoCassino: () => false, trocarNoCassino: () => false, pilhaDoCassino: () => false, fecharCassino: aoFechar, ...mostra.pedir }
  // Os atalhos do editor ouvem a janela: a tecla que passou pela tela para aqui.
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <CassinoOverlay cassino={cassino} acoes={acoes} />
    </div>
  )
}

export function BotaoVerOBingo({ minigame, className }: { minigame: MinigameCassino; className: string }): JSX.Element {
  const [vendo, setVendo] = useState(false)
  return (
    <>
      <button type="button" className={className} onClick={() => setVendo(true)}>
        Ver como é
      </button>
      {vendo && <BingoDeMostra minigame={minigame} aoFechar={() => setVendo(false)} />}
    </>
  )
}

import { useEffect, useRef, useState, type JSX } from 'react'
import { criarSorteio, sortearInteiro, type Sorteio } from '../../../lib/jogosDeMesa/sorteio'
import type { CassinoDoJogador } from '../../../player/estadoDoCassino'
import { BOLAS, premioDaCartela, type CartelaDoKeno } from '../../../regras/cassino/keno/cartela'
import { sortearBolas, VEZES_DA_DOURADA } from '../../../regras/cassino/keno/sorteio'
import { CassinoOverlay, type AcoesDoCassino } from '../tela/CassinoOverlay'
import { FORCA_CHEIA, type MinigameCassino } from '../tipos'

/**
 * VER O PRÊMIO GRANDE do keno, no painel do mestre: a mesma tela de quem joga, com o som, a festa e a dourada deste painel, e
 * todos os números marcados caem. Acertar 7 de 7 sai em 1 a cada 41 mil cartelas. Nada daqui toca a cena nem as fichas.
 */

/** Sete: a menor cartela que dá o prêmio grande. */
const DE_EXEMPLO: readonly number[] = [4, 17, 23, 38, 45, 62, 79]
const ANTES_DE_FECHAR_MS = 1_200

function painelDeMostra({ apostaMinima, som, festa, partes, nivel }: MinigameCassino): CassinoDoJogador {
  const agora = performance.now()
  return {
    sessao: 'mostra',
    convite: {
      sessao: 'mostra', pinId: 'mostra', tokenId: 'mostra', peca: 'keno', npc: 'Só um exemplo', fala: 'Aqui todo número marcado cai, e nada disto vale ficha.',
      apostaMinima, balcaoAqui: false, som: som ?? FORCA_CHEIA, festa: festa ?? FORCA_CHEIA, dourada: VEZES_DA_DOURADA[nivel], ...(partes === undefined ? {} : { partes }),
    },
    perguntando: false,
    conta: { saldo: 100 * apostaMinima, modo: 'mentira', cotacao: 1, bolsa: 0, pilha: 0, pote: 0 },
    vez: 0,
    esperando: false,
    encenar: false,
    keno: { emDia: true, mesa: { rodada: '1', naMesa: 1, prontos: 1, fechaEm: agora + ANTES_DE_FECHAR_MS, minha: { numeros: DE_EXEMPLO, valor: apostaMinima } } },
  }
}

/** Todos os dela caem, espalhados, e a última bola é um deles. */
function bolasDeMostra(numeros: readonly number[], sorteio: Sorteio): number[] {
  const [ultima, ...outros] = numeros
  const bolas = sortearBolas(sorteio).filter((bola) => !numeros.includes(bola)).slice(0, BOLAS - numeros.length)
  for (const numero of outros) bolas.splice(sortearInteiro(sorteio, bolas.length + 1), 0, numero)
  return [...bolas, ultima]
}

/** A rodada fecha: as bolas caem para a cartela que está na mesa, e a próxima já abre. */
function fecharARodada(antes: CassinoDoJogador, sorteio: Sorteio): CassinoDoJogador {
  const { keno, conta, convite: { dourada = 1 } } = antes
  const minha: CartelaDoKeno | undefined = keno?.mesa?.minha
  if (keno?.mesa === undefined || minha === undefined) return antes
  const { rodada } = keno.mesa
  const bolas = bolasDeMostra(minha.numeros, sorteio)
  const { acertos, premio, douradaDela, grande } = premioDaCartela(minha, bolas, dourada)
  return {
    ...antes,
    conta: { ...conta, saldo: conta.saldo - minha.valor + premio },
    keno: {
      emDia: true,
      mesa: { rodada: String(Number(rodada) + 1), naMesa: 1, prontos: 0 },
      sorteio: {
        rodada, vez: (keno.sorteio?.vez ?? 0) + 1, bolas, dourada, comecouEm: performance.now(), parado: false,
        minha: { ...minha, acertos, premio, ...(douradaDela ? { douradaDela: true } : {}), ...(grande ? { grande: true } : {}) },
      },
    },
  }
}

function KenoDeMostra({ minigame, aoFechar }: { minigame: MinigameCassino; aoFechar: () => void }): JSX.Element {
  const [cassino, setCassino] = useState(() => painelDeMostra(minigame))
  const [sorteio] = useState(() => criarSorteio(Date.now()))
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [fecharDepois] = useState(() => () => {
    clearTimeout(relogio.current)
    relogio.current = setTimeout(() => setCassino((antes) => fecharARodada(antes, sorteio)), ANTES_DE_FECHAR_MS)
  })
  useEffect(() => {
    fecharDepois()
    return () => clearTimeout(relogio.current)
  }, [fecharDepois])
  const mudarAMesa = (minha: CartelaDoKeno | undefined): boolean => {
    setCassino((antes) => {
      const mesa = antes.keno?.mesa
      if (mesa === undefined) return antes
      const nova = { rodada: mesa.rodada, naMesa: 1, prontos: minha === undefined ? 0 : 1, ...(minha === undefined ? {} : { minha, fechaEm: performance.now() + ANTES_DE_FECHAR_MS }) }
      return { ...antes, keno: { ...antes.keno, emDia: true, mesa: nova } }
    })
    return true
  }
  const acoes: AcoesDoCassino = {
    entrarNoCassino: () => undefined,
    girarNoCassino: () => false,
    trocarNoCassino: () => false,
    pilhaDoCassino: () => false,
    fecharCassino: aoFechar,
    apostarNoKeno: (cartela) => {
      fecharDepois()
      return mudarAMesa(cartela)
    },
    tirarDoKeno: () => {
      clearTimeout(relogio.current)
      return mudarAMesa(undefined)
    },
  }
  // Os atalhos do editor ouvem a janela: a tecla que passou pela tela para aqui.
  return (
    <div style={{ display: 'contents' }} onKeyDown={(e) => e.stopPropagation()}>
      <CassinoOverlay cassino={cassino} acoes={acoes} />
    </div>
  )
}

export function BotaoVerOKeno({ minigame, className }: { minigame: MinigameCassino; className: string }): JSX.Element {
  const [vendo, setVendo] = useState(false)
  const [fechar] = useState(() => () => setVendo(false))
  return (
    <>
      <button type="button" className={className} onClick={() => setVendo(true)}>
        Ver o prêmio grande
      </button>
      {vendo && <KenoDeMostra minigame={minigame} aoFechar={fechar} />}
    </>
  )
}

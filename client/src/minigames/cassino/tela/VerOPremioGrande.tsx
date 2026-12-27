import { useLayoutEffect, useRef, useState, type JSX } from 'react'
import { criarSorteio } from '../../../lib/jogosDeMesa/sorteio'
import type { CassinoDoJogador } from '../../../player/estadoDoCassino'
import { custoDaAposta, type MaquinaDoCassino } from '../../../regras/cassino/maquinas'
import { giroDeMostra } from '../../../regras/cassino/rolos'
import { FORCA_CHEIA, type MinigameCassino } from '../tipos'
import { CassinoOverlay, type AcoesDoCassino } from './CassinoOverlay'
import type { MaoNaMaquina } from './Maquina'

/**
 * VER O PRÊMIO GRANDE, no painel do mestre: a mesma tela de quem joga, com o som e a festa desta máquina, e toda puxada dá o
 * prêmio grande. Ele sai em 1 a cada 5.000 giros: sem isto ninguém ajustaria a festa. Nada daqui toca a cena nem as fichas.
 */

const RESPOSTA_MS = 60
const ANTES_DE_PUXAR_MS = 600
/** O que "a mesa já juntou" no exemplo, em apostas. */
const POTE_EM_APOSTAS = 34

function mesaDeMostra(maquina: MaquinaDoCassino, { apostaMinima, som, festa, partes }: MinigameCassino): CassinoDoJogador {
  return {
    sessao: 'mostra',
    convite: {
      sessao: 'mostra', pinId: 'mostra', tokenId: 'mostra', peca: maquina, npc: 'Só um exemplo', fala: 'Aqui toda puxada dá o prêmio grande, e nada disto vale ficha.',
      apostaMinima, balcaoAqui: false, som: som ?? FORCA_CHEIA, festa: festa ?? FORCA_CHEIA, ...(partes === undefined ? {} : { partes }),
    },
    perguntando: false,
    conta: { saldo: 100 * apostaMinima, modo: 'mentira', cotacao: 1, bolsa: 0, pilha: 0, pote: POTE_EM_APOSTAS * apostaMinima },
    vez: 0,
    esperando: false,
    encenar: false,
  }
}

function PremioGrandeDeMostra({ maquina, minigame, aoFechar }: { maquina: MaquinaDoCassino; minigame: MinigameCassino; aoFechar: () => void }): JSX.Element {
  const [cassino, setCassino] = useState(() => mesaDeMostra(maquina, minigame))
  const mao = useRef<MaoNaMaquina | null>(null)
  const [sorteio] = useState(() => criarSorteio(Date.now()))
  const [guardar] = useState(() => (nova: MaoNaMaquina | null) => {
    mao.current = nova
  })
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined)
  const acoes: AcoesDoCassino = {
    entrarNoCassino: () => undefined,
    trocarNoCassino: () => false,
    pilhaDoCassino: () => false,
    fecharCassino: aoFechar,
    girarNoCassino: (aposta) => {
      setCassino((antes) => ({ ...antes, vez: antes.vez + 1, esperando: true }))
      relogio.current = setTimeout(() => {
        setCassino((antes) => {
          const { conta, convite, vez } = antes
          const giro = giroDeMostra(maquina, aposta, conta.pote, sorteio)
          return { ...antes, esperando: false, encenar: true, giro: { vez, aposta, giro }, conta: { ...conta, saldo: conta.saldo - custoDaAposta(maquina, aposta) + giro.premio, pote: POTE_EM_APOSTAS * convite.apostaMinima } }
        })
      }, RESPOSTA_MS)
      return true
    },
  }
  // Os atalhos do editor ouvem a janela: aqui em cima, a tecla é só da máquina.
  useLayoutEffect(() => {
    const ouvir = (evento: KeyboardEvent) => {
      if (evento.key === 'Tab') return
      evento.stopImmediatePropagation()
      if (evento.key === 'Escape') aoFechar()
      else if ((evento.key === ' ' || evento.key === 'Enter') && !(evento.target instanceof Element && evento.target.closest('button') !== null)) {
        evento.preventDefault()
        if (!evento.repeat) mao.current?.agir()
      }
    }
    window.addEventListener('keydown', ouvir, true)
    return () => window.removeEventListener('keydown', ouvir, true)
  }, [aoFechar])
  useLayoutEffect(() => {
    relogio.current = setTimeout(() => mao.current?.agir(), ANTES_DE_PUXAR_MS)
    return () => clearTimeout(relogio.current)
  }, [])
  return <CassinoOverlay cassino={cassino} acoes={acoes} aoMontar={guardar} />
}

export function BotaoVerOPremioGrande({ maquina, minigame, className }: { maquina: MaquinaDoCassino; minigame: MinigameCassino; className: string }): JSX.Element {
  const [vendo, setVendo] = useState(false)
  const [fechar] = useState(() => () => setVendo(false))
  return (
    <>
      <button type="button" className={className} onClick={() => setVendo(true)}>
        Ver o prêmio grande
      </button>
      {vendo && <PremioGrandeDeMostra maquina={maquina} minigame={minigame} aoFechar={fechar} />}
    </>
  )
}

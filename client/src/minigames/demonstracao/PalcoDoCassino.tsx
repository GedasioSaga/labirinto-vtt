import { useEffect, useRef, useState } from 'react'
import { criarSorteio } from '../../lib/jogosDeMesa/sorteio'
import type { CassinoDoJogador } from '../../player/estadoDoCassino'
import { duracaoDaFesta, pausaDaFestaMs } from '../../regras/cassino/festa'
import { custoDaAposta, tamanhoDaFesta, type Aposta, type MaquinaDoCassino } from '../../regras/cassino/maquinas'
import { duracaoDoGiro } from '../../regras/cassino/ritmo'
import { CENTESIMOS, girar } from '../../regras/cassino/rolos'
import { CassinoOverlay, type AcoesDoCassino } from '../cassino/tela/CassinoOverlay'
import type { MaoNaMaquina } from '../cassino/tela/Maquina'
import type { PropsDoPalco } from './tipos'

const FICHAS = 100
const MAQUINAS: readonly MaquinaDoCassino[] = ['antigo', 'moderno', 'pirata']
const GIROS = 3
const RESPOSTA_MS = 60
const ANTES_DE_PUXAR_MS = 700
const ENTRE_PUXADAS_MS = 900

/** A máquina de exemplo, cheia de fichas de exemplo: o sorteio é o de verdade, no nível Amigável, e nada disto toca a cena. */
function maquinaDeExemplo(maquina: MaquinaDoCassino): CassinoDoJogador {
  return {
    sessao: `exemplo-${maquina}`,
    convite: { sessao: `exemplo-${maquina}`, pinId: 'exemplo', tokenId: 'exemplo', peca: maquina, npc: 'Exemplo', fala: '', apostaMinima: 1, balcaoAqui: false, som: 0, festa: 100 },
    perguntando: false,
    conta: { saldo: FICHAS, modo: 'mentira', cotacao: 1, bolsa: 0, pilha: 0, pote: 0 },
    vez: 0,
    esperando: false,
    encenar: false,
  }
}

export default function PalcoDoCassino({ raiz, semente, aoAcabar }: PropsDoPalco) {
  const [maquina] = useState(() => MAQUINAS[Math.abs(semente) % MAQUINAS.length])
  const [cassino, setCassino] = useState(() => maquinaDeExemplo(maquina))
  const mao = useRef<MaoNaMaquina | null>(null)
  const acabar = useRef(aoAcabar)
  useEffect(() => {
    acabar.current = aoAcabar
  }, [aoAcabar])
  const [sorteio] = useState(() => criarSorteio(semente))
  const mesa = useRef({ pote: 0, giros: 0, saldo: FICHAS })
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [acoes] = useState<AcoesDoCassino>(() => ({
    entrarNoCassino: () => undefined,
    trocarNoCassino: () => false,
    pilhaDoCassino: () => false,
    fecharCassino: () => undefined,
    girarNoCassino: (aposta: Aposta) => {
      const { giro, pote } = girar(maquina, 'amigavel', aposta, mesa.current.pote, sorteio)
      const vez = mesa.current.giros + 1
      mesa.current = { pote, giros: vez, saldo: mesa.current.saldo - custoDaAposta(maquina, aposta) + giro.premio }
      const { saldo } = mesa.current
      const festa = duracaoDaFesta(tamanhoDaFesta(giro.premio, custoDaAposta(maquina, aposta), giro.grande !== undefined), 1)
      setCassino((antes) => ({ ...antes, vez, esperando: true }))
      relogio.current = setTimeout(() => {
        setCassino((antes) => ({ ...antes, esperando: false, encenar: true, giro: { vez, aposta, giro }, conta: { ...antes.conta, saldo, pote: Math.floor(pote / CENTESIMOS) } }))
        relogio.current = setTimeout(() => (vez < GIROS ? mao.current?.agir() : acabar.current()), duracaoDoGiro(maquina, giro) + pausaDaFestaMs(giro, 1) + festa + ENTRE_PUXADAS_MS)
      }, RESPOSTA_MS)
      return true
    },
  }))
  const [guardar] = useState(() => (nova: MaoNaMaquina | null) => {
    mao.current = nova
  })
  useEffect(() => {
    relogio.current = setTimeout(() => mao.current?.agir(), ANTES_DE_PUXAR_MS)
    return () => clearTimeout(relogio.current)
  }, [])
  return <CassinoOverlay cassino={cassino} acoes={acoes} raiz={raiz} aoMontar={guardar} />
}

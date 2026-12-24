import { useMemo, useState } from 'react'
import type { BolhaDoJogador } from '../../player/estadoDaBolha'
import { BolhaOverlay, urlDoJogoBolhaPara, type AcoesDaBolha } from '../bolha/tela/BolhaOverlay'
import { MINIGAME_BOLHA_PADRAO } from '../bolha/tipos'
import type { PropsDoPalco } from './tipos'
import { comORobo, usarFimDoGodot } from './usarFimDoGodot'

const EU = 'exemplo'
/** O robô do jogo apaga o fogo nas 100 (Fácil, clareira): `~/jogos/bolha-d-agua/tools/prova/rodar_robo.gd`, 24/12/2026. */
const SEMENTES_PROVADAS = 100

function bolhaDeExemplo(semente: number): BolhaDoJogador {
  const { npc, fala, cenario } = MINIGAME_BOLHA_PADRAO
  const sessao = `exemplo-${semente}`
  return {
    sessao,
    convite: { sessao, pinId: EU, npc, fala, cenario, modo: 'solo', premio: { texto: '' }, consequencia: { texto: '' }, participantes: [{ playerId: EU, nome: 'Exemplo' }] },
    pronto: true,
    comecar: { semente: 1 + (semente % SEMENTES_PROVADAS), dificuldade: 'facil', cenario, modo: 'solo', jogadores: [{ id: EU, nome: 'Exemplo' }] },
    pausada: false,
    fimEnviado: false,
  }
}

export default function PalcoDaBolha({ raiz, semente, aoAcabar }: PropsDoPalco) {
  const [bolha] = useState(() => bolhaDeExemplo(semente))
  const { acabou, acabar } = usarFimDoGodot('bolha', aoAcabar)
  const [falhou, setFalhou] = useState(false)
  const acoes = useMemo<AcoesDaBolha>(
    () => ({
      prontoBolha: () => false,
      fimBolha: () => {
        acabar()
        return true
      },
      fecharBolha: () => undefined,
      falhouBolha: () => {
        setFalhou(true)
        acabar()
        return true
      },
    }),
    [acabar],
  )
  if (falhou) return <p className="vce-nota">O jogo não carregou aqui. Confira a conexão e veja de novo.</p>
  return <BolhaOverlay bolha={{ ...bolha, pausada: acabou }} playerId={EU} acoes={acoes} raiz={raiz} demonstracao urlDoJogo={comORobo(urlDoJogoBolhaPara(window.location), 'robo')} />
}

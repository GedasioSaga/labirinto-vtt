import { useEffect, useMemo, useState } from 'react'
import type { AlavancaVivoMessage } from '../../net/protocoloDaAlavanca'
import type { AlavancaDoJogador } from '../../player/estadoDaAlavanca'
import { criarExemploDaAlavanca } from '../alavanca/mao'
import { DIF } from '../alavanca/sim'
import { AlavancaOverlay, type AcoesDaAlavanca } from '../alavanca/tela/AlavancaOverlay'
import { MINIGAME_ALAVANCA_PADRAO } from '../alavanca/tipos'
import type { PropsDoPalco } from './tipos'

const DIFICULDADE = 'normal'
const EU = { playerId: 'exemplo', nome: 'Exemplo' }

/** A rodada de exemplo já começando: a do mestre (tempo, dificuldade, porta) não entra aqui. */
function alavancaDeExemplo(semente: number): AlavancaDoJogador {
  const { cena, lugar, fala } = MINIGAME_ALAVANCA_PADRAO
  const sessao = `exemplo-${semente}`
  const { tempo } = DIF[DIFICULDADE]
  return {
    sessao,
    convite: { type: 'alavanca.convite', sessao, pinId: EU.playerId, cena, lugar, fala, dificuldade: DIFICULDADE, tempo, participantes: [EU], sozinho: false, abrePorta: false },
    pronto: true,
    comecar: { type: 'alavanca.comecar', sessao, dificuldade: DIFICULDADE, tempo, ordem: [EU] },
  }
}

export default function PalcoDaAlavanca({ raiz, semente, aoAcabar }: PropsDoPalco) {
  const [alavanca, setAlavanca] = useState(() => alavancaDeExemplo(semente))
  const [ouvintes] = useState(() => new Set<(msg: AlavancaVivoMessage) => void>())
  const acoes = useMemo<AcoesDaAlavanca>(
    () => ({
      prontoAlavanca: () => false,
      giroAlavanca: () => false,
      pausarAlavanca: () => false,
      continuarAlavanca: () => false,
      fecharAlavanca: () => undefined,
      pedirAlavanca: () => false,
      ouvirAlavanca: (ouvinte) => {
        ouvintes.add(ouvinte)
        return () => ouvintes.delete(ouvinte)
      },
    }),
    [ouvintes],
  )
  useEffect(() => {
    const { sessao } = alavancaDeExemplo(semente)
    const exemplo = criarExemploDaAlavanca(DIFICULDADE, sessao)
    let desde: number | null = null
    let quadro = 0
    const andar = (agora: number) => {
      desde ??= agora
      exemplo.andarAte((agora - desde) / 1000)
      const { partida } = exemplo
      const { t, p, vel, solta, giros } = partida
      for (const ouvinte of ouvintes) ouvinte({ type: 'alavanca.vivo', sessao, t, p, vel, tensao: exemplo.tensao(), solta, giros: [...giros] })
      if (partida.fase === 'rodada') {
        quadro = requestAnimationFrame(andar)
        return
      }
      const { tFim, pMax, soltou, maiorPausa } = partida
      setAlavanca((antes) => ({
        ...antes,
        fim: { type: 'alavanca.fim', sessao, tipo: partida.fase === 'baixou' ? 'baixou' : 'subiu', tFim: tFim ?? t, p, pMax, giros: [...giros], soltou, maiorPausa, portaAberta: false },
      }))
      aoAcabar()
    }
    quadro = requestAnimationFrame(andar)
    return () => cancelAnimationFrame(quadro)
  }, [semente, ouvintes, aoAcabar])
  // Sem `playerId` a tela só olha: quem gira é o exemplo, e o brilho de cada aperto chega como o de um colega.
  return <AlavancaOverlay alavanca={alavanca} playerId={undefined} acoes={acoes} raiz={raiz} />
}

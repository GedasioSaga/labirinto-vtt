import { useMemo, useState } from 'react'
import { registrarLance, type PescaDoJogador } from '../../player/estadoDaPesca'
import { criarMaoDaPesca, lanceCabeNoExemplo } from '../pesca/mao'
import { PescaOverlay, type AcoesDaPesca } from '../pesca/tela/PescaOverlay'
import { AMBIENTE_DO_NAVEGADOR, MotorDaPesca } from '../pesca/tela/motor'
import { MINIGAME_PESCA_PADRAO } from '../pesca/tipos'
import { useMovimentoReduzido } from '../../fechaduras/useMovimentoReduzido'
import { sementeQueCabe } from './sementeQueCabe'
import type { PropsDoPalco } from './tipos'

const EU = 'exemplo'

/** Um lance no lago de exemplo, já na água: a pescaria do mestre (prêmio, lances, dificuldade) não entra aqui. */
function pescariaDeExemplo(semente: number): PescaDoJogador {
  const { npc, fala, lago } = MINIGAME_PESCA_PADRAO
  const sessao = `exemplo-${sementeQueCabe(semente, (s) => lanceCabeNoExemplo(`${EU}|exemplo-${s}|${EU}`))}`
  return {
    sessao,
    convite: { sessao, pinId: EU, npc, fala, lago, lances: 1, permitida: 'normal', premio: { texto: '' }, consequencia: { texto: '' }, participantes: [{ playerId: EU, nome: 'Você' }] },
    pronto: 'normal',
    pausada: false,
    lances: [],
    cesto: [],
    fimEnviado: false,
  }
}

export default function PalcoDaPesca({ raiz, semente, aoAcabar }: PropsDoPalco) {
  const [pesca, setPesca] = useState(() => pescariaDeExemplo(semente))
  const reduzido = useMovimentoReduzido()
  const [motor] = useState(() => {
    const mao = criarMaoDaPesca()
    const novo: MotorDaPesca = new MotorDaPesca(
      {
        ...AMBIENTE_DO_NAVEGADOR,
        controles: () => [],
        quadro: (f) =>
          requestAnimationFrame((agora) => {
            mao(novo)
            f(agora)
          }),
      },
      reduzido,
    )
    return novo
  })
  const acoes = useMemo<AcoesDaPesca>(
    () => ({
      prontoPesca: () => false,
      vivoPesca: () => true,
      lancePesca: (lance) => {
        setPesca((antes) => registrarLance(antes, lance) ?? antes)
        aoAcabar()
        return true
      },
      fimPesca: () => true,
      fecharPesca: () => undefined,
    }),
    [aoAcabar],
  )
  return <PescaOverlay pesca={pesca} playerId={EU} acoes={acoes} motor={motor} armazem={null} raiz={raiz} />
}

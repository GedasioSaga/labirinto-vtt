import { useEffect, useRef, useState } from 'react'
import type { TiroDoJogador } from '../../player/estadoDoTiro'
import { useMovimentoReduzido } from '../../fechaduras/useMovimentoReduzido'
import { criarMaoDoTiro, RODADA_DO_EXEMPLO_S, rodadaServeDeExemplo } from '../tiro/mao'
import { AMBIENTE_DO_NAVEGADOR, MotorDoTiro } from '../tiro/tela/motor'
import { TiroOverlay, type AcoesDoTiro } from '../tiro/tela/TiroOverlay'
import { MINIGAME_TIRO_PADRAO } from '../tiro/tipos'
import { sementeQueCabe } from './sementeQueCabe'
import type { PropsDoPalco } from './tipos'

const EU = 'exemplo'

const SEM_MESTRE: AcoesDoTiro = { prontoTiro: () => false, vivoTiro: () => true, fimTiro: () => true, fecharTiro: () => undefined }

/** A barraca de exemplo com a rodada já liberada: a do mestre (prêmio, meta, tentativas) não entra aqui. */
function barracaDeExemplo(semente: number): TiroDoJogador {
  const { npc, fala, barraca } = MINIGAME_TIRO_PADRAO
  const sessao = `exemplo-${sementeQueCabe(semente, (s) => rodadaServeDeExemplo(`exemplo-${s}`))}`
  return {
    sessao,
    convite: { sessao, pinId: EU, npc, fala, barraca, tentativas: 1, usadas: 0, permitida: 'normal', meta: 'bronze', premio: { texto: '' }, consequencia: { texto: '' }, participantes: [{ playerId: EU, nome: 'Você' }] },
    convites: 1,
    usadas: 1,
    rodada: { n: 1, dificuldade: 'normal', semente: sessao },
    pausada: false,
  }
}

export default function PalcoDoTiro({ raiz, semente, aoAcabar }: PropsDoPalco) {
  const [tiro] = useState(() => barracaDeExemplo(semente))
  const reduzido = useMovimentoReduzido()
  const acabar = useRef(aoAcabar)
  useEffect(() => {
    acabar.current = aoAcabar
  }, [aoAcabar])
  const [motor] = useState(() => {
    const mao = criarMaoDoTiro(tiro.sessao)
    let parou = false
    const novo: MotorDoTiro = new MotorDoTiro(
      {
        ...AMBIENTE_DO_NAVEGADOR,
        controles: () => [],
        quadro: (f) =>
          requestAnimationFrame((agora) => {
            if (parou) return
            mao(novo)
            f(agora)
            // A rodada inteira passa de 15 s: a cena para no palco, com a pontuação à vista.
            if ((novo.rodada?.t ?? 0) < RODADA_DO_EXEMPLO_S) return
            parou = true
            acabar.current()
          }),
      },
      reduzido,
    )
    return novo
  })
  return <TiroOverlay tiro={tiro} playerId={EU} acoes={SEM_MESTRE} motor={motor} armazem={null} raiz={raiz} />
}

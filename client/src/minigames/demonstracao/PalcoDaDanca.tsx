import { useMemo, useState } from 'react'
import type { DancaDoJogador } from '../../player/estadoDaDanca'
import { notasDaMusica } from '../danca/coreografia'
import { DANCA_DO_EXEMPLO_S, gestosDaDanca } from '../danca/mao'
import { DancaOverlay, type AcoesDaDanca } from '../danca/tela/DancaOverlay'
import type { MotorDaDanca } from '../danca/tela/motor'
import { MINIGAME_PADRAO, type DificuldadeDanca } from '../danca/tipos'
import type { PropsDoPalco } from './tipos'

const EU = 'exemplo'
const DIFICULDADE: DificuldadeDanca = 'diversao'
/** Tempo de a tela aparecer antes de a contagem soar. */
const ESPERA_MS = 700

const SEM_MESTRE: AcoesDaDanca = { dancaPronto: () => false, dancaToques: () => true, dancaFim: () => true, fecharDanca: () => undefined }

/** A dança de exemplo já começando, na música da casa: a do mestre (música, nota, prêmio, porta) não entra aqui. */
function dancaDeExemplo(semente: number): DancaDoJogador {
  const { npc, fala, notaMin } = MINIGAME_PADRAO
  const sessao = `exemplo-${semente}`
  return {
    sessao,
    convite: { sessao, pinId: sessao, npc, fala, permitida: DIFICULDADE, notaMin, premio: { tipo: 'nada', texto: '' }, musica: { tipo: 'demo' }, participantes: [{ playerId: EU, nome: 'Você' }] },
    pronto: DIFICULDADE,
    comecar: { emMs: ESPERA_MS, participantes: [{ playerId: EU, nome: 'Você', dificuldade: DIFICULDADE }], recebidoEm: performance.now() },
    pausada: false,
    colegas: [],
    placares: {},
    fimEnviado: false,
  }
}

export default function PalcoDaDanca({ raiz, semente, aoAcabar }: PropsDoPalco) {
  const [danca] = useState(() => dancaDeExemplo(semente))
  const mao = useMemo(() => {
    const gestos = gestosDaDanca(notasDaMusica({ tipo: 'demo' }, DIFICULDADE, danca.sessao))
    const inicio = (danca.comecar?.recebidoEm ?? 0) + ESPERA_MS
    let proximo = 0
    return (motor: MotorDaDanca, agora: number): void => {
      for (let gesto = gestos[proximo]; gesto !== undefined && inicio + gesto.t * 1000 <= agora; gesto = gestos[++proximo]) {
        const quando = inicio + gesto.t * 1000
        if (gesto.aperta) motor.apertar(gesto.lane, 'mao', quando)
        else motor.soltar(gesto.lane, 'mao', quando)
      }
      if (agora < inicio + DANCA_DO_EXEMPLO_S * 1000) return
      // A música inteira passa de 15 s: a cena para na pista, com a pontuação à vista e o som calado.
      motor.destruir()
      aoAcabar()
    }
  }, [danca, aoAcabar])
  return <DancaOverlay danca={danca} playerId={EU} acoes={SEM_MESTRE} armazem={null} raiz={raiz} mao={mao} />
}

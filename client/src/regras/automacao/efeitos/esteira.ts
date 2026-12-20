/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, efeito 9 (fatia c): A ESTEIRA DA SALA anda `rodadas` vezes, uma a cada `cadaS` segundos
 * (a primeira na hora; teto de 20 rodadas, uma a cada 6 s de fábrica: `RODADAS_DA_ESTEIRA`, `CADA_S_DA_ESTEIRA`). O
 * efeito não empurra ninguém: ele deixa o evento `esteira` no mundo, e quem roda o mundo (a sessão do mestre, fatia e)
 * dá cada empurrão com `advanceRoomConveyor` (`lib/conveyors.ts`), que anda só a esteira dessa sala, sem as outras e
 * sem as cabines. Não tem volta (`comoVolta`): o que andou, andou.
 */
import { conveyorOfRoom } from '../../../lib/conveyors'
import { limitarNaFaixa } from '../../faixa'
import type { AplicadorDeEfeitos } from '../aplicador'
import { CADA_S_DA_ESTEIRA, RODADAS_DA_ESTEIRA } from '../limites'
import { comEvento, type MundoDaAutomacao } from '../mundo'

export const efeitoDeEsteira: AplicadorDeEfeitos<MundoDaAutomacao> = {
  /** Nada a guardar (''); a sala sem esteira (ou que sumiu) é alvo que sumiu. */
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'esteira') return null
    return conveyorOfRoom(mundo.mapa, efeito.alvo) === null ? null : ''
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'esteira' || passo.sentido === 'volta') return mundo
    return comEvento(mundo, {
      tipo: 'esteira',
      salaId: efeito.alvo,
      rodadas: limitarNaFaixa(efeito.rodadas, RODADAS_DA_ESTEIRA),
      cadaS: limitarNaFaixa(efeito.cadaS, CADA_S_DA_ESTEIRA),
    })
  },
}

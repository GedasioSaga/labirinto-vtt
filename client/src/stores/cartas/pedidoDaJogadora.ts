import type { AcaoDaJogadora, MotivoDaRecusaDeCartas } from '../../net/campanha/protocoloDaCampanha'

/**
 * O GESTO DA JOGADORA NUMA MESA DE CARTAS (22/12/2026, item 43), aplicado na mesa do mestre. `null` = feito; senão o
 * motivo, que volta à tela dela. NEUTRO até a frente H2 encher: não há mesa de cartas, e todo gesto é recusado.
 */
export function pedirCartasNoApp(_playerId: string, _nome: string, _mesaId: string, _acao: AcaoDaJogadora): MotivoDaRecusaDeCartas | null {
  return 'nao-pode'
}

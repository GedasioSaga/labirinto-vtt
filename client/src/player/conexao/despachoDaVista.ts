/**
 * A VISTA DO JOGADOR: a `vista.predio` que chega já cortada para ela (`net/vistaDoPredioNoHost.ts`) troca a vista
 * inteira (retrato, fundo da cena e aberturas); a mensagem vazia apaga. Quem desenha é `player/vista/vistaDoPredio/`.
 * A VIAGEM (`fundo.viagem`, `net/protocoloDaViagem.ts`) entra pela mesma porta: o veículo em que ela está anda, ou parou.
 */
import { parseFundoDaViagem } from '../../net/protocoloDaViagem'
import { parseVistaDoPredio } from '../../net/protocoloDaVista'
import type { PlayerState } from './estado'

interface ContextoDoDespachoDaVista {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarDespachoDaVista(ctx: ContextoDoDespachoDaVista) {
  function despacharVista(data: Record<string, unknown>): void {
    if (ctx.state.status !== 'playing') return
    const doVeiculo = parseFundoDaViagem(data)
    if (doVeiculo !== null) return ctx.setState({ viagem: doVeiculo.viagem })
    const msg = parseVistaDoPredio(data)
    if (msg === null) return
    const vazia = msg.retrato === undefined && msg.fora === undefined && (msg.baixo ?? []).length === 0
    ctx.setState({ vistaDoPredio: vazia ? undefined : msg })
  }
  return { despacharVista }
}

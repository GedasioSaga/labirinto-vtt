/**
 * O MAPA COMO A DONA DA FICHA O TEM NA TELA (`HostSession.chaoDaDona`), para a store que põe a ficha em algum lugar. Quem liga é
 * `ligarSalaAoEnvio` (`enviarParaCena.ts`): a aventura não o importa, porque é ele que importa a aventura.
 */
import type { ChaoDoPassageiro } from '../lib/travessiaDaFicha'

const SEM_SALA: ChaoDoPassageiro = () => null

let daSala: ChaoDoPassageiro = SEM_SALA

export function ligarChaoNaTelaDela(fonte: ChaoDoPassageiro): void {
  daSala = fonte
}

/** Só com as fichas da tela dela. `null` = sem sala aberta, ou ficha sem dona: vale o mapa inteiro. */
export const chaoNaTelaDela: ChaoDoPassageiro = (...args) => daSala(...args)

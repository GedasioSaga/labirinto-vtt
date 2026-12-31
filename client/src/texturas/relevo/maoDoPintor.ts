/**
 * UMA MÃO DO PINTOR DO RELEVO: guarda a cena que a página manda e pinta o que ela pede, azulejo ou ponte. É a mesma no worker e,
 * sem worker, na própria página.
 */
import type { Caixa } from '../../regras/cidade/contas'
import { comOsPedacos, type PedacosDaCena } from './cenaAoFio'
import type { CenaDoPintor, PonteParaPintar } from './cenaDaPintura'
import { criarPintor, type AzulejoDoRelevo } from './pintor'
import { pintarPonte, type PontePintada } from './ponte'

export interface MudancaDaCena {
  readonly tipo: 'cena'
  readonly versao: number
  /** Outro relevo: esquece o de antes. */
  readonly doZero: boolean
  readonly pedacos: PedacosDaCena
  /** Onde mudou, em quadrados; `null` = é outro relevo. */
  readonly sujas: readonly Caixa[] | null
}

export interface PedidoDeAzulejo {
  readonly chave: string
  readonly nivel: number
  readonly i: number
  readonly j: number
}

export type PedidoAoPintor = MudancaDaCena | ({ readonly tipo: 'pintar' } & PedidoDeAzulejo) | { readonly tipo: 'ponte'; readonly chave: string; readonly ponte: PonteParaPintar }

export interface AzulejoPintado extends AzulejoDoRelevo {
  readonly tipo: 'azulejo'
  readonly chave: string
  /** A cena em que foi pintado. */
  readonly versao: number
}
export type DoPintor = AzulejoPintado | ({ readonly tipo: 'ponte'; readonly chave: string } & PontePintada)

/** Devolve o que foi pedido para pintar; `null` quando era só cena nova. */
export function criarMaoDoPintor(): (pedido: PedidoAoPintor) => DoPintor | null {
  const pintor = criarPintor()
  let versao = 0
  let cena: CenaDoPintor | null = null
  return (p) => {
    if (p.tipo === 'pintar') return { tipo: 'azulejo', chave: p.chave, versao, ...pintor.pintarAzulejo(p.nivel, p.i, p.j) }
    if (p.tipo === 'ponte') return { tipo: 'ponte', chave: p.chave, ...pintarPonte(p.ponte) }
    versao = p.versao
    cena = comOsPedacos(p.doZero ? null : cena, p.pedacos)
    pintor.trocarCena(cena, p.sujas)
    return null
  }
}

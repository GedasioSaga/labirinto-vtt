/**
 * UMA MÃO DO PINTOR DA CAVERNA: guarda a caverna que a página vai mandando aos pedaços e pinta os azulejos pedidos. É a mesma
 * no worker e, sem worker, na própria página.
 */
import type { Caixa } from '../../regras/cidade/contas'
import { lerBlocos, type MedidaDaMalha } from '../../regras/caverna/malha'
import type { SalaEmCelulas } from '../../regras/caverna/salas'
import type { AparenciaDaCaverna, BlocoDaCaverna, EnfeitesDaCaverna } from '../../types/mapa/caverna'
import type { TrechoDePassagem } from '../../types/mapa/relevo'
import { criarPintor, type AzulejoDaCaverna } from './pintor'

/** A caverna muda por pedaços: só vão os blocos que mudaram. O que é `null` está como estava. */
export interface MudancaDaCena extends MedidaDaMalha {
  readonly tipo: 'cena'
  readonly versao: number
  /** Outra caverna: esquece a de antes. */
  readonly doZero: boolean
  readonly falta: number
  readonly blocos: readonly BlocoDaCaverna[]
  /** Os blocos que deixaram de existir. */
  readonly sairam: readonly string[]
  readonly cara: { readonly grao: number; readonly aparencia: AparenciaDaCaverna } | null
  /** O que a mão tirou ou pôs no chão, inteiro; vazio = nada. */
  readonly enfeites: EnfeitesDaCaverna | null
  readonly salas: readonly SalaEmCelulas[] | null
  readonly degrau: number
  readonly passagens: readonly TrechoDePassagem[] | null
  /** Onde o relevo se refaz, em quadrados. */
  readonly sujas: readonly Caixa[]
}

export interface PedidoDeAzulejo {
  readonly chave: string
  readonly nivel: number
  readonly i: number
  readonly j: number
}

export type PedidoAoPintor = MudancaDaCena | ({ readonly tipo: 'pintar' } & PedidoDeAzulejo)

export interface AzulejoPintado extends AzulejoDaCaverna {
  readonly chave: string
  /** A cena em que foi pintado. */
  readonly versao: number
}

/** Devolve o azulejo quando o pedido é de pintar; `null` quando era só cena nova. */
export function criarMaoDoPintor(): (pedido: PedidoAoPintor) => AzulejoPintado | null {
  const pintor = criarPintor()
  const blocos = new Map<string, BlocoDaCaverna>()
  let salas: readonly SalaEmCelulas[] = []
  let passagens: readonly TrechoDePassagem[] = []
  let cara: MudancaDaCena['cara'] = null
  let enfeites: EnfeitesDaCaverna = {}
  let versao = 0
  return (p) => {
    if (p.tipo === 'pintar') return { chave: p.chave, versao, ...pintor.pintarAzulejo(p.nivel, p.i, p.j) }
    versao = p.versao
    if (p.doZero) blocos.clear()
    for (const id of p.sairam) blocos.delete(id)
    for (const bloco of p.blocos) blocos.set(bloco.id, bloco)
    salas = p.salas ?? salas
    passagens = p.passagens ?? passagens
    cara = p.cara ?? cara
    enfeites = p.enfeites ?? enfeites
    if (cara !== null) pintor.trocarCena({ leitura: lerBlocos([...blocos.values()], p.falta), salas, L: p.L, A: p.A, degrau: p.degrau, patamares: cara.aparencia.patamares ?? 1, passagens, enfeites, ...cara }, p.doZero ? null : p.sujas)
    return null
  }
}

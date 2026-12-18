import { EPOCA_PADRAO, PADRAO_PADRAO, TETO_DE_PECAS, type QuantidadeDoInterior } from '../../regras/interior/arranjo'
import { FAIXA_DA_PORTA } from '../../regras/interior/faixaLivre'
import { SALA_GRANDE } from '../../regras/interior/salaGrande'
import type { OpcoesDaSaida } from '../../regras/interior/saidaDaVez'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'

/*
 * A ESCOLHA LEMBRADA (interiores prontos, I3): a época, o padrão e os ajustes do arranjo valem para a próxima escolha
 * da sessão (PARTE-4, "Efeitos e opções": ficam na escolha, lembrados na sessão). Nada disso vai ao mapa nem ao
 * arquivo: é só o pedido que a tela monta para a regra (`OpcoesDaSaida`).
 */

/** Os ajustes do arranjo: cada efeito liga e desliga e tem valor (a regra aceita os quatro, `OpcoesDoArranjo`). */
export interface AjustesDoArranjo {
  /** Faixa livre na frente de cada porta e no caminho entre as portas. */
  readonly faixaLigada: boolean
  /** Profundidade da faixa, em casas (`FAIXA_DA_PORTA`, 1 a 3). */
  readonly faixaCasas: number
  readonly quantidade: QuantidadeDoInterior
  /** Tapete, quadro, vaso. */
  readonly enfeites: boolean
  /** Teto de peças por cômodo (`TETO_DE_PECAS`, 8 a 40); as cadeiras contam. */
  readonly teto: number
  /** O modelo único na sala muito maior que a ideal: repete o que se repete ou junta tudo num canto (`salaGrande.ts`). */
  readonly salaGrande: boolean
  /** A partir de quantas vezes a sala ideal (`SALA_GRANDE`, 2 a 6). */
  readonly salaGrandeVezes: number
}

export interface EscolhaLembrada {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly ajustes: AjustesDoArranjo
}

export const AJUSTES_PADRAO: AjustesDoArranjo = {
  faixaLigada: true,
  faixaCasas: FAIXA_DA_PORTA.padrao,
  quantidade: 'media',
  enfeites: true,
  teto: TETO_DE_PECAS.padrao,
  salaGrande: true,
  salaGrandeVezes: SALA_GRANDE.padrao,
}

let lembrada: EscolhaLembrada = { epoca: EPOCA_PADRAO, padrao: PADRAO_PADRAO, ajustes: AJUSTES_PADRAO }

/** A escolha da última vez (nesta sessão do app). */
export function escolhaLembrada(): EscolhaLembrada {
  return lembrada
}

/** Guarda o que mudou: a próxima escolha abre com isto. */
export function lembrarEscolha(mudanca: Partial<EscolhaLembrada>): void {
  lembrada = { ...lembrada, ...mudanca }
}

/** O pedido da regra: a época, o padrão e os ajustes como `OpcoesDaSaida`. */
export function opcoesDaSaida(epoca: Epoca, padrao: PadraoDaZona, ajustes: AjustesDoArranjo): OpcoesDaSaida {
  return {
    epoca,
    padrao,
    quantidade: ajustes.quantidade,
    enfeites: ajustes.enfeites,
    teto: ajustes.teto,
    faixa: { ligada: ajustes.faixaLigada, casas: ajustes.faixaCasas },
    salaGrande: { ligada: ajustes.salaGrande, vezes: ajustes.salaGrandeVezes },
  }
}

/** Os ajustes iguais aos de fábrica: o resumo da seção fechada diz "como vem". */
export function ajustesDeFabrica(a: AjustesDoArranjo): boolean {
  return (
    a.faixaLigada === AJUSTES_PADRAO.faixaLigada &&
    a.faixaCasas === AJUSTES_PADRAO.faixaCasas &&
    a.quantidade === AJUSTES_PADRAO.quantidade &&
    a.enfeites === AJUSTES_PADRAO.enfeites &&
    a.teto === AJUSTES_PADRAO.teto &&
    a.salaGrande === AJUSTES_PADRAO.salaGrande &&
    a.salaGrandeVezes === AJUSTES_PADRAO.salaGrandeVezes
  )
}

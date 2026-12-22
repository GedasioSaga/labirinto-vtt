import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import type { PedidoDoInterior } from './aplicar'
import type { AjustesDoArranjo, ReceitaDoArranjo } from './meusArranjos'
import type { OpcoesDaSaida } from './saidaDaVez'

/*
 * A RECEITA VIRA PEDIDO (interiores prontos, 18/12/2026, "Meus arranjos"): o arranjo guardado (`meusArranjos.ts`) é
 * uma receita, não a posição das peças. Aqui ela vira o pedido de mobiliar de uma sala qualquer: a mesma vez, a época,
 * a riqueza e os ajustes, e a versão forçada quando ela serve a esta sala. A que não serve cai como hoje
 * (`variantesQueServem`), e quem chama avisa. Puro (muro `regras-puras`).
 */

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
    acabamento: ajustes.acabamento,
  }
}

/** Onde a receita vai: a sala e o que a escolha aberta passa a cada clique (o modo, os do clique anterior, os de fora). */
export type OndeAplicar = Pick<PedidoDoInterior, 'salaId' | 'modo' | 'tirarAntes' | 'fora'>

export interface ReceitaNaSala {
  readonly pedido: PedidoDoInterior
  /** A versão guardada não serve a esta sala: o pedido vai sem ela, e a regra escolhe pela vez entre as que servem. */
  readonly versaoCaiu: boolean
}

/**
 * A receita como pedido de mobiliar: a mesma vez, a época, a riqueza e os ajustes dela, com a versão forçada quando
 * ela está entre as que servem a esta sala (`servem`, os ids na ordem da regra: `variantesQueServem` na grade do
 * clique, que a tela tira de `versoesDaSala`). Senão, a versão cai: o pedido vai sem ela e a regra escolhe como hoje
 * (`varianteDaVez`, pela vez).
 */
export function pedidoDaReceita(receita: ReceitaDoArranjo, onde: OndeAplicar, servem: readonly string[]): ReceitaNaSala {
  const opcoes = opcoesDaSaida(receita.epoca, receita.padrao, receita.ajustes)
  const serve = servem.includes(receita.variante)
  return {
    pedido: {
      salaId: onde.salaId,
      modeloId: receita.modeloId,
      modo: onde.modo,
      vez: receita.vez,
      ...(onde.tirarAntes === undefined ? {} : { tirarAntes: onde.tirarAntes }),
      ...(onde.fora === undefined ? {} : { fora: onde.fora }),
      opcoes: serve ? { ...opcoes, variante: receita.variante } : opcoes,
    },
    versaoCaiu: !serve,
  }
}

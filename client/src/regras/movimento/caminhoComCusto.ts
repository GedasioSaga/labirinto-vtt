/**
 * O MENOR CAMINHO EM BLOCOS COM CUSTO (22/12/2026, item 22), para a batalha. Pura. Hoje é o menor caminho de sempre
 * (`lib/batalha/blocos.ts`), com o custo igual aos blocos: a frente F1 põe a fila por custo. Só é chamada quando algo pesa.
 */
import { casasAoAlcance, menorCaminhoEmBlocos, type Casa, type MapaDosBlocos, type MovimentoEmBlocos } from '../../lib/batalha/blocos'

export type CustoDaCasa = (de: Casa, para: Casa) => number

export function menorCaminhoComCusto(mapa: MapaDosBlocos, de: Casa, para: Casa, limite: number, _custo: CustoDaCasa): (MovimentoEmBlocos & { custo: number }) | null {
  const caminho = menorCaminhoEmBlocos(mapa, de, para, limite)
  return caminho === null ? null : { ...caminho, custo: caminho.blocos }
}

export function casasAoAlcanceComCusto(mapa: MapaDosBlocos, de: Casa, limite: number, _custo: CustoDaCasa): { casa: Casa; blocos: number; custo: number }[] {
  return casasAoAlcance(mapa, de, limite).map((achada) => ({ ...achada, custo: achada.blocos }))
}

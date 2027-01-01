/**
 * AS PEÇAS VISTAS DE CIMA no catálogo dos carimbos (22/12/2026, item 16): a ficha de cada linha de `tabela.ts`, na
 * ordem dela. Leve: o desenho só é buscado na hora de pintar (`arteDosPintados.ts`).
 */
import { pintorDe } from './arteDosPintados'
import { ladoDaArte, PX_DO_RELEVO_POR_CASA, QUADRO_CENTRADO, type DefinicaoDeCima } from './definicao'
import { FAMILIAS_VISTAS_DE_CIMA } from './tabela'
import { carimboDeCima } from '../../regras/carimbosDeCima'
import { lerSolta, nomeDaSolta } from '../../regras/soltas/tipos'

export const CARIMBOS_VISTOS_DE_CIMA: readonly DefinicaoDeCima[] = FAMILIAS_VISTAS_DE_CIMA.flatMap((familia) =>
  Object.entries(familia.pecas).map(([id, { nome, casas, altura, sombra, traco, brasa }]) => ({
    id,
    nome,
    tamanho: Math.round(casas * PX_DO_RELEVO_POR_CASA),
    sombra,
    ...(traco === undefined ? {} : { traco }),
    casas,
    altura,
    quadro: QUADRO_CENTRADO,
    ladoDaArte: ladoDaArte(casas) / (familia.macia === true ? 2 : 1),
    pintar: pintorDe(id, sombra),
    ...(brasa === undefined ? {} : { brasa }),
  })),
)

/** A ficha da planta ou da pedra que o mestre pegou no relevo ou na caverna (`regras/soltas/tipos.ts`): não entra na lista nem no painel. */
export function fichaDaSolta(id: string): DefinicaoDeCima | null {
  const [s, ficha] = [lerSolta(id), carimboDeCima(id)]
  if (s === null || ficha === undefined) return null
  const { casas, altura } = ficha
  // Na caverna ela não tem a sombra comprida do sol: a do pé já está no desenho.
  const sombra = altura > 0 ? 'deitada' : 'nenhuma'
  return { id, nome: nomeDaSolta(s), tamanho: Math.round(casas * PX_DO_RELEVO_POR_CASA), sombra, casas, altura, quadro: QUADRO_CENTRADO, ladoDaArte: ladoDaArte(casas), pintar: pintorDe(id, sombra) }
}

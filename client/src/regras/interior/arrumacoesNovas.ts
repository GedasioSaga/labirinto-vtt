import { mulberry32 } from '../../lib/dados3d/acaso'
import type { Arranjo, OpcoesDoArranjo, QuantidadeDoInterior } from './arranjo'
import { arrumarCela } from './arrumacaoCela'
import { arrumarDelegacia } from './arrumacaoDelegacia'
import { arrumarDeposito } from './arrumacaoDeposito'
import { arrumarEscritorio } from './arrumacaoEscritorio'
import { arrumarEstabulo } from './arrumacaoEstabulo'
import { arrumarPaiol } from './arrumacaoPaiol'
import { arrumarQuintal } from './arrumacaoQuintal'
import { arrumarTemplo } from './arrumacaoTemplo'
import type { CenaDaArrumacao } from './arrumacoes'
import type { GradeDaSala } from './gradeDaSala'
import type { ModeloDeInterior, PecaDoModelo, VarianteDoInterior } from './modelos'
import { ESTABULO, PAIOL, QUINTAL } from './modelos/anexos'
import { DEPOSITO } from './modelos/comercio'
import { CELA, DELEGACIA } from './modelos/misterio'
import { ESCRITORIO, TEMPLO } from './modelos/trabalho'
import { todasAsVariantes } from './variantes'

/*
 * AS ARRUMAÇÕES NOVAS (22/12/2026, item 17): os oito modelos que saíam só do sorteio peça a peça, um arquivo por cômodo
 * (`arrumacao<Comodo>.ts`), no fim da cadeia de `arrumacoes.ts`. Aqui só se escolhe de quem é a sala. A arrumação que
 * devolve `null` deixa a sala IGUAL à de antes: ela tem sorte própria, e a do arranjo não anda.
 */

/** O que cada arrumação nova recebe da escolha do mestre: a cena mais a quantidade e os enfeites. */
export interface OpcoesDaArrumacaoNova extends CenaDaArrumacao {
  /** Pouca, Média ou Muita (ausente = Média): o alvo de peças pela régua (`quantidade.ts`). */
  readonly quantidade?: QuantidadeDoInterior
  /** `false` = o mestre desligou os Enfeites (tapete, quadro, vaso). */
  readonly enfeites: boolean
}

type ArrumarOComodo = (grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacaoNova, reservada: Uint8Array, sorte: () => number) => Arranjo | null

const POR_MODELO: readonly (readonly [ModeloDeInterior, ArrumarOComodo])[] = [
  [ESCRITORIO, arrumarEscritorio],
  [DELEGACIA, arrumarDelegacia],
  [CELA, arrumarCela],
  [TEMPLO, arrumarTemplo],
  [DEPOSITO, arrumarDeposito],
  [ESTABULO, arrumarEstabulo],
  [PAIOL, arrumarPaiol],
  [QUINTAL, arrumarQuintal],
]

/**
 * A arrumação de cada variante, pela LISTA DE PEÇAS dela (a variante não diz de que modelo é). A lista mudada por outra
 * regra (as peças de apoio e só as essenciais da casa com planta, só o que se repete na sala grande) é outra lista, não
 * está aqui e vai peça a peça: a arrumação poria o cômodo inteiro onde se pediu só parte dele. As variantes do Depósito
 * com `arrumacaoDaAdega` (D1 a D3) são da adega, também quando ela não vale na sala.
 */
const PELAS_PECAS: ReadonlyMap<readonly PecaDoModelo[], ArrumarOComodo> = new Map(
  POR_MODELO.flatMap(([modelo, arrumar]) =>
    todasAsVariantes(modelo)
      .filter((v) => v.arrumacaoDaAdega === undefined)
      .map((v) => [v.pecas, arrumar] as const),
  ),
)

/** Afasta a sorte das arrumações novas da do arranjo, que parte da mesma semente. */
const SEMENTE_DAS_NOVAS = 0x17d1

/**
 * A arrumação nova que vale nesta sala; `null` = nenhuma (o peça a peça). A zona da Casa inteira (`divisa`) nunca leva
 * arrumação, como nas outras oito. `_sorteDoArranjo` não se gasta de propósito: um sorteio a mais aqui mudaria a sala do
 * peça a peça na mesma vez.
 */
export function arrumacaoNova(grade: GradeDaSala, variante: VarianteDoInterior, opcoes: OpcoesDoArranjo, cena: CenaDaArrumacao, reservada: Uint8Array, _sorteDoArranjo: () => number): Arranjo | null {
  const arrumar = PELAS_PECAS.get(variante.pecas)
  if (arrumar === undefined || grade.divisa !== undefined) return null
  const sorte = mulberry32(Math.imul(opcoes.semente ?? 1, 7919) + SEMENTE_DAS_NOVAS)
  return arrumar(grade, variante, { ...cena, quantidade: opcoes.quantidade, enfeites: opcoes.enfeites !== false }, reservada, sorte)
}

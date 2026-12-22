import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import type { Arranjo, OpcoesDoArranjo } from './arranjo'
import { arrumarAdega } from './arrumacaoAdega'
import { arrumarBanheiro } from './arrumacaoBanheiro'
import { arrumarCozinha } from './arrumacaoCozinha'
import { arrumarLoja } from './arrumacaoLoja'
import { arrumarOficina } from './arrumacaoOficina'
import { arrumarQuarto } from './arrumacaoQuarto'
import { arrumarSalaDeEstar } from './arrumacaoSala'
import { arrumarTaverna } from './arrumacaoTaverna'
import { arrumacaoNova } from './arrumacoesNovas'
import type { GradeDaSala } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'

/*
 * AS ARRUMAÇÕES DAS REFERÊNCIAS (20/12/2026; veio do `arranjar` de `arranjo.ts`, que chegou a 981 linhas de 1.000): a
 * cadeia que tenta, antes do sorteio peça a peça, a arrumação de cada cômodo feita das referências de
 * `docs/design/referencias-casas/` (a taverna, a sala de estar, o quarto, a cozinha, o banheiro, a loja, a adega e a oficina). A primeira
 * que vale devolve o arranjo; nenhuma, `null`, e o `arranjar` segue como sempre. A ordem é a de antes: cada arrumação
 * gasta a sorte do arranjo, então trocar a ordem troca os arranjos já vistos. Arrumação nova entra aqui, no fim.
 */

/** O que todas as arrumações recebem da escolha: a época, a riqueza e o teto de peças já limitado. */
export interface CenaDaArrumacao {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly teto: number
}

/** A arrumação das referências que vale nesta sala e nesta variante; `null` = nenhuma (o peça a peça). */
export function arrumacaoDasReferencias(grade: GradeDaSala, variante: VarianteDoInterior, opcoes: OpcoesDoArranjo, cena: CenaDaArrumacao, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const { epoca, padrao, teto } = cena
  // A quantidade da escolha (Pouca, Média, Muita) vale em todas, pela mesma conta (`quantidade.ts`); ausente = Média.
  const { quantidade } = opcoes
  return (
    arrumarTaverna(grade, variante, { epoca, padrao, teto, quantidade, enfeites: opcoes.enfeites !== false, ...(opcoes.taverna === undefined ? {} : { taverna: opcoes.taverna }) }, reservada, sorte) ??
    arrumarSalaDeEstar(grade, variante, { epoca, padrao, teto, quantidade, ...(opcoes.salaDeEstar === undefined ? {} : { sala: opcoes.salaDeEstar }) }, reservada, sorte) ??
    arrumarQuarto(grade, variante, { epoca, padrao, teto, quantidade, ...(opcoes.quarto === undefined ? {} : { quarto: opcoes.quarto }) }, reservada, sorte) ??
    arrumarCozinha(grade, variante, { epoca, padrao, teto, quantidade, ...(opcoes.cozinha === undefined ? {} : { cozinha: opcoes.cozinha }) }, reservada, sorte) ??
    arrumarBanheiro(grade, variante, { epoca, padrao, teto, quantidade, ...(opcoes.banheiro === undefined ? {} : { banheiro: opcoes.banheiro }) }, reservada, sorte) ??
    arrumarLoja(grade, variante, { epoca, padrao, teto, quantidade, ...(opcoes.loja === undefined ? {} : { loja: opcoes.loja }) }, reservada, sorte) ??
    arrumarAdega(grade, variante, { epoca, padrao, teto, quantidade, ...(opcoes.adega === undefined ? {} : { adega: opcoes.adega }) }, reservada, sorte) ??
    arrumarOficina(grade, variante, { epoca, padrao, teto, quantidade, ...(opcoes.oficina === undefined ? {} : { oficina: opcoes.oficina }) }, reservada, sorte) ??
    arrumacaoNova(grade, variante, opcoes, cena, reservada, sorte)
  )
}

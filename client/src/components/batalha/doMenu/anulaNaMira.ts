/**
 * O "ANULA O DANO" DAS CONDIÇÕES NA MIRA (B27, 28/12/2026): a mira prometia "chega 40" em quem está Intangível, e o golpe
 * tirava 0. A conta é a do motor (`anulaDosSelos` e o corte dele), só com as condições que quem olha já vê escritas no alvo.
 *
 * Nada além disso: a passiva "Anula o dano" do alvo depende do limite, do SP e do dado, e na tela da jogadora entregaria o
 * segredo da ficha. O que a tela não tem como saber (o "só em" do golpe, a exceção por tipo que a resposta de uma pergunta
 * pode mudar) fica sem promessa nenhuma: a linha mostra a conta de sempre.
 */

import { anulaTudo, danoDepoisDoCorte, type OQueOGolpeTem } from '../../../lib/batalha/anulaODano'
import { anulaDosSelos, nomesDasFormasLigadas } from '../../../lib/batalha/anulaDosSelos'
import { regrasDoSelo, type SeloComARegra } from '../../../lib/batalha/condicoes'
import { tiposDoGolpe } from '../../../lib/batalha/golpe'
import { bateDoCartao, type ChaveDaMecanica } from '../../../lib/batalha/mecanicasAMao'
import type { Personagem } from '../../../lib/personagem'
import type { GolpeNaTela } from './tipos'
import type { AlvoNaMira } from './tiposDaMira'

/** O que o golpe leva para a exceção "a não ser que o golpe tenha X": os tipos dele e as formas ligadas de quem usa. `cartao` null = a Mão nua, sem tipo. */
export function oQueOGolpeLeva(cartao: ChaveDaMecanica | null, personagem: Personagem | null): OQueOGolpeTem {
  return { tipos: tiposDoGolpe(bateDoCartao(cartao), cartao, []), nomes: personagem === null ? [] : nomesDasFormasLigadas(personagem) }
}

/** As condições à vista que anulam o dano, para o alvo da mira. */
export function selosQueAnulam(selos: readonly SeloComARegra[] | undefined): SeloComARegra[] {
  return (selos ?? []).filter((selo) => regrasDoSelo(selo)?.anula !== undefined)
}

/** O TIPO do golpe ainda pode mudar na mira (o "Imbuir?", a opção). A bala e a arma escolhidas não mudam: o motor lê os tipos do cartão. */
function oTipoAindaMuda({ perguntas, opcoes }: Pick<GolpeNaTela, 'perguntas' | 'opcoes'>): boolean {
  return [perguntas, opcoes].some((escolha) => (escolha?.length ?? 0) > 0)
}

/** A tela tem tudo o que esta condição pergunta sobre o golpe? */
function daParaAfirmar(selo: SeloComARegra, golpe: GolpeNaMiraQueAnula, selosDeQuemUsa: readonly string[] | undefined): boolean {
  const anula = regrasDoSelo(selo)?.anula
  if (anula?.so !== undefined) return false
  if (anula?.exceto === undefined) return true
  if (golpe.levaParaOAnula === undefined || selosDeQuemUsa === undefined) return false
  // A exceção pelo nome ("tenha Haki") olha o golpe, as condições e as formas de quem usa: nenhuma resposta muda isso.
  return 'nome' in anula.exceto || !oTipoAindaMuda(golpe)
}

type GolpeNaMiraQueAnula = Pick<GolpeNaTela, 'nome' | 'levaParaOAnula' | 'perguntas' | 'opcoes'>

/** O que sobra do golpe neste alvo e a condição que o cortou ("Intangível", 0). */
export interface AnulaNaMira {
  nome: string
  chega: number
}

/**
 * Quanto de `dano` chega neste alvo por causa de uma condição dele; `null` = nenhuma corta, ou a tela não sabe dizer.
 * `selosDeQuemUsa` = os nomes das condições de quem bate (a exceção pelo nome também olha para elas).
 */
export function anulaNaMira(golpe: GolpeNaMiraQueAnula, selosDeQuemUsa: readonly string[] | undefined, alvo: Pick<AlvoNaMira, 'selosQueAnulam'>, dano: number): AnulaNaMira | null {
  const selos = alvo.selosQueAnulam ?? []
  if (selos.length === 0) return null
  const certas = selos.filter((selo) => daParaAfirmar(selo, golpe, selosDeQuemUsa))
  const leva: OQueOGolpeTem = { tipos: golpe.levaParaOAnula?.tipos ?? [], nomes: [golpe.nome, ...(selosDeQuemUsa ?? []), ...(golpe.levaParaOAnula?.nomes ?? [])] }
  const { vale } = anulaDosSelos(certas, leva, undefined)
  // A primeira que vale ganha: com uma condição incerta no meio, só o "toma 0" continua certo de qualquer jeito.
  if (vale === null || (certas.length < selos.length && !anulaTudo(vale.corte))) return null
  return { nome: vale.nome, chega: danoDepoisDoCorte(dano, vale.corte) }
}

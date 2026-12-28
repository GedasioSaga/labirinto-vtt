/**
 * O "ANULA O DANO" DAS CONDIÇÕES NA MIRA (B27, 28/12/2026): a mira prometia "chega 40" em quem está Intangível, e o golpe
 * tirava 0. A conta é a do motor (`anulaDosSelos` e o corte dele), só com as condições que quem olha já vê escritas no alvo.
 *
 * Nada além disso: a passiva "Anula o dano" do alvo depende do limite, do SP e do dado, e na tela da jogadora entregaria o
 * segredo da ficha. O que a tela não tem como saber (o "só em" do golpe, a exceção por tipo que a resposta de uma pergunta
 * pode mudar) fica sem promessa: B34, a linha diz "Intangível: pode mudar o dano", sem número, em vez do golpe cheio.
 *
 * B34: a condição cuja regra mora numa técnica não vale pelo nome. O recorte manda o "Anula" dela a quem já lê a técnica
 * (`regraDaFicha`, regras/batalha/regraDaFicha.ts); aos outros, só que a regra é outra, e a mira também não promete.
 */

import { anulaTudo, danoDepoisDoCorte, type OQueOGolpeTem } from '../../../lib/batalha/anulaODano'
import { anulaDosSelos, nomesDasFormasLigadas } from '../../../lib/batalha/anulaDosSelos'
import { regrasDoSelo, type SeloComARegra } from '../../../lib/batalha/condicoes'
import { tiposDoGolpe } from '../../../lib/batalha/golpe'
import { bateDoCartao, type ChaveDaMecanica } from '../../../lib/batalha/mecanicasAMao'
import type { Personagem } from '../../../lib/personagem'
import { formatarNumero } from './textos'
import type { GolpeNaTela } from './tipos'
import type { AlvoNaMira, SeloNaMira, SeloQueAnula } from './tiposDaMira'

/** O que o golpe leva para a exceção "a não ser que o golpe tenha X": os tipos dele e as formas ligadas de quem usa. `cartao` null = a Mão nua, sem tipo. */
export function oQueOGolpeLeva(cartao: ChaveDaMecanica | null, personagem: Personagem | null): OQueOGolpeTem {
  return { tipos: tiposDoGolpe(bateDoCartao(cartao), cartao, []), nomes: personagem === null ? [] : nomesDasFormasLigadas(personagem) }
}

/** As condições à vista que anulam o dano, na ordem do motor, e as que a tela não tem como ler (`incerta`). A regra congelada vem antes da `regraDaFicha`, e as duas antes do nome. */
export function selosQueAnulam(selos: readonly SeloNaMira[] | undefined): SeloQueAnula[] {
  return (selos ?? []).flatMap((selo): SeloQueAnula[] => {
    const daFicha = selo.regras === undefined ? selo.regraDaFicha : undefined
    if (daFicha === undefined) return regrasDoSelo(selo)?.anula === undefined ? [] : [selo]
    if (daFicha === 'incerta') return [{ nome: selo.nome, incerta: true }]
    return daFicha.anula === undefined ? [] : [{ nome: selo.nome, regras: { condId: '', tipo: 'positiva', deNovo: 'renova', anula: daFicha.anula } }]
  })
}

/** O TIPO do golpe ainda pode mudar na mira (o "Imbuir?", a opção). A bala e a arma escolhidas não mudam: o motor lê os tipos do cartão. */
function oTipoAindaMuda({ perguntas, opcoes }: Pick<GolpeNaTela, 'perguntas' | 'opcoes'>): boolean {
  return [perguntas, opcoes].some((escolha) => (escolha?.length ?? 0) > 0)
}

/** A tela tem tudo o que esta condição pergunta sobre o golpe? */
function daParaAfirmar(selo: SeloQueAnula, golpe: GolpeNaMiraQueAnula, selosDeQuemUsa: readonly string[] | undefined): boolean {
  if (selo.incerta === true) return false
  const anula = regrasDoSelo(selo)?.anula
  if (anula?.so !== undefined) return false
  if (anula?.exceto === undefined) return true
  if (golpe.levaParaOAnula === undefined || selosDeQuemUsa === undefined) return false
  // A exceção pelo nome ("tenha Haki") olha o golpe, as condições e as formas de quem usa: nenhuma resposta muda isso.
  return 'nome' in anula.exceto || !oTipoAindaMuda(golpe)
}

type GolpeNaMiraQueAnula = Pick<GolpeNaTela, 'nome' | 'levaParaOAnula' | 'perguntas' | 'opcoes'>

/** O que sobra do golpe neste alvo e a condição que o cortou ("Intangível", 0). `chega` null = ela pode mudar o dano, e a tela não sabe para quanto. */
export interface AnulaNaMira {
  nome: string
  chega: number | null
}

/** "Intangível: chega 0"; sem o número, "Intangível: pode mudar o dano". */
export function textoDoAnulaNaMira({ nome, chega }: AnulaNaMira): string {
  return `${nome}: ${chega === null ? 'pode mudar o dano' : `chega ${formatarNumero(chega)}`}`
}

/**
 * Quanto de `dano` chega neste alvo por causa de uma condição dele; `null` = nenhuma mexe no golpe.
 * `selosDeQuemUsa` = os nomes das condições de quem bate (a exceção pelo nome também olha para elas).
 */
export function anulaNaMira(golpe: GolpeNaMiraQueAnula, selosDeQuemUsa: readonly string[] | undefined, alvo: Pick<AlvoNaMira, 'selosQueAnulam'>, dano: number): AnulaNaMira | null {
  const selos = alvo.selosQueAnulam ?? []
  if (selos.length === 0) return null
  const primeiraIncerta = selos.findIndex((selo) => !daParaAfirmar(selo, golpe, selosDeQuemUsa))
  const incerta = selos[primeiraIncerta]
  const leva: OQueOGolpeTem = { tipos: golpe.levaParaOAnula?.tipos ?? [], nomes: [golpe.nome, ...(selosDeQuemUsa ?? []), ...(golpe.levaParaOAnula?.nomes ?? [])] }
  const { vale } = anulaDosSelos(incerta === undefined ? selos : selos.slice(0, primeiraIncerta), leva, undefined)
  // A primeira que vale ganha: com uma condição incerta no alvo, só o "toma 0" de uma que vem antes dela é certo de qualquer jeito.
  if (incerta !== undefined && (vale === null || !anulaTudo(vale.corte))) return { nome: incerta.nome, chega: null }
  return vale === null ? null : { nome: vale.nome, chega: danoDepoisDoCorte(dano, vale.corte) }
}

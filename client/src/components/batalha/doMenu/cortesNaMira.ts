/**
 * OS CORTES NA MIRA (B27, 28/12/2026; B33, no mesmo dia): quanto do golpe chega em cada alvo, com o que quem olha pode saber.
 * A mira prometia "chega 40" em quem está Intangível, e o golpe cheio em quem tinha corte em % ou em número. A conta é a do
 * golpe (`regras/batalha/cortesDoDano`); aqui mora o que entra nela:
 *  - as condições à vista no alvo e em quem usa, com a `regraDaFicha` que o recorte manda (regras/batalha/regraDaFicha.ts), e
 *    entre elas a marca que o golpe aproveita e, no mestre, a guarda (quem joga não sabe onde está quem guarda);
 *  - a ficha do alvo (a forma, a raça, a Determinação, as passivas "antes do dano"), só quando quem olha a tem na mão: o
 *    mestre, e a jogadora na dela. Na ficha do outro lado a tela dela não diz nada disso: seria contar o segredo da ficha.
 *
 * O que a tela não tem como saber (a condição sem a regra, a forma ligada do NPC, a passiva que depende do dado, a regra de um
 * tipo com o tipo ainda por escolher) fica sem promessa: "Intangível: pode mudar o dano", sem número nenhum.
 */

import { anulaTudo, golpeAtravessa, PORCENTO_QUE_ANULA, type CorteDoAnula, type ExcecaoDoAnula, type OQueOGolpeTem } from '../../../lib/batalha/anulaODano'
import type { PassivaQueAnula } from '../../../lib/batalha/anulacaoNoGolpe'
import { anulaDosSelos, nomesDasFormasLigadas } from '../../../lib/batalha/anulaDosSelos'
import { regrasDoSelo } from '../../../lib/batalha/condicoes'
import { tiposDoGolpe } from '../../../lib/batalha/golpe'
import { multiplicadorDaMarca } from '../../../lib/batalha/marca'
import { bateDoCartao, type ChaveDaMecanica } from '../../../lib/batalha/mecanicasAMao'
import { formasAntesDoDano } from '../../../lib/batalha/passivas'
import type { ReducaoDoDano, SeloQueMexeNoDano } from '../../../lib/batalha/reducaoDoDano'
import { formaPeloNome } from '../../../lib/batalha/transformacao'
import type { Personagem } from '../../../lib/personagem'
import type { SistemaDeRpg } from '../../../lib/sistemaDeRpg'
import { cortesDosSelos, danoPelosCortes, type CortesDoDano } from '../../../regras/batalha/cortesDoDano'
import { danoDaRegra, mexeNoDano } from '../../../regras/batalha/regraDaFicha'
import type { GolpeNaTela } from './tipos'
import type { AlvoNaMira, DanoDaFichaNaMira, SeloDoDano, SeloNaMira } from './tiposDaMira'

/** O que o golpe leva para a exceção "a não ser que o golpe tenha X": os tipos dele e as formas ligadas de quem usa. `cartao` null = a Mão nua, sem tipo. */
export function oQueOGolpeLeva(cartao: ChaveDaMecanica | null, personagem: Personagem | null): OQueOGolpeTem {
  return { tipos: tiposDoGolpe(bateDoCartao(cartao), cartao, []), nomes: personagem === null ? [] : nomesDasFormasLigadas(personagem) }
}

/** O selo com a regra que vale para quem olha: a `regraDaFicha` do recorte vence a congelada e o nome. */
function seloLido(selo: SeloNaMira): SeloDoDano {
  const { nome, regraDaFicha } = selo
  if (regraDaFicha === undefined) return selo
  if (regraDaFicha === 'incerta') return { nome, incerta: true }
  const { anula, dano = {} } = regraDaFicha
  return {
    nome,
    regra: dano.recebido === undefined ? {} : { danoRecebido: dano.recebido },
    regras: {
      condId: '',
      tipo: 'positiva',
      deNovo: 'renova',
      ...(anula === undefined ? {} : { anula }),
      ...(dano.porTipo === undefined ? {} : { danoPorTipo: dano.porTipo }),
      ...(dano.fixo === undefined ? {} : { danoFixo: dano.fixo }),
      ...(dano.causado === undefined ? {} : { danoCausado: dano.causado }),
      ...(dano.causadoFixo === undefined ? {} : { danoCausadoFixo: dano.causadoFixo }),
    },
  }
}

/** As condições à vista que mexem no dano de um golpe (anulam, cortam, somam) e as que a tela não tem como ler, na ordem do motor. */
export function selosDoDano(selos: readonly SeloNaMira[] | undefined): SeloDoDano[] {
  return (selos ?? []).map(seloLido).filter((selo) => selo.incerta === true || regrasDoSelo(selo)?.anula !== undefined || mexeNoDano(danoDaRegra(selo)))
}

/** A marca que o golpe de `quemBate` aproveita, a primeira da ficha, como o motor (`marcaDoToken`); `undefined` = o dano não muda por ela. */
export function marcaNaMira(selos: readonly SeloNaMira[] | undefined, quemBate: string | null | undefined): AlvoNaMira['marca'] {
  for (const selo of selos ?? []) {
    // A regra que veio da técnica já diz tudo: com marca, ela vem incerta (`regraDaFichaNaTela`).
    const marca = selo.regraDaFicha === undefined ? multiplicadorDaMarca(selo) : null
    if (marca === null) continue
    if (marca.vezes === 1 || (marca.marcaDe !== undefined && marca.marcaDe !== quemBate)) return undefined
    // O "só em" dela olha o tiro e as etiquetas da arma e da bala, que quem usa ainda troca na mira.
    return marca.marcaSo === undefined ? { nome: selo.nome, vezes: marca.vezes } : { nome: selo.nome }
  }
  return undefined
}

/** O que a ficha do alvo faz no dano, para quem a tem na mão; `undefined` = nada. A forma que o próprio golpe vai ligar só se sabe depois. */
export function danoDaFichaNaMira(ficha: Personagem, sistema: SistemaDeRpg, reducoes: readonly ReducaoDoDano[], passivas: readonly PassivaQueAnula[]): DanoDaFichaNaMira | undefined {
  const porLigar = formasAntesDoDano(ficha, sistema).flatMap((gatilho) => formaPeloNome(ficha, sistema, gatilho.forma) ?? []).find((forma) => !ficha.cartoesAtivos.includes(forma.id))
  if (reducoes.length === 0 && passivas.length === 0 && porLigar === undefined) return undefined
  return { reducoes, passivas, ...(porLigar === undefined ? {} : { ligaForma: porLigar.nome }) }
}

type GolpeNaConta = Pick<GolpeNaTela, 'nome' | 'levaParaOAnula' | 'perguntas' | 'opcoes'>
type FichaNaConta = Pick<AlvoNaMira, 'tokenId' | 'selosDoDano' | 'nomesDosSelos'>
type AlvoNaConta = FichaNaConta & Pick<AlvoNaMira, 'daFicha' | 'formaAVista' | 'marca' | 'guarda'>

/** A conta inteira, ou o nome de quem pode mudar o dano sem a tela saber para quanto. */
export type CortesNaMira = CortesDoDano | { incerta: string }

/** O TIPO do golpe ainda pode mudar na mira (o "Imbuir?", a opção). A bala e a arma escolhidas não mudam: o motor lê os tipos do cartão. */
function oTipoAindaMuda({ perguntas, opcoes }: GolpeNaConta): boolean {
  return [perguntas, opcoes].some((escolha) => (escolha?.length ?? 0) > 0)
}

/** A tela tem tudo o que esta exceção pergunta sobre o golpe? */
function sabeDaExcecao(exceto: ExcecaoDoAnula | undefined, golpe: GolpeNaConta, selosDeQuemUsa: readonly string[] | undefined): boolean {
  if (exceto === undefined) return true
  if (golpe.levaParaOAnula === undefined || selosDeQuemUsa === undefined) return false
  // A exceção pelo nome ("tenha Haki") olha o golpe, as condições e as formas de quem usa: nenhuma resposta muda isso.
  return 'nome' in exceto || !oTipoAindaMuda(golpe)
}

/** Dá para dizer se esta condição anula o golpe? */
function daParaAfirmar(selo: SeloDoDano, golpe: GolpeNaConta, selosDeQuemUsa: readonly string[] | undefined): boolean {
  const anula = regrasDoSelo(selo)?.anula
  return selo.incerta !== true && anula?.so === undefined && sabeDaExcecao(anula?.exceto, golpe, selosDeQuemUsa)
}

/** A condição corta ou soma só no golpe de um tipo ("recebe +50% de Fogo"). */
function temRegraPorTipo(selo: SeloDoDano): boolean {
  const { porTipo = [], fixo = [] } = danoDaRegra(selo)
  return porTipo.length > 0 || fixo.some(({ tipo }) => tipo !== undefined)
}

const doToken = (tokenId: string, selos: readonly SeloDoDano[]): SeloQueMexeNoDano[] => selos.filter((selo) => selo.incerta !== true).map((selo) => ({ ...selo, tokenId }))
const tomaZero = (nome: string): CortesDoDano => ({ anula: { nome }, reducoes: [], acrescimos: [] })
const parcial = (nome: string, corte: CorteDoAnula | undefined): CortesDoDano['anula'] => (corte === undefined ? { nome } : { nome, corte })

/**
 * O que mexe neste golpe, neste alvo; `null` = nada à vista. Na ordem do motor (`acertoComOsCortes`): o corte de 100%, a condição
 * que anula, a passiva que anula, e só então as % e os números (a marca e a guarda, antes de tudo, não anulam nada). Uma
 * condição certa que anula tudo vence a dúvida das outras condições, em qualquer ordem; qualquer outra dúvida derruba a conta
 * inteira, porque número errado é pior que número nenhum.
 */
export function cortesNaMira(golpe: GolpeNaConta, quemUsa: FichaNaConta | undefined, alvo: AlvoNaConta): CortesNaMira | null {
  const { daFicha, formaAVista, marca, guarda, selosDoDano: noAlvo = [] } = alvo
  const emQuemUsa = quemUsa?.selosDoDano ?? []
  if (noAlvo.length === 0 && emQuemUsa.length === 0 && daFicha === undefined && formaAVista === undefined && marca === undefined && guarda === undefined) return null
  // `undefined` = a tela não sabe os tipos: a regra de um tipo só vira dúvida, lá embaixo.
  const tipos = oTipoAindaMuda(golpe) ? undefined : golpe.levaParaOAnula?.tipos
  const mesmaFicha = quemUsa === undefined || quemUsa.tokenId === alvo.tokenId
  const dosSelos = cortesDosSelos({ selos: [...doToken(alvo.tokenId, noAlvo), ...(mesmaFicha ? [] : doToken(quemUsa.tokenId, emQuemUsa))], alvoTokenId: alvo.tokenId, atacanteTokenId: quemUsa?.tokenId ?? '', tipos })
  const doAlvo = [...(daFicha?.reducoes ?? []), ...dosSelos.doAlvo]
  const total = doAlvo.find((reducao) => reducao.porcento >= PORCENTO_QUE_ANULA)
  if (total !== undefined) return tomaZero(total.nome)

  const selosDeQuemUsa = quemUsa?.nomesDosSelos
  const leva: OQueOGolpeTem = { tipos: golpe.levaParaOAnula?.tipos ?? [], nomes: [golpe.nome, ...(selosDeQuemUsa ?? []), ...(golpe.levaParaOAnula?.nomes ?? [])] }
  // B37: no motor nada passa por cima da condição que anula tudo, então a dúvida nas outras não muda o 0 dela. Já o corte em parte
  // pode perder para a incerta (ela pode anular tudo), e aí a mira não promete número.
  const incerta = noAlvo.find((selo) => !daParaAfirmar(selo, golpe, selosDeQuemUsa))
  const { vale } = anulaDosSelos(
    noAlvo.filter((selo) => daParaAfirmar(selo, golpe, selosDeQuemUsa)),
    leva,
    undefined,
  )
  if (vale !== null && anulaTudo(vale.corte)) return tomaZero(vale.nome)
  if (incerta !== undefined) return { incerta: incerta.nome }

  let anula = vale === null ? undefined : parcial(vale.nome, vale.corte)
  for (const passiva of vale === null ? (daFicha?.passivas ?? []) : []) {
    const sabe = sabeDaExcecao(passiva.exceto, golpe, selosDeQuemUsa)
    if (sabe && golpeAtravessa(passiva.exceto, leva)) continue
    if (!sabe || !passiva.certa) return { incerta: passiva.nome }
    if (anulaTudo(passiva.corte)) return tomaZero(passiva.nome)
    anula = parcial(passiva.nome, passiva.corte)
    break
  }

  const { vezes } = marca ?? {}
  const duvida = emQuemUsa.find((selo) => selo.incerta === true)?.nome ?? (vezes === undefined ? marca?.nome : undefined) ?? formaAVista ?? daFicha?.ligaForma ?? (tipos === undefined ? noAlvo.find(temRegraPorTipo)?.nome : undefined)
  if (duvida !== undefined) return { incerta: duvida }
  const reducoes = [...doAlvo, ...dosSelos.deQuemBate]
  const { acrescimos } = dosSelos
  if (marca === undefined && guarda === undefined && anula === undefined && reducoes.length === 0 && acrescimos.length === 0) return null
  return {
    ...(marca === undefined || vezes === undefined ? {} : { marca: { nome: marca.nome, vezes } }),
    ...(guarda === undefined ? {} : { guarda }),
    ...(anula === undefined ? {} : { anula }),
    reducoes,
    acrescimos,
  }
}

/** Quanto de `dano` chega; `null` = a tela não sabe. */
export function quantoChega(dano: number, cortes: CortesNaMira | null): number | null {
  if (cortes === null) return dano
  return 'incerta' in cortes ? null : danoPelosCortes(dano, cortes)
}

/** A linha é um aviso sem conta ("Intangível: chega 0", "Intangível: pode mudar o dano"). */
export function soAvisa(cortes: CortesNaMira): boolean {
  return 'incerta' in cortes || (cortes.anula !== undefined && anulaTudo(cortes.anula.corte))
}

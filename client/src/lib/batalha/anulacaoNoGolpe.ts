import type { Personagem } from '../personagem'
import { bonusDaBatalhaNaCena } from './passivaEnquanto'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { anulaDosSelos, naoAnulouPorque, nomesDasFormasLigadas } from './anulaDosSelos'
import { anulaAindaVale, anulaTudo, danoDepoisDoCorte, golpeAtravessa, lembradasComOUso, PORCENTO_QUE_ANULA, textoDoAnulado, textoDoAnuladoEmParte, textoDoLimiteDoAnula, type CorteDoAnula, type ExcecaoDoAnula, type OQueOGolpeTem, type RegraDoAnula } from './anulaODano'
import { pedidoDaMarca } from './comoMarca'
import { combateVazio, LEMBRADAS_MAX, type BonusDaBatalha, type CombateDoPersonagem, type GolpeDaBatalha, type TesteNaTela } from './combate'
import { nomeDoAtributoNoTeste, testeDeSair } from './efeitoDoTeste'
import { tentarSair, type SaidaPagando, type Tentativa } from './condicoesNaVez'
import { modificadorDoTeste } from './marca'
import { anulasDasPassivas } from './passivas'
import { numeroDoRecurso } from './recursosDaBatalha'
import type { ReducaoDoDano } from './reducaoDoDano'
import { selosDoToken } from './selos'
import type { TurnosDaCena } from './turnos'

/**
 * O GOLPE QUE NÃO TIRA NADA (pedidos do dono de 27/11/2026, "Intangível"): a função única do motor que
 * decide o "toma 0" das três fontes, antes do dano entrar na ficha. Na ordem, a primeira que vale ganha:
 *  1. um corte de 100% do dano que o alvo recebe (a Passiva de raça com 100%, um selo com −100%): de graça;
 *  2. a condição Intangível do alvo (a regra congelada do selo, ou a de fábrica pelo nome), a não ser que
 *     o golpe tenha a exceção dela;
 *  3. o "Ao ser atingido (antes do dano)" das passivas montadas do alvo: o limite (lembrado no combate), a
 *     exceção e o que paga e/ou testa, sozinho, pela regra da saída das condições (`tentarSair`: na "ou",
 *     quem tem o SP paga, quem não tem rola). O SP só é cobrado quando anula.
 * As fontes que não valeram deixam o motivo no registro ("Corpo de Fumaça não anulou: o golpe tem Haki").
 *
 * Puro: o d20 entra por parâmetro; quem chama grava o combate e cobra o SP (`acertoComMarca`, store do golpe).
 */

export interface PedidoDaAnulacao {
  turnos: TurnosDaCena
  /** Kit magnético (E4): os `fatos` do golpe para o "só em" da Intangível (sem eles, a peça com "só em" não anula). */
  golpe: Pick<GolpeDaBatalha, 'nome' | 'atacanteTokenId'> & Partial<Pick<GolpeDaBatalha, 'tipos' | 'fatos'>>
  alvoTokenId: string
  /** A ficha de quem toma o golpe. */
  alvo: Personagem
  sistema: SistemaDeRpg
  /** A ficha de quem bate (as formas ligadas dele contam na exceção pelo nome); ausente = sem ficha. */
  atacante?: Personagem
  /** Os cortes do dano que o alvo recebe (a forma, a raça, a Determinação, os selos dele). */
  reducoes: readonly ReducaoDoDano[]
  /** O nome do alvo no registro. */
  nomeDoAlvo: string
  rolarD20: () => number
  /** O dano do golpe neste alvo agora (depois da marca): o corte em parte sai dele (pedido de 28/11/2026). */
  dano: number
  /** B26: sem a 3ª fonte, a passiva do alvo (`MesaDaBatalha.semPassivasQueDisparam`). Ausente = as três. */
  semPassivas?: boolean
}

export type AnulacaoNoGolpe =
  /**
   * Anulou: o texto do registro, o SP a cobrar do alvo (0 = nada), o combate dele com o uso contado (`null` =
   * não mudou) e o `dano` que sobra (0 = tudo; o corte em parte deixa o resto, que segue pelos cortes do dano).
   * `passiva` = o cartão da passiva que anulou (B26: quem conta os disparos); ausente = foi o corte ou a condição.
   * `textoPublico` = o que aconteceu, sem o que é da ficha do alvo (B34); ausente = o `texto` serve a todos.
   * `fonte` (B33) = o nome e o corte de quem anulou, para a conta de `cortesDoDano`; sem o corte, tudo.
   */
  | { anulou: true; fonte: FonteDaAnulacao; texto: string; textoPublico?: string; paga: number; combate: CombateDoPersonagem | null; dano: number; passiva?: string; testes?: readonly TesteNaTela[] }
  /** Nenhuma fonte valeu, e alguma tentou: o motivo, para o registro. `textoPublico` como acima ('' = nada a dizer). */
  | { anulou: false; texto: string; textoPublico?: string; testes?: readonly TesteNaTela[] }

/** Quem anulou ("Corpo de Névoa") e quanto; sem o `corte`, tudo. */
export interface FonteDaAnulacao {
  nome: string
  corte?: CorteDoAnula
}

const fonteDe = (nome: string, corte: CorteDoAnula | undefined): FonteDaAnulacao => (corte === undefined ? { nome } : { nome, corte })

/** O que o golpe leva para as exceções: os tipos dele e os nomes da técnica, das condições e das formas ligadas de quem bate. */
function oQueOGolpeTem(pedido: PedidoDaAnulacao): OQueOGolpeTem {
  const formas = pedido.atacante === undefined ? [] : nomesDasFormasLigadas(pedido.atacante)
  const condicoes = selosDoToken(pedido.turnos.selos, pedido.golpe.atacanteTokenId).map((selo): string => selo.nome)
  return { tipos: pedido.golpe.tipos ?? [], nomes: [pedido.golpe.nome, ...condicoes, ...formas] }
}

/** O que a regra pede, na forma da saída paga das condições; `null` = de graça (sem SP e sem teste). */
function saidaDoAnula(regra: RegraDoAnula): SaidaPagando | null {
  const pedido = pedidoDaMarca(regra.paga, regra.teste, regra.como)
  if (pedido === 'nada') return null
  const como = pedido === 'soPaga' ? 'pagar' : pedido === 'soTeste' ? 'teste' : pedido
  return { tipo: 'pagar', como, paga: 'sp', v: regra.paga, ...(regra.teste === '' ? {} : { atr: regra.teste, cd: regra.cd }) }
}

/** A tentativa sozinha da passiva: paga o SP e/ou rola, pela regra da saída das condições; `null` = de graça. */
function tentativaDaPassiva(regra: RegraDoAnula, alvo: Personagem, sistema: SistemaDeRpg, rolarD20: () => number, bonus: () => BonusDaBatalha): Tentativa | null {
  const saida = saidaDoAnula(regra)
  if (saida === null) return null
  const recursos = { sp: numeroDoRecurso(alvo, sistema, 'sp'), vida: numeroDoRecurso(alvo, sistema, 'hp') }
  return tentarSair(saida, recursos, (atributo) => ({ d20: rolarD20(), modificador: modificadorDoTeste(alvo, sistema, atributo, bonus()) }))
}

/** Uma passiva "Anula o dano" que pode valer no próximo golpe. */
export interface PassivaQueAnula extends FonteDaAnulacao {
  exceto?: ExcecaoDoAnula
  /** `false` = depende do d20, ou de um limite que quem olha não vê. */
  certa: boolean
}

/** O dado mais alto e o mais baixo: a passiva que só anula com o 20 depende da sorte; a que falha até com ele não anula. */
const D20_MAIS_ALTO = 20
const D20_MAIS_BAIXO = 1

/**
 * B33: as passivas do alvo que anulariam o golpe AGORA, na ordem do motor, para a mira dizer o que chega antes de lançar: a que
 * gastou o limite, não tem o SP ou não passa nem com o 20 fica de fora. `rodada` null = quem olha não sabe quanto já usou.
 */
export function passivasQueAnulamAgora(alvo: Personagem, sistema: SistemaDeRpg, agora: { rodada: number | null; combate: CombateDoPersonagem | undefined; bonus: () => BonusDaBatalha }): PassivaQueAnula[] {
  const { rodada, combate, bonus } = agora
  return anulasDasPassivas(alvo, sistema).flatMap(({ nome, chave, regra }): PassivaQueAnula[] => {
    if (rodada !== null && !anulaAindaVale(combate?.lembradas ?? [], chave, regra, rodada)) return []
    const sai = (d20: number): boolean => tentativaDaPassiva(regra, alvo, sistema, () => d20, bonus)?.sai !== false
    if (!sai(D20_MAIS_ALTO)) return []
    return [{ ...fonteDe(nome, regra.corte), ...(regra.exceto === undefined ? {} : { exceto: regra.exceto }), certa: (rodada !== null || regra.por === 'sempre') && sai(D20_MAIS_BAIXO) }]
  })
}

/** "teste de 5 + 2 = 7 contra CD 12, não passou", "não tem 20 SP": por que a tentativa não anulou (sem cobrar). */
function motivoDaTentativa(tentativa: Tentativa): string {
  const { teste } = tentativa
  if (teste === null) return tentativa.texto
  return `teste ${teste.d20} ${teste.modificador < 0 ? '-' : '+'} ${Math.abs(teste.modificador)} = ${teste.total} contra CD ${teste.cd}, não passou`
}

/** O que o corte deixa do dano e a linha do registro: tudo = "Intangível: X tomou 0 de dano"; em parte = "X anulou 15 do dano (45 → 30)". `semAFonte` = a mesma linha sem dizer de onde veio. */
function comOCorte(nomeDoAlvo: string, de: string, dano: number, corte: CorteDoAnula | undefined): { texto: string; semAFonte: string; dano: number } {
  if (anulaTudo(corte)) return { texto: textoDoAnulado(nomeDoAlvo, de), semAFonte: textoDoAnulado(nomeDoAlvo, ''), dano: 0 }
  const depois = danoDepoisDoCorte(dano, corte)
  return { texto: textoDoAnuladoEmParte(nomeDoAlvo, de, dano, depois), semAFonte: textoDoAnuladoEmParte(nomeDoAlvo, '', dano, depois), dano: depois }
}

/** Os motivos das fontes que tentaram antes e não valeram, na frente do texto da que anulou. */
function comOsMotivos(motivos: readonly string[], texto: string): string {
  return [...motivos, texto].join('; ')
}

/** O "toma 0" (ou o corte em parte) deste golpe neste alvo; `null` = nenhuma fonte (o dano segue como sempre). */
export function anulacaoNoGolpe(pedido: PedidoDaAnulacao): AnulacaoNoGolpe | null {
  const { turnos, alvo, sistema, nomeDoAlvo } = pedido
  const total = pedido.reducoes.find((reducao) => reducao.porcento >= PORCENTO_QUE_ANULA)
  const selosDele = selosDoToken(turnos.selos, pedido.alvoTokenId)
  if (total !== undefined) {
    // O selo do corte de um tipo só leva o tipo no nome ("Congelado (Impacto)").
    const doSelo = selosDele.some((selo) => total.nome === selo.nome || total.nome.startsWith(`${selo.nome} (`))
    return { anulou: true, fonte: { nome: total.nome }, texto: textoDoAnulado(nomeDoAlvo, total.nome), ...(doSelo ? {} : { textoPublico: textoDoAnulado(nomeDoAlvo, '') }), paga: 0, combate: null, dano: 0 }
  }
  const temOGolpe = oQueOGolpeTem(pedido)
  const { vale, motivos: dosSelos } = anulaDosSelos(selosDele, temOGolpe, pedido.golpe.fatos)
  if (vale !== null) {
    const cortado = comOCorte(nomeDoAlvo, vale.nome, pedido.dano, vale.corte)
    return { anulou: true, fonte: fonteDe(vale.nome, vale.corte), paga: 0, combate: null, dano: cortado.dano, texto: comOsMotivos(dosSelos, cortado.texto) }
  }
  // As condições do alvo estão à vista de todos; os motivos das passivas entram só no `texto`.
  const motivos = [...dosSelos]
  const combate = turnos.combate?.[alvo.id] ?? combateVazio()
  const lembradas = combate.lembradas ?? []
  // Dados 3D, E3: os testes que as passivas rolaram (o alvo do golpe, contra a CD), para o efeito 'teste' (origem 'anular').
  const testes: TesteNaTela[] = []
  const passivas = pedido.semPassivas === true ? [] : anulasDasPassivas(alvo, sistema)
  for (const { cartaoId, nome, chave, regra } of passivas) {
    if (!anulaAindaVale(lembradas, chave, regra, turnos.rodada)) {
      motivos.push(`${nome} já anulou ${textoDoLimiteDoAnula(regra)}`)
      continue
    }
    if (regra.exceto !== undefined && golpeAtravessa(regra.exceto, temOGolpe)) {
      motivos.push(naoAnulouPorque(nome, regra.exceto))
      continue
    }
    const tentativa = tentativaDaPassiva(regra, alvo, sistema, pedido.rolarD20, () => bonusDaBatalhaNaCena(turnos, pedido.alvoTokenId, alvo, sistema))
    const rolado = tentativa?.teste ?? null
    if (rolado !== null) testes.push(testeDeSair({ tokenId: pedido.alvoTokenId, atributo: nomeDoAtributoNoTeste(sistema, rolado.atributo) }, rolado, rolado.cd, null))
    if (tentativa !== null && !tentativa.sai) {
      motivos.push(`${nome} não anulou: ${motivoDaTentativa(tentativa)}`)
      continue
    }
    const paga = tentativa?.paga?.recurso === 'sp' ? tentativa.paga.quanto : 0
    const comOUso = lembradasComOUso(lembradas, chave, regra, turnos.rodada)
    const depois: CombateDoPersonagem | null = comOUso === lembradas ? null : { ...combate, lembradas: comOUso.slice(-LEMBRADAS_MAX) }
    const cortado = comOCorte(nomeDoAlvo, nome, pedido.dano, regra.corte)
    // Bug G1-03 (28/11/2026): o porquê da fonte que tentou antes ("Intangível não anulou: o golpe tem Haki") fica na linha.
    const anulou: AnulacaoNoGolpe = { anulou: true, fonte: fonteDe(nome, regra.corte), texto: comOsMotivos(motivos, `${cortado.texto}${tentativa === null ? '' : ` (${tentativa.texto})`}`), textoPublico: comOsMotivos(dosSelos, cortado.semAFonte), paga, combate: depois, dano: cortado.dano, passiva: cartaoId }
    return testes.length === 0 ? anulou : { ...anulou, testes }
  }
  if (motivos.length === 0) return null
  const semAnular: AnulacaoNoGolpe = { anulou: false, texto: motivos.join('; '), ...(motivos.length === dosSelos.length ? {} : { textoPublico: dosSelos.join('; ') }) }
  return testes.length === 0 ? semAnular : { ...semAnular, testes }
}

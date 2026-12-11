import type { Ajuste } from '../ajusteDaFicha'
import { motivoDoOcultoParaJogador, nomeNaBatalha, ocultoNaBatalha } from '../habilidadeOculta'
import type { CartaoDaFicha, Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import { motivoDaTecnica } from './acoes'
import {
  CUSTO_MAX,
  MODIFICADOR_DA_REACAO_MAX,
  SAIDAS_DA_TECNICA,
  type AcaoDaTecnica,
  type AlvoDoGolpe,
  type CombateDoPersonagem,
  type CriticoDoSelo,
  type GolpeDaBatalha,
  type PedidoDeReacao,
  type SaidaDaReacao,
  type SaidaDaTecnica,
  type SeloPedido,
  type TecnicaDaReacao,
  type VantagemNaRolagem,
} from './combate'
import { ajustesDoCusto, depoisDaTecnica, resolverAlvo, rolarReacao } from './golpe'
import { saidaDoPassar } from './reacao'
import { tecnicaPorId, tecnicasComForma, type LeituraDoCusto, type LeituraDoTempo } from './leituraDaFicha'
import { leituraDaTecnica } from './leituraDaTecnica'
import { modificadorDoTeste } from './marca'
import { cartaoMontado, reageComoSempreDoCartao } from './mecanica/leitura'
import { reacaoAMaoDe, reageContraOverload, reageContraSurpresa, rebatePertoDe, soOMestreReage, textoDaVolta, type ChaveDaMecanica, type VoltaDoGolpe } from './mecanicasAMao'
import type { AutorDaAcao } from './turnos'
import { nomeDoSeloNaBatalha, seloPedidoValido } from './selos'
import { lerTipo, modoDaReacao, saidaSugerida, seloDaReacao, type LeituraDoTipo, type ModoDaReacao } from './tiposDaHabilidade'

/**
 * REAÇÃO COM TÉCNICA, tipos de habilidade F1 (seção 4f de
 * docs/planos/batalha-tipos-de-habilidade-plano.md; decisão 2): a técnica de
 * Tipo Reação (ou a dupla "Reação/Ação X") usada NO LUGAR do d20. A saída
 * vem lida do texto (`modoDaReacao`), marcada e trocável; "rolar" rola o d20
 * de sempre com a técnica. Cobra o custo, marca recarga, usos e Overload (o
 * mesmo `depoisDaTecnica` do golpe) e NÃO gasta ação da vez (decisão 8).
 *
 * As telas usam `reacoesParaOAlvo` (os botões "Usar Passo de Valsa" da caixa
 * REAÇÃO e das Reações pendentes do mestre); a store confere com
 * `motivoDaReacaoComTecnica` e aplica `reagirComTecnica`.
 *
 * Puro: sem store, sem rede. O d20 entra por parâmetro.
 */

/** Uma técnica de reação como a caixa a mostra; `motivo` presente = apagada, com a frase. */
export interface ReacaoComTecnica {
  cartao: CartaoDaFicha
  /** A transformação ligada de onde a técnica vem. */
  forma?: string
  /** O nome do botão ("Usar Passo de Valsa"); nunca vazio. */
  nome: string
  tipo: LeituraDoTipo
  custo: LeituraDoCusto
  tempo: LeituraDoTempo
  overload: boolean
  /** O que o texto diz que ela faz. */
  modo: ModoDaReacao
  /** A saída que já vem marcada; `null` = o texto não diz (modo "escolher": nenhuma marcada). */
  sugerida: SaidaDaTecnica | null
  /** As saídas que a pessoa pode trocar (a sugerida é uma delas). */
  saidas: readonly SaidaDaTecnica[]
  /** O selo sugerido em quem atacou ("Marcado"), marcado na caixa; `null` = nenhum. */
  seloNoAtacante: SeloPedido | null
  motivo: string | null
  /** F2 (fatia D, Armadura Humana): o nome e quanto do dano fica em cada saída da tabela ("Defender", 0,9); ausente = os de sempre. */
  daTabela?: Partial<Record<SaidaDaTecnica, { rotulo: string; fator: number }>>
  /** F2 (fatia D, Giro da Lança): o modificador que o app soma sozinho ao rolar e o total que anula; ausente = o da caixa. */
  rolagemDaTabela?: { modificador: number; anulaCom: number; volta?: string }
}

/** O nome do botão quando o cartão não tem nome. */
const TECNICA_SEM_NOME = 'Técnica sem nome'

/** O motivo da técnica de reação depois de o d20 já ter sido rolado. */
export const MOTIVO_JA_ROLOU = 'Já rolou o d20: escolha entre as saídas do dado'

/** A técnica com o custo confirmado na tela (`custo` null = o da ficha). */
interface TecnicaConfirmada {
  cartao: CartaoDaFicha
  forma?: string
  tipo: LeituraDoTipo
  custo: LeituraDoCusto
  tempo: LeituraDoTempo
  acao: AcaoDaTecnica | 'passiva' | null
  overload: boolean
  transformacao: boolean
}

/**
 * A técnica com o custo da tela. `evoluidas` (tipos de habilidade F4) = as do
 * combate de quem reage: a base evoluída sem "Evolui para" cujo texto diz
 * OVERLOAD conta como Overload aqui também (`overloadNaBatalha`).
 */
function confirmar(cartao: CartaoDaFicha, forma: string | undefined, personagem: Personagem, sistema: SistemaDeRpg, custo: number | null, evoluidas: readonly string[] | undefined): TecnicaConfirmada {
  // F2 (fatia A): a leitura única. A tela confirma o custo: o número dela vale sobre o da ficha, como no golpe.
  const lida = leituraDaTecnica(cartao, { personagem, sistema, evoluidas, custoDaTela: custo })
  const tecnica: TecnicaConfirmada = {
    cartao,
    tipo: lida.tipo,
    custo: lida.custo,
    tempo: lida.tempo,
    acao: lida.acaoDaFicha.acao,
    overload: lida.overload,
    transformacao: lida.transformacao,
  }
  if (forma !== undefined) tecnica.forma = forma
  return tecnica
}

/** F2 (fatia D, Giro da Lança): o maior modificador entre os atributos (o do teste da marca: metade do rank, para baixo). */
function maiorModificador(personagem: Personagem, sistema: SistemaDeRpg, atributos: readonly string[]): number {
  return atributos.reduce((maior, atributoId) => Math.max(maior, modificadorDoTeste(personagem, sistema, atributoId)), Number.NEGATIVE_INFINITY)
}

/** F2 (fatia D): as saídas que a técnica dá e a marcada: as da tabela (Armadura: Defender ou Atacar; Giro: só rolar) ou as de sempre. */
export function saidasDaTecnica(cartao: ChaveDaMecanica, modo: ModoDaReacao): { saidas: readonly SaidaDaTecnica[]; sugerida: SaidaDaTecnica | null } {
  // Fase 4: pelo cartão, a reação montada (as peças) entra pelo mesmo caminho da tabela.
  const daTabela = reacaoAMaoDe(cartao)
  if (daTabela?.rolagem !== undefined) return { saidas: SAIDAS_DA_ROLAGEM, sugerida: 'rolar' }
  if (daTabela?.saidas !== undefined && daTabela.saidas.length > 0) return { saidas: daTabela.saidas.map((saida) => saida.saida), sugerida: daTabela.saidas[0]?.saida ?? null }
  // Migração das habilidades (rodada 2, M3): o Reage como sempre dá as saídas de partida; a marcada é a da peça (ausente = nenhuma).
  const comoSempre = typeof cartao === 'string' ? null : reageComoSempreDoCartao(cartao)
  if (comoSempre !== null) return { saidas: SAIDAS_DA_TECNICA, sugerida: comoSempre.sugerida ?? null }
  return { saidas: SAIDAS_DA_TECNICA, sugerida: saidaSugerida(modo) }
}

const SAIDAS_DA_ROLAGEM: readonly SaidaDaTecnica[] = ['rolar']

function comoBotao(tecnica: TecnicaConfirmada, personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined): ReacaoComTecnica {
  const modo = modoDaReacao(tecnica.cartao)
  const { saidas, sugerida } = saidasDaTecnica(tecnica.cartao, modo)
  const reacao: ReacaoComTecnica = {
    cartao: tecnica.cartao,
    nome: tecnica.cartao.nome.trim() || TECNICA_SEM_NOME,
    tipo: tecnica.tipo,
    custo: tecnica.custo,
    tempo: tecnica.tempo,
    overload: tecnica.overload,
    modo,
    sugerida,
    saidas,
    seloNoAtacante: seloDaReacao(tecnica.cartao),
    // Na caixa REAÇÃO a ação da vez não conta (`acoes` null) e o tipo Reação vale (`comoReacao`).
    motivo: motivoDaTecnica(tecnica, personagem, sistema, combate, null, true),
  }
  if (tecnica.forma !== undefined) reacao.forma = tecnica.forma
  const daTabela = reacaoAMaoDe(tecnica.cartao)
  if (daTabela?.saidas !== undefined) reacao.daTabela = Object.fromEntries(daTabela.saidas.map((saida) => [saida.saida, { rotulo: saida.rotulo, fator: saida.fator }]))
  if (daTabela?.rolagem !== undefined) {
    // L3: o d20 com o Devolve combinável diz no botão o que volta ("e devolve o golpe inteiro (só se desviar)").
    const { volta } = daTabela.rolagem
    reacao.rolagemDaTabela = { modificador: maiorModificador(personagem, sistema, daTabela.rolagem.atributos), anulaCom: daTabela.rolagem.anulaCom, ...(volta === undefined ? {} : { volta: textoDaVolta(volta) }) }
  }
  return reacao
}

/**
 * As técnicas que o personagem pode usar na caixa REAÇÃO: Tipo Reação ou
 * Ação dupla ("Reação/Ação Completa"), das Habilidades e das transformações
 * ligadas, com o motivo de cada apagada (recarga, usos, Overload usado, SP
 * insuficiente). Ex.: Vincent com Passo de Valsa (Ação "Reação", 35 SP,
 * "esquivar", "marca de tinta") = um botão, sugerida "esquiva", selo
 * "Marcado" no atacante.
 */
export function reacoesDisponiveis(personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined): ReacaoComTecnica[] {
  return tecnicasComForma(personagem, sistema)
    .filter(({ cartao }) => lerTipo(cartao).tambemReacao)
    .map(({ cartao, forma }) => comoBotao(confirmar(cartao, forma, personagem, sistema, null, combate?.evoluidas), personagem, sistema, combate))
}

/** O que a reação com técnica olha do alvo: o do golpe (mestre) ou o do recorte (`ReacaoParaJogador`, que só traz alvo que reage). */
export type AlvoQueReage = Pick<AlvoDoGolpe, 'podeReagir' | 'rolagem' | 'danoFinal'>

/**
 * Conserto das fichas F1 ("Overload não erra; o alvo só se defende com outra
 * Overload"): o personagem tem técnica Overload de reação disponível agora
 * (sem motivo: Overload ainda não usado, sem recarga, recurso que paga).
 */
export function temOverloadDeReacao(personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined): boolean {
  return reacoesDisponiveis(personagem, sistema, combate).some((reacao) => valeContraOverload(reacao) && reacao.motivo === null)
}

/** F2 (fatia E): a técnica defende golpe Overload: é Overload, ou a tabela deixa (Recuperação de forças da Ryoko). */
function valeContraOverload(tecnica: { overload: boolean; cartao: Pick<CartaoDaFicha, 'id'> }): boolean {
  return tecnica.overload || reageContraOverload(tecnica.cartao)
}

/** O motivo da técnica que não é Overload contra golpe Overload. */
export const MOTIVO_SO_OVERLOAD = 'Contra Overload, só outra Overload defende'

/** F2 (revisão da fatia E): o motivo da técnica que não vale contra golpe Surpresa. */
export const MOTIVO_SO_CONTRA_SURPRESA = 'Contra Surpresa não há reação: só a técnica que vale contra ela defende'

/** A ficha sem personagem (ou a mesa sem sistema): não reage com técnica. W1c (d): o `motivoDoReagir` da store diz o mesmo. */
export const MOTIVO_FICHA_SEM_PERSONAGEM = 'Ficha sem personagem não reage com técnica'

/**
 * F2 (revisão da fatia E, Recuperação de forças: "vale também contra
 * Surpresa"): o personagem tem técnica de reação que vale contra golpe
 * Surpresa disponível agora. Com ela, o golpe Surpresa espera a reação dele.
 */
export function temReacaoContraSurpresa(personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined): boolean {
  return reacoesDisponiveis(personagem, sistema, combate).some((reacao) => reageContraSurpresa(reacao.cartao) && reacao.motivo === null)
}

/**
 * As técnicas de reação para ESTE alvo de golpe. Golpe sem reação (Surpresa,
 * sem dano) ou alvo resolvido: nenhuma. Depois do d20: todas apagadas
 * (`MOTIVO_JA_ROLOU`), a técnica vem no lugar do dado. `contraOverload`
 * (conserto das fichas F1): o golpe é Overload, só as técnicas Overload.
 * `contraSurpresa` (F2, revisão da fatia E): o golpe é Surpresa, só as que
 * valem contra ela (Recuperação de forças).
 */
export function reacoesParaOAlvo(alvo: AlvoQueReage, personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined, contraOverload = false, contraSurpresa = false): ReacaoComTecnica[] {
  if (!alvo.podeReagir || alvo.danoFinal !== undefined) return []
  const todas = reacoesDisponiveis(personagem, sistema, combate).filter((reacao) => (!contraOverload || valeContraOverload(reacao)) && (!contraSurpresa || reageContraSurpresa(reacao.cartao)))
  return alvo.rolagem === undefined ? todas : todas.map((reacao) => (reacao.motivo === null ? { ...reacao, motivo: MOTIVO_JA_ROLOU } : reacao))
}

/** L5g: o verbo de cada saída tirada, no motivo da técnica que fica sem nenhuma ("Não pode desviar agora"). */
const VERBO_DA_SAIDA: Readonly<Record<Exclude<SaidaDaTecnica, 'rolar'>, string>> = { esquiva: 'desviar', contra: 'contra-atacar', metade: 'defender', cheio: 'receber o golpe' }

/** L5g: o motivo das saídas tiradas ("Não pode desviar agora"); o duelo do site pode dizer o mesmo ao recusar o pedido. */
export function motivoDasSaidasTiradas(fora: readonly Exclude<SaidaDaTecnica, 'rolar'>[]): string {
  return `Não pode ${fora.map((saida) => VERBO_DA_SAIDA[saida]).join(' nem ')} agora`
}

/**
 * L5g (achado 1 da L5f): as técnicas sem as saídas que quem reage não pode dar agora: a raça de quem atacou que não deixa
 * desviar, o Aéreo e o "Não pode desviar" das condições (as mesmas que o host recusa em `reagirComTecnicaNaCena`). A
 * técnica que rola o dado dela ('rolar') fica; a que fica sem saída nenhuma vem cinza com o motivo, como o Esquivar do
 * d20 some pelo `semSaidas`. Sem saída tirada, a mesma lista.
 */
export function reacoesSemAsSaidasTiradas<T extends ReacaoComTecnica>(reacoes: readonly T[], tiradas: readonly SaidaDaReacao[]): readonly T[] {
  if (tiradas.length === 0) return reacoes
  const tirada = (saida: SaidaDaTecnica): boolean => saida !== 'rolar' && tiradas.includes(saida)
  return reacoes.map((reacao) => {
    const fora = reacao.saidas.filter((saida): saida is Exclude<SaidaDaTecnica, 'rolar'> => tirada(saida))
    if (fora.length === 0) return reacao
    const saidas = reacao.saidas.filter((saida) => !tirada(saida))
    if (saidas.length === 0) return reacao.motivo === null ? { ...reacao, motivo: motivoDasSaidasTiradas(fora) } : reacao
    const sugerida = reacao.sugerida !== null && saidas.includes(reacao.sugerida) ? reacao.sugerida : (saidas[0] ?? null)
    return { ...reacao, saidas, sugerida }
  })
}

/**
 * F2 (revisão da fatia E, Recuperação de forças): as técnicas como o JOGADOR
 * as vê: a que só o mestre usa vem apagada com o motivo (ele pede ao mestre).
 */
export function reacoesDoJogador(reacoes: readonly ReacaoComTecnica[]): ReacaoComTecnica[] {
  return reacoes.map((reacao) => {
    const soOMestre = reacao.motivo === null ? soOMestreReage(reacao.cartao) : null
    return soOMestre === null ? reacao : { ...reacao, motivo: soOMestre }
  })
}

/** F2 (fatia B): a única saída de quem reage no lugar de outro alvo: rebater (o golpe não pega nele). */
const SAIDAS_DO_REBATE: readonly SaidaDaTecnica[] = ['contra']

/**
 * F2 (fatia B, o "perto" do Aplauso): as técnicas que a ficha usa no lugar
 * de um alvo perto dela, no golpe Overload: só as Overload que rebatem de
 * perto (mecânica à mão), e só rebatendo. Ex.: a May com o Aplauso, pelo
 * aliado no 6x6 à frente dela. `contraSurpresa` (Fase 2, item 6): o golpe é Surpresa, como o host confere quem rebate.
 */
export function reacoesPorPerto(alvo: AlvoQueReage, personagem: Personagem, sistema: SistemaDeRpg, combate: CombateDoPersonagem | undefined, contraSurpresa = false): ReacaoComTecnica[] {
  return reacoesParaOAlvo(alvo, personagem, sistema, combate, true, contraSurpresa)
    .filter((reacao) => rebatePertoDe(reacao.cartao) !== null)
    .map((reacao) => ({ ...reacao, saidas: SAIDAS_DO_REBATE, sugerida: 'contra' }))
}

export type PedidoDeTecnica = Extract<PedidoDeReacao, { tipo: 'tecnica' }>

/** O que a regra da reação com técnica precisa do personagem do alvo. */
export interface ContextoDaReacao {
  /** O personagem do alvo; `null` = ficha sem personagem (não reage com técnica). */
  personagem: Personagem | null
  sistema: SistemaDeRpg | null
  combate: CombateDoPersonagem | undefined
  /** F2 (revisão da fatia E): quem pede; o jogador não usa a técnica que só o mestre usa (`soOMestreReage`). Ausente = o mestre. */
  quemPede?: AutorDaAcao['tipo']
  /**
   * REQUISITOS D: o motivo do portão dos requisitos da técnica NA REAÇÃO (o host monta o retrato com
   * `naReacao` e o passa aqui; o mesmo lugar do golpe: depois da evolução, antes da recarga). Ausente
   * ou `null` = cumpre, ou sem bloco.
   */
  requisitos?: string | null
}

/**
 * Por que o pedido não vale, ou `null` (pode). Mesma regra no mestre e no
 * host: alvo que ainda reage e não rolou; saída do conjunto
 * (`SAIDAS_DA_TECNICA`); modificador só ao rolar; custo no teto; técnica do
 * personagem, de reação, disponível (recarga, usos, Overload, SP) e com o
 * custo confirmado. `contraOverload` (o golpe é Overload): só técnica Overload.
 */
export function motivoDaReacaoComTecnica(ctx: ContextoDaReacao, alvo: AlvoQueReage, pedido: PedidoDeTecnica, contraOverload = false, contraSurpresa = false): string | null {
  if (!alvo.podeReagir) return 'Este golpe não deixa reagir'
  if (alvo.danoFinal !== undefined) return 'Este alvo já foi resolvido'
  if (alvo.rolagem !== undefined) return MOTIVO_JA_ROLOU
  if (!SAIDAS_DA_TECNICA.includes(pedido.saida)) return 'Saída que a técnica não dá'
  if (pedido.modificador !== undefined && (pedido.saida !== 'rolar' || !Number.isInteger(pedido.modificador) || Math.abs(pedido.modificador) > MODIFICADOR_DA_REACAO_MAX)) return 'Modificador só ao rolar, de -99 a 99'
  if (pedido.custo !== null && (!Number.isInteger(pedido.custo) || pedido.custo < 0 || pedido.custo > CUSTO_MAX)) return 'Custo inválido'
  if (pedido.seloNoAtacante !== undefined && seloPedidoValido(pedido.seloNoAtacante, ctx.sistema) === null) return 'Selo inválido'
  const { personagem, sistema } = ctx
  if (personagem === null || sistema === null) return MOTIVO_FICHA_SEM_PERSONAGEM
  // Fatia C7 (revisão): a técnica oculta é só do mestre (o jogador nem a vê; o pedido dele é forjado).
  const oculto = ctx.quemPede === 'jogador' ? motivoDoOcultoParaJogador(personagem, pedido.cartaoId) : null
  if (oculto !== null) return oculto
  const achada = tecnicaPorId(personagem, sistema, pedido.cartaoId)
  if (achada === null) return 'Técnica não encontrada na ficha'
  const tecnica = confirmar(achada.cartao, achada.forma, personagem, sistema, pedido.custo, ctx.combate?.evoluidas)
  if (!tecnica.tipo.tambemReacao) return 'Esta técnica não é de reação'
  // F2 (fatia D): a técnica da tabela só dá as saídas dela (Armadura: Defender ou Atacar; Giro: rolar).
  if (!saidasDaTecnica(tecnica.cartao, modoDaReacao(tecnica.cartao)).saidas.includes(pedido.saida)) return 'Saída que a técnica não dá'
  if (contraOverload && !valeContraOverload(tecnica)) return MOTIVO_SO_OVERLOAD
  if (contraSurpresa && !reageContraSurpresa(tecnica.cartao)) return MOTIVO_SO_CONTRA_SURPRESA
  // F2 (revisão da fatia E, Recuperação de forças): "o MESTRE CONFIRMA": o jogador não aplica sozinho.
  const soOMestre = ctx.quemPede === 'jogador' ? soOMestreReage(tecnica.cartao) : null
  if (soOMestre !== null) return soOMestre
  if (tecnica.custo.tipo === 'pergunta') return 'Confirme o custo'
  return motivoDaTecnica(tecnica, personagem, sistema, ctx.combate, null, true, undefined, ctx.requisitos)
}

/** O que `reagirComTecnica` devolve para a store aplicar. */
export interface ReacaoFeita {
  /** O golpe com o alvo resolvido (ou rolado, em "rolar") e a técnica marcada nele. */
  golpe: GolpeDaBatalha
  /** O alvo depois. */
  alvo: AlvoDoGolpe
  /** O combate novo do personagem (recarga, usos, Overload); o MESMO quando a técnica não marca nada. */
  combate: CombateDoPersonagem
  /** O custo de quem reage (SP ou HP), para `aplicarAjustes`. */
  custo: readonly Ajuste[]
  /** O selo em quem atacou, já dentro das regras; `null` = nenhum. */
  seloNoAtacante: SeloPedido | null
  /** F2 (fatia D, Armadura Humana "Atacar"): o dano que ficou no alvo (depois das reduções dele), dividido por este número, volta em quem atacou. */
  devolveDividido?: number
  /**
   * Rework das habilidades (PLANO.md D3, a peça Devolve o golpe): o atributo de quem reagiu ("Força"),
   * lido na ficha dele pela store como a soma do rebate, que soma no que volta junto com a divisão.
   */
  devolveSoma?: string
  /** F2 (fatia E, Recuperação de forças): a vida que volta para quem reagiu (a parte do dano que chegava, antes das reduções dele). */
  cura?: number
  /** L3 (o Devolve combinável): o que volta em quem atacou, que a store conta por `quantoVolta` depois do dano. */
  volta?: VoltaDoGolpe
}

function comTecnicaNoAlvo(golpe: GolpeDaBatalha, tokenId: string, tecnica: TecnicaDaReacao): GolpeDaBatalha {
  return { ...golpe, alvos: golpe.alvos.map((alvo) => (alvo.tokenId === tokenId ? { ...alvo, tecnica } : alvo)) }
}

/**
 * A reação com técnica aplicada. Só depois de `motivoDaReacaoComTecnica`
 * devolver `null` (aqui não se confere de novo). "rolar" precisa do `d20`
 * (do host); as outras saídas resolvem o alvo na hora, sem dado. A saída
 * diferente da lida marca `aMao` (o registro diz "(à mão)"). `null` = alvo
 * que não está mais esperando, técnica sumida ou "rolar" sem d20. `critico` (L10, CRI) = o crítico da Marca de quem
 * reage e do Ataca com de quem bate (`criticoDaReacao`), que fica na rolagem como no d20 puro.
 */
export function reagirComTecnica(
  golpe: GolpeDaBatalha,
  tokenId: string,
  pedido: PedidoDeTecnica,
  personagem: Personagem,
  sistema: SistemaDeRpg,
  combate: CombateDoPersonagem,
  d20: number | null,
  vantagem?: VantagemNaRolagem,
  d20DaEsquiva?: number,
  critico?: CriticoDoSelo | null,
): ReacaoFeita | null {
  const achada = tecnicaPorId(personagem, sistema, pedido.cartaoId)
  if (achada === null) return null
  const tecnica = confirmar(achada.cartao, achada.forma, personagem, sistema, pedido.custo, combate.evoluidas)
  const { sugerida } = saidasDaTecnica(tecnica.cartao, modoDaReacao(tecnica.cartao))
  const daTabela = reacaoAMaoDe(tecnica.cartao)
  const saidaDaTabela = daTabela?.saidas?.find((candidata) => candidata.saida === pedido.saida)
  // Fatia C7 (revisão): a técnica oculta vai ao golpe (linha do registro, origem do selo, marca) como "???", sem o rótulo da saída.
  const oculta = ocultoNaBatalha(personagem, tecnica.cartao)
  const nome = nomeNaBatalha(personagem, tecnica.cartao, TECNICA_SEM_NOME)
  const marca: TecnicaDaReacao = { cartaoId: tecnica.cartao.id, nome: saidaDaTabela === undefined || oculta ? nome : `${nome} (${saidaDaTabela.rotulo})` }
  if (sugerida !== null && pedido.saida !== sugerida && saidaDaTabela === undefined) marca.aMao = true
  const { saida } = pedido
  let novo: GolpeDaBatalha
  if (saida === 'rolar') {
    if (d20 === null) return null
    const rolagem = daTabela?.rolagem
    // F2 (fatia D, Giro da Lança): o modificador sai da ficha e o total resolve na hora (anulaCom ou mais anula; o 1 natural é crítico).
    // F2 (revisão da fatia E): o dado da esquiva do Marcado vale na escolha depois do d20; o Giro bloqueia com a lança (não é esquiva) e fica com o dele.
    const esquiva = rolagem === undefined ? d20DaEsquiva : undefined
    novo = rolarReacao(golpe, tokenId, rolagem === undefined ? (pedido.modificador ?? 0) : maiorModificador(personagem, sistema, rolagem.atributos), d20, vantagem, esquiva, critico)
    const total = novo.alvos.find((candidato) => candidato.tokenId === tokenId)?.rolagem?.total
    if (rolagem !== undefined && total !== undefined) novo = resolverAlvo(novo, tokenId, total >= rolagem.anulaCom ? 'esquiva' : saidaDoPassar(d20, critico?.critaAte) === 'critico' ? 'critico' : 'cheio')
  } else {
    // F2 (fatia D, Armadura Humana): a saída da tabela resolve como `noAlvo` e fica com a parte `fator` do dano.
    novo = saidaDaTabela === undefined ? resolverAlvo(golpe, tokenId, saida) : comFatorNoAlvo(resolverAlvo(golpe, tokenId, saidaDaTabela.noAlvo), tokenId, saidaDaTabela.fator)
  }
  if (novo === golpe) return null
  novo = comTecnicaNoAlvo(novo, tokenId, marca)
  const alvo = novo.alvos.find((candidato) => candidato.tokenId === tokenId)
  if (alvo === undefined) return null
  // Fase 4: na reação montada o selo em quem atacou é o das peças, decidido no host (o do pedido não vale).
  const pedidoDoSelo = cartaoMontado(tecnica.cartao) ? seloDaReacao(tecnica.cartao) : (pedido.seloNoAtacante ?? null)
  const lido = pedidoDoSelo === null ? null : seloPedidoValido(pedidoDoSelo, sistema)
  const selo = lido === null || !oculta ? lido : { ...lido, nome: nomeDoSeloNaBatalha(personagem, tecnica.cartao, lido.nome) }
  const feita: ReacaoFeita = { golpe: novo, alvo, combate: depoisDaTecnica(combate, tecnica), custo: ajustesDoCusto(personagem, sistema, tecnica.custo), seloNoAtacante: selo }
  if (saidaDaTabela?.devolveDividido !== undefined) feita.devolveDividido = saidaDaTabela.devolveDividido
  if (saidaDaTabela?.devolveDividido !== undefined && saidaDaTabela.devolveSoma !== undefined) feita.devolveSoma = saidaDaTabela.devolveSoma
  // L3: a volta da saída escolhida, ou a do d20 da técnica (o dado decide o "desviou").
  const volta = saida === 'rolar' ? daTabela?.rolagem?.volta : saidaDaTabela?.volta
  if (volta !== undefined) feita.volta = volta
  // F2 (fatia E): "20% do dano que tomaria se torna vida", do dano que chegava (antes do −30% do Ogro), para baixo.
  const chegava = golpe.alvos.find((candidato) => candidato.tokenId === tokenId)?.dano ?? null
  const cura = saidaDaTabela?.curaDoQueChega === undefined || chegava === null ? 0 : Math.floor((chegava * saidaDaTabela.curaDoQueChega) / 100)
  if (cura > 0) feita.cura = cura
  return feita
}

/** F2 (fatia D): o alvo já resolvido fica com a parte `fator` do dano que chegou, para baixo (Defender: 90%). */
function comFatorNoAlvo(golpe: GolpeDaBatalha, tokenId: string, fator: number): GolpeDaBatalha {
  return { ...golpe, alvos: golpe.alvos.map((alvo) => (alvo.tokenId === tokenId && alvo.dano !== null && alvo.danoFinal !== undefined ? { ...alvo, danoFinal: Math.max(0, Math.floor(alvo.dano * fator)) } : alvo)) }
}

/** L3: o golpe como a volta o lê: o dano que chegava em quem reage, o que ficou nele e se a defesa anulou (desviou). */
export interface GolpeDaVolta {
  chegava: number
  ficou: number
  desviou: boolean
}

/** L3: "100%" escreve só o número na conta do registro. */
const PORCENTO_INTEIRO = 100

/** L3: a parte de onde a volta sai: o golpe inteiro, o que ficou em quem reage, ou o que a defesa segurou (o resto). */
function baseDaVolta(volta: VoltaDoGolpe, golpe: GolpeDaVolta): number {
  const chegava = Math.max(0, golpe.chegava)
  const ficou = Math.max(0, golpe.ficou)
  if (volta.de === 'golpe') return chegava
  return volta.de === 'segurou' ? Math.max(0, chegava - ficou) : ficou
}

/**
 * L3 (o Devolve combinável): o que volta em quem atacou, antes da soma do atributo: o número (0 = nada), 'revida' (o golpe
 * fora da vez) ou `null` (o `quando` não deixa). Para baixo, como o ÷ de antes.
 * Ex.: rola o d20 e devolve o golpe inteiro só se desviar, golpe de 40: desviou = 40; não desviou = `null`.
 */
export function quantoVolta(volta: VoltaDoGolpe, golpe: GolpeDaVolta): number | 'revida' | null {
  if ((volta.quando === 'desviou' && !golpe.desviou) || (volta.quando === 'naoDesviou' && golpe.desviou)) return null
  if (volta.revida) return 'revida'
  const base = baseDaVolta(volta, golpe)
  return volta.porcento === undefined ? Math.floor(base / Math.max(1, volta.divididoPor)) : Math.floor((base * volta.porcento) / PORCENTO_INTEIRO)
}

/** L3: a conta da volta para o registro: "40" (o golpe inteiro), "50% de 40", "20 ÷ 2". */
export function contaDaVolta(volta: VoltaDoGolpe, golpe: GolpeDaVolta): string {
  const base = baseDaVolta(volta, golpe)
  if (volta.porcento === undefined) return `${base} ÷ ${volta.divididoPor}`
  return volta.porcento === PORCENTO_INTEIRO ? String(base) : `${volta.porcento}% de ${base}`
}

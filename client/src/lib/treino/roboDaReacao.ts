import type { EscolhasDaReacao } from '../arena/reacaoDoBoneco'
import type { AlvoDoGolpe, CombateDoPersonagem, GolpeDaBatalha, SaidaDaTecnica } from '../batalha/combate'
import { reacaoAMaoDe, reageContraOverload, reageContraSurpresa } from '../batalha/mecanicasAMao'
import { fatorDaSaida, saidasPossiveis } from '../batalha/reacao'
import { reacoesParaOAlvo, reacoesPorPerto, saidasDaTecnica, type PedidoDeTecnica, type ReacaoComTecnica } from '../batalha/reacaoComTecnica'
import { lerTipo, modoDaReacao } from '../batalha/tiposDaHabilidade'
import type { CartaoDaFicha, Personagem } from '../personagem'
import type { SistemaDeRpg } from '../sistemaDeRpg'
import type { VidaDaFicha } from '../vidaDaFicha'
import type { OpcoesDoRobo } from './opcoesDoRobo'

/**
 * A REAÇÃO DO ROBÔ DO TREINO (B6 do balanceador completo, docs/design/balanceador-completo/PLANO.md §6). Simples e
 * Esperta iguais aqui:
 *  - golpe de OVERLOAD ou SURPRESA: a técnica que vale contra ele (`reacoesParaOAlvo` com o filtro do motor), com a saída
 *    que deixa passar menos dano; sem ela, recebe o golpe (o de antes);
 *  - golpe comum que tira 25% ou mais da vida de agora: a técnica de reação que ANULA o golpe (nada chega), se ele paga;
 *    a Overload fica guardada para o golpe de Overload (uma vez por batalha);
 *  - senão, o d20 de sempre (`reacaoDoBoneco`). Com o 20, o CONTRA-ATAQUE quando o melhor golpe dele vale mais que a
 *    metade do dano que a esquiva evitaria (`contraVale`).
 * A escolha da técnica mora numa função só (`tecnicaDaReacao`); a L3 do laboratório somou a defesa combinada em
 * `saidaDoRobo`: a técnica que devolve em quem atacou (o Devolve o golpe combinável) também sai no golpe forte, e o d20 da
 * técnica que devolve conta como a metade.
 * O robô usa a saída que a ficha diz (a lida do texto, ou as da tabela); a do texto que não diz ("escolher") fica de
 * fora (`saidaDoRobo`). B9b, só a Esperta: a técnica que rola o d20 dela (o Aparar, "anula com 15") sai quando o dano
 * esperado com o modificador da ficha é menor que o do d20 puro (`rolarValeMais`), e a técnica de SP não sai quando
 * deixaria sem o SP do golpe que derruba alguém na próxima vez (`QuemReage.spLivre`). Puro: sem store.
 */

/** O golpe que tira esta parte da vida de agora (25%) ou mais pede a técnica que anula. */
const PARTE_DA_VIDA_QUE_PEDE_A_TECNICA = 0.25
/** O contra-ataque vale quando o melhor golpe passa desta parte (a metade) do dano que a esquiva evitaria. */
const PARTE_DO_DANO_QUE_O_CONTRA_PAGA = 0.5

/** O que a escolha lê de quem reage. */
export interface QuemReage {
  personagem: Personagem
  sistema: SistemaDeRpg
  combate: CombateDoPersonagem | undefined
  /** `null` = sem vida legível (a técnica do golpe forte não sai: não há como medir os 25%). */
  vida: VidaDaFicha | null
  /** B9b (B6 item 1): o modificador do d20 puro desta vaga (os selos de agora); ausente = 0. */
  modificador?: number
  /**
   * B9b (B6 item 2), só a Esperta: o SP que a reação pode gastar sem tirar o do golpe que derruba alguém na próxima vez
   * (o SP de agora menos o custo desse golpe). Ausente = nenhum golpe a guardar.
   */
  spLivre?: number
}

/** B9b (B6 item 1): a parte do dano que fica, na média dos 20 lados do dado, com o d20 puro (o boneco toma a melhor saída). */
function ficaNoD20(modificador: number): number {
  let soma = 0
  for (let d20 = 1; d20 <= LADOS_DO_D20; d20 += 1) soma += fatorDaSaida(saidasPossiveis(d20, d20 + modificador)[0] ?? 'cheio')
  return soma / LADOS_DO_D20
}

/** B9b (B6 item 1): a mesma média com o d20 da técnica: o total `anulaCom` ou mais anula; abaixo, o 1 é crítico e o resto toma inteiro (a regra do host). */
function ficaNoRolar(modificador: number, anulaCom: number): number {
  let soma = 0
  for (let d20 = 1; d20 <= LADOS_DO_D20; d20 += 1) soma += d20 + modificador >= anulaCom ? 0 : fatorDaSaida(d20 === 1 ? 'critico' : 'cheio')
  return soma / LADOS_DO_D20
}

const LADOS_DO_D20 = 20

/** B9b (B6 item 1), a Esperta: rolar o d20 da técnica deixa passar menos dano, na média, que o d20 puro desta vaga. */
export function rolarValeMais(rolagem: NonNullable<ReacaoComTecnica['rolagemDaTabela']>, modificadorDoD20: number): boolean {
  return ficaNoRolar(rolagem.modificador, rolagem.anulaCom) < ficaNoD20(modificadorDoD20)
}

/** B9b (B6 item 2), a Esperta: a técnica de SP que tiraria o SP do golpe que derruba, num golpe que não derruba quem reage. */
function gastaOSpDoAbate(reacao: ReacaoComTecnica, quem: QuemReage, dano: number | null): boolean {
  const { custo } = reacao
  if (quem.spLivre === undefined || custo.tipo !== 'valor' || custo.recurso !== 'sp' || custo.valor <= quem.spLivre) return false
  return dano !== null && quem.vida !== null && dano < quem.vida.atual
}

/** A parte do dano que chega e fica em quem reage com a saída (0 = anula); `null` = o robô não sabe (rolar, ou o texto não diz). */
function quantoFica(cartao: CartaoDaFicha, saida: SaidaDaTecnica): number | null {
  const daTabela = reacaoAMaoDe(cartao)?.saidas?.find((candidata) => candidata.saida === saida)
  if (daTabela !== undefined) return fatorDaSaida(daTabela.noAlvo) * daTabela.fator
  return saida === 'rolar' ? null : fatorDaSaida(saida)
}

/** As saídas que a ficha diz: as da tabela, ou só a lida do texto (`null` no "escolher": nenhuma). */
function saidasDaFicha(cartao: CartaoDaFicha): readonly SaidaDaTecnica[] {
  const { saidas, sugerida } = saidasDaTecnica(cartao, modoDaReacao(cartao))
  if (reacaoAMaoDe(cartao)?.saidas !== undefined) return saidas
  return sugerida === null ? [] : [sugerida]
}

/** L3: o d20 da técnica que devolve: o robô não sabe o dado e conta a metade (nem anula, nem toma inteiro). */
const FICA_NO_D20_QUE_DEVOLVE = 0.5

/**
 * L3 (a defesa combinada): a saída leva a volta do Devolve o golpe combinável e ela pode acontecer (o "só se desviar" na
 * defesa que não anula nunca volta). O d20 da técnica pode dar os dois. A volta de antes (o ÷ da peça de antes, a
 * Armadura Humana) não conta: o robô segue com ela como antes da L3.
 */
function devolveNaSaida(cartao: CartaoDaFicha, saida: SaidaDaTecnica): boolean {
  const daTabela = reacaoAMaoDe(cartao)
  if (saida === 'rolar') return daTabela?.rolagem?.volta !== undefined
  const naTabela = daTabela?.saidas?.find((candidata) => candidata.saida === saida)
  if (naTabela?.volta === undefined) return false
  const anula = naTabela.noAlvo === 'esquiva'
  return naTabela.volta.quando === 'sempre' || (naTabela.volta.quando === 'desviou') === anula
}

/**
 * A saída que o robô usa com a técnica: a que deixa passar menos dano (empate: a que devolve, depois a ordem da ficha). No
 * golpe comum, só a que anula (0), ou (L3) a que devolve em quem atacou; contra Overload ou Surpresa, qualquer uma que
 * segure alguma parte. `null` = ele não usa a técnica.
 */
export function saidaDoRobo(cartao: CartaoDaFicha, contraOverloadOuSurpresa: boolean): SaidaDaTecnica | null {
  let melhor: { saida: SaidaDaTecnica; fica: number; devolve: boolean } | null = null
  for (const saida of saidasDaFicha(cartao)) {
    const devolve = devolveNaSaida(cartao, saida)
    const fica = quantoFica(cartao, saida) ?? (devolve ? FICA_NO_D20_QUE_DEVOLVE : null)
    if (fica === null) continue
    if (melhor !== null && (fica > melhor.fica || (fica === melhor.fica && (melhor.devolve || !devolve)))) continue
    melhor = { saida, fica, devolve }
  }
  if (melhor === null) return null
  return melhor.fica === 0 || melhor.devolve || (contraOverloadOuSurpresa && melhor.fica < 1) ? melhor.saida : null
}

/**
 * A técnica de reação que o robô usa em algum golpe (a tela "O que ficou de fora" lê daqui, B4): a que anula, ou a que vale
 * contra Overload ou Surpresa e segura alguma parte. `overload` = a leitura da técnica (`TecnicaNoMenu.overload`).
 */
export function reacaoQueORoboUsa(cartao: CartaoDaFicha, overload: boolean, esperta = false): boolean {
  if (!lerTipo(cartao).tambemReacao) return false
  const valeContra = overload || reageContraOverload(cartao) || reageContraSurpresa(cartao)
  // B9b (B6 item 1): a Esperta usa a que rola o d20 dela quando vale mais que o d20 puro (a conta é na hora).
  return saidaDoRobo(cartao, valeContra) !== null || (esperta && reacaoAMaoDe(cartao)?.rolagem !== undefined)
}

/**
 * A ESCOLHA DA REAÇÃO COM TÉCNICA (a função única da B6; a L3 soma a defesa combinada aqui): o pedido da técnica antes do
 * d20, ou `null` (o d20 de sempre; no Overload e na Surpresa, receber o golpe). Só a técnica sem motivo (recarga, usos,
 * Overload já usado, SP que não paga) e de custo lido na ficha.
 */
export function tecnicaDaReacao(golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, quem: QuemReage, porPerto?: (tokenId: string) => QuemReage | null, esperta = false): PedidoDeTecnica | null {
  const contraOverload = golpe.overload === true
  const contraSurpresa = golpe.surpresa === true
  const especial = contraOverload || contraSurpresa
  if (!especial && (alvo.dano === null || quem.vida === null || alvo.dano < quem.vida.atual * PARTE_DA_VIDA_QUE_PEDE_A_TECNICA)) return null
  for (const reacao of reacoesParaOAlvo(alvo, quem.personagem, quem.sistema, quem.combate, contraOverload, contraSurpresa)) {
    if (reacao.motivo !== null || reacao.custo.tipo === 'pergunta' || (!especial && reacao.overload)) continue
    if (esperta && gastaOSpDoAbate(reacao, quem, alvo.dano)) continue
    const { rolagemDaTabela } = reacao
    const rola = esperta && rolagemDaTabela !== undefined && rolarValeMais(rolagemDaTabela, quem.modificador ?? 0)
    const saida = saidaDoRobo(reacao.cartao, especial) ?? (rola ? 'rolar' : null)
    if (saida === null) continue
    const pedido: PedidoDeTecnica = { tipo: 'tecnica', golpeId: golpe.id, tokenId: alvo.tokenId, cartaoId: reacao.cartao.id, saida, custo: null }
    if (reacao.seloNoAtacante !== null) pedido.seloNoAtacante = reacao.seloNoAtacante
    return pedido
  }
  return contraOverload && porPerto !== undefined ? reacaoPorPerto(golpe, alvo, porPerto) : null
}

/**
 * B7b (sobra da B6, opção `mapa`): o Overload no alvo que não se defende sozinho e cai na área de quem rebate por perto
 * (o Aplauso da May, `alvo.porPerto`, que o host monta pelo mapa): a primeira técnica que rebate, sem motivo e de custo
 * lido, sai no lugar do alvo (`por`, saída `contra`, a única que a regra deixa). `null` = ninguém perto que rebata.
 */
function reacaoPorPerto(golpe: GolpeDaBatalha, alvo: AlvoDoGolpe, porPerto: (tokenId: string) => QuemReage | null): PedidoDeTecnica | null {
  for (const por of alvo.porPerto ?? []) {
    const dele = porPerto(por)
    if (dele === null) continue
    const reacao = reacoesPorPerto(alvo, dele.personagem, dele.sistema, dele.combate).find((candidata) => candidata.motivo === null && candidata.custo.tipo !== 'pergunta')
    if (reacao !== undefined) return { tipo: 'tecnica', golpeId: golpe.id, tokenId: alvo.tokenId, cartaoId: reacao.cartao.id, saida: 'contra', custo: null, por }
  }
  return null
}

/** O contra-ataque vale: o melhor golpe de quem reage passa da metade do dano que a esquiva evitaria (o dano que chega). */
export function contraVale(danoQueChega: number | null, melhorGolpe: number): boolean {
  return melhorGolpe > (danoQueChega ?? 0) * PARTE_DO_DANO_QUE_O_CONTRA_PAGA
}

/**
 * As escolhas da reação de uma vaga pelas opções (`reacoes`, `contraAtaque`); `null` = as duas desligadas (o passo do
 * boneco, letra por letra). `quem` e `melhorGolpe` só são lidos quando um golpe espera por ela (o robô monta isso em
 * `robo.ts`: o melhor golpe do contra é o da vez dele, fora da vez).
 */
export function escolhasDoRobo(opcoes: Pick<OpcoesDoRobo, 'reacoes' | 'contraAtaque' | 'mapa'> & Partial<Pick<OpcoesDoRobo, 'estrategia'>>, quem: () => QuemReage | null, melhorGolpe: (atacanteTokenId: string) => number, porPerto?: (tokenId: string) => QuemReage | null): EscolhasDaReacao | null {
  if (!opcoes.reacoes && !opcoes.contraAtaque) return null
  return {
    tecnica: (golpe, alvo) => {
      if (!opcoes.reacoes) return null
      const lido = quem()
      // B7b: o "reagir por perto" precisa do "perto" do mapa.
      return lido === null ? null : tecnicaDaReacao(golpe, alvo, lido, opcoes.mapa ? porPerto : undefined, opcoes.estrategia === 'esperta')
    },
    contra: (golpe, alvo) => opcoes.contraAtaque && contraVale(alvo.dano, melhorGolpe(golpe.atacanteTokenId)),
  }
}

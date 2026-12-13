/**
 * O que o golpe lê do contexto: o combate e as ações de quem age, a arma e o item do pedido, o
 * contra-ataque, o custo e o bônus, os requisitos, quem é aliado, o nome e a vida de cada alvo, os
 * cartões e as técnicas ligadas do dono. Saiu de `golpe.ts` no corte da Fase 3; a fachada reexporta
 * os públicos, então importe de lá, como sempre.
 */

import type { Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { recursoDeVida, vidaDoPersonagem } from '../../vidaDaFicha'
import { type AcoesDaVez, rankDeAgilidade, acoesDaVez } from '../acoes'
import { type PedidoDeAcao, type ContraAtaque, type CombateDoPersonagem, combateVazio, type BonusDaBatalha } from '../combate'
import { type PedidoDoItem, type UsoDoItem, usoDoItem } from '../itemNaBatalha'
import { lerDano } from '../formula'
import { tecnicaPorId, type LeituraDoCusto, type ArmaDaFicha, armasDe } from '../leituraDaFicha'
import { type GastoDoAcumulador, comOBonusDoGasto, comOBonusDosAcumuladores } from '../acumuladorNaBatalha'
import { type GolpeDoBonus, bonusParaOGolpe, golpeDoBonus, type FatosDoGolpe } from '../bonusDoGolpe'
import { etiquetasDaFicha } from '../etiquetas'
import type { ContextoDosRequisitos } from '../requisitos/contexto'
import { nomesDosSelos, contextoDosRequisitos } from '../requisitos/montar'
import { comOBonusDasPassivas } from '../passivaEnquanto'
import { type ChaveDaMecanica, chavesDoDono, type LigadasDoDono, ligadasDoDono } from '../mecanicasAMao'
import { BLOCOS_POR_RANK_PADRAO } from '../regrasDoCampo'
import { bonusDaBatalha } from '../selos'
import { porcentoDoDeslocamento, acoesDosSelos } from '../condicoes'
import { formaNaVez } from '../transformacao'
import type { ContextoDoGolpe } from './tipos'

/** O contra-ataque (Q6) que o pedido usa, ou `null` (pedido da vez). `undefined` = pediu um que não existe. */
export function contraDoPedido(ctx: ContextoDoGolpe, pedido: PedidoDeAcao): ContraAtaque | null | undefined {
  const contraDe = pedido.tipo === 'concentrar' ? undefined : pedido.contraDe
  if (contraDe === undefined) return null
  return (ctx.turnos.contras ?? []).find((contra) => contra.golpeId === contraDe && contra.tokenId === ctx.carta.tokenId)
}

/** L3 (FORA): o nome da técnica que o pedido usa (o "só a técnica X" confere por ele); `null` = não é Habilidade, ou ela não está na ficha. */
export function nomeDaTecnicaDoPedido(ctx: Pick<ContextoDoGolpe, 'personagem' | 'sistema'>, pedido: PedidoDeAcao): string | null {
  if (pedido.tipo !== 'habilidade' || ctx.personagem === null || ctx.sistema === null) return null
  return tecnicaPorId(ctx.personagem, ctx.sistema, pedido.cartaoId)?.cartao.nome ?? null
}

/** L3 (FORA): a técnica da ação fora da vez "de graça" não cobra o custo (o SP, o HP); a recarga e os usos continuam. */
export function semCustoSeDeGraca<T extends { custo: LeituraDoCusto }>(tecnica: T, contra: ContraAtaque | null): T {
  return contra?.deGraca === true ? { ...tecnica, custo: { ...tecnica.custo, valor: 0 } } : tecnica
}

/** As ações da carta na vez (com as extras e o "Mov" da regra do campo). */
export function acoesDaCarta(ctx: Pick<ContextoDoGolpe, 'turnos' | 'carta' | 'personagem' | 'sistema' | 'regras'>): AcoesDaVez {
  const rank = ctx.personagem === null || ctx.sistema === null ? null : rankDeAgilidade(ctx.personagem, ctx.sistema)
  // R6: o deslocamento das formas ligadas (Ignição +2, Resiliente no máximo 6 na vez) e o ataque adicional da Ignição.
  const combate = ctx.carta.personagemId === null ? undefined : ctx.turnos.combate?.[ctx.carta.personagemId]
  const forma = ctx.personagem === null || ctx.sistema === null ? undefined : formaNaVez(ctx.personagem, ctx.sistema, combate, ctx.turnos.rodada)
  // Kit magnético (E4): o Deslocamento em % das condições dela (a armadura Metálico no Campo de Arrasto: metade).
  const porcento = porcentoDoDeslocamento(ctx.turnos.selos, ctx.carta.tokenId, () => etiquetasDaFicha(ctx.personagem))
  // L6 (ACO): as Ações na vez das condições dela (a Pressa: +1 Simples; a Lentidão: −1 Bônus).
  return acoesDaVez(ctx.turnos.gastos[ctx.carta.id], ctx.turnos.extras[ctx.carta.id], rank, ctx.regras?.blocosPorRank ?? BLOCOS_POR_RANK_PADRAO, forma, porcento, acoesDosSelos(ctx.turnos.selos, ctx.carta.tokenId))
}

export function combateDe(ctx: ContextoDoGolpe): CombateDoPersonagem {
  const id = ctx.carta.personagemId
  return (id === null ? undefined : ctx.turnos.combate?.[id]) ?? combateVazio()
}

/**
 * A arma pedida, entre as EQUIPADAS da mochila de agora (itens refeitos, E6a: a escolha das levadas
 * saiu; o `combate.armas` de uma batalha salva antes não vale mais). `undefined` = arma que não vale.
 */
export function armaDoPedido(ctx: ContextoDoGolpe, armaId: string | null): ArmaDaFicha | null | undefined {
  if (armaId === null) return null
  if (ctx.personagem === null) return undefined
  return armasDe(ctx.personagem).find((arma) => arma.id === armaId)
}

/**
 * REQUISITOS C: o bônus da batalha de quem age (os selos) com o ganho dos acumuladores dele no nível
 * de AGORA: o golpe que gasta o acumulador conta o dano pelo nível de antes do gasto (decisão de 23/11).
 * O "Vale em" (28/11/2026): só as partes do dano que valem NESTE golpe (`bonusParaOGolpe`), como na tela.
 */
export function bonusDeQuemAge(ctx: Pick<ContextoDoGolpe, 'turnos' | 'carta' | 'personagem' | 'sistema'>, golpe: GolpeDoBonus, gastos: readonly GastoDoAcumulador[] = []): BonusDaBatalha | undefined {
  const personagemId = ctx.carta.personagemId
  const combate = personagemId === null ? undefined : ctx.turnos.combate?.[personagemId]
  // L4 (SOS 1): o Muda atributo das passivas com "Enquanto", conferido nesta leitura (o Limiar Sangrento).
  const comAsPassivas = comOBonusDasPassivas(bonusDaBatalha(ctx.turnos.selos, ctx.carta.tokenId), ctx.personagem, ctx.sistema, combate, nomesDosSelos(ctx.turnos.selos, ctx.carta.tokenId), ctx.turnos)
  // Kit magnético (E2): o dano do acumulador "pelo que gastou" entra só no golpe que gasta, pelo gasto do portão.
  return bonusParaOGolpe(comOBonusDoGasto(comOBonusDosAcumuladores(comAsPassivas, ctx.personagem, combate), ctx.personagem, gastos), golpe)
}

/** REQUISITOS C: o retrato dos requisitos de quem age, pelo host (tudo), com os alvos do pedido (ausente = o menu). */
export function contextoDosRequisitosDoGolpe(ctx: ContextoDoGolpe, alvos: readonly string[] | undefined, custoEmSp?: number): ContextoDosRequisitos | null {
  const { personagem, sistema } = ctx
  if (personagem === null || sistema === null) return null
  return contextoDosRequisitos({
    personagem,
    sistema,
    tokenId: ctx.carta.tokenId,
    cartaId: ctx.carta.id,
    turnos: ctx.turnos,
    personagens: ctx.personagens,
    personagemDoToken: ctx.personagemDoToken,
    ...(ctx.aliados === undefined ? {} : { aliados: ctx.aliados }),
    ...(ctx.pegadaDoToken === undefined ? {} : { pegadaDoToken: ctx.pegadaDoToken }),
    ...(ctx.frenteDoToken === undefined ? {} : { frenteDoToken: ctx.frenteDoToken }),
    visao: 'tudo',
    ...(alvos === undefined ? {} : { alvos }),
    ...(custoEmSp === undefined ? {} : { custoEmSp }),
    autorEhMestre: ctx.autor.tipo === 'mestre',
    ...(ctx.noTreino === true ? { noTreino: true } : {}),
    ...(ctx.naLuz === undefined ? {} : { naLuz: ctx.naLuz }),
  })
}

/**
 * Fase 8: o contexto com a ficha de quem usa já com o cartão do item (só na
 * conta) e o pedido da técnica do item; ou o motivo da recusa. O mesmo no
 * `podeAgir`, no `lancarGolpe` e na store.
 */
export function ctxDoItem(ctx: ContextoDoGolpe, pedido: PedidoDoItem): { ctx: ContextoDoGolpe; uso: UsoDoItem } | string {
  // Bloco 19 (linha 9 da fila do laboratório): o dano do item com o bônus de quem age, o mesmo da técnica (as passivas
  // com "Enquanto" e os acumuladores); antes só os selos, e o número do mestre passa como veio (`comODanoDasPecas`).
  const uso = usoDoItem(ctx.personagem, ctx.sistema, pedido, (quemUsa, cartao) => bonusDeQuemAge({ ...ctx, personagem: quemUsa }, golpeDoBonus(cartao, null, null)), ctx.autor.tipo === 'mestre')
  if (typeof uso === 'string') return uso
  const { quemUsa } = uso
  return { ctx: { ...ctx, personagem: quemUsa, personagens: ctx.personagens.map((candidato) => (candidato.id === quemUsa.id ? quemUsa : candidato)) }, uso }
}

/** Conserto das fichas F1 (+10 SP por vez): o custo pago gasta SP. */
export function custoEmSp(custo: LeituraDoCusto): boolean {
  return custo.tipo === 'valor' && custo.recurso === 'sp' && custo.valor > 0
}

/**
 * Conserto de 09/11/2026 (a Bolha do Tree "não curou nada"): o mestre é o juiz.
 * A técnica de ajuda (cura, limpeza, a peça "nos aliados") que ELE lança com um
 * NPC vale em qualquer ficha com personagem, jogador inclusive: o NPC que luta
 * ao lado dos jogadores era inimigo deles para o app, e a regra recusava
 * calada. A tela do mestre pede a confirmação do alvo do outro lado; o
 * jogador (e o mestre jogando pela ficha de um jogador) segue na regra de
 * sempre.
 */
export function mestreComNpc(ctx: ContextoDoGolpe): boolean {
  return ctx.autor.tipo === 'mestre' && ctx.personagem?.tipo === 'npc'
}

/**
 * A recusa da ajuda fora do lado. O mestre lê quem está do outro lado, pelo
 * nome da carta. O jogador lê a frase de sempre: o nome da carta é o do
 * mestre e pode não ser o que o jogador vê no mapa.
 */
export function motivoDeForaDaAjuda(ctx: ContextoDoGolpe, nome: string, tokenId: string): string {
  if (ctx.autor.tipo !== 'mestre') return `${nome} só vale em você ou num aliado`
  const personagemId = ctx.personagemDoToken(tokenId)
  if (typeof personagemId !== 'string') return `${nome} só vale em ficha com personagem`
  const doAlvo = ctx.turnos.cartas.find((carta) => carta.tokenId === tokenId)?.nome?.trim() || ctx.personagens.find((personagem) => personagem.id === personagemId)?.nome.trim() || 'O alvo'
  return `${nome} só vale em quem usa ou num aliado. ${doAlvo} está do outro lado.`
}

/** Fase 6: a vida de agora da ficha do token; `null` = sem personagem ou sistema sem vida. */
export function vidaDoToken(ctx: ContextoDoGolpe, tokenId: string): { atual: number; maximo: number } | null {
  const recurso = recursoDeVida(ctx.sistema)
  const personagemId = ctx.personagemDoToken(tokenId)
  const dele = typeof personagemId === 'string' ? ctx.personagens.find((candidato) => candidato.id === personagemId) : undefined
  return dele === undefined || recurso === null ? null : vidaDoPersonagem(dele, recurso)
}

/** O nome do alvo na frase da recusa: o da carta, ou o da ficha. O jogador lê "O alvo": os dois são os de trabalho do mestre. */
export function nomeDoAlvo(ctx: ContextoDoGolpe, tokenId: string): string {
  if (ctx.autor.tipo !== 'mestre') return 'O alvo'
  const personagemId = ctx.personagemDoToken(tokenId)
  return ctx.turnos.cartas.find((carta) => carta.tokenId === tokenId)?.nome?.trim() || ctx.personagens.find((personagem) => personagem.id === personagemId)?.nome.trim() || 'O alvo'
}

/** F2 (fatia C): os ids dos cartões da ficha (todas as abas), e (fatia E) as chaves da raça e da ficha; sem ficha, nenhum. */
export function cartoesDoDono(personagem: Personagem | null): ChaveDaMecanica[] {
  return personagem === null ? [] : chavesDoDono(personagem)
}

/** Rework das habilidades (D7): as técnicas "Ligar e manter" ligadas de quem age (o selo `ligada` dele) e as formas ligadas dele. */
/** A ficha do token (para as etiquetas do alvo); `null` = sem ficha ou fora da cena. */
export function fichaDoToken(ctx: Pick<ContextoDoGolpe, 'personagens' | 'personagemDoToken'>, tokenId: string): Personagem | null {
  const id = ctx.personagemDoToken(tokenId)
  return id === null || id === undefined ? null : (ctx.personagens.find((personagem) => personagem.id === id) ?? null)
}

export function ligadasDoGolpe(ctx: ContextoDoGolpe, fatos?: FatosDoGolpe): LigadasDoDono {
  const ligadas = ligadasDoDono(ctx.turnos.selos, ctx.carta.personagemId, ctx.personagem?.cartoesAtivos ?? [])
  return fatos === undefined ? ligadas : { ...ligadas, fatos }
}

/**
 * U3 (plano de 10/11): o personagem é aliado de quem age, para TODA técnica
 * (a montada, a de texto e a à mão): o lado na luta (`ctx.aliados`). Antes só
 * a montada lia o lado; a Revigorar e a Medicina da ficha de jogador não
 * valiam no NPC aliado, e a recusa dizia "outro lado".
 */
export function aliadoDeQuemAge(ctx: ContextoDoGolpe, personagemId: string): boolean {
  return ctx.aliados?.has(personagemId) ?? false
}

/** F2 (fatia C): uma fórmula ("Espírito * 0,2") lida na ficha de quem usa, sem arma, sem alvo e sem os selos; `null` = sem número. */
export function valorNaFichaDe(personagem: Personagem, sistema: SistemaDeRpg): (formula: string) => number | null {
  return (formula) => {
    const lido = lerDano(formula, { personagem, sistema, arma: null, vidaDoAlvo: null })
    return lido.tipo === 'valor' ? lido.valor : null
  }
}

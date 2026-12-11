/**
 * O dano e os motivos das peças da técnica montada no golpe: os multiplicadores (furtivo, por alvo), o
 * dano das peças e da armadilha, a cura sem conta e o alvo que as peças recusam. Saiu de `golpe.ts` no
 * corte da Fase 3; só a fachada usa daqui.
 */

import type { CartaoDaFicha, Personagem } from '../../personagem'
import type { SistemaDeRpg } from '../../sistemaDeRpg'
import { type PedidoDeAcao, type PedidoDeAlvo, DANO_MAX } from '../combate'
import { type ContextoDaFormula, type LeituraDoDano, lerCura } from '../formula'
import type { ArmaDaFicha } from '../leituraDaFicha'
import { danoDaTecnica } from '../leituraDaTecnica'
import { limpezaDe, formulaDaCura } from '../mecanicasAMao'
import { type MultiplicadoresDasPecas, pecasDoCartao, divisaoDasPecas, multiplicadoresDasPecas, extrasNoAlvo, cartaoMontado } from '../mecanica/leitura'
import { soSeVale } from '../requisitos/soSe'
import { danoUsaArma } from '../mecanica/modelo'
import type { RespostasDoPedido } from '../perguntaNaHora'
import { bonusDaBatalha } from '../selos'
import type { ContextoDoGolpe } from './tipos'
import { contextoDosRequisitosDoGolpe, combateDe, mestreComNpc, aliadoDeQuemAge, motivoDeForaDaAjuda } from './contexto'

/**
 * O golpe lançado. Só depois de `podeAgir` devolver `null` (aqui não se
 * confere de novo). Concentrar: gasta a Simples (ou a Bônus), carga + 1; a
 * 3ª carga não gasta ação (C1). Atacar e Habilidade: gastam a ação da ficha
 * (a carga não a troca mais, C1), zeram a carga, cobram o custo, marcam
 * recarga, usos e Overload. O contra-ataque
 * (Q6) não gasta ação da vez e sai da lista.
 */
/** Construtor C1: os multiplicadores da técnica montada mais a divisão entre os marcados (`dividirPor`, ausente = cada um toma inteiro). */
export interface MultiplicadoresNoGolpe extends MultiplicadoresDasPecas {
  dividirPor?: number
  /** Laboratório L4 (SOS): os extras com "só se" que este alvo cumpre (ausente = nenhum "só se"). */
  noAlvo?: (tokenId: string) => { extras: number[]; soma: number }
}

/**
 * Etapa Armas (migração das habilidades): o golpe furtivo da arma do item, ×N em cada alvo com Surpresa, depois do ×1,5 dela
 * (a ordem de `danoQueChega`). `undefined` = a arma não tem (ou não é o Atacar com a arma do item).
 */
export function furtivoNoAtacar(arma: Pick<ArmaDaFicha, 'furtivo'> | null, surpresaEm: (tokenId: string) => boolean): MultiplicadoresNoGolpe | undefined {
  const vezes = arma?.furtivo
  if (vezes === undefined) return undefined
  return { surpresa: true, extras: [], noAlvo: (tokenId) => (surpresaEm(tokenId) ? { extras: [vezes], soma: 0 } : { extras: [], soma: 0 }) }
}

/**
 * Migração das habilidades (rodada 3): o Atacar com a arma do item que tem "o alvo reage mesmo sem dano" (o ataque do item,
 * não a arma montada, que segue as peças dela, `daArma`): o golpe de dano 0 deixa o alvo reagir como o que tem dano.
 */
export function reageSemDanoNoAtacar(pedido: Pick<PedidoDeAcao, 'tipo'>, daArma: unknown, arma: Pick<ArmaDaFicha, 'reageSemDano'> | null): boolean {
  return pedido.tipo === 'atacar' && daArma === null && arma?.reageSemDano === true
}

/**
 * Construtor C1: os multiplicadores da técnica montada para estes alvos; `undefined` = técnica de texto (como sempre).
 * L4 (SOS): o "só se" de cada extra confere o retrato dos requisitos com aquele alvo só (`contextoDosRequisitosDoGolpe`).
 */
export function multiplicadoresNoGolpe(ctx: ContextoDoGolpe, pecas: ReturnType<typeof pecasDoCartao>, alvos: number): MultiplicadoresNoGolpe | undefined {
  if (pecas === null) return undefined
  const teto = divisaoDasPecas(pecas)
  const lidos: MultiplicadoresNoGolpe = teto === null ? multiplicadoresDasPecas(pecas) : { ...multiplicadoresDasPecas(pecas), dividirPor: Math.max(1, alvos) }
  const condicionais = lidos.soSe
  if (condicionais === undefined) return lidos
  return {
    ...lidos,
    noAlvo: (tokenId) => {
      const retrato = contextoDosRequisitosDoGolpe(ctx, [tokenId])
      return extrasNoAlvo(condicionais, (extra) => retrato !== null && soSeVale(extra.soSe, retrato))
    },
  }
}

/**
 * Construtor C1 (decisão 2 do mestre): no cartão montado, o app do mestre
 * recalcula a base pelas peças e o número da tela não vale; só o mestre pode
 * mudá-lo (o pedido dele passa como veio). Sem peça de dano = sem dano. A
 * fórmula que pede a vida do alvo segue para `comDanoPelaVida`. A conta que
 * não fecha (fórmula fora da gramática, arma que falta, mecânica torta) nem
 * chega aqui: `podeAgir` já recusou o golpe do jogador (`motivoDoDanoDasPecas`).
 */
export function comODanoDasPecas(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'>, alvos: readonly PedidoDeAlvo[], respostas: RespostasDoPedido | undefined): readonly PedidoDeAlvo[] {
  if (ctx.autor.tipo === 'mestre') {
    // Fase 5 (bug da Barreira do mestre com 100 digitado): peças válidas SEM a peça de dano = sem dano, também no pedido do
    // mestre. A montada torta ou de app mais novo segue à mão (o número dele vale), e a técnica de texto ou de tabela nem chega aqui.
    const pecas = pecasDoCartao(cartao)
    return pecas !== null && pecas.dano === undefined ? alvos.map((alvo) => ({ ...alvo, dano: null })) : alvos
  }
  // Migração das habilidades (P1): com a resposta que troca a fórmula do dano (a peça Pergunta).
  const lido = danoDaTecnica(cartao, formula, respostas)
  if (lido.tipo === 'semDano') return alvos.map((alvo) => ({ ...alvo, dano: null }))
  if (lido.tipo !== 'valor') return alvos
  const base = Math.min(DANO_MAX, lido.valor)
  return alvos.map((alvo) => ({ ...alvo, dano: base }))
}

/**
 * L8 (ARM): o dano da armadilha: a base das peças com a ficha de quem pôs (a mesma conta do golpe, `danoDaTecnica`),
 * no teto do dano. A conta que não fecha sem alvo (a fórmula pela vida do alvo) ou sem ficha cai no número do 1º alvo
 * do pedido (o do mestre); sem nada disso, 0 (a armadilha só põe as pegas).
 */
export function danoDaArmadilha(cartao: CartaoDaFicha, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'> | null, alvos: readonly PedidoDeAlvo[]): number {
  const lido = formula === null ? null : danoDaTecnica(cartao, formula)
  if (lido !== null && lido.tipo === 'valor') return Math.max(0, Math.min(DANO_MAX, Math.floor(lido.valor)))
  return Math.max(0, Math.min(DANO_MAX, alvos[0]?.dano ?? 0))
}

/**
 * Construtor C1 (decisão 2 do mestre, revisão): no cartão montado o jogador
 * não muda o número. Quando o app não fecha a conta pelas peças (fórmula fora
 * da gramática, "Dano da Arma" sem arma, mecânica torta ou de app mais novo),
 * o golpe do jogador não sai, porque o número da tela nunca vale nele. O
 * mestre segue livre. A conta pela vida do alvo (`precisaAlvo`) fecha depois,
 * alvo a alvo (`comDanoPelaVida`).
 */
export function motivoDoDanoDasPecas(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, formula: Omit<ContextoDaFormula, 'vidaDoAlvo'>): string | null {
  if (ctx.autor.tipo === 'mestre' || !cartaoMontado(cartao)) return null
  const lido = danoDaTecnica(cartao, formula)
  if (lido.tipo === 'valor' || lido.tipo === 'semDano' || lido.tipo === 'precisaAlvo') return null
  const pecas = pecasDoCartao(cartao)
  if (pecas === null) return 'O mestre precisa conferir a mecânica desta técnica'
  if (lido.tipo === 'precisaArma' && danoUsaArma(pecas.dano) && formula.arma === null) return 'Escolha a arma da técnica'
  return 'O mestre precisa conferir a fórmula do dano desta técnica'
}

/**
 * U6 (plano de 10/11): a cura cuja fórmula não fecha (atributo que a ficha não
 * tem, texto fora da gramática) virava cura 0 na store: cobrava o custo e o
 * uso, e não avisava. Recusa ANTES de cobrar, com o motivo. A conta é a que a
 * store faz ao curar: a fórmula da carga que o golpe gasta (`formulaDaCura`),
 * lida na ficha de quem usa. "0" e "-" (a técnica que só tira selos) fecham.
 */
export function motivoDaCuraSemConta(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, personagem: Personagem, sistema: SistemaDeRpg, carga: number): string | null {
  const limpeza = limpezaDe(cartao)
  if (limpeza === null) return null
  // L4 (FOR, nº 9b): o acumulador de quem usa pelo nome; o "do alvo" (`precisaAlvo`) fecha depois, alvo a alvo, na store.
  const contexto = { personagem, sistema, arma: null, vidaDoAlvo: null, bonusDaBatalha: bonusDaBatalha(ctx.turnos.selos, ctx.carta.tokenId), acumuladores: combateDe(ctx).acumuladores }
  const fecha = (lida: LeituraDoDano): boolean => lida.tipo === 'valor' || lida.tipo === 'semDano' || lida.tipo === 'precisaAlvo'
  // Fase 7 (o Elixir): a segunda cura também precisa fechar a conta (a pela parte do máximo é "0" aqui e fecha).
  const outra = limpeza.tambem
  const lidaOutra = outra === undefined ? null : lerCura(outra.formula, contexto)
  const outraNaoFecha = outra !== undefined && lidaOutra !== null && !fecha(lidaOutra)
  const formula = outraNaoFecha ? outra.formula : formulaDaCura(limpeza, carga)
  const lida = lerCura(formula, contexto)
  if (!outraNaoFecha && fecha(lida)) return null
  const nome = cartao.nome.trim() || 'A técnica'
  // O jogador não conserta a fórmula; o mestre lê qual é (cortada: o motivo tem teto no fio).
  if (ctx.autor.tipo !== 'mestre') return `${nome}: o mestre precisa conferir a fórmula da cura desta técnica`
  return `${nome} não saiu: a fórmula da cura ("${formula.trim().slice(0, FORMULA_NO_MOTIVO_MAX)}") não fecha a conta. Nada foi cobrado.`
}

/** U6: quanto da fórmula da cura cabe no motivo da recusa. */
const FORMULA_NO_MOTIVO_MAX = 40

/**
 * Construtor C1 (revisão): a peça "em si" ou "nos aliados" não pede reação
 * (`reacaoDasPecas`). Por isso só vale em quem usa ("em si") ou nele e nos
 * aliados dele, com a regra da limpeza (`motivoDaLimpeza`); lançada num
 * inimigo, ele levaria o selo ou o dano sem reagir.
 */
export function motivoDoAlvoDasPecas(ctx: ContextoDoGolpe, cartao: CartaoDaFicha, alvos: readonly PedidoDeAlvo[]): string | null {
  const quem = pecasDoCartao(cartao)?.alvo.quem
  if (quem !== 'si' && quem !== 'aliados') return null
  const deQuemUsa = ctx.carta.personagemId
  const juiz = quem === 'aliados' && mestreComNpc(ctx)
  const vale = (id: string | null | undefined): boolean => typeof id === 'string' && (juiz || id === deQuemUsa || (quem === 'aliados' && aliadoDeQuemAge(ctx, id)))
  const fora = alvos.find((alvo) => !vale(ctx.personagemDoToken(alvo.tokenId)))
  if (fora === undefined) return null
  const nome = cartao.nome.trim() || 'A técnica'
  if (quem === 'si') return ctx.autor.tipo === 'mestre' ? `${nome} só vale em quem usa` : `${nome} só vale em você`
  return motivoDeForaDaAjuda(ctx, nome, fora.tokenId)
}

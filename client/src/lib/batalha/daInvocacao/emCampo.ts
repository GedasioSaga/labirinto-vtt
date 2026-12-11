/**
 * Quem está em campo: o invocado do token, a pendência, quantos da opção o dono tem (colocados e
 * pendentes), os comuns que o Ultra tira, o Ultra que trava o comum, os temporários da batalha e o
 * nome numerado ("Lobo 2"). Saiu de `invocacao.ts` no corte da Fase 3; a fachada reexporta tudo,
 * então importe de lá, como sempre.
 */

import type { Personagem } from '../../personagem'
import { NOME_DO_INVOCADO_MAX, type InvocacaoPendente, type InvocadoNaBatalha } from '../combate'
import type { TurnosDaCena } from '../turnos'

/** A lista vazia de quem não tem invocado em campo (só para ler: quem muda faz lista nova). */
export const SEM_INVOCADOS: readonly InvocadoNaBatalha[] = []
const SEM_PENDENTES: readonly InvocacaoPendente[] = []

/** O invocado do token; `null` = o token não é invocado (ou já saiu). */
export function invocadoDoToken(turnos: Pick<TurnosDaCena, 'invocados'>, tokenId: string): InvocadoNaBatalha | null {
  return (turnos.invocados ?? SEM_INVOCADOS).find((invocado) => invocado.tokenId === tokenId) ?? null
}

/** O token é de um invocado em campo (não reage, decisão 8). */
export function ehInvocado(turnos: Pick<TurnosDaCena, 'invocados'>, tokenId: string): boolean {
  return invocadoDoToken(turnos, tokenId) !== null
}

/** A pendência pelo id; `null` = não existe (já posta, cancelada ou desfeita). */
export function pendenciaPorId(turnos: Pick<TurnosDaCena, 'invocacoes'>, id: string): InvocacaoPendente | null {
  return (turnos.invocacoes ?? SEM_PENDENTES).find((pendente) => pendente.id === id) ?? null
}

/** Quantos desta opção o dono tem em campo: colocados + pendentes (decisão do plano). */
export function quantosNoCampo(turnos: Pick<TurnosDaCena, 'invocados' | 'invocacoes'>, donoPersonagemId: string, cartaoId: string, opcao: string): number {
  const mesma = (de: { donoPersonagemId: string; cartaoId: string; opcao: string }): boolean => de.donoPersonagemId === donoPersonagemId && de.cartaoId === cartaoId && de.opcao === opcao
  return (turnos.invocados ?? SEM_INVOCADOS).filter(mesma).length + (turnos.invocacoes ?? SEM_PENDENTES).filter(mesma).length
}

/** Ultra entrando: os comuns (não-Ultra) do MESMO dono e da MESMA técnica, que saem (decisão 10). Comum entrando: nenhum. */
export function comunsQueSaem(turnos: Pick<TurnosDaCena, 'invocados'>, pendente: Pick<InvocacaoPendente, 'ultra' | 'donoPersonagemId' | 'cartaoId' | 'tiraComuns'>): InvocadoNaBatalha[] {
  // L2: o Ultra com "os comuns ficam" (`tiraComuns: false`) entra ao lado deles.
  if (!pendente.ultra || pendente.tiraComuns === false) return []
  return (turnos.invocados ?? SEM_INVOCADOS).filter((invocado) => !invocado.ultra && invocado.donoPersonagemId === pendente.donoPersonagemId && invocado.cartaoId === pendente.cartaoId)
}

/**
 * O Ultra do MESMO dono e da MESMA técnica está em campo: o comum não entra
 * ao lado dele (decisão 10: o Ultra tira os comuns; o comum pendente de antes
 * não volta por trás). Ultra entrando: sempre `false`.
 */
export function ultraEmCampo(turnos: Pick<TurnosDaCena, 'invocados'>, de: Pick<InvocacaoPendente, 'ultra' | 'donoPersonagemId' | 'cartaoId'>): boolean {
  if (de.ultra) return false
  // L2: o Ultra que deixa os comuns ficarem não trava o comum novo.
  return (turnos.invocados ?? SEM_INVOCADOS).some((invocado) => invocado.ultra && invocado.tiraComuns !== false && invocado.donoPersonagemId === de.donoPersonagemId && invocado.cartaoId === de.cartaoId)
}

/**
 * Os personagens TEMPORÁRIOS nascidos na batalha `sceneKey` (a marca
 * `invocadoNaCena` de `fichaDoInvocado`): os que o fim da batalha tira e os
 * que sobram de um app fechado no meio. Uma leitura só para toda mesa (a
 * aventura, a arena) e para a store, que confere as sobras ao ligar.
 */
export function temporariosDaCena(personagens: readonly Personagem[], sceneKey: string): Personagem[] {
  return personagens.filter((personagem) => personagem.combate?.invocadoNaCena === sceneKey)
}

/** O motivo de recusar o comum com o Ultra em campo (a store recusa colocar; a regra do pedido, pedir). */
export const MOTIVO_DO_COMUM_COM_O_ULTRA = 'Com o Ultra em campo, os comuns não entram'

/** O espaço do número no fim do nome (" 61": os números não passam de `INVOCADOS_MAX` + 1). */
const SUFIXO_DO_NUMERO_MAX = 4

/** "Lobo 2" com a base "Lobo" = 2; outro nome, ou sem número no fim, `null`. */
function numeroNoFim(nome: string, base: string): number | null {
  if (!nome.startsWith(`${base} `)) return null
  const resto = nome.slice(base.length + 1)
  return /^\d{1,3}$/.test(resto) ? Number.parseInt(resto, 10) : null
}

/**
 * O nome do invocado no mapa com o número dele entre os do MESMO dono e do
 * mesmo nome ("Lobo 1", "Lobo 2", "Lobo 3"): o menor número livre, para a
 * lista "Quem age" e o mapa dizerem qual é qual. O Ultra (um só, decisão 10)
 * só ganha número se outro do dono já tem o mesmo nome. No teto do nome.
 */
export function nomeNumerado(turnos: Pick<TurnosDaCena, 'invocados'>, de: Pick<InvocacaoPendente, 'ultra' | 'donoTokenId'>, nome: string): string {
  const base = nome.length + SUFIXO_DO_NUMERO_MAX > NOME_DO_INVOCADO_MAX ? nome.slice(0, NOME_DO_INVOCADO_MAX - SUFIXO_DO_NUMERO_MAX).trimEnd() : nome
  const usados = new Set<number>()
  let mesmoNome = false
  for (const invocado of turnos.invocados ?? SEM_INVOCADOS) {
    if (invocado.donoTokenId !== de.donoTokenId) continue
    if (invocado.nome === nome) mesmoNome = true
    const numero = numeroNoFim(invocado.nome, base)
    if (numero !== null) usados.add(numero)
  }
  if (de.ultra && !mesmoNome && usados.size === 0) return nome
  let numero = 1
  while (usados.has(numero)) numero += 1
  return `${base} ${numero}`
}

import { maximoComposto, temMaximo, type Ajuste } from '../ajusteDaFicha'
import { recursoDoCusto, recursoDoEscudo } from '../batalha/leituraDaFicha'
import { equipamentoNoAcervo } from '../batalha/municoesDoAcervo'
import { bonusDaRoupa } from '../mochila/bonusDaRoupa'
import { numeroDaFicha, type Personagem } from '../personagem'
import type { RecursoDoSistema, SistemaDeRpg } from '../sistemaDeRpg'
import { recursoDeVida } from '../vidaDaFicha'
import { escolhaDoToken } from './montagem'
import { VIDA_INFINITA, type SessaoDaArena } from './tipos'

/**
 * RECUPERAR NA ARENA (pedido do dono de 30/11/2026: "na Arena não tem uma
 * opção de só no teste o boneco recuperar a vida e SP e ESCUDO"). O HP, o SP e
 * o Escudo da cópia voltam ao máximo; nada mais muda: condições, cargas,
 * recargas e selos ficam como estão. Recurso que o sistema não tem não entra.
 *
 * O máximo de cada um:
 * - HP e SP: o máximo de verdade da ficha (`maximoComposto`, com a força do NPC);
 * - Escudo: o cheio que o Iniciar gravou em `maximos` mais o Escudo da roupa
 *   vestida (`escudoNoComeco`, a mesma conta). Sem cheio gravado, o Escudo fica.
 *
 * Puro: sem store. A linha do registro e o Desfazer moram em `recuperarNaArena` (`stores/arenaStore.ts`).
 */

/** Um recurso que a recuperação enche: de quanto, até quanto. */
export interface RecursoQueEnche {
  recursoId: string
  nome: string
  de: number
  para: number
}

/** De onde veio o pedido: o menu da carta, o "Recuperar todos" da barra ou o começo da rodada (o ajuste do Judge). */
export type OrigemDaRecuperacao = 'carta' | 'todos' | 'rodada'

/** Uma ficha que recuperou, para a linha do registro. */
export interface FichaRecuperada {
  nome: string
  recursos: readonly RecursoQueEnche[]
}

/** O motivo do "Recuperar" apagado. */
export const MOTIVO_TUDO_CHEIO = 'Já está tudo cheio'

/** A dica dos botões: o que volta e o que fica. */
export const DICA_DO_RECUPERAR = 'HP, SP e Escudo ao máximo. Não mexe em condições, cargas, recargas nem selos'

/** O recurso abaixo do máximo vira um item; no máximo (ou acima, o mestre subiu), nada. */
function abaixoDoMaximo(personagem: Personagem, recurso: RecursoDoSistema, maximo: number): RecursoQueEnche | null {
  const atual = numeroDaFicha(personagem.recursos, recurso.id)
  return atual >= maximo ? null : { recursoId: recurso.id, nome: recurso.nome, de: atual, para: maximo }
}

/** HP ou SP: o máximo de verdade; recurso sem máximo no sistema não entra. */
function recursoComMaximo(personagem: Personagem, sistema: SistemaDeRpg, recurso: RecursoDoSistema | null): RecursoQueEnche | null {
  if (recurso === null || !temMaximo(sistema, recurso.id)) return null
  return abaixoDoMaximo(personagem, recurso, maximoComposto(personagem, recurso.id).total)
}

/** O Escudo: o cheio gravado mais o da roupa (sem campo de máximo no sistema); com campo, o máximo dele. */
function escudoQueEnche(personagem: Personagem, sistema: SistemaDeRpg): RecursoQueEnche | null {
  const escudo = recursoDoEscudo(sistema)
  if (escudo === null) return null
  if (temMaximo(sistema, escudo.id)) return recursoComMaximo(personagem, sistema, escudo)
  const cheio = personagem.maximos[escudo.id]
  if (cheio === undefined) return null
  const daRoupa = Math.max(0, bonusDaRoupa(personagem.mochila, equipamentoNoAcervo).escudo)
  return abaixoDoMaximo(personagem, escudo, cheio + daRoupa)
}

/** O que a ficha recupera, na ordem HP, SP, Escudo. Vazio = já está tudo cheio. */
export function recursosQueEnchem(personagem: Personagem, sistema: SistemaDeRpg): RecursoQueEnche[] {
  const vida = recursoDeVida(sistema)
  const sp = recursoDoCusto(sistema, 'sp')
  const itens = [recursoComMaximo(personagem, sistema, vida), sp === null || sp.id === vida?.id ? null : recursoComMaximo(personagem, sistema, sp), escudoQueEnche(personagem, sistema)]
  return itens.filter((item): item is RecursoQueEnche => item !== null)
}

/**
 * Quem recupera no começo de uma rodada nova (as fichas do palco, na ordem do palco):
 * - o Judge-boneco, com a chave dele (`AjustesDoBoneco.recuperaACadaRodada`);
 * - no modo "lados" com a luta inteira ligada (P5, pedido de 30/11/2026): toda ficha do palco, companions e invocados também;
 * - senão, as fichas cuja escolha da montagem tem a chave ligada (P5: todas as cópias dela naquele lado).
 * Quem já está cheio entra na lista; `recuperarNaArena` pula.
 */
export function tokensQueRecuperamNaRodada(sessao: SessaoDaArena): string[] {
  const todos = sessao.montagem.modo === 'lados' && sessao.montagem.recuperaTodosACadaRodada === true
  const recupera = (tokenId: string): boolean => {
    if (sessao.boneco !== null && tokenId === sessao.boneco.tokenId) return sessao.boneco.recuperaACadaRodada === true
    return todos || escolhaDoToken(sessao, tokenId)?.recuperaACadaRodada === true
  }
  return sessao.tokens.filter((token) => token.characterId !== null && recupera(token.id)).map((token) => token.id)
}

/** Os ajustes que a mesa grava: cada recurso no máximo. */
export function ajustesDaRecuperacao(recursos: readonly RecursoQueEnche[]): Ajuste[] {
  return recursos.map((recurso) => ({ parte: 'recurso', chave: recurso.recursoId, valor: recurso.para }))
}

/** "HP 600/600, SP 60/60, Escudo 20/20"; a vida infinita do Judge sai "HP ∞". */
export function textoDosRecursos(recursos: readonly RecursoQueEnche[]): string {
  return recursos.map((recurso) => (recurso.para >= VIDA_INFINITA ? `${recurso.nome} ∞` : `${recurso.nome} ${recurso.para}/${recurso.para}`)).join(', ')
}

/**
 * A linha do registro:
 * - carta: "Vincent G. recuperou: HP 600/600, SP 60/60, Escudo 20/20";
 * - todos: "Recuperar todos: Vincent G. (HP 600/600) · Siegfried (HP 900/900, SP 140/140)";
 * - rodada (curta): "Judge recuperou tudo no começo da rodada 3".
 */
export function textoDaRecuperacao(origem: OrigemDaRecuperacao, fichas: readonly FichaRecuperada[], rodada: number): string {
  if (origem === 'rodada') return `${fichas.map((ficha) => ficha.nome).join(', ')} ${fichas.length === 1 ? 'recuperou' : 'recuperaram'} tudo no começo da rodada ${rodada}`
  if (origem === 'todos') return `Recuperar todos: ${fichas.map((ficha) => `${ficha.nome} (${textoDosRecursos(ficha.recursos)})`).join(' · ')}`
  return fichas.map((ficha) => `${ficha.nome} recuperou: ${textoDosRecursos(ficha.recursos)}`).join(' · ')
}

import { comoJson } from '../../../../lib/batalha/requisitos/ler'
import { VERSAO_DOS_REQUISITOS, type ObjetoJson, type ValorJson } from '../../../../lib/batalha/requisitos/modelo'
import type { RequisitosGuardados } from '../../../../lib/personagem'
import { blocoComLigacoes, ehObjetoJson, idNovo, ligacoesDoBloco } from '../../blocos/requisitosNaTela'
import { todosCru } from '../requisitosDoCartao'

/**
 * Transformações, M3b (docs/design/transformacoes/PLANO.md, pendência 8): a linha "Para ligar, precisa" do editor da forma.
 * Uma coisa, um lugar: ela grava o MESMO campo `requisitos` da linha Requisitos (o "Para ligar" que o portão da forma já lê
 * em `portaoDoPedido`). Conhece 4 jeitos; com qualquer outra coisa na raiz de `usar`, a linha só avisa (`outros`) e quem
 * edita é a linha Requisitos. O que a linha não conhece (o `evoluir`, o `aoUsar`, o "só liga por") fica como veio.
 */
export type ParaLigar = { tipo: 'nada' } | { tipo: 'nivelAnterior' } | { tipo: 'concentracao'; n: number } | { tipo: 'vidaAbaixo'; porcento: number } | { tipo: 'outros' }
export type EscolhaDoParaLigar = Exclude<ParaLigar, { tipo: 'outros' }>

/** A5: de 1 a 3 cargas (o teto da Concentração); a Carregada do protótipo pede 2. */
export const CARGAS_DA_CARREGADA = 2
export const CARGAS_MAX = 3
/** A2: a vida abaixo de N% (o Despertar da mesa: 30). */
export const VIDA_DE_PARTIDA = 30

function blocoDe(requisitos: RequisitosGuardados | undefined): ObjetoJson | null {
  const json = comoJson(requisitos)
  return ehObjetoJson(json) ? json : null
}

/** O jeito de ligar que os requisitos da forma formam (o A5 só conta quando gasta: é o que a Carregada promete). */
export function paraLigarDe(requisitos: RequisitosGuardados | undefined): ParaLigar {
  const bloco = blocoDe(requisitos)
  const todos = todosCru(bloco, 'usar')
  const emOrdem = ligacoesDoBloco(bloco).partesEmOrdem
  if (todos.length === 0) return emOrdem ? { tipo: 'nivelAnterior' } : { tipo: 'nada' }
  const [unico] = todos
  if (todos.length > 1 || emOrdem || !ehObjetoJson(unico) || unico.nao === true) return { tipo: 'outros' }
  if (unico.tipo === 'concentracao' && unico.gasta === true && typeof unico.n === 'number') return { tipo: 'concentracao', n: unico.n }
  if (unico.tipo === 'vida' && unico.lado === 'abaixo' && typeof unico.porcento === 'number') return { tipo: 'vidaAbaixo', porcento: unico.porcento }
  return { tipo: 'outros' }
}

/** O requisito da escolha; o id do de antes fica quando o tipo é o mesmo (trocar o N não cria outro requisito). */
function requisitoDa(escolha: EscolhaDoParaLigar, antes: ValorJson | undefined): ObjetoJson | null {
  const id = ehObjetoJson(antes) && typeof antes.id === 'string' && antes.tipo === (escolha.tipo === 'vidaAbaixo' ? 'vida' : escolha.tipo) ? antes.id : idNovo()
  if (escolha.tipo === 'concentracao') return { id, tipo: 'concentracao', n: escolha.n, gasta: true }
  if (escolha.tipo === 'vidaAbaixo') return { id, tipo: 'vida', porcento: escolha.porcento, lado: 'abaixo' }
  return null
}

/** Os requisitos com a escolha da linha no lugar da raiz de `usar` e da ordem das Partes; sem nada = `undefined` (a chave sai). */
export function requisitosComParaLigar(requisitos: RequisitosGuardados | undefined, escolha: EscolhaDoParaLigar): RequisitosGuardados | undefined {
  const bloco = blocoDe(requisitos) ?? { v: VERSAO_DOS_REQUISITOS }
  const { usar: _antes, ...semUsar } = bloco
  const novo = requisitoDa(escolha, todosCru(bloco, 'usar')[0])
  const comUsar: ObjetoJson = novo === null ? semUsar : { ...semUsar, usar: { todos: [novo] } }
  const final = blocoComLigacoes(comUsar, { ...ligacoesDoBloco(comUsar), partesEmOrdem: escolha.tipo === 'nivelAnterior' })
  return final ?? undefined
}

/**
 * As perguntas na hora das mecânicas à mão e o que as respostas mudam (o padrão, o golpe, os rótulos,
 * o selo que some). Saiu de `mecanicasAMao.ts` no corte da Fase 3; a fachada reexporta tudo, então
 * importe de lá, como sempre.
 */

import { type PerguntaNaHora, type RespostasDoPedido, motivoDasRespostas } from '../perguntaNaHora'
import type { ChaveDaMecanica, MudancaNoGolpe } from './tipos'
import { mecanicaDoCartao } from './consulta'

/**
 * As perguntas na hora da técnica (vazio = nenhuma). Rework das habilidades (PLANO.md D10): a Marca
 * "perguntando" entra no fim ("Marcar?"), como as outras da técnica (a resposta viaja no `respostas`).
 */
export function perguntasDoCartao(cartao: ChaveDaMecanica): readonly PerguntaNaHora[] {
  const mecanica = mecanicaDoCartao(cartao)
  const daMarca = mecanica?.marca?.pergunta
  const perguntas = mecanica?.perguntas ?? []
  return daMarca === undefined ? perguntas : [...perguntas, daMarca]
}

/** Por que as respostas do pedido não valem para a técnica, ou `null`. Técnica sem pergunta não aceita resposta. */
export function motivoDasRespostasDoCartao(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): string | null {
  return motivoDasRespostas(perguntasDoCartao(cartao), respostas)
}

/**
 * F2 (fatia B): as respostas que a mira manda sem a pessoa tocar: a 1ª opção
 * de cada pergunta e o mínimo de cada número. Sem pergunta: `undefined`.
 */
export function respostasPadrao(cartao: ChaveDaMecanica): RespostasDoPedido | undefined {
  const perguntas = perguntasDoCartao(cartao)
  if (perguntas.length === 0) return undefined
  const respostas: Record<string, string | number> = {}
  for (const pergunta of perguntas) {
    const padrao = pergunta.tipo === 'opcoes' ? pergunta.opcoes[0]?.valor : pergunta.minimo
    if (padrao !== undefined) respostas[pergunta.chave] = padrao
  }
  return respostas
}

/** F2 (fatia B): o que as respostas mudam (a última mudança que casa vence). Sem resposta: nada muda. */
export function mudancaDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): MudancaNoGolpe {
  const mudanca: MudancaNoGolpe = { dano: null, selo: null }
  if (respostas === undefined) return mudanca
  for (const regra of mecanicaDoCartao(cartao)?.respostasMudam ?? []) {
    if (respostas[regra.chave] !== regra.valor) continue
    if (regra.dano !== undefined) mudanca.dano = regra.dano
    if (regra.selo !== undefined) mudanca.selo = regra.selo
  }
  return mudanca
}

/** F2 (fatia B): a técnica pede selo pela resposta e a resposta não pediu (Grande Chifre sem parede): o golpe sai sem selo. */
export function semSeloPelaResposta(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): boolean {
  const mecanica = mecanicaDoCartao(cartao)
  if (mecanica === null || mecanica.selo !== undefined || mecanica.disputa !== undefined) return false
  return (mecanica.respostasMudam ?? []).some((regra) => regra.selo !== undefined) && mudancaDasRespostas(cartao, respostas).selo === null
}

/** F2 (fatia B): os rótulos das respostas de opção, para o registro ("Grande Chifre (3 quadrados, parede: Sim)"). */
export function rotulosDasRespostas(cartao: ChaveDaMecanica, respostas: RespostasDoPedido | undefined): string[] {
  if (respostas === undefined) return []
  return perguntasDoCartao(cartao).flatMap((pergunta): string[] => {
    const resposta = respostas[pergunta.chave]
    if (resposta === undefined) return []
    if (pergunta.tipo === 'numero') return [`${pergunta.chave}: ${resposta}`]
    const opcao = pergunta.opcoes.find((candidata) => candidata.valor === resposta)
    if (opcao === undefined) return []
    // "Sim"/"Não" sozinho não diz nada: leva a pergunta junto ("Bateu na parede?: Sim").
    return [opcao.rotulo.length <= 3 ? `${pergunta.texto} ${opcao.rotulo}` : opcao.rotulo]
  })
}

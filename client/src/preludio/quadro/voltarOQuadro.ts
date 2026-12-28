import { contarFormas, lerQuadro, type ContagemDoQuadro } from '../../lib/preparo/quadros'
import type { Quadro } from '../../lib/preparo/tipos'
import { guardarVersao, lerVersao, listarVersoes, type VersaoGuardada } from '../../lib/preparo/versoesDoQuadro'
import { gravacaoPendente, usePreludio } from '../estado/preludio'
import { umaPorVezNoApp } from '../estado/umaPorVezNoApp'
import { chaveDaGravacaoDoQuadro, gravarQuadroAtual, marcarQuadroDeFora, motivo, tirarMarcaDeFora, TRAVADO, useQuadros } from './estadoDosQuadros'

/**
 * VOLTAR UM QUADRO PARA COMO ESTAVA, sem perder o de agora nem o da outra
 * janela. As versões moram em `lib/preparo/versoesDoQuadro.ts`.
 *
 * - O quadro aberto nas duas janelas grava por cima do da outra. Antes disso, o
 *   que a outra deixou no disco vira versão: a marca de "mudou lá fora" vem do
 *   aviso entre as janelas (`janela/relerOQueMudou.ts`).
 * - Voltar troca só o desenho, e grava antes o de agora na lista. Se não der para
 *   guardá-lo, nada muda.
 * - Uma gravação por vez de cada quadro, entre as janelas (`umaPorVezNoApp`). A
 *   trava não aceita ser pedida de novo de dentro dela.
 */

/**
 * O quadro vai ser lido do disco agora: o que a outra janela gravou até aqui já
 * vem junto. Se esta ainda tem gravação dele a caminho, a marca fica para ela.
 */
export function esquecerODeFora(id: string): void {
  if (!gravacaoPendente(chaveDaGravacaoDoQuadro(id))) tirarMarcaDeFora(id)
}

/** O que a outra janela deixou no disco vira versão. Lança se não der: quem chama não grava por cima. */
async function guardarODeFora(id: string): Promise<void> {
  if (!tirarMarcaDeFora(id)) return
  try {
    const lido = await lerQuadro(id)
    if (lido.estado === 'falhou') throw new Error(lido.aviso)
    if (lido.estado !== 'novo') await guardarVersao(id, lido.valor?.tldraw)
  } catch (erro) {
    marcarQuadroDeFora(id)
    throw new Error(`O que a outra janela gravou neste quadro ainda não foi guardado, e nada foi gravado por cima dele. ${motivo(erro)}`)
  }
}

/** A gravação do quadro que está na tela. */
export function gravarOQuadroAberto(id: string, quadro: Quadro): Promise<void> {
  return umaPorVezNoApp(chaveDaGravacaoDoQuadro(id), () => gravarQuadroAtual(id, quadro, () => guardarODeFora(id)))
}

export interface VersaoParaEscolher extends VersaoGuardada {
  /** O que há nela; `null` = não abre. */
  readonly contagem: ContagemDoQuadro | null
}

/** As versões deste quadro, da mais nova. A mudança que ainda espera o relógio vai ao disco antes: é ela que guarda o quadro como abriu. */
export async function versoesParaEscolher(id: string): Promise<VersaoParaEscolher[]> {
  if (gravacaoPendente(chaveDaGravacaoDoQuadro(id))) await usePreludio.getState().salvarPendentes()
  const guardadas = await listarVersoes(id)
  return Promise.all(
    guardadas.map(async (guardada) => {
      const versao = await lerVersao(id, guardada.arquivo)
      return { ...guardada, contagem: versao === null ? null : contarFormas(versao.tldraw) }
    }),
  )
}

/** Troca o desenho do quadro pelo da versão; o de agora entra na lista antes. Devolve o motivo quando nada mudou. */
export async function voltarOQuadro(id: string, arquivo: string): Promise<string | null> {
  const chave = chaveDaGravacaoDoQuadro(id)
  try {
    // A escolhida é lida primeiro: guardar o de agora tira da lista a mais velha, que pode ser ela.
    const escolhida = await lerVersao(id, arquivo)
    if (escolhida === null) return 'Esta versão não abre mais. O quadro continua como está.'
    // Fora da trava: a gravação que falta passa por ela também.
    if (gravacaoPendente(chave)) await usePreludio.getState().salvarPendentes()
    if (gravacaoPendente(chave)) return 'O quadro de agora ainda não foi gravado neste PC. Espere o "Tudo salvo" e tente de novo.'
    return await umaPorVezNoApp(chave, async () => {
      if (usePreludio.getState().travado) return TRAVADO
      const lido = await lerQuadro(id)
      if (lido.estado === 'novo') return 'Este quadro não existe mais.'
      if (lido.estado !== 'ok') return lido.aviso
      await guardarVersao(id, lido.valor.tldraw)
      const novo: Quadro = { ...lido.valor, tldraw: escolhida.tldraw }
      await gravarQuadroAtual(id, novo)
      useQuadros.getState().gravado(id, novo)
      return null
    })
  } catch (erro) {
    return `${motivo(erro)} O quadro continua como está.`
  }
}

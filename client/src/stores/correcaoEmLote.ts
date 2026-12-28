import { aplicarResposta, desfazerResposta, type AlvoDoLote, type AntesDaCarta, type RespostaDoLote } from '../lib/livros/respostasDaSaude'
import { guardarRpgAntesDaCorrecao } from '../lib/pastasDeMapas'
import type { Personagem } from '../lib/personagem'
import type { SistemaDeRpg } from '../lib/sistemaDeRpg'
import { useMundoDoLivroStore } from './mundoDoLivroStore'

/**
 * "CORRIGIR EM LOTE" (Saúde da ficha) no disco: as fichas da pasta aberta. A
 * lógica é pura (`lib/livros/respostasDaSaude.ts`); aqui só a ordem, a mesma do
 * "Dar alcance" e do "Dar requisitos":
 *
 *   cópia de antes (`rpg.json.antes-da-correcao`, uma vez; sem ela nada se grava)
 *   -> UMA gravação com o grupo inteiro (`mundo.mudar`)
 *
 * A função dada ao `mudar` é pura e roda mais de uma vez (a prévia do Lobby, o
 * disco, a cópia aberta no editor): cada vez confere o texto de cada carta.
 */

/**
 * Grava a resposta nas cartas marcadas. `personagens` são as fichas que a tela
 * mostra; devolve o que cada carta tinha, para o Desfazer (vazio = nada
 * gravado). Lança com a razão.
 */
export async function confirmarCorrecao(pastaId: string, personagens: readonly Personagem[], sistema: SistemaDeRpg, cartas: readonly AlvoDoLote[], resposta: RespostaDoLote): Promise<AntesDaCarta[]> {
  const { antes } = aplicarResposta(personagens, sistema, cartas, resposta)
  if (antes.length === 0) return []
  await guardarRpgAntesDaCorrecao(pastaId)
  await useMundoDoLivroStore.getState().mudar((lista) => aplicarResposta(lista, sistema, cartas, resposta).personagens, pastaId)
  return antes
}

/** O Desfazer do último grupo, numa gravação só. Devolve quantas cartas voltaram (a que o mestre mudou depois fica). Lança com a razão. */
export async function desfazerCorrecao(pastaId: string, antes: readonly AntesDaCarta[]): Promise<number> {
  let voltaram = 0
  await useMundoDoLivroStore.getState().mudar((lista) => {
    const desfeito = desfazerResposta(lista, antes)
    voltaram = desfeito.voltaram
    return desfeito.personagens
  }, pastaId)
  return voltaram
}

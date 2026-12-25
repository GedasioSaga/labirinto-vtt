/**
 * O que a mochila ao lado do quadro diz em cada puzzle, e se ele usa mesmo alguma coisa dela. Nos que não usam, ela
 * não pede que se escolha uma peça. Puro.
 */
import { COMO_ACIONAR } from '../../puzzles/interruptores/interruptores'
import type { VistaDoPuzzle } from '../../puzzles/tipos'
import { NOTA_DA_MOCHILA, NOTA_DAS_PECAS_DO_TESTE } from './textos'

export interface NotaDaMochila {
  texto: string
  usaMochila: boolean
  /** Com a peça na mão: onde ela vai. Ausente = num encaixe. */
  comoPor?: string
}

type VistaDaNota = Pick<
  VistaDoPuzzle,
  'troca' | 'combinacao' | 'giratorias' | 'interruptores' | 'cooperacao' | 'mistura' | 'camadas' | 'deslizantes' | 'sombra' | 'bolinha' | 'espelhos' | 'fios' | 'caixaDeMusica' | 'estatuas' | 'xadrez' | 'olhares' | 'balanca' | 'barco'
>

const semMochila = (texto: string): NotaDaMochila => ({ texto, usaMochila: false })
const comMochila = (texto: string): NotaDaMochila => ({ texto, usaMochila: true })

/** Com a lista escondida, tocar na parte não leva nada: é preciso escolher o material e arriscar. */
function comoLevarAoBarco({ obras }: NonNullable<VistaDoPuzzle['barco']>): string {
  const escondida = obras.some(({ materiais }) => materiais.some(({ nome }) => nome === null))
  return escondida
    ? 'Toque num material e depois na parte do barco onde ele deve ir, ou arraste-o até lá. Vai a quantidade que falta.'
    : 'Toque numa parte do barco: vai tudo o que ela pede e você tem. Para levar um material só, toque nele antes, ou arraste-o até lá.'
}

export function notaDaMochila(vista: VistaDaNota, teste: boolean): NotaDaMochila {
  const { interruptores } = vista
  if (vista.barco !== undefined) return { ...comMochila(comoLevarAoBarco(vista.barco)), comoPor: 'Toque na parte do barco ou arraste até ela.' }
  if (vista.balanca !== undefined) return semMochila('Este puzzle não usa a mochila: arraste ou toque nas peças para pôr nos pratos, e solte a alavanca para pesar.')
  if (vista.olhares !== undefined) return semMochila('Este puzzle não usa a mochila: cada pessoa vê uma parte da pista, e o grupo acha a tecla conversando.')
  if (vista.xadrez !== undefined) return semMochila('Este puzzle não usa a mochila: jogue com as peças brancas no tabuleiro.')
  if (vista.estatuas !== undefined) return semMochila('Este puzzle não usa a mochila: empurre as estátuas até as marcas do chão.')
  if (vista.caixaDeMusica !== undefined) return semMochila('Este puzzle não usa a mochila: ponha e tire os pinos do tambor.')
  if (vista.fios !== undefined) {
    // Com o fusível fora (29/11), ele vai da mochila para o soquete vazio.
    return vista.fios.pecaQueFalta !== undefined ? comMochila('Achou o fusível que falta? Toque nele e depois no soquete tracejado do painel, ou arraste-o até lá.') : semMochila('Este puzzle não usa a mochila: ligue os fios do painel.')
  }
  if (vista.espelhos !== undefined) {
    return vista.espelhos.pecaQueFalta !== undefined ? comMochila('Achou o espelho que falta? Toque nele e depois na casa tracejada da grade, ou arraste-o até lá.') : semMochila('Este puzzle não usa a mochila: gire os espelhos até a luz chegar aos olhos.')
  }
  if (vista.bolinha !== undefined) return semMochila('Este puzzle não usa a mochila: incline a caixa para a bolinha rolar.')
  if (vista.sombra !== undefined) return semMochila('Este puzzle não usa a mochila: gire e corra os recortes da bancada.')
  if (vista.deslizantes !== undefined) {
    return vista.deslizantes.pecaFora === true ? comMochila('Achou a peça que falta? Toque nela e depois na casa vazia do tabuleiro, ou arraste-a até lá.') : semMochila('Este puzzle não usa a mochila: deslize as peças do tabuleiro.')
  }
  if (vista.camadas !== undefined) return comMochila('Arraste a lâmina até a mesa de luz, ou toque nela e depois na mesa. Na mesa, tocar num pedaço da figura escolhe a lâmina dele.')
  if (vista.mistura !== undefined) {
    // Na receita, os itens vão aos frascos; nos outros modos, a bancada não leva nada.
    return vista.mistura.modo === 'receita' ? comMochila('Toque num item e depois no frasco onde ele vai. A pia devolve o que estiver dentro.') : semMochila('Este puzzle não usa peças: despeje de um recipiente no outro.')
  }
  if (vista.giratorias !== undefined) return semMochila('Este puzzle não usa peças: gire os anéis do medalhão.')
  if (interruptores !== undefined) {
    return interruptores.pecaQueFalta !== undefined && !interruptores.pecaQueFalta.posta
      ? comMochila('Achou o fusível de rosca? Toque nele e depois na caixa tracejada ao lado do painel, ou arraste-o até lá.')
      : semMochila(`Este puzzle não usa peças: ${COMO_ACIONAR[interruptores.controle]} do painel.`)
  }
  if (vista.cooperacao !== undefined) return semMochila('Este puzzle não usa peças: acione o seu ponto junto com quem está nos outros.')
  // Com a troca de peso, a combinação leva a pedra da mochila à bandeja.
  if (vista.combinacao !== undefined && vista.troca === null) return semMochila('Este puzzle não usa peças: é uma combinação.')
  return comMochila(teste ? NOTA_DAS_PECAS_DO_TESTE : NOTA_DA_MOCHILA)
}

import { balancaDoPuzzle } from '../../puzzles/balanca/balanca'
import { barcoDoPuzzle } from '../../puzzles/barco/barco'
import type { Puzzle } from '../../puzzles/tipos'
import { mecanicaDoEditor } from './edicao'

const PESO_ERRADO = 'quando o peso da bandeja erra'

/** A nota de "Se errar": o que castiga NESTE puzzle, pelas mesmas regras do motor (`puzzles/motor.ts`, quem chama `errar`). */
export function quandoCastiga(puzzle: Puzzle): string {
  const mecanica = mecanicaDoEditor(puzzle)
  const comTroca = puzzle.troca === null ? '' : `, e também ${PESO_ERRADO}`
  switch (mecanica) {
    case 'encaixe':
      return puzzle.troca === null ? 'Este puzzle não castiga: no Encaixe a peça errada nem entra. Com a Ordem certa ou a troca de peso, errar castiga.' : `No Encaixe a peça errada nem entra: o castigo vale ${PESO_ERRADO}.`
    case 'ordem':
    case 'numeros':
    case 'simbolos':
    case 'relogio':
    case 'botoes':
      return `Vale a cada tentativa errada${comTroca}.`
    case 'mistura':
      return 'Vale a cada mistura errada levada ao receptáculo.'
    case 'olhares':
      return 'Vale a cada tecla errada.'
    case 'balanca': {
      const balanca = balancaDoPuzzle(puzzle)
      if (balanca?.modo === 'falsa') return 'Vale a cada peça errada apontada como a falsa.'
      return balanca?.limite === 0 ? 'Sem limite de pesagens, este puzzle não castiga: ponha um limite para o castigo valer.' : 'Vale quando as pesagens acabam sem os pratos igualarem.'
    }
    case 'barco':
      return barcoDoPuzzle(puzzle)?.mostraMateriais === true ? 'Com a lista à vista, este puzzle não castiga: o material errado só volta para a mão. Desligue "Dizer o que cada parte pede" para o castigo valer.' : 'Vale a cada material errado levado a uma parte do barco.'
    case 'bolinha':
      return 'Vale a cada queda da bolinha num buraco.'
    case 'giratorias':
    case 'interruptores':
    case 'estatuas':
    case 'xadrez':
      return 'Vale a cada tantos movimentos, no número escolhido em "Castigo a cada", acima.'
    case 'piano':
    case 'cooperacao':
    case 'camadas':
    case 'deslizantes':
    case 'sombra':
    case 'espelhos':
    case 'fios':
    case 'caixaDeMusica':
      return 'Este puzzle não castiga.'
  }
}

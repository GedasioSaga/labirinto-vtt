/** O QUE A TELA CONTA depois de refazer guardando: quantas coisas dele ficaram, quantas mudaram de canto e quantas não couberam. Puro. */
import type { ContaDoQueFica } from './guardar'

const se = (n: number, uma: string, varias: string): string[] => (n === 0 ? [] : [n === 1 ? uma : varias.replace('#', String(n))])

export const recadoDoQueFicou = ({ ficaram, andaram, naoCouberam, sairam, novasDeFora }: ContaDoQueFica): string[] => [
  ...se(ficaram, '1 coisa ficou como você deixou.', '# coisas ficaram como você deixou.'),
  ...se(andaram, '1 foi para o canto livre mais perto.', '# foram para o canto livre mais perto.'),
  ...se(naoCouberam, '1 não coube no arranjo novo e ficou por cima dele: confira.', '# não couberam no arranjo novo e ficaram por cima dele: confira.'),
  ...se(sairam, '1 saiu, porque a sala dela não existe mais neste arranjo.', '# saíram, porque a sala delas não existe mais neste arranjo.'),
  ...se(novasDeFora, '1 peça nova não entrou: cairia dentro da sala que você levou.', '# peças novas não entraram: cairiam dentro da sala que você levou.'),
]

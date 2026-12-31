/**
 * A PAREDE COMO ELA SAI PARA O JOGADOR, sem o que é só do editor. Módulo sem import de valor (saiu de `pecasParaJogador.ts` em
 * 27/12/2026): o juiz do passo compara paredes por ela, e a lista de peças inteira o arrastaria para um ciclo de import.
 */
import type { Wall } from '../../types/map'

/**
 * GRADE DE PRISÃO (`Wall.grade`, Meio-Termo): é desenho da JANELA (vê e não
 * passa) numa parede sem porta. Fora disso a grade não tem o que desenhar e
 * não sai — inclusive no pedaço de porta secreta, que já chega sem `janela`
 * (`secretDoorAsWall`). Só `true` atravessa. Mesma referência quando não há o que tirar.
 */
export function gradeSoNaJanela(wall: Wall): Wall {
  if (!('grade' in wall) || (wall.grade === true && wall.janela === true && wall.door === null)) return wall
  const { grade: _grade, ...semGrade } = wall
  return semGrade
}

const paredesSemEdicao = new WeakMap<Wall, Wall>()

/**
 * A parede sem o que é do editor: de que desenho nasceu (`desenhoId`, que ligaria
 * a parede ao contorno que o jogador vê), o cadeado, o "escondida" e a marca da
 * planta da casa (`planta`: o id da sala e a assinatura; a parede chega como
 * qualquer parede), e o lugar do pedaço na parede curva (`curva`: contaria que há
 * mais parede do que a vista, e a jogadora recebe só pedaços retos). Mesma referência enquanto a parede não muda, e quando não há
 * o que tirar.
 *
 * A parede que "Deixa passar" sai como a que barra: o campo contaria que ela é
 * falsa, e o clique para andar faria o caminho por dentro dela. Quem decide o
 * passo é o mestre, com a parede de verdade: arrastar a ficha por ela continua
 * passando, e é assim que se descobre.
 */
export function wallForPlayer(wall: Wall): Wall {
  const falsa = wall.door === null && !wall.blocksMove
  if (!falsa && wall.desenhoId === undefined && wall.locked === undefined && wall.hidden === undefined && wall.planta === undefined && wall.curva === undefined) return wall
  const pronta = paredesSemEdicao.get(wall)
  if (pronta !== undefined) return pronta
  const { desenhoId: _desenho, locked: _cadeado, hidden: _escondida, planta: _planta, curva: _curva, ...resto } = wall
  const nova: Wall = falsa ? { ...resto, blocksMove: true } : resto
  paredesSemEdicao.set(wall, nova)
  return nova
}

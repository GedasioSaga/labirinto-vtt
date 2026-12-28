/**
 * As duas cartas da mão, antes da mesa: em que fatia do baralho elas ficam (0 = as melhores, 1 = as piores). São duas
 * ordens: a de quem ainda vai apostar em quatro ruas, em que a dupla seguida do mesmo naipe vale mais, e a do tudo ou
 * nada, que é só a chance contra uma mão qualquer (60 mil sorteios por mão, com o avaliador de `maos.ts`).
 */

import { CARTAS_DO_BARALHO, naipeDoNumero, postoDoNumero } from './maos.ts'

const PARA_JOGAR =
  'AA KK QQ AKs JJ AQs KQs AJs KJs TT AKo ATs QJs KTs QTs JTs 99 AQo A9s KQo 88 K9s T9s A8s Q9s J9s AJo A5s 77 A7s KJo A4s A3s A6s QJo 66 K8s T8s A2s 98s J8s ATo Q8s K7s KTo 55 JTo 87s QTo 44 33 22 K6s 97s K5s 76s T7s K4s K2s K3s Q7s 86s 65s J7s 54s Q6s 75s 96s Q5s 64s Q4s Q3s T9o T6s Q2s A9o 53s 85s J6s J9o K9o J5s Q9o 43s 74s J4s J3s 95s J2s 63s A8o 52s T5s 84s T4s T3s 42s T2s 98o T8o A5o A7o 73s A4o 32s 94s 93s J8o A3o 62s 92s K8o A6o 87o Q8o 83s A2o 82s 97o 72s 76o K7o 65o T7o K6o 86o 54o K5o J7o 75o Q7o K4o K3o 96o K2o 64o Q6o 53o 85o T6o Q5o 43o Q4o Q3o 74o Q2o J6o 63o J5o 95o 52o J4o J3o 42o J2o 84o T5o T4o 32o T3o 73o T2o 62o 94o 93o 92o 83o 82o 72o'
const TUDO_OU_NADA =
  'AA KK QQ JJ TT 99 88 AKs AQs 77 AJs AKo ATs AQo AJo KQs A9s KJs 66 ATo A8s KTs KQo A7s A9o 55 KJo K9s A8o QJs A5s KTo QTs A6s A4s K8s A7o A3s A6o QJo A5o K9o K7s JTs Q9s 44 A2s K6s QTo A4o K8o A3o Q8s K5s Q9o J9s JTo K7o K4s A2o Q7s K6o T9s J8s K3s 33 Q6s Q8o K2s K5o J9o Q5s T8s K4o J7s Q4s Q7o K3o J8o T9o Q6o 98s Q3s K2o J6s T7s Q5o 22 J5s Q2s J7o T8o Q4o 97s T6s J4s J3s 98o Q3o 87s T7o J6o Q2o J5o J2s T5s 96s T4s 97o J4o 86s T6o T3s 95s T2s J3o 76s 87o 96o 85s J2o T5o 94s T4o 75s 93s 86o 65s 95o 92s T3o 84s 76o 74s T2o 54s 85o 64s 94o 75o 83s 82s 65o 93o 73s 53s 63s 92o 84o 43s 74o 54o 52s 72s 64o 62s 83o 82o 73o 42s 63o 53o 32s 43o 72o 52o 62o 42o 32o'

const LETRAS = '23456789TJQKA'

/** Por par de cartas: a fração do baralho com mão tão boa ou melhor. */
function fatias(ordem: string): Float32Array {
  const daMao = new Map<string, number>()
  let antes = 0
  for (const nome of ordem.split(' ')) {
    // Um par sai de 6 jeitos; duas do mesmo naipe, de 4; de naipes diferentes, de 12.
    antes += nome.length === 2 ? 6 : nome.endsWith('s') ? 4 : 12
    daMao.set(nome, antes / 1326)
  }
  const tabela = new Float32Array(CARTAS_DO_BARALHO * CARTAS_DO_BARALHO)
  for (let a = 0; a < CARTAS_DO_BARALHO; a += 1) {
    for (let b = 0; b < CARTAS_DO_BARALHO; b += 1) {
      const maior = Math.max(postoDoNumero(a), postoDoNumero(b))
      const menor = Math.min(postoDoNumero(a), postoDoNumero(b))
      const nome = LETRAS[maior] + LETRAS[menor] + (maior === menor ? '' : naipeDoNumero(a) === naipeDoNumero(b) ? 's' : 'o')
      tabela[a * CARTAS_DO_BARALHO + b] = daMao.get(nome) ?? 1
    }
  }
  return tabela
}

const DE_JOGAR = fatias(PARA_JOGAR)
const DE_EMPURRAR = fatias(TUDO_OU_NADA)

export const fatiaParaJogar = (a: number, b: number): number => DE_JOGAR[a * CARTAS_DO_BARALHO + b]
export const fatiaDoTudoOuNada = (a: number, b: number): number => DE_EMPURRAR[a * CARTAS_DO_BARALHO + b]

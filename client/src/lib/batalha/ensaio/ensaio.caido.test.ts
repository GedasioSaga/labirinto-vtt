/** O TESTAR COM QUEM USA A 0 DE VIDA (30/12/2026): o teste diz o motivo e oferece os recursos cheios, que o consertam. */
import { expect, it } from 'vitest'
import { cartaoComAMecanica } from '../../../components/batalha/editor/gravarNoCartao'
import { novoCartao } from '../../personagem'
import { SISTEMA_DO_TESTE } from '../../treino/fichasDeTreino.testkit'
import { mecanicaDoModelo } from '../mecanica/modelos'
import { ensaiar } from './ensaio'
import { quemUsaDeTreino } from './ensaioDoItem'

it('com quem usa a 0 de vida, o teste diz o nome e o motivo e oferece os recursos cheios; com eles, sai', () => {
  const inteira = quemUsaDeTreino(SISTEMA_DO_TESTE)
  const caida = { ...inteira, nome: 'Aira', recursos: { ...inteira.recursos, hp: 0 } }
  const cartao = cartaoComAMecanica(novoCartao('Corte'), { ...mecanicaDoModelo('golpe', SISTEMA_DO_TESTE), custos: [] }, 'mestre', { personagem: caida, sistema: SISTEMA_DO_TESTE })
  if (cartao === null) throw new Error('o editor recusou o golpe')
  const testar = (recursosCheios: boolean) => ensaiar({ cartao, quemUsa: caida, sistema: SISTEMA_DO_TESTE, semente: 1, recursosCheios }).passos.filter((passo) => passo.tipo === 'recusa')
  expect(testar(false)).toEqual([{ tipo: 'recusa', titulo: 'Não saiu', texto: 'Aira está com 0 de vida, e quem caiu não age.', conserto: 'encherRecursos' }])
  expect(testar(true)).toEqual([])
})

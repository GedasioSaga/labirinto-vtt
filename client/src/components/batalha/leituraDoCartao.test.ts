import { expect, it } from 'vitest'
import { novoCartao } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { leituraDoCartao } from './dadosDoMenu'

const SEM_DANO = { valor: null, conta: '', semDano: true }

it('a carta da arma diz o nome do atributo que soma no ataque, venha ele como a mochila o guarda ou digitado', () => {
  const soma = (atributoDoAtaque: string) =>
    leituraDoCartao({ ...novoCartao('Rifle'), campos: { atributoDoAtaque } }, SISTEMA_ONE_PIECE, 'armas', SEM_DANO).find((linha) => linha.campo === 'atributoDoAtaque')
  expect(['percepcao', 'PER', 'Percepção', 'Nada', 'Sorte do dia'].map((guardado) => soma(guardado)?.texto)).toEqual(['Percepção', 'Percepção', 'Percepção', 'Nada', 'Sorte do dia'])
  expect(soma('')).toBeUndefined()
})

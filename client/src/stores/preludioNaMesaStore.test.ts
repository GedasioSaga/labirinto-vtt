import { expect, it } from 'vitest'
import type { PreludioDaMesa } from '../regras/reveladoNoPino'
import { perguntarSeRevela, usePreludioNaMesa } from './preludioNaMesaStore'
import { useToastStore } from './toastStore'

/** U1 (24/12/2026): a pergunta "ainda não veem o texto. Revelar?" sai quando deixa de ser verdade, também revelando só à Ana pelo Prelúdio. */
it('a pergunta do texto oculto fica enquanto ninguém o vê, e sai ao revelar só a uma jogadora', () => {
  const fonte = { verbeteId: 'v', formaId: 'f', secaoId: 's' }
  const publicar = (quem: ReturnType<PreludioDaMesa['quemLe']>) =>
    usePreludioNaMesa.setState({ mesa: { campanhaId: 'c', leitorDe: () => () => ({ nome: false, texto: false, imagem: false }), quemLe: () => quem, reveladosPara: () => [] } })
  const avisos = () => useToastStore.getState().toasts.map((um) => um.text)
  publicar('ninguem')
  const frase = perguntarSeRevela([fonte])
  publicar('ninguem')
  expect(avisos()).toEqual([frase])
  publicar('alguns')
  expect(avisos()).toEqual([])
})

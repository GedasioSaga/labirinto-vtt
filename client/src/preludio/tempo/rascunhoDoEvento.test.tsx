/**
 * O EVENTO AINDA NÃO SALVO é um rascunho (`estado/rascunhos.ts`): só depois de o mestre mexer, e só enquanto o formulário
 * está na tela. Dados inventados (repositório público).
 *
 * @vitest-environment jsdom
 */
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { rascunhoAberto } from '../estado/rascunhos'
import { FormularioDoEvento } from './FormularioDoEvento'

vi.setConfig({ testTimeout: 60_000 })
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

/** Escreve no campo como o teclado: sem o `value` do próprio navegador, o React não vê a mudança. */
function escrever(campo: HTMLTextAreaElement, texto: string): void {
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(campo, texto)
  campo.dispatchEvent(new Event('input', { bubbles: true }))
}

it('aberto sem mexer não segura nada; escrito, segura com o aviso; fora da tela, solta', async () => {
  const casa = document.body.appendChild(document.createElement('div'))
  const raiz = createRoot(casa)
  await act(async () =>
    raiz.render(
      createElement(FormularioDoEvento, {
        novo: false,
        inicial: { titulo: 'Naufrágio inventado', era: 'era-1', ano: '12', mes: '', dia: '', resumo: '', sessaoId: '', segredo: false, verbetes: [] },
        eras: [{ id: 'era-1', nome: 'Era inventada' }],
        sessoes: [],
        tituloDaSessao: () => undefined,
        focarNoAno: false,
        aoSalvar: async () => true,
        aoCancelar: () => undefined,
      }),
    ),
  )
  const resumo = casa.querySelector('textarea')
  if (resumo === null) throw new Error('sem o campo Resumo')
  expect(rascunhoAberto()).toBeNull()

  await act(async () => escrever(resumo, 'O barqueiro mente.'))
  expect(resumo.value).toBe('O barqueiro mente.')
  expect(rascunhoAberto()).toBe('Na Linha do tempo há um evento que ainda não foi salvo: salve ou cancele antes.')
  // Desfeito à mão, volta a ser o que está no disco.
  await act(async () => escrever(resumo, ''))
  expect(rascunhoAberto()).toBeNull()

  await act(async () => escrever(resumo, 'O barqueiro foge.'))
  expect(rascunhoAberto()).not.toBeNull()
  await act(async () => raiz.unmount())
  expect(rascunhoAberto()).toBeNull()
})

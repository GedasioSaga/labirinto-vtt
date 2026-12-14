import { afterEach, beforeEach, expect, it, vi } from 'vitest'

/**
 * A ABERTURA DO APP E O PONTO (0.6.40): o `main.tsx` inteiro, com a árvore de telas
 * vazia. A primeira tela sai antes do pedido, e o aviso chega à pilha do mestre.
 */

const pedidos: string[] = []

vi.mock('./App', () => ({ default: () => 'primeira tela' }))
vi.mock('./components/MidiaDoMestre', () => ({ MidiaDoMestre: ({ children }: { children: unknown }) => children }))
vi.mock('./net/nuvem/nuvemNoApp', () => ({ iniciarNuvem: async () => undefined }))
vi.mock('./lib/pacoteDeAnimacoes', async (importOriginal) => ({ ...(await importOriginal<typeof import('./lib/pacoteDeAnimacoes')>()), carregarPacoteDaPagina: async () => undefined }))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  isTauri: () => true,
  invoke: async (comando: string, args?: { motivo: string }) => {
    if (comando !== 'pontos_criar') return null
    pedidos.push(`${args?.motivo} com a tela "${document.body.textContent}"`)
    throw { codigo: 'sem_espaco', mensagem: 'Há menos de 1 GB livre no disco.' }
  },
}))

beforeEach(() => {
  Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
  document.body.innerHTML = '<div id="root"></div>'
})

afterEach(() => {
  Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
  document.body.innerHTML = ''
})

it('abrir o app pede um ponto depois da primeira tela, e o disco cheio avisa o mestre até ele dispensar', async () => {
  const { useToastStore } = await import('./stores/toastStore')
  await import('./main')
  expect(pedidos).toEqual([])
  await vi.waitFor(() => expect(pedidos).toEqual(['abrir com a tela "primeira tela"']), { timeout: 5000 })
  await vi.waitFor(() => expect(useToastStore.getState().toasts.map((aviso) => [aviso.kind, aviso.text])).toEqual([['instrucao', 'Há menos de 1 GB livre no disco.']]))
  // O prazo é do import: o `main.tsx` traz o app inteiro.
}, 60_000)

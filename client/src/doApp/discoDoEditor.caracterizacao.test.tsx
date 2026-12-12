import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PendingRecoveryCopy } from '../lib/recoveryCopy'
import type { RecoveryAutosaveOptions } from '../stores/recoveryAutosave'

/**
 * CARACTERIZAÇÃO do que o App liga no disco ao montar, no app instalado
 * (Fase 3 da arrumação, docs/planos/arrumacao-2026-12/PLANO.md): a cópia de
 * recuperação (oferta no menu e o lembrete ao entrar no editor), a batalha
 * guardada, as pastas seguidas e o aviso ao fechar a janela, e o que cada um
 * desliga ao desmontar. As peças do disco são dublês que anotam a ordem.
 */

vi.mock('../pixi/PixiCanvas', () => ({
  PixiCanvas: () => <div className="duble-do-canvas" />,
}))

const registro = vi.hoisted(() => ({
  chamadas: [] as string[],
  copia: null as PendingRecoveryCopy | null,
  opcoesDaCopia: null as RecoveryAutosaveOptions | null,
}))

vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  isTauri: () => true,
}))
vi.mock('@tauri-apps/api/window', async (importOriginal) => {
  const janela: object = new Proxy(
    {},
    {
      get: (_alvo, chave) =>
        chave === 'onCloseRequested'
          ? async () => {
              registro.chamadas.push('janela.onCloseRequested')
              return () => registro.chamadas.push('janela.parouDeOuvir')
            }
          : async () => undefined,
    },
  )
  return { ...(await importOriginal<typeof import('@tauri-apps/api/window')>()), getCurrentWindow: () => janela }
})
vi.mock('../lib/recoveryCopy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/recoveryCopy')>()),
  readPendingRecoveryCopy: async () => {
    registro.chamadas.push('copia.ler')
    return registro.copia
  },
}))
vi.mock('../stores/recoveryAutosave', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../stores/recoveryAutosave')>()),
  startRecoveryAutosave: (opcoes: RecoveryAutosaveOptions) => {
    registro.chamadas.push('copia.comecar')
    registro.opcoesDaCopia = opcoes
    return { adoptExistingCopy: () => undefined, discardPreviousCopy: () => undefined, stop: () => registro.chamadas.push('copia.parar'), idle: async () => undefined }
  },
}))
vi.mock('../stores/batalhaSalvaNaMesa', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../stores/batalhaSalvaNaMesa')>()),
  iniciarBatalhaSalva: () => {
    registro.chamadas.push('batalha.iniciar')
    return {
      definirMapaSolto: (caminho: string | null) => registro.chamadas.push(`batalha.mapaSolto ${String(caminho)}`),
      retomar: () => undefined,
      encerrar: () => [],
      parar: () => registro.chamadas.push('batalha.parar'),
      ocioso: async () => undefined,
    }
  },
}))
vi.mock('../stores/condicoesPropriasStore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../stores/condicoesPropriasStore')>()),
  seguirAPastaDasCondicoes: () => {
    registro.chamadas.push('condicoes.seguir')
    return () => registro.chamadas.push('condicoes.parar')
  },
}))
vi.mock('../stores/etiquetasCriadasStore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../stores/etiquetasCriadasStore')>()),
  seguirAPastaDasEtiquetas: () => {
    registro.chamadas.push('etiquetas.seguir')
    return () => registro.chamadas.push('etiquetas.parar')
  },
}))
vi.mock('../lib/fechaduras/tentativasNoDisco', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/fechaduras/tentativasNoDisco')>()),
  seguirAPastaDasTentativas: () => {
    registro.chamadas.push('tentativas.seguir')
    return () => registro.chamadas.push('tentativas.parar')
  },
}))

const { default: App } = await import('../App')
const { createEmptyMap } = await import('../lib/mapFactory')
const { useSessionStore } = await import('../stores/sessionStore')
const { useToastStore } = await import('../stores/toastStore')

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  window.localStorage.clear()
  registro.chamadas = []
  registro.opcoesDaCopia = null
  registro.copia = { copy: { savedAtMs: 1, mapPath: null, map: createEmptyMap('m-caiu', 'Mapa da queda', 10, 10, 50), scenes: {} }, setAside: false }
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => useSessionStore.getState().markSaved())
  act(() => useToastStore.setState({ toasts: [] }))
  container.remove()
  window.localStorage.clear()
})

function botao(nome: string, exato: boolean): HTMLButtonElement {
  const achado = [...container.querySelectorAll('button')].find((b) => {
    const texto = (b.textContent ?? '').trim()
    return exato ? texto === nome : texto.startsWith(nome)
  })
  if (!achado) throw new Error(`sem o botão "${nome}"`)
  return achado
}

async function esperar() {
  for (let vez = 0; vez < 5; vez++) await act(async () => new Promise((pronto) => setTimeout(pronto, 0)))
}

describe('App no app instalado: o disco ao montar e ao desmontar', () => {
  it('liga a cópia, a batalha guardada, as pastas e o aviso ao fechar; lembra a cópia no editor; desliga tudo ao sair', async () => {
    await act(async () => root.render(<App />))
    await esperar()
    const aoMontar = [...registro.chamadas]
    const caminhoDaCopia = registro.opcoesDaCopia?.getLooseMapPath()
    const ofertaNoMenu = (container.textContent ?? '').includes('Mapa da queda')
    await act(async () => botao('Criar Mapas', false).click())
    await act(async () => botao('Criar mapa', true).click())
    await esperar()
    const lembrete = useToastStore.getState().toasts.map((toast) => toast.text)
    registro.chamadas = []
    act(() => root.unmount())
    expect({ aoMontar, caminhoDaCopia, ofertaNoMenu, lembrete, aoDesmontar: registro.chamadas }).toMatchSnapshot()
  })
})

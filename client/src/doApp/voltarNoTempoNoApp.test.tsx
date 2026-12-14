import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ponto } from '../lib/pontos/ponteDosPontos'
import type { DepsDaMesa } from '../preludio/janela/portaDaJanela'
import type { PonteDaMesa } from '../preludio/mesa/irParaAMesa'
import type { Pin } from '../types/map'

/**
 * VOLTAR NO TEMPO pelo App inteiro, por cliques: a tela, a pergunta de trabalho não
 * salvo e a ordem (`voltarNoTempoDoApp.ts`), com o Rust e o Lobby de mentira. A
 * ordem em si, falha por falha, está em `voltarNoTempoDoApp.test.ts`.
 */

const PONTO: Ponto = { id: 'p1', quando: new Date(2026, 11, 12, 21, 40).getTime(), motivo: 'salvar', arquivos: 9, bytes: 900, mudaram: 3 }

const { diario, sala, aoGuardar, janelaDoPreludio } = vi.hoisted(() => {
  const anotado: string[] = []
  const nada = (): void => undefined
  return { diario: anotado, sala: { aberta: false }, aoGuardar: { fazer: nada }, janelaDoPreludio: { seguirOLink: nada } }
})
const anotar =
  <T,>(passo: string, valor: T) =>
  async (): Promise<T> => {
    diario.push(passo)
    return valor
  }

vi.mock('../pixi/PixiCanvas', () => ({ PixiCanvas: () => <div className="duble-do-canvas" /> }))
vi.mock('../lib/pontos/ponteDosPontos', async (original) => ({
  ...(await original<typeof import('../lib/pontos/ponteDosPontos')>()),
  listarPontos: async () => ({ pontos: [PONTO], bytes: 900, bytesDaLixeira: 0 }),
  criarPonto: async () => {
    diario.push('guardado')
    aoGuardar.fazer()
    return { ponto: { ...PONTO, id: 'g1', motivo: 'antes-de-restaurar' }, criado: true, avisos: [] }
  },
  prepararVolta: anotar('volta marcada', { arquivos: 9 }),
  desistirDaVolta: anotar('volta desmarcada', undefined),
}))
vi.mock('../servicos/nuvem', async (original) => ({
  ...(await original<typeof import('../servicos/nuvem')>()),
  fichasQueOLobbyRecusaria: async () => [],
  pausarLobbyParaVoltar: anotar('lobby parado', { religar: anotar('lobby religado', undefined) }),
  gravarMudadasDaVolta: anotar('mudadas', undefined),
}))
vi.mock('../lib/atualizacao', async (original) => {
  const deVerdade = await original<typeof import('../lib/atualizacao')>()
  return { ...deVerdade, portaDoTauri: { ...deVerdade.portaDoTauri, salaAberta: async () => sala.aberta, reiniciar: async () => Promise.reject(new Error('sem permissão')) } }
})
// O link de cena na janela do Prelúdio: o App entrega como abrir, e aqui o mapa do link já foi achado na lista.
vi.mock('../preludio/janela/portaDaJanela', async (original) => ({
  ...(await original<typeof import('../preludio/janela/portaDaJanela')>()),
  registrarDepsDaMesa: (deps: DepsDaMesa | null) => {
    janelaDoPreludio.seguirOLink = () => deps?.abrirNaMesa({ chave: 'outro-mapa', sceneId: '' })
  },
}))
vi.mock('../preludio/mesa/irParaAMesa', async (original) => ({
  ...(await original<typeof import('../preludio/mesa/irParaAMesa')>()),
  abrirNaMesa: (_alvo: unknown, ponte: PonteDaMesa) => ponte.antesDeTrocar(async () => undefined),
}))

const { default: App } = await import('../App')
const { useBatalhaDBTStore } = await import('../stores/batalhaDBTStore')
const { useMapStore } = await import('../stores/mapStore')
const { useSessionStore } = await import('../stores/sessionStore')

const PINO: Pin = { id: 'pino-a', x: 125, y: 175, kind: 'exclamacao', description: 'Um baú velho', image: null }

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  diario.length = 0
  sala.aberta = false
  aoGuardar.fazer = () => undefined
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => useSessionStore.getState().markSaved())
  act(() => root.unmount())
  container.remove()
})

function botao(nome: string): HTMLButtonElement {
  const todos = [...document.body.querySelectorAll('button')]
  const achado = todos.find((b) => (b.textContent ?? '').trim() === nome) ?? todos.find((b) => (b.textContent ?? '').trim().startsWith(nome))
  if (achado === undefined) throw new Error(`sem o botão "${nome}" entre ${todos.map((b) => b.textContent).join(' | ')}`)
  return achado
}

const clicar = (nome: string) => act(async () => botao(nome).click())

/** Espera a tela mudar: o React só a desenha quando cada `act` termina. */
const naTela = (conferir: () => unknown) =>
  vi.waitFor(
    async () => {
      await act(async () => new Promise((pronto) => setTimeout(pronto, 0)))
      conferir()
    },
    { timeout: 10_000 },
  )

/** Do menu até a confirmação, só por cliques. */
async function pedirAVolta() {
  await clicar('Carregar Mapa existente')
  await vi.waitFor(() => botao('Voltar no tempo…'))
  await clicar('Voltar no tempo…')
  await confirmarAVolta()
}

async function confirmarAVolta() {
  const data = container.querySelector<HTMLInputElement>('.pl-copia__data input')
  if (data === null) throw new Error('sem a linha do ponto')
  await act(async () => data.click())
  await clicar('Voltar para esta data…')
  await clicar('Voltar para esta data')
}

describe('Voltar no tempo, do menu ao reinício', () => {
  it('com a sala aberta, recusa na tela e não toca em nada', async () => {
    sala.aberta = true
    await act(async () => root.render(<App />))
    await pedirAVolta()
    expect(container.querySelector('[role="alert"]')?.textContent).toBe('Feche a sala antes de voltar no tempo.')
    expect(diario).toEqual([])
  })

  it('com trabalho não salvo, pergunta; "Continuar editando" não faz nada, e o reinício que falha religa o Lobby', async () => {
    await act(async () => root.render(<App />))
    act(() => useMapStore.getState().addPin(PINO))
    await pedirAVolta()
    const pergunta = document.body.querySelector('[role="alertdialog"]')
    expect(pergunta?.textContent).toContain('Voltar no tempo sem salvar joga fora')
    expect([...(pergunta?.querySelectorAll('button') ?? [])].map((b) => b.textContent)).toEqual(['Continuar editando', 'Descartar e voltar', 'Salvar e voltar'])
    await clicar('Continuar editando')
    expect(diario).toEqual([])
    expect(document.activeElement).toBe(botao('Voltar para esta data…'))

    await confirmarAVolta()
    await clicar('Descartar e voltar')
    await act(() => vi.waitFor(() => expect(diario).toContain('lobby religado'), { timeout: 5000 }))
    expect(diario).toEqual(['lobby parado', 'guardado', 'mudadas', 'volta marcada', 'volta desmarcada', 'lobby religado'])
    expect(container.querySelector('[role="alert"]')?.textContent).toBe('O Labirinto não reiniciou. A volta foi cancelada e a campanha ficou como estava.')
  })

  it('depois de "Descartar e voltar", uma ação na batalha enquanto guarda cancela a volta antes de marcar, e a de agora continua na memória', async () => {
    await act(async () => root.render(<App />))
    act(() => useMapStore.getState().addPin(PINO))
    // Trabalho não salvo já havia, e o mestre aceitou perder: o que conta é o que mudou DEPOIS da resposta.
    aoGuardar.fazer = () => useBatalhaDBTStore.setState({ cenas: {} })
    await pedirAVolta()
    await clicar('Descartar e voltar')
    await act(() => vi.waitFor(() => expect(diario).toContain('lobby religado'), { timeout: 5000 }))
    expect(diario).toEqual(['lobby parado', 'guardado', 'mudadas', 'lobby religado'])
    expect(container.querySelector('[role="alert"]')?.textContent).toBe('Algo mudou na mesa enquanto a volta era preparada. Tente de novo.')
  })

  it('com a pergunta da volta aberta, um link do Prelúdio toma o lugar dela: a volta responde que ficou, e a tela não fica presa', async () => {
    await act(async () => root.render(<App />))
    act(() => useMapStore.getState().addPin(PINO))
    await pedirAVolta()
    expect(document.body.querySelector('[role="alertdialog"]')?.textContent).toContain('Voltar no tempo sem salvar joga fora')
    await act(async () => janelaDoPreludio.seguirOLink())
    // O prazo é do import: o caminho do link só baixa no primeiro clique.
    await naTela(() => botao('Descartar e abrir'))
    await naTela(() => expect(botao('Voltar para esta data…').disabled).toBe(false))
    expect(diario).toEqual([])
  }, 20_000)
})

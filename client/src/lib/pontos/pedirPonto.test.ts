import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * O PEDIDO DE PONTO (docs/planos/nenhuma-noite-se-perde/VOLTAR-NO-TEMPO.md): quem
 * salva pede e segue a vida. Aqui o Rust é de mentira; o que se confere é quantos
 * pedidos chegam a ele, quando, e o que o mestre fica sabendo.
 */

const CRIADO = { ponto: { id: 'p1', quando: 1, motivo: 'salvar', arquivos: 1, bytes: 1, mudaram: null }, criado: true, avisos: [] }

/** Os pedidos que chegaram ao Rust, com o motivo, e o que cada um responde. */
const pedidos: string[] = []
let responder: () => Promise<unknown> = async () => CRIADO

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (comando: string, args: { motivo: string }) => {
    pedidos.push(`${comando} ${args.motivo}`)
    return responder()
  },
}))

const recusa = (codigo: string, mensagem: string) => async () => Promise.reject({ codigo, mensagem })
const passar = (ms: number) => vi.advanceTimersByTimeAsync(ms)

/** O módulo guarda o que já pediu e já avisou na sessão: cada teste é uma abertura nova do app. */
async function abrirOApp() {
  vi.resetModules()
  const { ligarAvisoDosPontos, pedirPonto } = await import('./pedirPonto')
  const avisos: string[] = []
  ligarAvisoDosPontos((texto) => avisos.push(texto))
  return { pedirPonto, avisos }
}

beforeEach(() => {
  vi.useFakeTimers()
  Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
  pedidos.length = 0
  responder = async () => CRIADO
})

afterEach(() => {
  vi.useRealTimers()
  Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
})

describe('pedir um ponto da campanha', () => {
  it('dois Salvar seguidos viram um pedido só, 1 s depois do último', async () => {
    const { pedirPonto } = await abrirOApp()
    pedirPonto('salvar')
    await passar(900)
    pedirPonto('salvar')
    await passar(900)
    expect(pedidos).toEqual([])
    await passar(100)
    expect(pedidos).toEqual(['pontos_criar salvar'])
    await passar(5000)
    expect(pedidos).toHaveLength(1)
  })

  it('a abertura e um Salvar na mesma calmaria viram um pedido, com o motivo do Salvar', async () => {
    const { pedirPonto } = await abrirOApp()
    pedirPonto('salvar')
    pedirPonto('abrir')
    await passar(1000)
    expect(pedidos).toEqual(['pontos_criar salvar'])
  })

  it('pedidos que chegam enquanto um ponto é feito viram mais um, e só um, no fim', async () => {
    const { pedirPonto } = await abrirOApp()
    let terminar: (valor: unknown) => void = () => undefined
    responder = () => new Promise((pronto) => (terminar = pronto))
    pedirPonto('salvar')
    await passar(1000)
    pedirPonto('salvar')
    await passar(1500)
    pedirPonto('salvar')
    await passar(1500)
    expect(pedidos).toHaveLength(1)
    responder = async () => CRIADO
    terminar(CRIADO)
    await passar(5000)
    expect(pedidos).toHaveLength(2)
  })

  it('a falha não sobe para quem salvou, e o próximo Salvar pede de novo', async () => {
    const { pedirPonto, avisos } = await abrirOApp()
    for (const codigo of ['mudando', 'vazio', 'outro_aberto']) {
      responder = recusa(codigo, 'Não deu.')
      expect(() => pedirPonto('salvar')).not.toThrow()
      await passar(1000)
    }
    expect(pedidos).toHaveLength(3)
    expect(avisos).toEqual([])
  })

  it('sem espaço e teto avisam com a frase do Rust, uma vez cada por sessão', async () => {
    const { pedirPonto, avisos } = await abrirOApp()
    for (const [codigo, frase] of [
      ['sem_espaco', 'Há menos de 1 GB livre no disco.'],
      ['sem_espaco', 'Há menos de 1 GB livre no disco.'],
      ['teto', 'Os pontos já ocupam 500 MB.'],
      ['teto', 'Os pontos já ocupam 500 MB.'],
    ]) {
      responder = recusa(codigo, frase)
      pedirPonto('salvar')
      await passar(1000)
    }
    expect(pedidos).toHaveLength(4)
    expect(avisos).toEqual(['Há menos de 1 GB livre no disco.', 'Os pontos já ocupam 500 MB.'])
  })

  it('o aviso que veio com o ponto criado aparece, uma vez por sessão', async () => {
    const { pedirPonto, avisos } = await abrirOApp()
    responder = async () => ({ ...CRIADO, avisos: ['Um arquivo não pôde ser lido e ficou fora.'] })
    for (let vez = 0; vez < 2; vez += 1) {
      pedirPonto('salvar')
      await passar(1000)
    }
    expect(avisos).toEqual(['Um arquivo não pôde ser lido e ficou fora.'])
  })

  it('fora do app não chama ninguém; num app sem o comando, segue calado', async () => {
    const { pedirPonto, avisos } = await abrirOApp()
    Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
    pedirPonto('abrir')
    await passar(5000)
    expect(pedidos).toEqual([])
    Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
    // O Tauri recusa em texto o comando que não existe; o de mentira dos e2e responde `null`.
    for (const resposta of [async () => Promise.reject('Command pontos_criar not found'), async () => null]) {
      responder = resposta
      pedirPonto('abrir')
      await passar(1000)
    }
    expect(pedidos).toHaveLength(2)
    expect(avisos).toEqual([])
  })
})

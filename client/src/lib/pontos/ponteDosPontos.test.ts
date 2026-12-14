import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** A ponte com `desktop/src-tauri/src/pontos/`: o nome e os argumentos de cada comando, e o que volta quando não há Rust do outro lado. */

const chamadas: [string, unknown][] = []
let responder: () => Promise<unknown> = async () => null

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (comando: string, args?: unknown) => {
    chamadas.push([comando, args])
    return responder()
  },
}))

const ponte = await import('./ponteDosPontos')
const { ErroDosPontos, criarPonto, desistirDaVolta, lerDoPonto, listarPontos, porNaLixeira, prepararVolta, ultimaVolta } = ponte
const { ARQUIVO_SO_NO_APP_MESSAGE } = await import('../foraDoApp')

/** Os comandos que só leem ou marcam: sem Rust, cada um devolve o seu "não há nada". */
const SEM_RUST = { criado: null, lista: { pontos: [], bytes: 0, bytesDaLixeira: 0 }, texto: null, volta: null, desistiu: undefined, ultima: null }

async function chamarTodos() {
  return {
    criado: await criarPonto('salvar'),
    lista: await listarPontos(),
    texto: await lerDoPonto('p1', 'cutscenes.json'),
    volta: await prepararVolta('p1', 'g1'),
    desistiu: await desistirDaVolta(),
    ultima: await ultimaVolta(),
  }
}

beforeEach(() => {
  Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
  chamadas.length = 0
  responder = async () => null
})

afterEach(() => {
  Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
})

describe('a ponte dos pontos', () => {
  it('cada função chama o seu comando com os argumentos do contrato, e a resposta vazia vira "não há nada"', async () => {
    expect(await chamarTodos()).toEqual(SEM_RUST)
    await porNaLixeira('maps/m1')
    expect(chamadas).toEqual([
      ['pontos_criar', { motivo: 'salvar' }],
      ['pontos_listar', undefined],
      ['pontos_ler', { id: 'p1', caminho: 'cutscenes.json' }],
      ['pontos_preparar_volta', { id: 'p1', guardadoId: 'g1' }],
      ['pontos_desistir_da_volta', undefined],
      ['pontos_ultima_volta', undefined],
      ['pontos_por_na_lixeira', { caminho: 'maps/m1' }],
    ])
  })

  it('o erro do Rust chega com o código e a mensagem dele; o de um app sem o comando vira `sem_ponte`', async () => {
    responder = async () => Promise.reject({ codigo: 'outro_aberto', mensagem: 'Outro Labirinto está aberto.' })
    const doRust = await listarPontos().catch((erro: unknown) => erro)
    expect(doRust).toBeInstanceOf(ErroDosPontos)
    expect(doRust).toMatchObject({ codigo: 'outro_aberto', mensagem: 'Outro Labirinto está aberto.', message: 'Outro Labirinto está aberto.' })
    responder = async () => Promise.reject('Command pontos_listar not found')
    expect(await listarPontos().catch((erro: unknown) => erro)).toMatchObject({ codigo: 'sem_ponte' })
  })

  it('fora do app nada é chamado nem quebra, e a lixeira recusa em vez de fingir que moveu', async () => {
    Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
    expect(await chamarTodos()).toEqual(SEM_RUST)
    expect(chamadas).toEqual([])
    responder = async () => Promise.reject(new TypeError("Cannot read properties of undefined (reading 'invoke')"))
    expect(await porNaLixeira('maps/m1').catch((erro: unknown) => erro)).toMatchObject({ codigo: 'sem_ponte', mensagem: ARQUIVO_SO_NO_APP_MESSAGE })
  })
})

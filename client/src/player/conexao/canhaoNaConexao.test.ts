import { describe, expect, it } from 'vitest'
import { criarCanhaoNaConexao, type ContextoDoCanhaoNaConexao } from './canhaoNaConexao'

/** A conexão dela com só o que o canhão usa. */
function pagina() {
  const ctx = {
    state: { status: 'playing' },
    setState: (patch: object) => Object.assign(ctx.state, patch),
    send: () => true,
  } as unknown as ContextoDoCanhaoNaConexao // o canhão só lê `status` e `canhao` do estado; o resto não entra na conta
  return { ctx, ...criarCanhaoNaConexao(ctx) }
}

const NA_MAO = { type: 'canhao.naMao', peca: 'p1', modelo: 'muralha', alcance: 16 }

describe('os recados do canhão na página dela', () => {
  it('o número do recado nunca se repete, nem depois de pegar o canhão de novo: a tela mostra cada um uma vez', () => {
    const { ctx, despacharCanhao } = pagina()
    const numeros = ['andou', 'moveu', 'soMestre'].map((porque) => {
      despacharCanhao(NA_MAO)
      despacharCanhao({ type: 'canhao.largou', peca: 'p1', porque })
      expect(ctx.state.canhao?.aviso?.recado).toEqual({ porque })
      return ctx.state.canhao?.aviso?.n
    })
    expect(new Set(numeros).size, 'três recados, três números').toBe(3)
  })
})

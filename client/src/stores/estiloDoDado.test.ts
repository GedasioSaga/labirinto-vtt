// E7 dos dados 3D (docs/design/dados-3d/PLANO.md): a preferência A/B/C mora no aparelho, como o som.
// VERMELHO: tmp/dados-3d/vermelhos/E7-T1-estiloDoDado.log (o módulo não existia).
import { describe, expect, it } from 'vitest'
import { CHAVE_DO_ESTILO_DO_DADO, criarEstiloDoDadoStore, gravarEstiloDoDado, lerEstiloGuardado, type ArmazemDoEstilo } from './estiloDoDado'

function armazemFalso(gravado?: string): { armazem: ArmazemDoEstilo; dados: Map<string, string> } {
  const dados = new Map<string, string>()
  if (gravado !== undefined) dados.set(CHAVE_DO_ESTILO_DO_DADO, gravado)
  return {
    dados,
    armazem: {
      getItem: (chave) => dados.get(chave) ?? null,
      setItem: (chave, valor) => {
        dados.set(chave, valor)
      },
    },
  }
}

/** Janela anônima / dado do site bloqueado: ler e gravar lançam. */
const armazemQuebrado: ArmazemDoEstilo = {
  getItem: () => {
    throw new Error('bloqueado')
  },
  setItem: () => {
    throw new Error('cheio')
  },
}

describe('a preferência do estilo do dado', () => {
  it('valor torto, ausente ou armazém bloqueado lê o padrão A; gravar C e ler dá C', () => {
    expect(lerEstiloGuardado(armazemFalso('X').armazem)).toBe('A')
    expect(lerEstiloGuardado(armazemFalso().armazem)).toBe('A')
    expect(lerEstiloGuardado(armazemQuebrado)).toBe('A')
    expect(lerEstiloGuardado(null)).toBe('A')

    const { armazem, dados } = armazemFalso()
    gravarEstiloDoDado(armazem, 'C')
    expect(dados.get(CHAVE_DO_ESTILO_DO_DADO)).toBe('C')
    expect(lerEstiloGuardado(armazem)).toBe('C')
    expect(() => gravarEstiloDoDado(armazemQuebrado, 'B')).not.toThrow()
  })

  it('o botão cicla Papel, Latão, Cor e volta; a escolha fica guardada para a próxima vez', () => {
    const { armazem } = armazemFalso('B')
    const store = criarEstiloDoDadoStore(armazem)
    expect(store.getState().estilo).toBe('B')
    store.getState().trocar()
    expect(store.getState().estilo).toBe('C')
    store.getState().trocar()
    expect(store.getState().estilo).toBe('A')
    expect(criarEstiloDoDadoStore(armazem).getState().estilo).toBe('A')

    // Sem armazém (aba anônima): a escolha vale enquanto a página estiver aberta.
    const semGuardar = criarEstiloDoDadoStore(armazemQuebrado)
    semGuardar.getState().trocar()
    expect(semGuardar.getState().estilo).toBe('B')
  })
})

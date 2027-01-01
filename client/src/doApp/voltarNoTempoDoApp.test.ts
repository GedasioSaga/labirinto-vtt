import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Ponto, PontoCriado, UltimaVolta } from '../lib/pontos/ponteDosPontos'
import { contarAUltimaVolta, SALA_ABERTA, voltarNoTempo, type PortasDaVolta } from './voltarNoTempoDoApp'

/**
 * A ORDEM DA VOLTA NO TEMPO (docs/planos/nenhuma-noite-se-perde/VOLTAR-NO-TEMPO.md §7).
 * O diário anota cada passo na ordem em que aconteceu: o que importa é o que
 * NÃO roda depois de uma falha, e o Lobby nunca ficar parado com o app aberto.
 */

const PONTO: Ponto = { id: 'ponto-de-ontem', quando: new Date(2026, 11, 12, 21, 40).getTime(), motivo: 'salvar', arquivos: 12, bytes: 2048, mudaram: 3 }
const GUARDADO: PontoCriado = { ponto: { id: 'guardado-agora', quando: PONTO.quando + 1000, motivo: 'antes-de-restaurar', arquivos: 12, bytes: 2048, mudaram: 1 }, criado: true, avisos: [] }

/** Um app em que tudo dá certo e o reinício nunca "volta" (o processo morre); cada teste troca a porta que falha. */
function portasDeMentira(trocas: Partial<PortasDaVolta> = {}): { portas: PortasDaVolta; diario: string[] } {
  const diario: string[] = []
  const anotar = <T>(passo: string, valor: T) => async (): Promise<T> => {
    diario.push(passo)
    return valor
  }
  const portas: PortasDaVolta = {
    salaAberta: async () => false,
    perguntarDoMapa: (seguir) => void seguir(),
    vigiarAMesa: () => async () => false,
    preludioDeixa: async () => true,
    lerDoPonto: async () => null,
    fichasRecusadas: async () => [],
    pausarLobby: anotar('lobby parado', { religar: anotar('lobby religado', undefined) }),
    segurarGravacoes: anotar('gravações seguras', () => void diario.push('gravações soltas')),
    criarPonto: anotar('guardado', GUARDADO),
    gravarMudadas: anotar('mudadas', undefined),
    prepararVolta: anotar('volta marcada', { arquivos: 12 }),
    desistirDaVolta: anotar('volta desmarcada', undefined),
    reiniciar: () => {
      diario.push('reinício')
      return new Promise<void>(() => undefined)
    },
    prazoDoReinicio: () => new Promise<void>(() => undefined),
    ...trocas,
  }
  return { portas, diario }
}

// O dia do ponto sai sem o ano só no ano dele: com o relógio de verdade, estes textos mudaram na virada para 2027.
beforeAll(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 13, 12) }))
afterAll(() => void vi.useRealTimers())

describe('voltarNoTempo', () => {
  it('guarda o de agora, avisa o Lobby, marca a volta e só então reinicia', async () => {
    const { portas, diario } = portasDeMentira()
    void voltarNoTempo(PONTO, portas)
    await vi.waitFor(() => expect(diario).toContain('reinício'))
    expect(diario).toEqual(['lobby parado', 'gravações seguras', 'guardado', 'mudadas', 'volta marcada', 'reinício'])
  })

  it('sala aberta: recusa e não toca em nada', async () => {
    const { portas, diario } = portasDeMentira({ salaAberta: async () => true })
    expect(await voltarNoTempo(PONTO, portas)).toEqual({ t: 'nao-voltou', mensagem: SALA_ABERTA, fichas: [] })
    expect(diario).toEqual([])
  })

  it('o mestre escolhe continuar editando: desiste sem parar o Lobby', async () => {
    const { portas, diario } = portasDeMentira({ perguntarDoMapa: (_seguir, ficar) => ficar() })
    expect(await voltarNoTempo(PONTO, portas)).toEqual({ t: 'desistiu' })
    expect(diario).toEqual([])
  })

  it('ficha que o Lobby recusaria: mostra o nome e não começa', async () => {
    const fichas = [{ nome: 'Ficha de teste', motivo: 'é grande demais' }]
    const { portas, diario } = portasDeMentira({ fichasRecusadas: async () => fichas })
    expect(await voltarNoTempo(PONTO, portas)).toMatchObject({ t: 'nao-voltou', fichas })
    expect(diario).toEqual([])
  })

  it('conferir as fichas falha: mostra o motivo e não começa', async () => {
    const { portas, diario } = portasDeMentira({ fichasRecusadas: async () => Promise.reject(new Error('As fichas deste ponto estão danificadas.')) })
    expect(await voltarNoTempo(PONTO, portas)).toEqual({ t: 'nao-voltou', mensagem: 'As fichas deste ponto estão danificadas.', fichas: [] })
    expect(diario).toEqual([])
  })

  it('guardado que falha: nada gravado e Lobby religado', async () => {
    const { portas, diario } = portasDeMentira({ criarPonto: async () => Promise.reject(new Error('Falta espaço no disco.')) })
    expect(await voltarNoTempo(PONTO, portas)).toMatchObject({ t: 'nao-voltou', mensagem: 'Falta espaço no disco.' })
    // A porta abre antes de o Lobby religar: o primeiro ciclo dele grava.
    expect(diario).toEqual(['lobby parado', 'gravações seguras', 'gravações soltas', 'lobby religado'])
  })

  it('ninguém criou o guardado (null): também não segue, e religa', async () => {
    const { portas, diario } = portasDeMentira({ criarPonto: async () => null })
    expect(await voltarNoTempo(PONTO, portas)).toMatchObject({ t: 'nao-voltou' })
    expect(diario).toEqual(['lobby parado', 'gravações seguras', 'gravações soltas', 'lobby religado'])
  })

  it('a campanha já é a do ponto pedido: diz isso, sem marcar volta nem reiniciar', async () => {
    const { portas, diario } = portasDeMentira({ criarPonto: async () => ({ ponto: PONTO, criado: false, avisos: [] }) })
    expect(await voltarNoTempo(PONTO, portas)).toMatchObject({ t: 'nao-voltou', mensagem: expect.stringContaining('já está como em 12/12 às 21h40') })
    expect(diario).toEqual(['lobby parado', 'gravações seguras', 'gravações soltas', 'lobby religado'])
  })

  it('nada ficou marcado (null): não reinicia, desmarca e religa', async () => {
    const { portas, diario } = portasDeMentira({ prepararVolta: async () => null })
    expect(await voltarNoTempo(PONTO, portas)).toMatchObject({ t: 'nao-voltou' })
    expect(diario).toEqual(['lobby parado', 'gravações seguras', 'guardado', 'mudadas', 'volta desmarcada', 'gravações soltas', 'lobby religado'])
  })

  it('gravar as mudadas falha: não marca volta e religa', async () => {
    const { portas, diario } = portasDeMentira({ gravarMudadas: async () => Promise.reject(new Error('O disco recusou.')) })
    expect(await voltarNoTempo(PONTO, portas)).toMatchObject({ t: 'nao-voltou', mensagem: 'O disco recusou.' })
    expect(diario).not.toContain('volta marcada')
    expect(diario).not.toContain('reinício')
    expect(diario.at(-1)).toBe('lobby religado')
  })

  it.each([
    ['é recusado', { reiniciar: async () => Promise.reject(new Error('sem permissão')) }],
    ['não acontece no prazo', { prazoDoReinicio: async () => undefined }],
  ])('reinício que %s: desmarca a volta e religa o Lobby', async (_como, trocas: Partial<PortasDaVolta>) => {
    const { portas, diario } = portasDeMentira(trocas)
    expect(await voltarNoTempo(PONTO, portas)).toMatchObject({ t: 'nao-voltou', mensagem: expect.stringContaining('não reiniciou') })
    expect(diario.slice(-3)).toEqual(['volta desmarcada', 'gravações soltas', 'lobby religado'])
  })

  it('a mesa mudou no meio: antes de marcar, nem marca; já marcada, desmarca. Nos dois não reinicia e o Lobby volta', async () => {
    const mudouDepoisDe = (passo: string) => {
      const { portas, diario } = portasDeMentira()
      return { diario, portas: { ...portas, vigiarAMesa: () => async () => diario.includes(passo) } }
    }
    const antes = mudouDepoisDe('guardado')
    expect(await voltarNoTempo(PONTO, antes.portas)).toMatchObject({ t: 'nao-voltou', mensagem: expect.stringContaining('Algo mudou na mesa') })
    expect(antes.diario).toEqual(['lobby parado', 'gravações seguras', 'guardado', 'mudadas', 'gravações soltas', 'lobby religado'])

    const marcada = mudouDepoisDe('volta marcada')
    expect(await voltarNoTempo(PONTO, marcada.portas)).toMatchObject({ t: 'nao-voltou', mensagem: expect.stringMatching(/Algo mudou na mesa.*Tente de novo.*foi cancelada/) })
    expect(marcada.diario).toEqual(['lobby parado', 'gravações seguras', 'guardado', 'mudadas', 'volta marcada', 'volta desmarcada', 'gravações soltas', 'lobby religado'])
  })

  it('não deu nem para desmarcar: religa do mesmo jeito e avisa que a volta ficou marcada', async () => {
    const { portas, diario } = portasDeMentira({ prazoDoReinicio: async () => undefined, desistirDaVolta: async () => Promise.reject(new Error('disco')) })
    expect(await voltarNoTempo(PONTO, portas)).toMatchObject({ t: 'nao-voltou', mensagem: expect.stringContaining('continua marcada') })
    expect(diario.slice(-2)).toEqual(['gravações soltas', 'lobby religado'])
  })
})

describe('contarAUltimaVolta', () => {
  const VOLTOU: UltimaVolta = { id: PONTO.id, quando: PONTO.quando, guardadoId: GUARDADO.ponto.id, estado: 'voltou', avisos: [] }

  it('o aviso depois da volta aparece uma vez, com os avisos dela', async () => {
    const mostrar = vi.fn()
    const ler = async () => ({ ...VOLTOU, avisos: ['Algo apagado não voltou, porque não está mais na lixeira.'] })
    await contarAUltimaVolta(ler, mostrar)
    await contarAUltimaVolta(ler, mostrar)
    expect(mostrar.mock.calls).toEqual([['info', 'Pronto: a campanha voltou para 12/12 às 21h40. Algo apagado não voltou, porque não está mais na lixeira.']])
  })

  it('sem volta, ou sem resposta do Rust, nada aparece; desfeita, diz que não voltou', async () => {
    const mostrar = vi.fn()
    await contarAUltimaVolta(async () => null, mostrar)
    await contarAUltimaVolta(async () => Promise.reject(new Error('sem ponte')), mostrar)
    expect(mostrar).not.toHaveBeenCalled()
    await contarAUltimaVolta(async () => ({ ...VOLTOU, id: 'outra-volta', estado: 'desfeita' }), mostrar)
    expect(mostrar.mock.calls).toEqual([['error', expect.stringContaining('não voltou para 12/12 às 21h40')]])
  })
})

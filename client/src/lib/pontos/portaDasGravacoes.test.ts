import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * A PORTA DAS GRAVAÇÕES: enquanto a volta no tempo guarda o de agora e reinicia,
 * nada pode mudar a campanha no disco (docs/planos/nenhuma-noite-se-perde/VOLTAR-NO-TEMPO.md §7).
 */

vi.mock('@tauri-apps/plugin-fs', () => ({
  exists: async () => false,
  readTextFile: async () => '',
  remove: async () => undefined,
  rename: async (de: string, para: string) => void disco.push(`${de} > ${para}`),
  writeTextFile: async () => undefined,
}))

const disco: string[] = []
const passar = (ms: number) => vi.advanceTimersByTimeAsync(ms)

/** A porta é da sessão inteira: cada teste abre a sua. */
async function abrirOApp() {
  vi.resetModules()
  return { ...(await import('./portaDasGravacoes')), ...(await import('../doMapFileIO/gravacaoSegura')) }
}

beforeEach(() => {
  vi.useFakeTimers()
  disco.length = 0
})

afterEach(() => vi.useRealTimers())

describe('a porta das gravações', () => {
  it('fechada, a gravação espera sem falhar; aberta, ela acontece', async () => {
    const { fecharAsGravacoes, writeTextFileSafely } = await abrirOApp()
    const fechando = fecharAsGravacoes()
    await passar(1500)
    const abrir = await fechando
    const gravou = vi.fn()
    void writeTextFileSafely('maps/a/map.json', '{}').then(gravou)
    await passar(60_000)
    expect(gravou).not.toHaveBeenCalled()
    expect(disco).toEqual([])
    abrir()
    await passar(0)
    expect(gravou).toHaveBeenCalledOnce()
    expect(disco).toEqual(['maps/a/map.json.tmp > maps/a/map.json'])
  })

  it('só fecha depois da gravação adiada que estava a caminho: ela entra no guardado', async () => {
    const { fecharAsGravacoes, writeTextFileSafely } = await abrirOApp()
    const fechou = vi.fn()
    // A batalha grava 1 s depois do último golpe.
    setTimeout(() => void writeTextFileSafely('maps/a/batalha-em-andamento.json', '{}'), 1000)
    void fecharAsGravacoes().then(fechou)
    await passar(1500)
    expect(disco).toHaveLength(1)
    expect(fechou).not.toHaveBeenCalled()
    await passar(1500)
    expect(fechou).toHaveBeenCalledOnce()
  })

  it('gravação que não termina: desiste de fechar e deixa a porta aberta', async () => {
    const { fecharAsGravacoes, gravarPelaPorta } = await abrirOApp()
    void gravarPelaPorta(() => new Promise<void>(() => undefined))
    const erro = fecharAsGravacoes().catch((motivo: unknown) => motivo)
    await passar(30_000)
    expect(await erro).toMatchObject({ message: expect.stringContaining('ainda está gravando') })
    expect(await gravarPelaPorta(async () => 'gravou')).toBe('gravou')
  })
})

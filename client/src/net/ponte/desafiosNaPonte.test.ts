import { describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { ToastSink } from '../avisosDaPonte'
import type { AppliedDocumento } from '../documentoNoHost'
import { criarDesafiosNaPonte } from './desafiosNaPonte'
import type { HostBridgeDeps } from './tiposDaPonte'

/** O documento lido no mapa do mestre: grava, manda a vista nova e só então avisa (com "Ver"). */
function montar(gravar?: (aplicado: AppliedDocumento) => void) {
  const ordem: string[] = []
  const push = vi.fn<ToastSink['push']>(() => {
    ordem.push('aviso')
    return 'aviso-1'
  })
  const toastSink: ToastSink = { push, dismiss: vi.fn(), toasts: () => [] }
  const map = createEmptyMap('m', 'Biblioteca', 100, 100, 50)
  const deps: HostBridgeDeps = {
    invoke: vi.fn(async () => undefined),
    listen: vi.fn(async () => () => {}),
    getMap: () => map,
    applyMove: vi.fn(),
    applyDoor: vi.fn(),
    ...(gravar === undefined
      ? {}
      : {
          applyDocumento: (aplicado: AppliedDocumento) => {
            ordem.push('grava')
            gravar(aplicado)
          },
        }),
  }
  const desafios = criarDesafiosNaPonte({ deps, toastSink, broadcastNow: () => ordem.push('vista') })
  /** Como a ponte faz: grava e, com a resposta já dada, manda a vista e avisa. */
  const concluir = (applyDocumento: AppliedDocumento) => {
    desafios.gravarDesafio({ applyDocumento })
    desafios.aplicarDocumento(applyDocumento)
  }
  return { concluir, push, ordem }
}

describe('desafios na ponte: documento', () => {
  it('sem quem grave o documento, nada acontece', () => {
    const { concluir, ordem } = montar()
    concluir({ personagens: [], aviso: { docId: 'd1', tom: 'info', texto: 'Ana leu Diário' } })
    expect(ordem).toEqual([])
  })

  it('grava, manda a vista e avisa o mestre por 8 s com "Ver"', () => {
    const gravar = vi.fn()
    const { concluir, push, ordem } = montar(gravar)
    concluir({ personagens: [], aviso: { docId: 'd1', tom: 'error', texto: 'A lista de Ana não guardou' } })
    expect(ordem).toEqual(['grava', 'vista', 'aviso'])
    expect(push.mock.calls[0]?.slice(0, 3)).toEqual(['error', 'A lista de Ana não guardou', 8000])
    expect(push.mock.calls[0]?.[3]?.actions?.map((acao) => acao.label)).toEqual(['Ver'])
  })

  it('sem aviso, grava e manda a vista em silêncio', () => {
    const { concluir, ordem } = montar(vi.fn())
    concluir({ personagens: [] })
    expect(ordem).toEqual(['grava', 'vista'])
  })
})

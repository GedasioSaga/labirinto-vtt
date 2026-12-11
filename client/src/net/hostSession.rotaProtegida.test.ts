/**
 * ROTA PROTEGIDA NO MESTRE (Fase 2 da arrumação, item 2; auditoria de 10/12/2026): uma rota que
 * lança no meio vira aviso no console, a sessão segue e a próxima mensagem é tratada.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { createHostSession, type HostWorld } from './hostSession'

const CODE = 'AB12CD'

const mundo: HostWorld = {
  open: { sceneId: 's-salao', name: 'Salao', map: createEmptyMap('m-salao', 'Salao', 10, 10, 50) },
  background: [],
}

let aviso: MockInstance<typeof console.warn>
beforeEach(() => {
  aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => aviso.mockRestore())

describe('rota do mestre que lança', () => {
  it('o join que lança vira aviso; a sessão segue e o mesmo pedido, de novo, entra', () => {
    let n = 0
    let quebrar = false
    const randomId = () => {
      if (quebrar) throw new Error('id indisponível')
      return `id-${(n += 1)}`
    }
    const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId })
    const ana = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, mundo)
    expect(ana.outbound[0]?.msg.type).toBe('welcome')

    quebrar = true
    const falhou = s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, mundo)
    expect(falhou.outbound).toEqual([])
    expect(aviso.mock.calls.some((chamada) => String(chamada[0]).includes('mestre') && String(chamada[0]).includes('"join"'))).toBe(true)

    quebrar = false
    expect(s.handleMessage('c1', { type: 'ping' }, mundo).outbound).toEqual([{ clientId: 'c1', msg: { type: 'pong' } }])
    const bia = s.handleMessage('c2', { type: 'join', code: CODE, name: 'Bia' }, mundo)
    expect(bia.outbound[0]?.msg.type).toBe('welcome')
  })
})

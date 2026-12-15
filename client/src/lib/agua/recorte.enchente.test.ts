import { describe, expect, it } from 'vitest'
import type { Agua, RegionPoint } from '../../types/map'
import type { EnchenteDaAgua } from '../../types/mapa/chaoEAgua'
import { comEnchenteComecada } from './enchente'
import { aguaParaJogador } from './recorte'

/**
 * A SALA QUE INUNDA (6a) no recorte do jogador: a sala que ele não viu não manda a forma, a sala vista manda só o nível
 * e quanto falta, e a água que ainda não veio não conta que a sala vai encher. Nunca vão a sala nem o nível guardado.
 */
const G = 64
const SALA_DO_MESTRE = 'sala-secreta-do-mestre'
const SALA: RegionPoint[] = [
  { x: 0, y: 0 },
  { x: 10 * G, y: 0 },
  { x: 10 * G, y: 10 * G },
  { x: 0, y: 10 * G },
]
const lago = (enchente: EnchenteDaAgua): Agua => ({ id: 'e1', tipo: 'lago', pontos: SALA, reto: true, cor: '#2f6f9f', enchente })
const viuASala = (): boolean => true
const naoViu = (p: RegionPoint): boolean => p.x > 20 * G
const soAMetadeDeBaixo = (p: RegionPoint): boolean => p.y > 6 * G
const nada = (): boolean => false
const RALO = { x: 5 * G, y: 2 * G }
const CORRENDO = comEnchenteComecada({ sala: SALA_DO_MESTRE, de: 0, ate: 100, segundos: 100, ralo: RALO, nivelGuardado: 0 }, 0)

describe('a sala que inunda no recorte do jogador', () => {
  it('não vaza: sem a sala vista nada sai; vista, sai o nível sem a sala, sem o relógio e sem o ralo que ele não conhece; seca e parada, nada', () => {
    expect(aguaParaJogador(lago(CORRENDO), G, naoViu, nada, undefined, undefined, undefined, 30_000)).toBeNull()

    const vista = aguaParaJogador(lago(CORRENDO), G, viuASala, nada, undefined, undefined, undefined, 30_000)
    expect(vista?.pontos).toEqual([])
    expect(vista?.recorte?.enchente?.nivel).toBeCloseTo(30)
    expect(vista?.recorte?.enchente?.alvo).toBe(100)
    expect(vista?.recorte?.enchente?.correndo).toBe(true)
    expect(vista?.recorte?.enchente?.origem).toEqual(RALO)
    const texto = JSON.stringify(vista)
    for (const segredo of [SALA_DO_MESTRE, 'nivelGuardado', 'desde', 'ralo', '"de"', 'limiar']) expect(texto).not.toContain(segredo)

    // O ralo fica na metade que ele não conhece: a água chega sem a origem.
    const meia = aguaParaJogador(lago(CORRENDO), G, soAMetadeDeBaixo, nada, undefined, undefined, undefined, 30_000)
    expect(meia?.recorte?.enchente?.nivel).toBeCloseTo(30)
    expect(meia?.recorte?.enchente?.origem).toBeUndefined()

    // Seca e parada: a sala vista não diz que vai encher.
    expect(aguaParaJogador(lago({ sala: SALA_DO_MESTRE, de: 0, ate: 100, segundos: 60 }), G, viuASala, nada, undefined, undefined, undefined, 30_000)).toBeNull()
  })
})

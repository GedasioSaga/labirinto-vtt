import { describe, expect, it } from 'vitest'
import type { Agua, MapData } from '../../types/map'
import type { EnchenteDaAgua } from '../../types/mapa/chaoEAgua'
import {
  aguaNoInstante,
  comEnchenteComecada,
  comEnchenteEsvaziando,
  comEnchentePausada,
  NIVEL_QUE_COBRE,
  nivelDaEnchente,
  raioDaFrente,
  raioMaximo,
} from './enchente'
import { aguaQueBarra } from './regra'

/** A SALA QUE INUNDA (6a): a regra pura do nível no tempo, a pausa, o limiar que barra e o gráfico a cada 0,1 s. */
const G = 64
const SALA = [
  { x: 0, y: 0 },
  { x: 10 * G, y: 0 },
  { x: 10 * G, y: 10 * G },
  { x: 0, y: 10 * G },
]
const BASE: EnchenteDaAgua = { sala: 's1', de: 0, ate: 100, segundos: 100 }
const lago = (enchente: EnchenteDaAgua): Agua => ({ id: 'e1', tipo: 'lago', pontos: SALA, reto: true, cor: '#2f6f9f', enchente })

describe('a sala que inunda: o nível no tempo', () => {
  it('sobe no tempo, para na pausa com o nível de agora, recomeça de onde parou, esvazia e não passa do alvo', () => {
    const correndo = comEnchenteComecada(BASE, 0)
    expect(nivelDaEnchente(correndo, 50_000)).toBeCloseTo(50)
    const pausada = comEnchentePausada(correndo, 50_000)
    expect(pausada.desde).toBeUndefined()
    expect(pausada.nivelGuardado).toBeCloseTo(50)
    // Parada, o relógio anda e o nível não.
    expect(nivelDaEnchente(pausada, 80_000)).toBeCloseTo(50)
    const deNovo = comEnchenteComecada(pausada, 80_000)
    expect(nivelDaEnchente(deNovo, 90_000)).toBeCloseTo(60)
    expect(nivelDaEnchente(deNovo, 10_000_000)).toBe(100)
    // Esvaziar desce no mesmo passo até 0, e para lá.
    const esvazia = comEnchenteEsvaziando(deNovo, 90_000)
    expect(nivelDaEnchente(esvazia, 100_000)).toBeCloseTo(50)
    expect(nivelDaEnchente(esvazia, 10_000_000)).toBe(0)
  })

  it('acima do limiar barra (a regra de hoje, na Alta); abaixo, a ficha entra na sala', () => {
    const correndo = comEnchenteComecada({ ...BASE, limiarBarra: 80 }, 0)
    expect(aguaNoInstante(lago(correndo), 79_000).barra).toBeUndefined()
    const acima = aguaNoInstante(lago(correndo), 81_000)
    expect(acima.barra).toBe(true)
    expect(acima.nivel).toBe('alta')
    // De fora da sala para dentro dela: o passo da ficha do jogador.
    const map: Pick<MapData, 'aguas' | 'grid' | 'props'> = { aguas: [lago(correndo)], grid: G, props: [] }
    const fora = { x: 12 * G, y: 5 * G }
    const dentro = { x: 8 * G, y: 5 * G }
    expect(aguaQueBarra(map, 0, fora, dentro, undefined, undefined, 50_000)).toBeNull()
    expect(aguaQueBarra(map, 0, fora, dentro, undefined, undefined, 90_000)?.id).toBe('e1')
  })
})

describe('a sala que inunda: o gráfico do nível, amostrado a cada 0,1 s sem desenhar', () => {
  it('10 s de 0 a 100: começa em 0, sobe 1 por amostra sem voltar, a frente cobre a sala no NIVEL_QUE_COBRE e para no 100', () => {
    const e = comEnchenteComecada({ ...BASE, segundos: 10 }, 0)
    const origem = { x: 5 * G, y: 5 * G }
    const max = raioMaximo(origem, SALA)
    const amostras: { t: number; nivel: number; raio: number }[] = []
    for (let i = 0; i <= 120; i += 1) {
      const nivel = nivelDaEnchente(e, i * 100)
      amostras.push({ t: i / 10, nivel, raio: raioDaFrente(nivel, max) })
    }
    expect(amostras[0]?.nivel).toBe(0)
    expect(amostras[0]?.raio).toBe(0)
    for (let i = 1; i < amostras.length; i += 1) {
      const passo = (amostras[i]?.nivel ?? 0) - (amostras[i - 1]?.nivel ?? 0)
      expect(passo).toBeGreaterThanOrEqual(0)
      expect(passo).toBeLessThanOrEqual(1 + 1e-9)
    }
    const cobriu = amostras.find((a) => a.raio >= max)
    expect(cobriu?.nivel).toBeCloseTo(NIVEL_QUE_COBRE)
    expect(cobriu?.t).toBeCloseTo(NIVEL_QUE_COBRE / 10)
    expect(amostras[100]?.nivel).toBeCloseTo(100)
    expect(amostras[120]?.nivel).toBe(100)
  })
})

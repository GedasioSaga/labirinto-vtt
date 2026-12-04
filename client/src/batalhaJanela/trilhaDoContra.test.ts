import { describe, expect, it } from 'vitest'
import { textoDoAbrirMao, textoDoUso, tirouVinte, trilhaDoContra } from './trilhaDoContra'

// L7g (fila nº 14d (a)): a troca da Mesa no "age fora da vez". Visto no print L7e-02: a Sentinela do Bastião Vigia disparou
// quando a Iris fugiu, e a Mesa dizia "1. Bastião Vigia atacou / 3. Volta para Bastião Vigia" com o selo "Tirou 20 na reação".

describe('trilhaDoContra', () => {
  it('o gatilho do próprio dono: a trilha diz o gatilho, a vez volta para quem a tinha, e não há o 20 da reação', () => {
    const sentinela = { quem: 'Bastião Vigia', de: 'Bastião Vigia', vezDe: 'Iris', motivo: 'gatilho', origem: 'Sentinela' } as const
    expect(trilhaDoContra(sentinela)).toEqual(['1. Sentinela de Bastião Vigia disparou', '2. Bastião Vigia age fora da vez', '3. Volta para Iris'])
    expect(tirouVinte(sentinela)).toBe(false)
    expect(textoDoUso(sentinela, 'Golpe de Escudo', false)).toBe('Bastião Vigia agiu fora da vez com Golpe de Escudo.')
    expect(textoDoAbrirMao(sentinela)).toBe('Bastião Vigia abriu mão do golpe: a vez voltou para Iris.')
  })

  it('o 20 na reação segue como hoje, e a técnica que dá a ação a outro diz quem a usou', () => {
    const vinte = { quem: 'Vera', de: 'Morvath', vezDe: 'Morvath', motivo: 'reacao', origem: null } as const
    expect(trilhaDoContra(vinte)).toEqual(['1. Morvath atacou', '2. Vera contra-ataca', '3. Volta para Morvath'])
    expect(tirouVinte(vinte)).toBe(true)
    expect(textoDoUso(vinte, 'Soco', true)).toBe('Vera contra-atacou com Soco mesmo assim.')
    const comando = { quem: 'Vera', de: 'Mira', vezDe: 'Mira', motivo: 'tecnica', origem: 'Comando: Ataque!' } as const
    expect(trilhaDoContra(comando)).toEqual(['1. Mira usou Comando: Ataque!', '2. Vera age fora da vez', '3. Volta para Mira'])
    expect(tirouVinte(comando)).toBe(false)
  })
})

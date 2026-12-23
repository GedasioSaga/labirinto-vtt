/**
 * R5.2, A FURTIVIDADE NÃO VAZA: a tela da furtividade de cada ficha (`telasDaFurtividade`, o que vai no `vida.fu`) com
 * a furtividade ligada. Um guarda na sala secreta e outro atrás da parede, os dois com a suspeita cheia e correndo
 * atrás da Ana, não mudam nada na tela dela: é a mesma da mesa sem eles. Controle: o mesmo guarda à vista muda.
 * A pedra que cai na sala secreta é a onda do barulho, cortada pelo `vidaParaJogador` (bloco R3 do
 * `net/hostSession.vidaSecreta.test.ts`); a tela da furtividade não leva onda nenhuma.
 */
import { describe, expect, it } from 'vitest'
import { furtividadeDe } from '../../regras/vida/furtividade'
import type { MapData, Token } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { ficha, parede, sala } from '../perigoPlanta.fixture'
import type { FichaComVida } from './fichas'
import { FURTIVIDADE_DA_FICHA_ZERO, telasDaFurtividade } from './furtividade'
import type { SuspeitaDeUm } from './suspeita'

const GRID = 50
const ANA = ficha('ana', 300, 300)
const f = furtividadeDe({ ligada: true })
/** O que é dela vai sempre: até onde o passo soa, a pedra (casas e espera) e a lanterna apagada. */
const DELA = { a: 3, pd: [6, 10, 10], fo: [5, 3], la: 0, t: 'ana' }

function mapa(guardas: readonly Token[]): MapData {
  return {
    ...createEmptyMap('m', 'Pátio', 30, 12, GRID),
    walls: [parede('muro', 600, 0, 600, 600), parede('cofre-o', 900, 0, 900, 600)],
    regions: [sala('patio', 'Pátio', 0, 0, 600, 600), sala('cofre', 'Cofre', 900, 0, 1500, 600, { secret: true })],
    tokens: [ANA, ...guardas],
  }
}

const guarda = (id: string, x: number, y: number): Token => ({ ...ficha(id, x, y), name: `Guarda ${id}`, vida: { jeito: 'guarda' } })
const correndoAtras: FichaComVida = { sala: null, alvo: null, esperaAte: 0, guarda: { fase: 'corre', alvo: 'ana', desde: 0 } }
const cheia: SuspeitaDeUm = { valor: 95, paradoS: 0, refD: null, vistoEm: 0, estranhou: true }

function telaDaAna(guardas: readonly Token[]): unknown {
  const map = mapa(guardas)
  const fichas = new Map(guardas.map((g): [string, FichaComVida] => [g.id, correndoAtras]))
  const suspeitas = new Map(guardas.map((g): [string, ReadonlyMap<string, SuspeitaDeUm>] => [g.id, new Map([['ana', cheia]])]))
  const telas = telasDaFurtividade({ map, f, fichas, suspeitas, estados: new Map([['ana', FURTIVIDADE_DA_FICHA_ZERO]]), andar: new Map([['ana', { andouCasas: 1, casasEm3s: 4 }]]), agora: 10_000 })
  return telas.get('ana')
}

describe('a tela da furtividade não conta quem ela não vê (R5.2)', () => {
  it('guarda na sala secreta e guarda atrás da parede: a tela da Ana é a da mesa sem eles', () => {
    const sem = telaDaAna([])
    expect(sem).toEqual(DELA)
    expect(telaDaAna([guarda('cofre', 1200, 300), guarda('atras', 750, 300)])).toEqual(sem)
  })

  it('controle: o mesmo guarda à vista dela entra no medidor cheio', () => {
    expect(telaDaAna([guarda('perto', 450, 300)])).toEqual({ ...DELA, m: [['perto', 4]] })
  })
})

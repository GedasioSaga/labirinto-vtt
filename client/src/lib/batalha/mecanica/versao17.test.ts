/**
 * A MECÂNICA 17 (22/12/2026, frente G): a área feita a dedo, o poupar, a zona que gira ou para na parede e o visual do golpe. A
 * leitura é estrita: tudo volta igual, o torto é mecânica inválida e a mecânica sem nada disso grava na versão de antes.
 */
import { describe, expect, it } from 'vitest'
import { lerMecanica } from './modelo'
import { guardarMecanica } from './modelos'

const ZONA = { tipo: 'zona', rodadas: 3, presa: 'quemUsa', pegas: [{ quem: 'inimigos', condicao: { nome: 'Lento', turnos: 1 } }], gira: true, paredes: true }
const COMPLETA = {
  versao: 17, acao: 'completa', custos: [], limite: {},
  alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 2, aDedo: { mais: [{ frente: 3, lado: 0 }], furos: [{ frente: 1, lado: -1 }], so: true } }, poupa: 3 },
  teste: { tipo: 'naoErra' }, efeitos: [ZONA], visual: { tipo: 'flecha', cor: '#c94f2f', tamanho: 3, velocidade: 'rapida' },
}
const SIMPLES = { ...COMPLETA, versao: 1, alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 2 } }, efeitos: [], visual: undefined }

describe('a mecânica 17', () => {
  it('volta igual e grava 17; sem nenhuma das peças novas grava a versão de antes', () => {
    const lida = lerMecanica(COMPLETA)
    if (lida.tipo !== 'pecas') throw new Error(JSON.stringify(lida))
    expect(lida.mecanica).toEqual(COMPLETA)
    expect(guardarMecanica(lida.mecanica)).toEqual(COMPLETA)
    const simples = lerMecanica({ ...COMPLETA, alvo: SIMPLES.alvo, efeitos: [], visual: undefined })
    expect(simples.tipo === 'pecas' && guardarMecanica(simples.mecanica).versao).toBe(1)
    // Cada peça sozinha já pede a 17.
    for (const so of [{ alvo: COMPLETA.alvo }, { alvo: { ...SIMPLES.alvo, poupa: 1 } }, { efeitos: [{ ...ZONA, gira: undefined }] }, { visual: { tipo: 'nenhum' } }]) {
      const uma = lerMecanica({ ...SIMPLES, versao: 17, ...so })
      expect(uma.tipo === 'pecas' && guardarMecanica(uma.mecanica).versao, JSON.stringify(so)).toBe(17)
    }
  })

  it('o torto e a versão velha com peça nova são mecânica inválida', () => {
    const comForma = (forma: object): object => ({ ...COMPLETA, alvo: { quem: 'inimigos', forma } })
    const tortas: Record<string, object> = {
      'versão 16 com a peça da 17': { ...COMPLETA, versao: 16 },
      'casa repetida': comForma({ tipo: 'raio', casas: 2, aDedo: { mais: [{ frente: 3, lado: 0 }, { frente: 3, lado: 0 }] } }),
      'casa a mais no corpo': comForma({ tipo: 'cruz', casas: 2, aDedo: { mais: [{ frente: 0, lado: 0 }] } }),
      'área a dedo vazia': comForma({ tipo: 'leque', casas: 2, aDedo: {} }),
      'na linha com a diagonal': comForma({ tipo: 'linha', casas: 2, diagonal: true, aDedo: { furos: [{ frente: 1, lado: 0 }] } }),
      'num alvo só': comForma({ tipo: 'um', aDedo: { furos: [{ frente: 1, lado: 0 }] } }),
      'poupar sem área': { ...COMPLETA, alvo: { quem: 'inimigos', forma: { tipo: 'varios', max: 3 }, poupa: 1 } },
      'poupar demais': { ...COMPLETA, alvo: { ...COMPLETA.alvo, poupa: 21 } },
      'girar no chão': { ...COMPLETA, efeitos: [{ ...ZONA, presa: 'chao' }] },
      'parede que não é sim': { ...COMPLETA, efeitos: [{ ...ZONA, paredes: 1 }] },
      'visual que não existe': { ...COMPLETA, visual: { tipo: 'laser' } },
      'cor torta': { ...COMPLETA, visual: { tipo: 'raio', cor: 'azul' } },
      'tamanho torto': { ...COMPLETA, visual: { tipo: 'raio', tamanho: 4 } },
    }
    const passaram = Object.entries(tortas).filter(([, valor]) => lerMecanica(valor).tipo !== 'invalida').map(([nome]) => nome)
    expect(passaram).toEqual([])
    expect(lerMecanica({ ...COMPLETA, versao: 18 }).tipo).toBe('futura')
  })
})

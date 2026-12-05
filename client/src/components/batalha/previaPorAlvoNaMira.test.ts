// @vitest-environment node
/**
 * L4 do laboratório ("Ficou da 9b-FOR/EMQ/ACU" (a), (d) e (h), docs/design/laboratorio-de-mecanicas/PLANO.md §6): a
 * prévia da mira alvo a alvo. (1) A cura com "Vida que falta do alvo" mostra o número de cada alvo pela vida que a mira
 * vê. (2) A Luz Sagrada (pega todos, não erra): o dano só no inimigo e a cura só no aliado, como o host faz, e a técnica é
 * golpe certo, não Buff. 2 testes.
 */
import { describe, expect, it } from 'vitest'
import type { MecanicaV1 } from '../../lib/batalha/mecanica/modelo'
import { cleriga, comAs, comDano, SISTEMA_DO_LABORATORIO, tecnica } from '../../lib/laboratorio/personas.testkit'
import { curaNoAlvoDaMira, danoForaDoLado, golpeDeAjuda, golpesDeHabilidade, type AlvoNaMira, type GolpeNaTela } from './dadosDoMenu'

function golpeDe(nome: string, mudar: (golpe: MecanicaV1) => MecanicaV1): GolpeNaTela {
  const ficha = comAs(cleriga.ficha, [tecnica(nome, cleriga.ficha, mudar)])
  const achado = golpesDeHabilidade(ficha, SISTEMA_DO_LABORATORIO, undefined, null, null).reverse().find((golpe) => golpe.nome === nome)
  if (achado === undefined) throw new Error(`o menu não trouxe ${nome}`)
  return achado
}

const alvo = (tokenId: string, lado: AlvoNaMira['lado'], atual: number, maximo: number): AlvoNaMira => ({ tokenId, nome: tokenId, lado, caiu: false, vida: { atual, maximo } })

describe('a prévia por alvo na mira (L4, 9b-FOR (a), 9b-EMQ (d), 9b-ACU (h))', () => {
  it('(1) a Prece "Vida que falta do alvo / 2" mostra a cura de cada alvo: o Bastião (300 de 700) 200, a Lyra (250 de 450) 100', () => {
    const prece = golpeDe('Prece', (golpe) => ({
      ...golpe,
      custos: [],
      alvo: { quem: 'aliados', forma: { tipo: 'varios', max: 3 } },
      teste: { tipo: 'naoErra' },
      dano: undefined,
      efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: 'Vida que falta do alvo / 2' }, emQuem: 'alvo' }],
    }))
    const cura = prece.curaNaMira
    expect(cura, 'a mira não recebeu a cura').toBeDefined()
    if (cura === undefined) return
    expect([curaNoAlvoDaMira(cura, alvo('bastiao', 'aliado', 300, 700), 0), curaNoAlvoDaMira(cura, alvo('lyra', 'aliado', 250, 450), 0)]).toEqual([
      { tipo: 'cura', valor: 200 },
      { tipo: 'cura', valor: 100 },
    ])
  })

  it('(2) a Luz Sagrada (todos, não erra): o aliado cura e não apanha, o inimigo apanha e não cura, e não é Buff', () => {
    const luz = golpeDe('Luz Sagrada', (golpe) => {
      const dano = comDano(golpe, 30)
      if (dano === undefined) throw new Error('o modelo golpe veio sem dano')
      return {
        ...golpe,
        custos: [],
        alvo: { quem: 'todos', forma: { tipo: 'varios', max: 3 } },
        teste: { tipo: 'naoErra' },
        dano: { ...dano, lado: 'inimigos' },
        efeitos: [{ tipo: 'cura', recurso: 'hp', quanto: { formula: '40' }, emQuem: 'alvo', lado: 'aliados' }],
      }
    })
    const aliado = alvo('bastiao', 'aliado', 300, 700)
    const inimigo = alvo('brakka', 'outro', 600, 600)
    const cura = luz.curaNaMira
    expect({
      dano: [danoForaDoLado(luz, aliado), danoForaDoLado(luz, inimigo)],
      cura: cura === undefined ? null : [curaNoAlvoDaMira(cura, aliado, 0), curaNoAlvoDaMira(cura, inimigo, 0)],
      ajuda: golpeDeAjuda(luz),
    }).toEqual({
      dano: ['sem dano: só nos inimigos', null],
      cura: [{ tipo: 'cura', valor: 40 }, { tipo: 'foraDoLado', texto: 'sem cura: só nos aliados' }],
      ajuda: false,
    })
  })
})

import { describe, expect, it } from 'vitest'
import type { CondicaoPropria, Token } from '../types/mapa/fichas'
import { corpoParaOFio, efeitosDaJogadora, efeitosDoCorpo, type CorpoNaTela } from './corpoNaTela'

const TUDO_LIGADO: CorpoNaTela = {
  vidaBaixa: { ligado: true, forca: 100, limiar: 25 },
  veneno: { ligado: true, forca: 80 },
  bebado: { ligado: true, forca: 60 },
}

function ficha(id: string, campos: Partial<Pick<Token, 'health' | 'conditions' | 'condicoesProprias'>> = {}): Token {
  return { id, characterId: null, name: id, x: 0, y: 0, size: 1, image: null, color: '#ffffff', ...campos }
}

function propria(efeitoNaTela: CondicaoPropria['efeitoNaTela']): CondicaoPropria {
  return { id: 'cond_mestre', nome: 'Trago forte', cor: '#c9a227', simbolo: 'estrela', ...(efeitoNaTela === undefined ? {} : { efeitoNaTela }) }
}

describe('o corpo na tela', () => {
  it('a vida baixa acende só abaixo do limiar, mais forte quanto menos vida, e nunca sem vida', () => {
    const abaixo = efeitosDoCorpo(ficha('a', { health: { current: 20, max: 100, shownToPlayers: true } }), TUDO_LIGADO)
    const quaseZero = efeitosDoCorpo(ficha('a', { health: { current: 2, max: 100, shownToPlayers: true } }), TUDO_LIGADO)
    const acima = efeitosDoCorpo(ficha('a', { health: { current: 30, max: 100, shownToPlayers: true } }), TUDO_LIGADO)
    const semVida = efeitosDoCorpo(ficha('a'), TUDO_LIGADO)
    const desligada = efeitosDoCorpo(ficha('a', { health: { current: 20, max: 100, shownToPlayers: true } }), { ...TUDO_LIGADO, vidaBaixa: { ligado: false, forca: 100, limiar: 25 } })
    expect(abaixo.pulso).toBeGreaterThan(0.4)
    expect(quaseZero.pulso).toBeGreaterThan(abaixo.pulso)
    expect([acima.pulso, semVida.pulso, desligada.pulso]).toEqual([0, 0, 0])
  })

  it('a condição com efeito acende o efeito que o mestre ligou, e o desligado fica apagado', () => {
    const doMestre = ficha('a', { condicoesProprias: [propria('balanco')], conditions: ['envenenado'] })
    const semVeneno: CorpoNaTela = { ...TUDO_LIGADO, veneno: { ligado: false, forca: 80 } }
    expect(efeitosDoCorpo(doMestre, semVeneno)).toEqual({ pulso: 0, verde: 0, balanco: 0.6 })
    expect(efeitosDoCorpo(doMestre, TUDO_LIGADO)).toEqual({ pulso: 0, verde: 0.8, balanco: 0.6 })
    // Sem a configuração da campanha, nada acende: nada vem embutido.
    expect(efeitosDoCorpo(doMestre, undefined)).toEqual({ pulso: 0, verde: 0, balanco: 0 })
  })

  it('segredo: só as fichas DELA entram, e o fio leva só os efeitos ligados', () => {
    const outra = ficha('outra', { conditions: ['envenenado'], condicoesProprias: [propria('balanco')], health: { current: 1, max: 100, shownToPlayers: true } })
    const minha = ficha('minha')
    expect(efeitosDaJogadora([outra, minha], ['minha'], TUDO_LIGADO)).toEqual({ pulso: 0, verde: 0, balanco: 0 })
    expect(efeitosDaJogadora([outra, minha], [], TUDO_LIGADO)).toEqual({ pulso: 0, verde: 0, balanco: 0 })
    const comLixo = { ...TUDO_LIGADO, veneno: { ligado: false, forca: 80 }, nomeDoMestre: 'Sala secreta' }
    expect(corpoParaOFio(comLixo)).toEqual({ vidaBaixa: TUDO_LIGADO.vidaBaixa, bebado: TUDO_LIGADO.bebado })
  })
})

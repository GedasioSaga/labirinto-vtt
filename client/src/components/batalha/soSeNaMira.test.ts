// @vitest-environment node
/**
 * L4 do laboratório ("Ficou da 9b-SOS" (a) e (b), docs/design/laboratorio-de-mecanicas/PLANO.md §6): a prévia da mira com
 * o "Só se pelas costas" e o "Só se" da vida, na tela do mestre (`soSeNoAlvoDoMestre`, com a pegada e a frente das
 * fichas da tela) e na do jogador (`soSeNoAlvoDaTela`, o menu da vez, o bando e a Arena). Dados inventados; casas de 50 px.
 */
import { describe, expect, it } from 'vitest'
import { ficha, sistema } from '../../lib/batalha/fichasDaFatiaB.testkit'
import type { SoSe } from '../../lib/batalha/requisitos/soSe'
import { contextoDoMenuDoJogador } from '../../lib/batalha/requisitos/montar'
import { novaCarta, type TurnosDaCena } from '../../lib/batalha/turnos'
import type { Personagem } from '../../lib/personagem'
import { alvoDoSoSeNoRecorte, posicoesDaTela, soSeNoAlvoDaTela } from './dadosDoMenu'
import { soSeNoAlvoDoMestre, type MesaDoMestre } from './mesaDoMestre'

const CASA = 50
const PELAS_COSTAS: SoSe = [{ id: 's1', tipo: 'alvoDeCostas' }]
const ABAIXO_DE_30: SoSe = [{ id: 's1', tipo: 'alvoVida', porcento: 30, lado: 'abaixo' }]
/** Norte = 0 graus; sul = 180 (`direcaoDaRotacao`). */
const OLHA_PARA_CIMA = 0
const OLHA_PARA_BAIXO = 180

/** A Sombra na casa (1, 2), logo abaixo do Bastião, na casa (1, 1): pelas costas dele só quando ele olha para cima. */
function fichasNaTela(rotacaoDoBastiao: number) {
  return [
    { id: 'tok-sombra', name: 'Sombra', x: 75, y: 125, size: 1 },
    { id: 'tok-bastiao', name: 'Bastião', x: 75, y: 75, size: 1, rotation: rotacaoDoBastiao },
    { id: 'tok-aliado', name: 'Aliado', x: 175, y: 125, size: 1 },
  ]
}

/** Com 20 de 100 de vida (abaixo de 30%). */
function ferido(personagem: Personagem): Personagem {
  return { ...personagem, recursos: { ...personagem.recursos, hp: 20 }, maximos: { ...personagem.maximos, hp: 100 } }
}

const sombra = ficha('Sombra', { agilidade: 60 }, { hp: 450, sp: 0, escudo: 0 }, {})
const bastiao = ferido({ ...ficha('Bastião', { resistencia: 60 }, { hp: 100, sp: 0, escudo: 0 }, {}), tipo: 'npc' })
const aliado = ferido(ficha('Aliado', {}, { hp: 100, sp: 0, escudo: 0 }, {}))

describe('a prévia do "Só se" na mira (L4, 9b-SOS (a) e (b))', () => {
  it('(a) a mira do mestre: o "pelas costas" liga só com o Bastião de costas para a Sombra', () => {
    const daSombra = novaCarta('tok-sombra', sombra.id, sombra.nome)
    const doBastiao = novaCarta('tok-bastiao', bastiao.id, bastiao.nome)
    const turnos: TurnosDaCena = { cartas: [daSombra, doBastiao], vez: daSombra.id, rodada: 1, desempate: 'd20', d20: {}, empates: {}, extras: {}, gastos: {} }
    const mesa = (rotacao: number): MesaDoMestre => ({ cena: { turnos }, fichas: fichasNaTela(rotacao), tamanhoDaCasa: CASA, personagens: [sombra, bastiao], equipes: undefined, sistema, rotulos: new Map() })
    const nasCostas = (rotacao: number) => soSeNoAlvoDoMestre(mesa(rotacao), turnos, daSombra, sombra)?.(PELAS_COSTAS, 'tok-bastiao')
    expect([nasCostas(OLHA_PARA_CIMA), nasCostas(OLHA_PARA_BAIXO)]).toEqual([true, false])
  })

  it('(b) a mira do jogador: o "pelas costas" pela tela, e a vida só de quem tem a barra à vista', () => {
    // O recorte: o NPC chega sem a ficha (a vida dele fica escondida); o aliado, com ela.
    const cartas = [
      { tokenId: 'tok-sombra', personagemId: sombra.id, nome: 'Sombra' },
      { tokenId: 'tok-bastiao', nome: 'Bastião' },
      { tokenId: 'tok-aliado', personagemId: aliado.id, nome: 'Aliado' },
    ]
    const quemUsa = contextoDoMenuDoJogador(sombra, sistema, 'tok-sombra', undefined).quemUsa
    const cumpre = (rotacao: number) => soSeNoAlvoDaTela(quemUsa, posicoesDaTela(fichasNaTela(rotacao), CASA), (tokenId) => alvoDoSoSeNoRecorte(cartas, [sombra, aliado], sistema, tokenId))
    expect([cumpre(OLHA_PARA_CIMA)(PELAS_COSTAS, 'tok-bastiao'), cumpre(OLHA_PARA_BAIXO)(PELAS_COSTAS, 'tok-bastiao')]).toEqual([true, false])
    // O Bastião está a 20%, mas o jogador não vê a barra dele: o x2 da vida não aparece; no aliado ferido, aparece.
    expect([cumpre(OLHA_PARA_CIMA)(ABAIXO_DE_30, 'tok-bastiao'), cumpre(OLHA_PARA_CIMA)(ABAIXO_DE_30, 'tok-aliado')]).toEqual([false, true])
  })
})

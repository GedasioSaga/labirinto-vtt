// @vitest-environment node
/**
 * Kit magnético, lacunas 7 e 8 (docs/design/kit-magnetico/PLANO.md E1): a condição que conta na vez de quem pôs
 * ("até o fim da próxima vez de quem pôs") e a de um alvo por vez (pôr em outro tira do anterior). O caminho do
 * motor: a condição traduzida (`traduzirCondicao`) leva quem pôs no selo, `contarSelos` desconta na vez dele e
 * `entradaDoSelo` tira a do alvo anterior.
 */
import { describe, expect, it } from 'vitest'
import type { CondicaoMontada } from '../condicoes/modelo'
import { traduzirCondicao } from '../condicoes/traducao'
import { contarSelos, criarSelo, entradaDoSelo } from './selos'

const VAGN = { personagem: 'p_vagn', token: 't_vagn', carta: 'c_vagn' }
const GOBLIN = { personagem: 'p_goblin', token: 't_goblin', carta: 'c_goblin' }
const ORC = { token: 't_orc' }

const POLARIZADO: CondicaoMontada = { id: 'cond_polarizado', nome: 'Polarizado', tipo: 'negativa', pecas: [], prazo: { modo: 'turnos', n: 1, deNovo: 'renova', contaNaVez: 'quemPos', umAlvo: true }, saidas: [] }

/** O Polarizado que o Vagn põe em `tokenId` na vez dele, na `rodada`. */
function postoPeloVagn(tokenId: string, id: string, rodada: number, condicao: CondicaoMontada = POLARIZADO) {
  const pedido = traduzirCondicao(condicao, { quemPos: { personagemId: VAGN.personagem } })
  return criarSelo(tokenId, pedido, { id, rodada, tokenDaVez: VAGN.token, cartaIdDaVez: VAGN.carta, personagemDaVez: VAGN.personagem })
}

describe('a condição que conta na vez de quem pôs (lacuna 7)', () => {
  it('posta na vez do Vagn, dura até o fim da PRÓXIMA vez dele, e a vez do Goblin não desconta', () => {
    const selo = postoPeloVagn(GOBLIN.token, 'selo_1', 1)
    expect(selo.posPor).toBe(VAGN.personagem)
    // Fim da vez do Vagn na rodada 1: é a vez em que nasceu, não conta.
    const fimDoVagn1 = contarSelos([selo], VAGN.token, 1, VAGN.carta, VAGN.personagem)
    expect(fimDoVagn1.acabaram).toEqual([])
    // Fim da vez do Goblin (quem tem): no relógio de quem pôs, não desconta.
    const fimDoGoblin1 = contarSelos(fimDoVagn1.selos, GOBLIN.token, 1, GOBLIN.carta, GOBLIN.personagem)
    expect(fimDoGoblin1.acabaram).toEqual([])
    expect(fimDoGoblin1.selos.map((ficou) => ficou.turnos)).toEqual([1])
    // Fim da vez do Vagn na rodada 2: acaba.
    const fimDoVagn2 = contarSelos(fimDoGoblin1.selos, VAGN.token, 2, VAGN.carta, VAGN.personagem)
    expect(fimDoVagn2.acabaram.map((acabou) => acabou.nome)).toEqual(['Polarizado'])
    expect(fimDoVagn2.selos).toEqual([])
  })

  it('sem a opção (a condição de antes), desconta na vez de quem tem, como sempre', () => {
    const { contaNaVez: _contaNaVez, umAlvo: _umAlvo, ...prazoDeAntes } = POLARIZADO.prazo
    const selo = postoPeloVagn(GOBLIN.token, 'selo_1', 1, { ...POLARIZADO, prazo: prazoDeAntes })
    expect(selo.posPor).toBeUndefined()
    expect(contarSelos([selo], GOBLIN.token, 1, GOBLIN.carta, GOBLIN.personagem).acabaram.map((acabou) => acabou.nome)).toEqual(['Polarizado'])
  })
})

describe('a condição de um alvo por vez (lacuna 8)', () => {
  it('o Vagn põe no Orc e ela sai do Goblin; a de outro personagem fica', () => {
    const noGoblin = postoPeloVagn(GOBLIN.token, 'selo_goblin', 1)
    const deOutro = { ...postoPeloVagn(ORC.token, 'selo_outro', 1), posPor: 'p_lia' }
    const noOrc = postoPeloVagn(ORC.token, 'selo_orc', 1)
    const entrada = entradaDoSelo([noGoblin], noOrc)
    expect(entrada.tipo).toBe('entrou')
    if (entrada.tipo !== 'entrou') return
    expect(entrada.apagados.map((apagado) => apagado.id)).toEqual(['selo_goblin'])
    expect(entrada.selos.map((ficou) => ficou.id)).toEqual(['selo_orc'])
    // A da Lia no Goblin não sai quando o Vagn põe a dele no Orc.
    const daLia = entradaDoSelo([{ ...deOutro, tokenId: GOBLIN.token, id: 'selo_lia' }], noOrc)
    expect(daLia.tipo === 'entrou' ? daLia.apagados : null).toEqual([])
  })
})

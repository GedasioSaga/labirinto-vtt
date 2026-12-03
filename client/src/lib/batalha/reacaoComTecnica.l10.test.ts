// @vitest-environment node
/**
 * L10 DO LABORATÓRIO, "Ficou da L10" (d) (docs/design/laboratorio-de-mecanicas/PLANO.md §6): o crítico de peça (a Marca de
 * quem reage e o Ataca com de quem bate, `criticoDaReacao`) vale também na reação COM TÉCNICA que rola o dado (o Giro da
 * Lança), e o leitor do fio leva a faixa e o multiplicador ao jogador pela LAN (antes ele via o x1,5 de sempre no botão).
 */
import { describe, expect, it } from 'vitest'
import { lerEstadoParaJogador } from '../../net/protocoloDaBatalha'
import { combateVazio, type GolpeDaBatalha } from './combate'
import { sistema } from './fichasDaFatiaB.testkit'
import { GIRO, guilherme } from './fichasDaFatiaD.testkit'
import { reagirComTecnica } from './reacaoComTecnica'
import { turnosVazios } from './turnos'
import { vistaParaJogador, type ContextoDoJogador } from './vistaDoJogador'

const CRITICO_DA_MARCA = { critaAte: 3, critico: 2 }

function golpeEm(tokenId: string, personagemId: string, dano = 100): GolpeDaBatalha {
  return { id: 'g1', linhaId: 'l1', cartaId: 'c-npc', rodada: 1, atacanteTokenId: 't-npc', atacantePersonagemId: null, autor: { tipo: 'mestre' }, nome: 'Soco', surpresa: false, overload: false, perfurante: false, alvos: [{ tokenId, personagemId, dano, podeReagir: true }] }
}

describe('L10 (d): o crítico de peça na reação com técnica e no fio', () => {
  it('o Giro da Lança com d20 3 e a marca "crita com 1 a 3, x2" é crítico com o dobro; sem a marca, só toma cheio', () => {
    const pedido = { tipo: 'tecnica' as const, golpeId: 'g1', tokenId: 't-gui', cartaoId: GIRO.id, saida: 'rolar' as const, custo: null } // as const: os literais do pedido, não conversão
    const comAMarca = reagirComTecnica(golpeEm('t-gui', guilherme.id), 't-gui', pedido, guilherme, sistema, combateVazio(), 3, undefined, undefined, CRITICO_DA_MARCA)
    const semAMarca = reagirComTecnica(golpeEm('t-gui', guilherme.id), 't-gui', pedido, guilherme, sistema, combateVazio(), 3)
    expect([comAMarca?.alvo.saida, comAMarca?.alvo.danoFinal, comAMarca?.alvo.rolagem?.critaAte, comAMarca?.alvo.rolagem?.critico, semAMarca?.alvo.saida, semAMarca?.alvo.danoFinal]).toEqual(['critico', 200, 3, 2, 'cheio', 100])
  })

  it('a rolagem com o crítico da marca chega ao jogador pelo fio com a faixa e o multiplicador', () => {
    const golpe = golpeEm('t-gui', guilherme.id)
    const esperando: GolpeDaBatalha = { ...golpe, alvos: golpe.alvos.map((alvo) => ({ ...alvo, rolagem: { d20: 3, modificador: 1, total: 4, vezes: 1, ...CRITICO_DA_MARCA } })) }
    const daJogadora: ContextoDoJogador = {
      playerId: 'jog_gui',
      meusTokens: new Set(['t-gui']),
      tokensNoRecorte: new Map([['t-gui', 'Guilherme'], ['t-npc', 'Bandido']]),
      meusPersonagens: new Set([guilherme.id]),
      aliados: new Set(),
      equipes: undefined,
      personagens: [guilherme],
      sistema,
    }
    const cartas = [{ id: 'c-gui', tokenId: 't-gui', personagemId: guilherme.id }, { id: 'c-npc', tokenId: 't-npc', personagemId: null }]
    const vista = vistaParaJogador({ turnos: { ...turnosVazios(), cartas, vez: 'c-npc', golpes: [esperando] }, registro: [], regras: null }, daJogadora)
    const lida = lerEstadoParaJogador(JSON.parse(JSON.stringify(vista)))
    expect(lida?.reacoes?.[0]?.rolagem).toEqual({ d20: 3, modificador: 1, total: 4, vezes: 1, critaAte: 3, critico: 2 })
  })
})

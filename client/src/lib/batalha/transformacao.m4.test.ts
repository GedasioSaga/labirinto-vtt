// @vitest-environment node
/**
 * Transformações, etapa M4 (docs/design/transformacoes/PLANO.md): a aura da forma (D8) e quem controla (D7). O caso do
 * robô mora em lib/treino/roboDasTransformacoes.test.ts ((h)).
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../mapFactory'
import { formaMontada, SISTEMA_DO_LABORATORIO } from '../laboratorio/personas.testkit'
import { lutadoresDe } from '../treino/fichasDeTreino.testkit'
import { comecarLuta } from '../treino/lutaAutomatica'
import { OPCOES_DO_BALANCEADOR } from '../treino/opcoesDoRobo'
import type { MapData, Token } from '../../types/map'
import type { Personagem } from '../personagem'
import { createHostSession, type HostWorld } from '../../net/hostSession'
import { tokensComAsAurasDasFormas } from '../auras'
import type { PedidoDeAcao } from './combate'
import { ficha } from './fichasDaFatiaB.testkit'
import { podeAgir, type ContextoDoGolpe } from './golpe'
import { precisaDaVersao15 } from './mecanica/modelo'
import { lerPecas, pecasParaGuardar, PECA_DE_PARTIDA } from './mecanica/pecas'
import { aurasDasFormasDoMapa } from './transformacao'
import { novaCarta, type AutorDaAcao, type TurnosDaCena } from './turnos'

const ATRIBUTOS = { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }

/** Kael com a forma "Chama" (aura de fogo) na aba das transformações; `ligada` = no `cartoesAtivos`. */
function kaelComAChama(ligada: boolean): Personagem {
  const base = { ...ficha('Kael', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {}), id: 'pers_kael' }
  const chama = formaMontada('Chama', base, { aura: 'fogo' })
  return { ...base, abas: { ...base.abas, transformacoes: [chama] }, cartoesAtivos: ligada ? [chama.id] : [] }
}

const TOKEN_DO_KAEL: Token = { id: 'tok_kael', characterId: 'pers_kael', name: 'Kael', x: 100, y: 100, size: 1, image: null, aura: { tipo: 'trevas', ligada: false } }

describe('M4, D8: a aura da forma', () => {
  it('a peça com aura lê, regrava igual e pede a 15; no mapa do mestre a forma ligada acende a dela, desligada volta a do token', () => {
    const lidas = lerPecas([{ ...PECA_DE_PARTIDA.transformacao, aura: 'fogo' }])
    if (!lidas.ok) throw new Error(lidas.motivo)
    const guardada = JSON.stringify(pecasParaGuardar(lidas.pecas))
    const naTela = (ligada: boolean) => tokensComAsAurasDasFormas([TOKEN_DO_KAEL], aurasDasFormasDoMapa([TOKEN_DO_KAEL], [kaelComAChama(ligada)], SISTEMA_DO_LABORATORIO))[0]?.aura
    expect([guardada.includes('"aura":"fogo"'), precisaDaVersao15({ pecas: lidas.pecas }), naTela(true), naTela(false)]).toEqual([true, true, { tipo: 'fogo', ligada: true }, { tipo: 'trevas', ligada: false }])
  })

  it('o recorte do jogador leva a aura da forma ligada no token; sem a forma, a do token', () => {
    const auraNoRecorte = (ligada: boolean) => {
      const mapa: MapData = { ...createEmptyMap('m1', 'Mesa', 30, 10, 50), tokens: [TOKEN_DO_KAEL] }
      const mundo: HostWorld = { open: { sceneId: 'cena-1', name: 'Mesa', map: mapa }, background: [], rpg: { sistema: SISTEMA_DO_LABORATORIO, personagens: [kaelComAChama(ligada)] } }
      let n = 0
      const s = createHostSession({ code: 'AURA04', visionRadius: 2000, now: () => 0, randomId: () => `id-${(n += 1)}` })
      const welcome = s.handleMessage('c1', { type: 'join', code: 'AURA04', name: 'Rui' }, mundo).outbound.find((o) => o.msg.type === 'welcome')?.msg
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, 'tok_kael')
      const msg = s.broadcast(mundo).outbound.find((o) => o.clientId === 'c1' && (o.msg.type === 'snapshot' || o.msg.type === 'delta'))?.msg
      if (msg?.type !== 'snapshot' && msg?.type !== 'delta') throw new Error('esperava o mapa do jogador')
      return msg.map.tokens.find((t) => t.id === 'tok_kael')?.aura
    }
    expect([auraNoRecorte(true), auraNoRecorte(false)]).toEqual([{ tipo: 'fogo', ligada: true }, { tipo: 'trevas', ligada: false }])
  })
})

/** Kael com a forma "Fúria" ligada, no controle pedido. */
function kaelDescontrolado(controle: 'mestre' | 'robo', atacaAliados: boolean, agilidade = 20): Personagem {
  const base = { ...ficha('Kael', { ...ATRIBUTOS, agilidade }, { hp: 900, sp: 100, escudo: 0 }, {}), id: 'pers_kael' }
  const furia = formaMontada('Fúria', base, atacaAliados ? { controle, atacaAliados: true } : { controle })
  return { ...base, abas: { ...base.abas, transformacoes: [furia] }, cartoesAtivos: [furia.id] }
}

describe('M4, D7: quem controla', () => {
  it('com a forma no controle do mestre o pedido do jogador é recusado com o motivo; o do mestre passa', () => {
    const kael = kaelDescontrolado('mestre', false)
    const alvo = { ...ficha('Alvo', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {}), id: 'pers_alvo' }
    const contexto = (autor: AutorDaAcao): ContextoDoGolpe => {
      const carta = novaCarta('tok_kael', kael.id, kael.nome)
      const turnos: TurnosDaCena = { cartas: [carta, novaCarta('tok_alvo', alvo.id, alvo.nome)], vez: carta.id, rodada: 1, desempate: 'd20', d20: {}, empates: {}, extras: {}, gastos: {} }
      return { turnos, carta, personagem: kael, sistema: SISTEMA_DO_LABORATORIO, regras: null, autor, personagens: [kael, alvo], personagemDoToken: (tokenId) => (tokenId === 'tok_kael' ? kael.id : tokenId === 'tok_alvo' ? alvo.id : undefined) }
    }
    const pedido: PedidoDeAcao = { tipo: 'atacar', armaId: null, alvos: [{ tokenId: 'tok_alvo', dano: null }], surpresa: false, perfurante: false }
    const jogador: AutorDaAcao = { tipo: 'jogador', playerId: 'p1', nome: 'Rui' }
    expect([podeAgir(contexto(jogador), pedido), podeAgir(contexto({ tipo: 'mestre' }), pedido)]).toEqual(['Kael está descontrolado (Fúria): quem decide é o mestre', null])
  })

  it('com a forma no controle do robô, a vez começa com um Atacar no mais perto (o aliado, com "pode atacar aliados")', () => {
    const primeiroGolpe = (atacaAliados: boolean): string | undefined => {
      const kael = kaelDescontrolado('robo', atacaAliados, 90)
      const aliado = { ...ficha('Lia', ATRIBUTOS, { hp: 900, sp: 100, escudo: 0 }, {}), id: 'pers_lia' }
      const inimigo = { ...ficha('Zumbi', ATRIBUTOS, { hp: 900, sp: 100, escudo: 0 }, {}), id: 'pers_zumbi' }
      const luta = comecarLuta({ sistema: SISTEMA_DO_LABORATORIO, lutadores: lutadoresDe([{ ficha: kael, lado: 'a' }, { ficha: aliado, lado: 'a' }, { ficha: inimigo, lado: 'b' }]), semente: 7, opcoes: { ...OPCOES_DO_BALANCEADOR, mapa: true, formas: false } })
      // A 1ª vez da luta já nasce dada (sem a linha "Vez"); a 2ª do Kael passa pelo começo da vez do host. O golpe dele já
      // está no registro no mesmo passo que dá a vez, antes de o robô agir.
      const textos = (): string[] => luta.cena().registro.map((linha) => linha.texto)
      const comecouAVezDoKael = (): number => textos().findIndex((texto) => texto.startsWith('Vez:') && texto.includes('→ Kael'))
      for (let passos = 0; passos < 200 && comecouAVezDoKael() < 0; passos++) if (luta.passo() === null) break
      return textos().slice(comecouAVezDoKael() + 1).find((texto) => texto.startsWith('Kael'))
    }
    const [comAliados, semAliados] = [primeiroGolpe(true), primeiroGolpe(false)]
    expect([comAliados?.includes('Lia'), semAliados?.includes('Zumbi')]).toEqual([true, true])
  })
})

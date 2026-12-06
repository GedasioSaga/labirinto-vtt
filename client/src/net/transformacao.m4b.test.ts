// @vitest-environment node
/**
 * Transformações, etapa M4b (docs/design/transformacoes/PLANO.md, pendência 15, decisão do Claude): o recorte do jogador
 * marca a aura que vem da forma (`auraDaForma`), e o menu "Aura" da ficha dele some enquanto ela vale (volta quando a forma
 * acaba); e a faixa "o mestre comanda" na vez da ficha dele com a forma no controle do mestre ou do robô.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { formaMontada, SISTEMA_DO_LABORATORIO } from '../lib/laboratorio/personas.testkit'
import type { MapData, Token } from '../types/map'
import type { Personagem } from '../lib/personagem'
import { createHostSession, type HostWorld } from './hostSession'
import { auraQueOJogadorLiga } from '../lib/auras'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { turnosVazios } from '../lib/batalha/turnos'
import { vistaParaJogador, type ContextoDoJogador } from '../lib/batalha/vistaDoJogador'
import { lerEstadoParaJogador } from './protocoloDaBatalha'

const ATRIBUTOS = { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }
const KAEL = 'pers_kael'

/** Kael (ficha de jogador) com uma forma montada; `ligada` = no `cartoesAtivos`. */
function kaelComAForma(nome: string, partes: Parameters<typeof formaMontada>[2], ligada: boolean): Personagem {
  const base = { ...ficha('Kael', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {}), id: KAEL, tipo: 'jogador' as const } // as const: o literal do tipo da ficha, não conversão
  const forma = formaMontada(nome, base, partes)
  return { ...base, abas: { ...base.abas, transformacoes: [forma] }, cartoesAtivos: ligada ? [forma.id] : [] }
}

const TOKEN_DO_KAEL: Token = { id: 'tok_kael', characterId: KAEL, name: 'Kael', x: 100, y: 100, size: 1, image: null, aura: { tipo: 'trevas', ligada: false } }

/** O token do Kael como chega ao jogador dele pela LAN (o host de verdade). */
function tokenNoRecorte(ligada: boolean): Token | undefined {
  const mapa: MapData = { ...createEmptyMap('m1', 'Mesa', 30, 10, 50), tokens: [TOKEN_DO_KAEL] }
  const mundo: HostWorld = { open: { sceneId: 'cena-1', name: 'Mesa', map: mapa }, background: [], rpg: { sistema: SISTEMA_DO_LABORATORIO, personagens: [kaelComAForma('Chama', { aura: 'fogo' }, ligada)] } }
  let n = 0
  const s = createHostSession({ code: 'AURA4B', visionRadius: 2000, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const welcome = s.handleMessage('c1', { type: 'join', code: 'AURA4B', name: 'Rui' }, mundo).outbound.find((o) => o.msg.type === 'welcome')?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'tok_kael')
  const msg = s.broadcast(mundo).outbound.find((o) => o.clientId === 'c1' && (o.msg.type === 'snapshot' || o.msg.type === 'delta'))?.msg
  if (msg?.type !== 'snapshot' && msg?.type !== 'delta') throw new Error('esperava o mapa do jogador')
  return msg.map.tokens.find((t) => t.id === 'tok_kael')
}

describe('M4b (pendência 15): a aura da forma no recorte e o menu "Aura" do jogador', () => {
  it('com a forma ligada o recorte marca a aura como da forma e o menu some; sem a forma, a do token volta com o menu', () => {
    const ligada = tokenNoRecorte(true)
    const desligada = tokenNoRecorte(false)
    expect([ligada?.aura, ligada?.auraDaForma, auraQueOJogadorLiga(ligada), desligada?.aura, desligada?.auraDaForma, auraQueOJogadorLiga(desligada)]).toEqual([
      { tipo: 'fogo', ligada: true },
      true,
      null,
      { tipo: 'trevas', ligada: false },
      undefined,
      { tipo: 'trevas', ligada: false },
    ])
  })
})

describe('M4b (pendência 15): a faixa "o mestre comanda" da ficha descontrolada', () => {
  it('na vez do Kael com a Fúria no controle do mestre ou do robô, o recorte diz que o mestre comanda; sem a forma, a vez é dele', () => {
    const naVezDoKael = (kael: Personagem) => {
      const ctx: ContextoDoJogador = {
        playerId: 'jog_rui',
        meusTokens: new Set(['tok_kael']),
        tokensNoRecorte: new Map([['tok_kael', 'Kael'], ['tok_zumbi', 'Zumbi']]),
        meusPersonagens: new Set([KAEL]),
        aliados: new Set(),
        equipes: undefined,
        personagens: [kael],
        sistema: SISTEMA_DO_LABORATORIO,
        comMestre: true,
      }
      const cartas = [{ id: 'carta_kael', tokenId: 'tok_kael', personagemId: KAEL }, { id: 'carta_zumbi', tokenId: 'tok_zumbi', personagemId: null }]
      const vista = vistaParaJogador({ turnos: { ...turnosVazios(), cartas, vez: 'carta_kael' }, registro: [], regras: null }, ctx)
      return { minhaVez: vista.minhaVez, vezDoMestre: vista.vezDoMestre, fio: lerEstadoParaJogador(JSON.parse(JSON.stringify(vista)))?.vezDoMestre }
    }
    expect([
      naVezDoKael(kaelComAForma('Fúria', { controle: 'mestre' }, true)),
      naVezDoKael(kaelComAForma('Fúria', { controle: 'robo' }, true)),
      naVezDoKael(kaelComAForma('Fúria', { controle: 'mestre' }, false)),
    ]).toEqual([
      { minhaVez: false, vezDoMestre: true, fio: true },
      { minhaVez: false, vezDoMestre: true, fio: true },
      { minhaVez: true, vezDoMestre: undefined, fio: undefined },
    ])
  })
})

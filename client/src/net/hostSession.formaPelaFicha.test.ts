// @vitest-environment node
/**
 * Transformações, rodada 2, Conserto 2 (docs/design/transformacoes/PLANO.md, "Rodada 2: bugs consertados", rede-1): o botão
 * "Ativa" do cartão na ficha do jogador manda `personagem.ajustar` com a parte 'cartao', que o host aplicava direto: na
 * batalha, a forma travada (D12) ou no controle do mestre/robô (D7) desligava pela ficha, sem as recusas do `podeAgir`; e a
 * forma ligava sem custo, sem ação e sem o limite. Decisão do Claude: com o personagem na ordem da batalha da cena dele, a
 * forma liga e desliga só pelo menu da batalha; fora da batalha, o botão da ficha vale como antes.
 */
import { describe, expect, it } from 'vitest'
import type { BatalhaEmTurnos, PonteDaBatalha } from '../lib/batalha/ponte'
import { turnosVazios } from '../lib/batalha/turnos'
import { ficha } from '../lib/batalha/fichasDaFatiaB.testkit'
import { formaMontada, SISTEMA_DO_LABORATORIO } from '../lib/laboratorio/personas.testkit'
import { createEmptyMap } from '../lib/mapFactory'
import type { Personagem } from '../lib/personagem'
import type { Token } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'

const CODIGO = 'FORMA2'
const CENA = 'cena-1'
const ATRIBUTOS = { forca: 20, agilidade: 20, percepcao: 20, resistencia: 20, intuicao: 20, espirito: 20, carisma: 20, determinacao: 20 }
const BASE = { ...ficha('Kael', ATRIBUTOS, { hp: 300, sp: 100, escudo: 0 }, {}), id: 'pers_kael', tipo: 'jogador' as const } // as const: o literal do tipo da ficha, não conversão
const BRASA = formaMontada('Brasa', BASE, { travada: true })
const FURIA = formaMontada('Fúria', BASE, { controle: 'robo' })

/** A mesa da Bia com o Kael; `naOrdem` = o Kael tem carta na ordem da batalha da cena. Devolve os cartões ligados depois do pedido. */
function ligadasDepoisDoBotao(ligadas: readonly string[], cartaoId: string, valor: 0 | 1, naOrdem: boolean): { ok: boolean | undefined; ligadas: readonly string[] } {
  let personagens: readonly Personagem[] = [{ ...BASE, abas: { ...BASE.abas, transformacoes: [BRASA, FURIA] }, cartoesAtivos: [...ligadas] }]
  const tokens: Token[] = [{ id: 'tok_kael', characterId: BASE.id, name: 'Kael', x: 100, y: 100, size: 1, image: null }]
  const mundo = (): HostWorld => ({ open: { sceneId: CENA, name: 'Mesa', map: { ...createEmptyMap('m1', 'Mesa', 20, 20, 50), tokens } }, background: [], rpg: { sistema: SISTEMA_DO_LABORATORIO, personagens } })
  const cartas = naOrdem ? [{ id: 'carta_kael', tokenId: 'tok_kael', personagemId: BASE.id }] : []
  const cena = (): BatalhaEmTurnos => ({ turnos: { ...turnosVazios('d20'), cartas, vez: naOrdem ? 'carta_kael' : null }, registro: [], regras: null })
  const nada = (): boolean => false
  const ponte: PonteDaBatalha = { cena: (sceneKey) => (sceneKey === CENA ? cena() : null), passarVez: nada, desfazer: nada, registrarAjuste: () => undefined, agir: nada, reagir: nada, darDano: nada, escolherArmas: nada, zerarCarga: nada }
  let ids = 0
  const s = createHostSession({ code: CODIGO, visionRadius: 2000, now: () => 1_000, randomId: () => `id-${++ids}`, getBatalha: () => naOrdem, ponteDaBatalha: ponte })
  const welcome = s.handleMessage('c1', { type: 'join', code: CODIGO, name: 'Bia' }, mundo()).outbound.find((o) => o.msg.type === 'welcome')?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'tok_kael')
  s.broadcast(mundo())
  s.broadcast(mundo())
  const resposta = s.handleMessage('c1', { type: 'personagem.ajustar', reqId: 'a1', personagemId: BASE.id, ajustes: [{ parte: 'cartao', chave: cartaoId, valor }] }, mundo())
  const aplicado = resposta.applyPersonagem
  if (aplicado !== undefined) personagens = [aplicado.personagem]
  const resultado = resposta.outbound.map((o) => o.msg).find((msg) => msg.type === 'personagem.resultado')
  return { ok: resultado?.type === 'personagem.resultado' ? resultado.ok : undefined, ligadas: personagens[0]?.cartoesAtivos ?? [] }
}

describe('Rodada 2, rede-1: o botão "Ativa" da forma na ficha do jogador durante a batalha', () => {
  it('na ordem da batalha, a Brasa travada e a Fúria do robô não desligam pela ficha, e a forma não liga por ela', () => {
    expect([
      ligadasDepoisDoBotao([BRASA.id], BRASA.id, 0, true),
      ligadasDepoisDoBotao([FURIA.id], FURIA.id, 0, true),
      ligadasDepoisDoBotao([], BRASA.id, 1, true),
    ]).toEqual([
      { ok: false, ligadas: [BRASA.id] },
      { ok: false, ligadas: [FURIA.id] },
      { ok: false, ligadas: [] },
    ])
  })

  it('fora da batalha, o botão da ficha liga e desliga a forma como antes', () => {
    expect([ligadasDepoisDoBotao([BRASA.id], BRASA.id, 0, false), ligadasDepoisDoBotao([], FURIA.id, 1, false)]).toEqual([
      { ok: true, ligadas: [] },
      { ok: true, ligadas: [FURIA.id] },
    ])
  })
})

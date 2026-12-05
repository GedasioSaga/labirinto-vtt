/**
 * PEÇA DO ACERVO LIGADA AO JOGADOR (sobra do bloco 17; o "Sem tocar" do Bug do
 * Acender em docs/design/itens-rework/PLANO.md). Toda peça do acervo nasce
 * `npc: true`; ligada pelo mestre a um personagem do tipo Jogador, o host a
 * conta como ficha DELE (`fichasDoPersonagem`). O recorte do dono não a marca
 * `emprestada`, e o host aceita dele o que aceita da ficha própria (nome, foto,
 * aura). O NPC emprestado de verdade (sem personagem, ou ligado a um NPC)
 * continua marcado e recusado. Fronteira de segurança: o outro jogador não
 * ganha a ficha (nem a marca, nem a mochila, nem a posse, nem a edição).
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { novoPersonagem, type Personagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostSession, type HostWorld } from './hostSession'

const CODIGO = 'ACERVO'
const BIA: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Bia'), id: 'pers_bia' }
const CAPANGA: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Capanga'), id: 'pers_capanga' }

function ficha(id: string, name: string, x: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name, x, y: 100, size: 1, image: null, ...extra }
}

/** A peça da Bia (acervo, ligada à Bia), o capanga (NPC ligado a personagem NPC) e o menino (NPC sem personagem) com a Bia; o machado é do Bruno. */
const TAVERNA: MapData = {
  ...createEmptyMap('m-taverna', 'Taverna', 30, 10, 50),
  tokens: [
    ficha('peca-bia', 'Bia', 100, {
      npc: true,
      characterId: BIA.id,
      aura: { tipo: 'fogo', ligada: false },
      mochila: [{ id: 'vaga-tocha', nome: 'Tocha da Bia' }],
    }),
    ficha('capanga', 'Capanga', 150, { npc: true, characterId: CAPANGA.id, aura: { tipo: 'trevas', ligada: false } }),
    ficha('menino', 'Menino', 200, { npc: true }),
    ficha('machado', 'Machado', 250),
  ],
}

const MUNDO: HostWorld = { open: { sceneId: 'cena-1', name: 'Taverna', map: TAVERNA }, background: [], rpg: { sistema: SISTEMA_ONE_PIECE, personagens: [BIA, CAPANGA] } }

function entra(s: HostSession, clientId: string, nome: string): string {
  const welcome = s.handleMessage(clientId, { type: 'join', code: CODIGO, name: nome }, MUNDO).outbound.find((o) => o.msg.type === 'welcome')?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  return welcome.playerId
}

function mapaDe(r: HostResult, clientId: string) {
  const msg = r.outbound.find((o) => o.clientId === clientId && (o.msg.type === 'snapshot' || o.msg.type === 'delta'))?.msg
  if (msg?.type !== 'snapshot' && msg?.type !== 'delta') throw new Error(`esperava o mapa de ${clientId}`)
  return msg
}

describe('peça do acervo ligada ao Jogador: é do dono no recorte e no host, e só dele', () => {
  let s: HostSession

  beforeEach(() => {
    let n = 0
    s = createHostSession({ code: CODIGO, visionRadius: 2000, now: () => 0, randomId: () => `id-${(n += 1)}` })
    const bia = entra(s, 'c1', 'Bia')
    const bruno = entra(s, 'c2', 'Bruno')
    s.assignToken(bia, 'peca-bia')
    s.assignToken(bia, 'capanga')
    s.assignToken(bia, 'menino')
    s.assignToken(bruno, 'machado')
  })

  it('o recorte: a Bia recebe a peça dela sem "emprestada"; o NPC emprestado continua marcado; o Bruno não ganha a ficha', () => {
    const r = s.broadcast(MUNDO)
    const daBia = mapaDe(r, 'c1')
    const peca = daBia.map.tokens.find((t) => t.id === 'peca-bia')
    expect(peca?.emprestada).toBeUndefined()
    expect(peca?.mochila?.map((vaga) => vaga.nome)).toEqual(['Tocha da Bia'])
    expect(daBia.map.tokens.find((t) => t.id === 'capanga')?.emprestada).toBe(true)
    expect(daBia.map.tokens.find((t) => t.id === 'menino')?.emprestada).toBe(true)

    const doBruno = mapaDe(r, 'c2')
    expect(doBruno.ownTokens).toEqual(['machado'])
    const vista = doBruno.map.tokens.find((t) => t.id === 'peca-bia')
    expect(vista?.name).toBe('Bia')
    expect(vista !== undefined && ('mochila' in vista || 'emprestada' in vista || 'npc' in vista)).toBe(false)
    expect(vista?.characterId).toBeNull()
    const fio = JSON.stringify(doBruno)
    expect(fio).not.toContain('emprestada')
    expect(fio).not.toContain('Tocha da Bia')
  })

  it('o host: a Bia renomeia e liga a aura da peça dela; o capanga, o menino e o Bruno continuam recusados', () => {
    s.broadcast(MUNDO)
    expect(s.handleMessage('c1', { type: 'token.edit', tokenId: 'peca-bia', name: 'Bia Ruiva' }, MUNDO).applyTokenEdit).toMatchObject({ tokenId: 'peca-bia', name: 'Bia Ruiva' })
    expect(s.handleMessage('c1', { type: 'token.aura', tokenId: 'peca-bia', ligada: true }, MUNDO).applyTokenEdit).toMatchObject({ tokenId: 'peca-bia', auraLigada: true })
    expect(s.handleMessage('c1', { type: 'token.edit', tokenId: 'capanga', name: 'Zé' }, MUNDO).applyTokenEdit).toBeUndefined()
    expect(s.handleMessage('c1', { type: 'token.aura', tokenId: 'capanga', ligada: true }, MUNDO).applyTokenEdit).toBeUndefined()
    expect(s.handleMessage('c1', { type: 'token.edit', tokenId: 'menino', name: 'Pedrinho' }, MUNDO).applyTokenEdit).toBeUndefined()
    expect(s.handleMessage('c2', { type: 'token.edit', tokenId: 'peca-bia', name: 'Roubada' }, MUNDO).applyTokenEdit).toBeUndefined()
    expect(s.handleMessage('c2', { type: 'token.aura', tokenId: 'peca-bia', ligada: true }, MUNDO).applyTokenEdit).toBeUndefined()
  })
})
